(function () {
  'use strict';
  const { fmt, fetchJSON, setState, bindRetry, svgEl, niceMax } = window.GY;

  const app = document.getElementById('app');
  const els = {
    rRange: document.getElementById('rRange'),
    fRange: document.getElementById('fRange'),
    mRange: document.getElementById('mRange'),
    rOut: document.getElementById('rOut'),
    fOut: document.getElementById('fOut'),
    mOut: document.getElementById('mOut'),
    reset: document.getElementById('resetThresholds'),
    live: document.getElementById('liveSummary'),
    highCount: document.getElementById('highCount'),
    highShare: document.getElementById('highShare'),
    highMini: document.getElementById('highMini'),
    riskCount: document.getElementById('riskCount'),
    riskShare: document.getElementById('riskShare'),
    riskMini: document.getElementById('riskMini'),
    totalCount: document.getElementById('totalCount'),
    segmentList: document.getElementById('segmentList'),
    segmentRules: document.getElementById('segmentRules'),
    scatterSvg: document.getElementById('scatterSvg'),
    scatterLegend: document.getElementById('scatterLegend'),
    scatterTip: document.getElementById('scatterTip'),
    segmentSelect: document.getElementById('segmentSelect'),
    sampleNote: document.getElementById('sampleNote'),
    sampleTbody: document.getElementById('sampleTbody')
  };

  let DATA = null;
  let eventsBound = false;
  const state = { r: 30, f: 5, m: 1500, filter: 'all' };

  function segmentOf(c) {
    const rh = c.r <= state.r;
    const fh = c.f >= state.f;
    const mh = c.m >= state.m;
    if (rh && fh && mh) return 'vip';
    if (rh && !fh && mh) return 'dev';
    if (!rh && fh && mh) return 'keep';
    if (!rh && !fh && mh) return 'win';
    if (rh && fh && !mh) return 'gen_val';
    if (rh && !fh && !mh) return 'gen_dev';
    if (!rh && fh && !mh) return 'gen_keep';
    return 'gen_win';
  }

  function segName(id) {
    const s = DATA.meta.segments.find((x) => x.id === id);
    return s ? s.name : id;
  }

  function compute() {
    const rows = DATA.customers.map((c) => ({ c, seg: segmentOf(c) }));
    const counts = {};
    const shares = {};
    DATA.meta.segments.forEach((s) => { counts[s.id] = 0; });
    rows.forEach((r) => { counts[r.seg] += 1; });
    const total = rows.length;
    DATA.meta.segments.forEach((s) => { shares[s.id] = counts[s.id] / total; });
    const riskIds = DATA.meta.riskSegmentIds || [];
    const riskCount = riskIds.reduce((a, id) => a + (counts[id] || 0), 0);
    return { rows, counts, shares, total, riskIds, riskCount, riskShare: riskCount / total };
  }

  function avg(rows, key) {
    if (!rows.length) return NaN;
    return rows.reduce((a, r) => a + r.c[key], 0) / rows.length;
  }

  function setSliderLimits() {
    const d = DATA.meta.defaults;
    state.r = d.r;
    state.f = d.f;
    state.m = d.m;
    els.rRange.value = String(d.r);
    els.fRange.value = String(d.f);
    els.mRange.value = String(d.m);
  }

  function fillResults() {
    const r = DATA.results;
    if (!r) return;
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('heroResult', '合成演示：重要价值客群复购率 ' + fmt.pct(r.highRepeatRate) + '，提升 ' + r.upliftPp.toFixed(1) + ' 个百分点');
    set('resultHighRepeat', fmt.pct(r.highRepeatRate));
    set('resultOtherRepeat', fmt.pct(r.otherRepeatRate));
    set('resultUplift', r.upliftPp.toFixed(1) + ' 个百分点');
  }

  function render() {
    if (!DATA) return;
    els.rOut.textContent = state.r + ' 天';
    els.fOut.textContent = state.f + ' 次';
    els.mOut.textContent = fmt.money(state.m);

    const { rows, counts, shares, total, riskIds, riskCount, riskShare } = compute();
    const highCount = counts.vip || 0;
    const highShare = shares.vip || 0;
    const highRows = rows.filter((r) => r.seg === 'vip');
    const riskRows = rows.filter((r) => riskIds.includes(r.seg));

    els.highCount.textContent = fmt.int(highCount) + ' 人';
    els.highShare.textContent = '占比 ' + fmt.pct(highShare) + ' · 共 ' + total + ' 位客户';
    els.highMini.textContent = '平均 R ' + (highRows.length ? Math.round(avg(highRows, 'r')) : '—') +
      ' 天 · 平均 M ' + (highRows.length ? fmt.money(avg(highRows, 'm')) : '—');
    els.riskCount.textContent = fmt.int(riskCount) + ' 人';
    els.riskShare.textContent = '占比 ' + fmt.pct(riskShare) + ' · 共 ' + total + ' 位客户';
    els.riskMini.textContent = '平均 R ' + (riskRows.length ? Math.round(avg(riskRows, 'r')) : '—') +
      ' 天 · 平均 F ' + (riskRows.length ? avg(riskRows, 'f').toFixed(1) : '—') + ' 次';
    els.totalCount.textContent = fmt.int(total);

    els.live.textContent = '当前阈值：R ≤ ' + state.r + ' 天，F ≥ ' + state.f + ' 次，M ≥ ' + fmt.money(state.m) +
      '。共 ' + total + ' 位客户：高价值 ' + highCount + ' 人（' + fmt.pct(highShare) + '），流失风险 ' +
      riskCount + ' 人（' + fmt.pct(riskShare) + '）；其余 6 类共 ' + (total - highCount - riskCount) + ' 人，详见下方 8 类分层列表。';

    // 8 segment bars
    const maxCount = Math.max.apply(null, DATA.meta.segments.map((s) => counts[s.id]).concat([1]));
    els.segmentList.textContent = '';
    DATA.meta.segments.forEach((s) => {
      const row = document.createElement('div');
      row.className = 'seg-row';
      const name = document.createElement('span');
      name.className = 'name';
      const dot = document.createElement('span');
      dot.className = 'legend-dot seg-' + s.id;
      dot.setAttribute('aria-hidden', 'true');
      name.appendChild(dot);
      name.appendChild(document.createTextNode(s.name));
      const track = document.createElement('span');
      track.className = 'track';
      const fill = document.createElement('span');
      fill.className = 'fill seg-' + s.id;
      fill.style.display = 'block';
      fill.style.height = '100%';
      fill.style.width = (counts[s.id] / maxCount * 100).toFixed(1) + '%';
      track.appendChild(fill);
      const val = document.createElement('span');
      val.className = 'val';
      val.textContent = fmt.int(counts[s.id]) + ' 人 · ' + fmt.pct(shares[s.id]);
      row.appendChild(name);
      row.appendChild(track);
      row.appendChild(val);
      els.segmentList.appendChild(row);
    });

    renderScatter(rows, counts, shares, total, highCount, highShare, riskCount, riskShare);
    renderSample(rows);
  }

  function renderScatter(rows, counts, shares, total, highCount, highShare, riskCount, riskShare) {
    const svg = els.scatterSvg;
    svg.textContent = '';
    const W = 640, H = 340, padL = 54, padR = 14, padT = 16, padB = 44;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    const maxR = 180;
    const maxM = niceMax(Math.max.apply(null, DATA.customers.map((c) => c.m).concat([1])) * 1.05);
    const xAt = (r) => padL + (r / maxR) * (W - padL - padR);
    const yAt = (m) => H - padB - (m / maxM) * (H - padT - padB);

    const title = svgEl('title', { id: 'scatterTitle' }, 'RFM 客群散点图');
    svg.appendChild(title);
    const desc = svgEl('desc', { id: 'scatterDesc' },
      total + ' 位合成客户的 R 与 M 分布：高价值 ' + highCount + ' 人（' + fmt.pct(highShare) + '），流失风险 ' +
      riskCount + ' 人（' + fmt.pct(riskShare) + '）；8 类分层明细见下方列表与样本表。');
    svg.appendChild(desc);

    for (let t = 0; t <= 4; t++) {
      const v = (maxM * t) / 4;
      const y = yAt(v);
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, class: t === 0 ? 'axis-line' : 'grid-line' }));
      svg.appendChild(svgEl('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end' }, v === 0 ? '0' : fmt.int(v)));
    }
    for (let t = 0; t <= 4; t++) {
      const v = (maxR * t) / 4;
      const x = xAt(v);
      svg.appendChild(svgEl('line', { x1: x, y1: padT, x2: x, y2: H - padB, class: 'grid-line' }));
      svg.appendChild(svgEl('text', { x: x, y: H - padB + 20, 'text-anchor': 'middle' }, String(v)));
    }
    svg.appendChild(svgEl('text', { x: W - padR, y: H - 8, 'text-anchor': 'end' }, 'R（天）'));
    svg.appendChild(svgEl('text', { x: 4, y: padT + 2 }, 'M（元）'));

    const xT = xAt(state.r);
    const yT = yAt(state.m);
    svg.appendChild(svgEl('line', { x1: xT, y1: padT, x2: xT, y2: H - padB, class: 'threshold-line' }));
    svg.appendChild(svgEl('line', { x1: padL, y1: yT, x2: W - padR, y2: yT, class: 'threshold-line' }));
    const rLabel = svgEl('text', { x: Math.min(xT + 4, W - 60), y: padT + 12 }, 'R 阈值');
    rLabel.style.fill = 'var(--accent)';
    svg.appendChild(rLabel);
    const mLabel = svgEl('text', { x: padL + 4, y: Math.max(yT - 4, padT + 12) }, 'M 阈值');
    mLabel.style.fill = 'var(--accent)';
    svg.appendChild(mLabel);

    const segNames = {};
    DATA.meta.segments.forEach((s) => { segNames[s.id] = s.name; });
    rows.forEach((r) => {
      const c = r.c;
      const dot = svgEl('circle', {
        cx: xAt(c.r), cy: yAt(c.m), r: 3.2,
        class: 'scatter-dot seg-' + r.seg
      });
      dot.appendChild(svgEl('title', null, c.id + ' · R ' + c.r + ' 天 · F ' + c.f + ' 次 · M ' + fmt.money(c.m) + ' · ' + segNames[r.seg]));
      dot.addEventListener('click', () => {
        els.scatterTip.textContent = c.id + ' · R ' + c.r + ' 天 · F ' + c.f + ' 次 · M ' + fmt.money(c.m) + ' · ' + segNames[r.seg] + '（合成样本）';
      });
      svg.appendChild(dot);
    });

    els.scatterLegend.textContent = '';
    DATA.meta.segments.forEach((s) => {
      const item = document.createElement('span');
      item.className = 'legend-item';
      const dot = document.createElement('span');
      dot.className = 'legend-dot seg-' + s.id;
      dot.setAttribute('aria-hidden', 'true');
      item.appendChild(dot);
      item.appendChild(document.createTextNode(s.name + ' ' + counts[s.id] + ' 人（' + fmt.pct(shares[s.id]) + '）'));
      els.scatterLegend.appendChild(item);
    });
  }

  function renderSample(rows) {
    const filtered = state.filter === 'all' ? rows : rows.filter((r) => r.seg === state.filter);
    els.sampleNote.textContent = '共 ' + filtered.length + ' 位，显示前 ' + Math.min(12, filtered.length) + ' 位';
    els.sampleTbody.textContent = '';
    if (!filtered.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = '当前阈值下该分层暂无客户。';
      tr.appendChild(td);
      els.sampleTbody.appendChild(tr);
      return;
    }
    filtered.slice(0, 12).forEach((r) => {
      const tr = document.createElement('tr');
      const add = (text, cls) => {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = text;
        tr.appendChild(td);
      };
      add(r.c.id);
      add(String(r.c.r), 'num');
      add(String(r.c.f), 'num');
      add(fmt.money(r.c.m), 'num');
      add(r.c.repeat ? '是' : '否');
      add(segName(r.seg));
      els.sampleTbody.appendChild(tr);
    });
  }

  function fillRules() {
    els.segmentRules.textContent = '';
    DATA.meta.segments.forEach((s) => {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.style.color = 'var(--text)';
      strong.textContent = s.name;
      li.appendChild(strong);
      li.appendChild(document.createTextNode('：' + s.rule));
      els.segmentRules.appendChild(li);
    });
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;
    els.rRange.addEventListener('input', () => { state.r = Number(els.rRange.value); render(); });
    els.fRange.addEventListener('input', () => { state.f = Number(els.fRange.value); render(); });
    els.mRange.addEventListener('input', () => { state.m = Number(els.mRange.value); render(); });
    els.reset.addEventListener('click', () => {
      setSliderLimits();
      render();
    });
    els.segmentSelect.addEventListener('change', () => {
      state.filter = els.segmentSelect.value;
      render();
    });
  }

  async function init() {
    setState(app, 'loading');
    try {
      DATA = await fetchJSON('./data/case3-rfm.json');
      setSliderLimits();
      fillResults();
      fillRules();
      els.segmentSelect.textContent = '';
      const all = document.createElement('option');
      all.value = 'all';
      all.textContent = '全部分层';
      els.segmentSelect.appendChild(all);
      DATA.meta.segments.forEach((s) => {
        const o = document.createElement('option');
        o.value = s.id;
        o.textContent = s.name;
        els.segmentSelect.appendChild(o);
      });
      state.filter = 'all';
      els.segmentSelect.value = 'all';
      bindEvents();
      setState(app, 'content');
      render();
    } catch (err) {
      console.error(err);
      setState(app, 'error');
    }
  }

  bindRetry(app, init);
  init();
})();
