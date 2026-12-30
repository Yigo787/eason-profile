"use strict";

function createCaseGaze(screen, reducedMotion) {
  const poster = screen.querySelector("img");
  const canvas = screen.querySelector("canvas");
  const context = canvas ? canvas.getContext("2d", { alpha: false }) : null;
  const finePointer = matchMedia("(any-pointer: fine)");
  // 120 unique source frames. Steps are non-uniform per quadrant (2.43°–3.33°)
  // because the source's 270°–360° sweep only contains 37 unique frames; the
  // 0°/360° seam is a hard cut (no cross-fade, no blended frames).
  const DIRECTION_ALLOCATIONS = [28, 28, 27, 37];
  const DIRECTION_ANGLES = [];
  for (let quadrant = 0; quadrant < DIRECTION_ALLOCATIONS.length; quadrant++) {
    const count = DIRECTION_ALLOCATIONS[quadrant];
    for (let i = 0; i < count; i++) {
      DIRECTION_ANGLES.push(quadrant * 90 + i * 90 / count);
    }
  }
  const DIRECTION_COUNT = DIRECTION_ANGLES.length;
  // 两阶段加载：先加载稀疏关键帧即可交互，其余帧后台小批次补齐。
  const KEY_FRAME_COUNT = 12;
  const BATCH_SIZE = 8;
  // Calibrated from 首页视频_新_v1.mp4: face/eye midpoint and the motion loop.
  const EYE_X = 0.535;
  const EYE_Y = 0.43;
  const DEAD_ZONE = 0.075;
  const HYSTERESIS = 0.8; // ≈0.27 × the nominal 3° step (same relative hysteresis as v2's 2° at 7.5°)
  const frames = new Array(DIRECTION_COUNT); // Image|null；null 表示加载失败，undefined 表示未加载
  const pending = new Set();
  let active = false;
  let loading = false;
  let ready = false;
  let failed = false;
  let pointer = null;
  let target = -1;   // -1 means the static poster (center dead zone)
  let painted = -1;
  let raf = 0;
  let frameWidth = 0;
  let frameHeight = 0;
  let returnRaf = 0;
  let returning = false;
  let returnResolve = null;

  function frameUrl(index) {
    return "assets/gaze-frames/frame-" + String(index).padStart(3, "0") + ".webp";
  }

  function canTrack() {
    return finePointer.matches && !reducedMotion.matches && !failed;
  }

  function angleDistance(a, b) {
    return Math.abs(((a - b + 540) % 360) - 180);
  }

  function nearestDirection(angle) {
    let best = 0;
    let bestDistance = 360;
    for (let i = 0; i < DIRECTION_ANGLES.length; i++) {
      const distance = angleDistance(angle, DIRECTION_ANGLES[i]);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }

  function poseIndexAt(point) {
    if (!poster || !poster.naturalWidth || !poster.naturalHeight) return -1;
    const bounds = poster.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return -1;
    const fit = getComputedStyle(poster).objectFit;
    const scale = (fit === "cover" ? Math.max : Math.min)(
      bounds.width / poster.naturalWidth, bounds.height / poster.naturalHeight
    );
    const width = poster.naturalWidth * scale;
    const height = poster.naturalHeight * scale;
    const x = point.x - (bounds.left + bounds.width / 2 + (EYE_X - 0.5) * width);
    const y = point.y - (bounds.top + bounds.height / 2 + (EYE_Y - 0.5) * height);
    if (Math.hypot(x, y) < DEAD_ZONE * Math.min(width, height)) return -1;

    const angle = (Math.atan2(-y, x) * 180 / Math.PI + 360) % 360;
    const nearest = nearestDirection(angle);
    if (target >= 0) {
      const currentAngle = DIRECTION_ANGLES[target];
      if (angleDistance(angle, currentAngle) <= angleDistance(angle, DIRECTION_ANGLES[nearest]) + HYSTERESIS) {
        return target;
      }
    }
    return nearest;
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(update);
  }

  function showPoster() {
    canvas.hidden = true;
    canvas.style.opacity = "";
    painted = -1;
  }

  function cancelReturn(resolveIt = true) {
    if (returnRaf) {
      cancelAnimationFrame(returnRaf);
      returnRaf = 0;
    }
    returning = false;
    const done = returnResolve;
    returnResolve = null;
    if (resolveIt && done) done();
  }

  function reset() {
    cancelReturn(true);
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    pointer = null;
    target = -1;
    if (canvas) showPoster();
  }

  function eyeCenterClient() {
    if (!poster || !poster.naturalWidth || !poster.naturalHeight) return null;
    const bounds = poster.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const fit = getComputedStyle(poster).objectFit;
    const scale = (fit === "cover" ? Math.max : Math.min)(
      bounds.width / poster.naturalWidth, bounds.height / poster.naturalHeight
    );
    const width = poster.naturalWidth * scale;
    const height = poster.naturalHeight * scale;
    return {
      x: bounds.left + bounds.width / 2 + (EYE_X - 0.5) * width,
      y: bounds.top + bounds.height / 2 + (EYE_Y - 0.5) * height,
      minDim: Math.min(width, height)
    };
  }

  function returnToCenter(durationMs = 240) {
    cancelReturn(true);
    active = false;
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!ready || !canvas || painted < 0 || reducedMotion.matches || durationMs <= 0) {
      reset();
      return Promise.resolve();
    }
    const center = eyeCenterClient();
    if (!center) {
      reset();
      return Promise.resolve();
    }
    const startAngle = DIRECTION_ANGLES[painted] * Math.PI / 180;
    const fallbackDist = Math.max(center.minDim * 0.35, 120);
    const startPoint = pointer
      ? { x: pointer.x, y: pointer.y }
      : { x: center.x + Math.cos(startAngle) * fallbackDist, y: center.y - Math.sin(startAngle) * fallbackDist };
    const totalMs = Math.max(120, durationMs);
    const fadeMs = Math.min(80, Math.round(totalMs * 0.4));
    const fadeStartMs = totalMs - fadeMs;
    const startTime = performance.now();
    returning = true;
    canvas.hidden = false;
    canvas.style.opacity = "1";

    return new Promise((resolve) => {
      returnResolve = resolve;
      const tick = (now) => {
        if (!returning) return;
        const elapsed = Math.max(0, now - startTime);
        const progress = Math.min(1, elapsed / totalMs);
        const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
        pointer = {
          x: startPoint.x + (center.x - startPoint.x) * eased,
          y: startPoint.y + (center.y - startPoint.y) * eased
        };
        const idx = poseIndexAt(pointer);
        if (idx >= 0 && idx !== painted) {
          if (!drawFrame(idx)) {
            const alt = nearestLoadedFrame(idx);
            if (alt >= 0 && alt !== painted) drawFrame(alt);
          }
        }
        if (elapsed >= fadeStartMs) {
          const fadeP = Math.min(1, (elapsed - fadeStartMs) / fadeMs);
          canvas.style.opacity = String(1 - fadeP);
        } else {
          canvas.style.opacity = "1";
        }
        if (progress < 1) {
          returnRaf = requestAnimationFrame(tick);
        } else {
          returnRaf = 0;
          returning = false;
          pointer = null;
          target = -1;
          showPoster();
          const done = returnResolve;
          returnResolve = null;
          if (done) done();
        }
      };
      returnRaf = requestAnimationFrame(tick);
    });
  }

  function fail(error) {
    if (failed) return;
    console.warn("Case gaze frames unavailable; showing the static poster.", error);
    cancelReturn(true);
    failed = true;
    ready = false;
    if (canvas) showPoster();
  }

  function resizeCanvas() {
    if (!frameWidth || !frameHeight) return;
    const bounds = screen.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const displayWidth = bounds.width || screen.clientWidth || 960;
    // 上限为原始帧宽（1280），并额外约束总像素避免超高 DPR 下纹理过大。
    const targetWidth = Math.max(480, Math.min(frameWidth, Math.round(displayWidth * dpr)));
    const targetHeight = Math.round(targetWidth * frameHeight / frameWidth);
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      if (painted >= 0) drawFrame(painted);
    }
  }

  function nearestLoadedFrame(index) {
    let best = -1;
    let bestDistance = 360;
    for (let i = 0; i < DIRECTION_COUNT; i++) {
      const image = frames[i];
      if (!image || !image.complete) continue;
      const distance = angleDistance(DIRECTION_ANGLES[index], DIRECTION_ANGLES[i]);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }

  function drawFrame(index) {
    const image = frames[index];
    if (!image || !image.complete || !context) return false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;
    painted = index;
    return true;
  }

  function update() {
    raf = 0;
    if (!ready || returning) return;
    target = active && canTrack() && pointer ? poseIndexAt(pointer) : -1;
    if (target < 0) {
      if (painted !== -1) showPoster();
      return;
    }
    if (target !== painted) {
      if (!drawFrame(target)) {
        // 目标帧尚未加载：优先补载该方向，同时回退到最近的已加载帧。
        if (!frames[target]) loadOne(target);
        const alt = nearestLoadedFrame(target);
        if (alt >= 0) drawFrame(alt);
        else showPoster();
      }
    }
  }

  function loadOne(index) {
    if (frames[index] || pending.has(index)) return Promise.resolve(frames[index]);
    pending.add(index);
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      const done = () => {
        pending.delete(index);
        // 单帧失败仅标记为 null（回退用），不再触发整体 fail()。
        frames[index] = (image.complete && image.naturalWidth) ? image : null;
        resolve(frames[index]);
      };
      image.onload = () => {
        if (typeof image.decode === "function") image.decode().then(done, done);
        else done();
      };
      image.onerror = () => done();
      image.src = frameUrl(index);
    });
  }

  function sampleKeyIndices() {
    const indices = [];
    const step = DIRECTION_COUNT / KEY_FRAME_COUNT;
    for (let k = 0; k < KEY_FRAME_COUNT; k++) {
      indices.push(Math.min(DIRECTION_COUNT - 1, Math.round(k * step)));
    }
    return indices;
  }

  function warmFrame(index) {
    const image = frames[index];
    if (image && image.complete && context) {
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
  }

  function queueRemaining() {
    const remaining = [];
    for (let i = 0; i < DIRECTION_COUNT; i++) {
      if (!frames[i]) remaining.push(i);
    }
    (async () => {
      for (let b = 0; b < remaining.length; b += BATCH_SIZE) {
        const batch = remaining.slice(b, b + BATCH_SIZE);
        await Promise.all(batch.map((i) => loadOne(i)));
        for (const i of batch) warmFrame(i);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    })();
  }

  async function prepare() {
    if (loading || ready || !canTrack()) return;
    if (!context || !poster || !canvas) {
      fail(new Error("Case gaze could not create a drawing context."));
      return;
    }
    loading = true;
    try {
      // 阶段一：稀疏关键方向帧即可进入可交互状态。
      const keyIndices = sampleKeyIndices();
      await Promise.all(keyIndices.map((i) => loadOne(i)));
      const first = keyIndices.map((i) => frames[i]).find(Boolean);
      if (!first) {
        fail(new Error("Case gaze key frames failed to load."));
        return;
      }
      frameWidth = first.naturalWidth;
      frameHeight = first.naturalHeight;
      if (!frameWidth || !frameHeight) {
        fail(new Error("Case gaze frames have no intrinsic size."));
        return;
      }
      ready = true;
      resizeCanvas();
      keyIndices.forEach(warmFrame);
      canvas.hidden = true;
      painted = -1;
      schedule();
      // 阶段二：后台小批次补齐其余帧。
      queueRemaining();
    } catch (error) {
      fail(error);
    } finally {
      loading = false;
    }
  }

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !active || returning || !canTrack() || document.hidden) return;
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  }, { passive: true });
  window.addEventListener("pointerdown", (event) => {
    if (active && event.pointerType === "touch") reset();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", reset);
  window.addEventListener("blur", reset);
  window.addEventListener("resize", () => { resizeCanvas(); schedule(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  for (const preference of [finePointer, reducedMotion]) {
    preference.addEventListener("change", () => {
      if (!canTrack()) reset();
      else if (active) void prepare();
    });
  }

  return {
    prepare,
    returnToCenter,
    isReturning() { return returning; },
    getPainted() { return painted; },
    setActive(value) {
      if (value) {
        const wasReturning = returning;
        cancelReturn(true);
        if (canvas) canvas.style.opacity = "1";
        active = true;
        void prepare();
        if (wasReturning) schedule();
      } else {
        active = false;
        reset();
      }
    }
  };
}
