/* 食见 · 简易食谱工具 前端逻辑 */
(function () {
  "use strict";

  const BASIC_STAPLES = new Set([
    "盐", "糖", "白糖", "冰糖", "红糖", "食用油", "油", "花生油", "菜籽油", "橄榄油", "香油", "芝麻油",
    "生抽", "老抽", "酱油", "料酒", "黄酒", "醋", "香醋", "陈醋", "白醋", "米醋",
    "蚝油", "葱", "大葱", "小葱", "葱花", "姜", "生姜", "姜片", "蒜", "大蒜", "蒜瓣", "蒜末",
    "干辣椒", "小米辣", "小米椒", "花椒", "八角", "桂皮", "香叶", "五香粉", "十三香",
    "白胡椒粉", "黑胡椒粉", "胡椒粉", "花椒粉", "孜然粉", "味精", "鸡精", "味素",
    "淀粉", "玉米淀粉", "土豆淀粉", "红薯淀粉", "生粉",
    "水", "清水", "开水", "热水", "温水", "凉水",
  ]);

  const CAT_ICON = {};
  (window.CATEGORIES || []).forEach((c) => { CAT_ICON[c.id] = c.icon; });

  let ALL = [];
  const state = { q: "", cat: "", ings: "", strict: false };
  const matchInfo = new Map();

  const $ = (id) => document.getElementById(id);
  const grid = $("grid"), empty = $("empty"), overlay = $("overlay"), panel = $("panel");
  const fridge = $("fridge"), fridgeDoor = $("fridgeDoor"), fridgeConfirm = $("fridgeConfirm"), ingInput = $("ings");
  const nutTip = $("nutTip");

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }
  const fmt = (v) => (Math.round(Number(v) * 10) / 10).toString();

  function normIng(s) {
    s = String(s).replace(/[（(][^）)]*[）)]/g, "");
    s = s.replace(/[:：].*$/, "");
    s = s.replace(/^[\s，,、。;；:：]+|[\s，,、。;；:：]+$/g, "");
    return s.trim();
  }
  function splitIngs(text) {
    return [...new Set(String(text).split(/[,，、;；/\s]+/).map(normIng).filter(Boolean))];
  }
  function matchWord(n, u) {
    if (!n || !u) return false;
    if (n.includes(u)) return true;
    if (u.length >= 2 && n.length >= 2 && u.includes(n)) return true;
    return false;
  }
  function matchIngredients(recipe, userIngs) {
    const names = (recipe.ingredients || []).map(normIng).filter(Boolean);
    const matched = [];
    for (const u of userIngs) {
      if (names.some((n) => matchWord(n, u))) matched.push(u);
    }
    if (!matched.length) return null;
    const missing = names.filter((n) => {
      if (!n || BASIC_STAPLES.has(n)) return false;
      return !userIngs.some((u) => matchWord(n, u));
    });
    return { matched, missing };
  }

  function applyFilters() {
    let list = ALL.slice();
    const q = state.q.trim().toLowerCase();
    const ings = splitIngs(state.ings);
    matchInfo.clear();

    if (state.cat) list = list.filter((r) => r.category === state.cat);
    if (q) {
      list = list.filter((r) =>
        r.name.toLowerCase().includes(q) ||
        (r.ingredients || []).some((i) => String(i).toLowerCase().includes(q))
      );
    }
    if (ings.length) {
      const scored = [];
      for (const r of list) {
        const m = matchIngredients(r, ings);
        if (!m) continue;
        if (state.strict && m.missing.length) continue;
        matchInfo.set(r.id, m);
        scored.push(r);
      }
      scored.sort((a, b) =>
        matchInfo.get(b.id).matched.length - matchInfo.get(a.id).matched.length ||
        a.name.localeCompare(b.name, "zh")
      );
      list = scored;
    }
    return list;
  }

  function stars(d) {
    d = Math.max(1, Math.min(5, Number(d) || 1));
    return "★".repeat(d) + "☆".repeat(5 - d);
  }

  function render() {
    const list = applyFilters();
    grid.innerHTML = "";
    hideNutTip();
    if (!list.length) {
      empty.style.display = "block";
      return;
    }
    empty.style.display = "none";
    const frag = document.createDocumentFragment();
    list.forEach((r, i) => {
      const m = matchInfo.get(r.id);
      const icon = CAT_ICON[r.category] || "🍽️";
      const ingsText = (r.ingredients || []).join("、");
      const n = r.nutrition;
      const card = document.createElement("div");
      card.className = "card";
      card.style.animationDelay = Math.min(i, 14) * 16 + "ms";
      card.innerHTML = `
        <div class="icon">${icon}</div>
        <div class="name">${esc(r.name)}</div>
        <div class="meta">${esc(r.categoryName)} · ${stars(r.difficulty)}</div>
        ${m ? `<div class="meta"><span class="badge ok">有 ${m.matched.length}</span> <span class="badge no">缺 ${m.missing.length}</span></div>` : ""}
        <div class="ings">${esc(ingsText)}</div>
        ${n ? `<div class="nut-mini">🔥 ${Math.round(n.kcal)} kcal · 蛋白 ${fmt(n.protein)}g</div>` : ""}`;
      card.addEventListener("click", () => { hideNutTip(); openRecipe(r.id); });
      card.addEventListener("mouseenter", () => showNutTip(r, card));
      card.addEventListener("mouseleave", hideNutTip);
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }

  /* ---------- 营养图表 ---------- */
  const CIRC = 2 * Math.PI * 40;

  function macroKcal(n) {
    return { p: (n.protein || 0) * 4, c: (n.carb || 0) * 4, f: (n.fat || 0) * 9 };
  }

  function donutSegments(n) {
    const mk = macroKcal(n);
    const total = mk.p + mk.c + mk.f || 1;
    const segs = [
      { cls: "p", len: (mk.p / total) * CIRC },
      { cls: "c", len: (mk.c / total) * CIRC },
      { cls: "f", len: (mk.f / total) * CIRC },
    ];
    let off = 0, out = "";
    for (const s of segs) {
      out += `<circle class="dseg ${s.cls}" cx="50" cy="50" r="40" style="stroke-dasharray:0 ${CIRC.toFixed(2)};stroke-dashoffset:${(-off).toFixed(2)}" data-final="${s.len.toFixed(2)} ${(CIRC - s.len).toFixed(2)}"></circle>`;
      off += s.len;
    }
    return { circles: out, mk, total };
  }

  function donutAndLegend(n, zeroKcal) {
    const { circles, mk, total } = donutSegments(n);
    const pct = (v) => Math.round((v / total) * 100);
    const kcal = zeroKcal ? 0 : Math.round(n.kcal);
    return `
      <div class="nut-hero">
        <div class="donut-box">
          <svg class="donut" viewBox="0 0 100 100">${circles}</svg>
          <div class="donut-center"><b class="kcal-num">${kcal}</b><span>kcal</span></div>
        </div>
        <div class="nut-legend">
          <div class="lg"><i class="dot p"></i><span>蛋白质</span><b>${fmt(n.protein)}g</b><em>${pct(mk.p)}%</em></div>
          <div class="lg"><i class="dot c"></i><span>碳水</span><b>${fmt(n.carb)}g</b><em>${pct(mk.c)}%</em></div>
          <div class="lg"><i class="dot f"></i><span>脂肪</span><b>${fmt(n.fat)}g</b><em>${pct(mk.f)}%</em></div>
        </div>
      </div>
      <div class="nut-stack">
        <i class="sp p" style="width:${(mk.p / total * 100).toFixed(1)}%"></i>
        <i class="sp c" style="width:${(mk.c / total * 100).toFixed(1)}%"></i>
        <i class="sp f" style="width:${(mk.f / total * 100).toFixed(1)}%"></i>
      </div>`;
  }

  function animateDonut(root) {
    root.querySelectorAll(".dseg").forEach((el) => {
      const f = el.dataset.final;
      requestAnimationFrame(() => { el.style.strokeDasharray = f; });
    });
  }

  /* ---------- 悬停营养弹窗 ---------- */
  let numRaf = null;
  function animateNumber(el, to, dur) {
    if (!el) return;
    if (numRaf) cancelAnimationFrame(numRaf);
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(to * eased);
      if (t < 1) numRaf = requestAnimationFrame(tick);
    }
    numRaf = requestAnimationFrame(tick);
  }

  function showNutTip(r, card) {
    const n = r.nutrition;
    if (!n) {
      nutTip.innerHTML = `<div class="nut-head">${esc(r.name)}</div><div class="nut-muted">暂无营养数据</div>`;
      nutTip.classList.add("show");
      positionTip(card);
      return;
    }
    nutTip.innerHTML = `
      <div class="nut-head">${esc(r.name)}</div>
      ${donutAndLegend(n, true)}
      <div class="nut-sub">总重 <b>${fmt(n.grams)}</b>g · 每100g ≈ ${Math.round((n.kcal / Math.max(n.grams, 1)) * 100)} kcal</div>
      <div class="nut-note">按配料估算 · 仅供参考</div>`;
    nutTip.classList.add("show");
    positionTip(card);
    animateNumber(nutTip.querySelector(".kcal-num"), n.kcal, 520);
    animateDonut(nutTip);
    nutTip.querySelectorAll(".sp").forEach((el) => {
      const w = el.style.width;
      el.style.width = "0%";
      requestAnimationFrame(() => { el.style.width = w; });
    });
  }

  function positionTip(card) {
    const r = card.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const tw = nutTip.offsetWidth, th = nutTip.offsetHeight;
    const gap = 14;
    const preferLeft = (r.left + r.width / 2) < vw / 2; // 偏左的卡片 -> 弹窗放左侧
    const leftX = r.left - tw - gap;
    const rightX = r.right + gap;
    let x = preferLeft ? leftX : rightX;
    if (preferLeft && x < 8 && rightX + tw <= vw - 8) x = rightX;
    if (!preferLeft && x + tw > vw - 8 && leftX >= 8) x = leftX;
    x = Math.max(8, Math.min(x, vw - tw - 8));
    const y = Math.max(8, Math.min(r.top, vh - th - 8));
    nutTip.style.left = x + "px";
    nutTip.style.top = y + "px";
  }

  function hideNutTip() { nutTip.classList.remove("show"); }

  /* ---------- 详情弹层 ---------- */
  function openRecipe(id) {
    const r = ALL.find((x) => x.id === id);
    if (!r) return;
    const m = matchInfo.get(id);
    const icon = CAT_ICON[r.category] || "🍽️";

    const ings = (r.ingredients || []).map((i) => {
      const n = normIng(i);
      let cls = "tag";
      if (m && n) {
        const hit = m.matched.some((u) => matchWord(n, u));
        if (hit) cls += " hit";
        else if (!BASIC_STAPLES.has(n)) cls += " miss";
      }
      return `<span class="${cls}">${esc(i)}</span>`;
    }).join("");

    const portions = (r.portions || []).map((p) => `<li>${esc(p)}</li>`).join("");
    const steps = (r.steps || []).map((s) =>
      `<li><span class="n">${esc(s.step)}</span><span>${esc(s.description)}</span></li>`
    ).join("");
    const tips = (r.tips || []).map((t) => `<li>${esc(t)}</li>`).join("");

    const n = r.nutrition;
    const nutBlock = n ? `
      <div class="sec"><h3>营养估算（按配料）</h3>
        ${donutAndLegend(n, false)}
        <div class="nut-sub" style="margin-top:10px">总重 <b>${fmt(n.grams)}</b> g · 每100g ≈ ${Math.round((n.kcal / Math.max(n.grams, 1)) * 100)} kcal</div>
        <div class="nut-note">估算值，实际因用量/烹饪方式而异，仅供参考</div>
        ${n.items && n.items.length ? `<div class="nut-items">热量主要来自：${n.items.map((x) => `${esc(x.name)}(${Math.round(x.kcal)}kcal)`).join("、")}</div>` : ""}
      </div>` : "";

    panel.innerHTML = `
      <span class="close" id="closeBtn">×</span>
      <h2>${icon} ${esc(r.name)}</h2>
      <div class="meta">${esc(r.categoryName)} · 难度 ${stars(r.difficulty)}${r.source ? " · 来源 " + esc(r.source) : ""}</div>
      ${nutBlock}
      <div class="sec"><h3>所需食材</h3><div class="ings-tags">${ings}</div></div>
      ${portions ? `<div class="sec"><h3>用量参考</h3><ul class="portions">${portions}</ul></div>` : ""}
      <div class="sec"><h3>做法步骤</h3><ol class="steps">${steps}</ol></div>
      ${tips ? `<div class="sec"><h3>小贴士</h3><ul class="portions">${tips}</ul></div>` : ""}
      ${window.__STATIC__ || window.__RECIPES__ ? "" : `<div class="sec"><a class="btn ghost" href="/recipe/${esc(r.id)}">在新页打开</a></div>`}`;

    overlay.classList.add("open");
    document.getElementById("closeBtn").addEventListener("click", closeOverlay);
    animateDonut(panel);
  }

  function closeOverlay() { overlay.classList.remove("open"); }

  function randomRecipe() {
    const list = applyFilters();
    if (!list.length) return;
    const r = list[Math.floor(Math.random() * list.length)];
    openRecipe(r.id);
  }

  /* ---------- 冰箱交互 ---------- */
  function openFridge() {
    fridge.dataset.open = "true";
    setTimeout(() => ingInput.focus(), 260);
  }
  function closeFridge() { fridge.dataset.open = "false"; }
  function confirmFridge() {
    state.ings = ingInput.value;
    closeFridge();
    render();
    setTimeout(() => grid.scrollIntoView({ behavior: "smooth", block: "start" }), 160);
  }

  function bind() {
    $("search").addEventListener("input", (e) => { state.q = e.target.value; render(); });
    $("strict").addEventListener("change", (e) => { state.strict = e.target.checked; render(); });
    $("randomBtn").addEventListener("click", randomRecipe);

    fridgeDoor.addEventListener("click", openFridge);
    fridgeConfirm.addEventListener("click", confirmFridge);
    ingInput.addEventListener("keydown", (e) => { if (e.key === "Enter") confirmFridge(); });

    document.getElementById("chips").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.cat = chip.dataset.cat || "";
      render();
    });

    overlay.addEventListener("click", (e) => { if (e.target === overlay) closeOverlay(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeOverlay(); hideNutTip(); } });
    window.addEventListener("scroll", hideNutTip, true);
  }

  async function init() {
    try {
      let data;
      if (window.__RECIPES__) {
        data = window.__RECIPES__;          // 单文件版：数据内联
      } else {
        const res = await fetch(window.__STATIC__ ? "recipes.json" : "/api/recipes");
        data = await res.json();            // 静态版读 recipes.json；Flask 版读 /api/recipes
      }
      ALL = data;
      bind();
      render();
    } catch (err) {
      grid.innerHTML = `<div class="empty">加载失败：${esc(err.message)}</div>`;
    }
  }

  init();
})();
