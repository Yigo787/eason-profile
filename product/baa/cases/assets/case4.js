(function () {
  'use strict';
  const { fmt, fetchJSON, setState, bindRetry, svgEl, niceMax } = window.GY;

  const app = document.getElementById('app');
  const els = {
    recoveryNote: document.getElementById('recoveryNote'),
    timeline: document.getElementById('timeline'),
    tlDetail: document.getElementById('tlDetail'),
    tree: document.getElementById('tree'),
    treeDetail: document.getElementById('treeDetail'),
    highlightPath: document.getElementById('highlightPath'),
    expandAll: document.getElementById('expandAll'),
    collapseAll: document.getElementById('collapseAll'),
    hourlySvg: document.getElementById('hourlySvg'),
    hourlyCaption: document.getElementById('hourlyCaption'),
    hourSelect: document.getElementById('hourSelect'),
    hourGrid: document.getElementById('hourGrid'),
    hourNote: document.getElementById('hourNote'),
    hourlyTbody: document.getElementById('hourlyTbody')
  };

  let DATA = null;
  let eventsBound = false;
  const state = { step: 0, expanded: new Set(), highlight: true, selectedNode: null, hour: 9 };

  function findNode(node, id) {
    if (node.id === id) return node;
    for (const ch of node.children || []) {
      const found = findNode(ch, id);
      if (found) return found;
    }
    return null;
  }

  function collectIds(node, predicate, out) {
    if (predicate(node)) out.push(node.id);
    (node.children || []).forEach((ch) => collectIds(ch, predicate, out));
  }

  function initExpanded() {
    state.expanded = new Set();
    const ids = [];
    collectIds(DATA.tree, (n) => n.path && n.children && n.children.length, ids);
    ids.forEach((id) => state.expanded.add(id));
  }

  function renderTimeline() {
    els.timeline.textContent = '';
    DATA.timeline.forEach((step, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tl-btn';
      b.setAttribute('aria-pressed', i === state.step ? 'true' : 'false');
      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = step.time;
      const title = document.createElement('span');
      title.className = 'step';
      title.textContent = step.title;
      b.appendChild(time);
      b.appendChild(title);
      b.addEventListener('click', () => {
        state.step = i;
        state.hour = parseInt(step.time.slice(0, 2), 10);
        renderTimeline();
        renderHourly();
      });
      els.timeline.appendChild(b);
    });
    const step = DATA.timeline[state.step];
    els.tlDetail.textContent = '';
    const h4 = document.createElement('h4');
    h4.textContent = step.time + ' · ' + step.title;
    const p = document.createElement('p');
    p.textContent = step.detail;
    els.tlDetail.appendChild(h4);
    els.tlDetail.appendChild(p);
  }

  function renderTree() {
    els.tree.textContent = '';
    const rootUl = document.createElement('ul');
    rootUl.appendChild(buildNode(DATA.tree));
    els.tree.appendChild(rootUl);
    els.highlightPath.textContent = state.highlight ? '取消路径高亮' : '高亮根因路径';

    if (state.selectedNode) {
      const n = findNode(DATA.tree, state.selectedNode);
      els.treeDetail.textContent = n ? '已选：' + n.label + (n.note ? ' — ' + n.note : '') : '';
    } else {
      els.treeDetail.textContent = '点击可展开节点查看下级分支，点击叶子节点查看说明。';
    }
  }

  function buildNode(node) {
    const li = document.createElement('li');
    const hasChildren = !!(node.children && node.children.length);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tree-node' + (hasChildren ? '' : ' is-leaf') + (state.highlight && node.path ? ' is-path' : '');
    if (hasChildren) {
      btn.setAttribute('aria-expanded', state.expanded.has(node.id) ? 'true' : 'false');
    } else {
      btn.setAttribute('aria-pressed', state.selectedNode === node.id ? 'true' : 'false');
    }

    if (hasChildren) {
      const chev = svgEl('svg', { class: 'chev', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'aria-hidden': 'true' });
      chev.appendChild(svgEl('path', { d: 'M9 6l6 6-6 6' }));
      btn.appendChild(chev);
    }

    const body = document.createElement('span');
    const label = document.createElement('span');
    label.className = 'node-label';
    label.textContent = node.label;
    body.appendChild(label);
    if (node.note) {
      const note = document.createElement('span');
      note.className = 'node-note';
      note.textContent = node.note;
      body.appendChild(note);
    }
    btn.appendChild(body);

    btn.addEventListener('click', () => {
      if (hasChildren) {
        if (state.expanded.has(node.id)) state.expanded.delete(node.id);
        else state.expanded.add(node.id);
        renderTree();
      } else {
        state.selectedNode = node.id;
        renderTree();
      }
    });
    li.appendChild(btn);

    if (hasChildren) {
      const ul = document.createElement('ul');
      ul.className = 'tree-children';
      ul.hidden = !state.expanded.has(node.id);
      node.children.forEach((ch) => ul.appendChild(buildNode(ch)));
      li.appendChild(ul);
    }
    return li;
  }

  function axisLabel(v) {
    if (v === 0) return '0';
    const w = v / 10000;
    return (w >= 100 ? fmt.int(w) : w.toFixed(1)) + '万';
  }

  function renderHourly() {
    const hours = DATA.hours;
    const svg = els.hourlySvg;
    svg.textContent = '';
    const W = 720, H = 300, padL = 64, padR = 18, padT = 18, padB = 42;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    const maxVal = niceMax(Math.max.apply(null, hours.flatMap((h) => [h.expected, h.observed])) * 1.05);
    const xAt = (i) => padL + (i * (W - padL - padR)) / (hours.length - 1);
    const yAt = (v) => H - padB - (v / maxVal) * (H - padT - padB);

    const title = svgEl('title', { id: 'hourlyTitle' }, '当日 GMV 预期与实际（合成）');
    svg.appendChild(title);
    const detection = hours[14];
    const final = hours[hours.length - 1];
    const desc = svgEl('desc', { id: 'hourlyDesc' },
      '00:00 至 14:00 实际 GMV 约为预期的 ' + fmt.pct(DATA.meta.missingFactor) + '，14:00 累计同比 ' +
      detection.cumYoyPct.toFixed(1) + '%；15:00 回补后恢复，当日结束累计同比 ' +
      final.cumYoyPct.toFixed(1) + '%。详细数值见下方数据表。');
    svg.appendChild(desc);

    for (let t = 0; t <= 4; t++) {
      const val = (maxVal * t) / 4;
      const y = yAt(val);
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, class: t === 0 ? 'axis-line' : 'grid-line' }));
      svg.appendChild(svgEl('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end' }, axisLabel(val)));
    }
    hours.forEach((h, i) => {
      if (i % 3 === 0 || i === hours.length - 1) {
        svg.appendChild(svgEl('text', { x: xAt(i), y: H - padB + 20, 'text-anchor': 'middle' }, h.hour));
      }
    });

    const pathFor = (getter) => {
      let d = '';
      hours.forEach((h, i) => {
        d += (i === 0 ? 'M' : 'L') + xAt(i).toFixed(1) + ' ' + yAt(getter(h)).toFixed(1);
      });
      return d;
    };
    svg.appendChild(svgEl('path', { d: pathFor((h) => h.expected), class: 'series-2' }));
    svg.appendChild(svgEl('path', { d: pathFor((h) => h.observed), class: 'series-1' }));

    const sel = state.hour;
    svg.appendChild(svgEl('line', { x1: xAt(sel), y1: padT, x2: xAt(sel), y2: H - padB, class: 'crosshair' }));

    hours.forEach((h, i) => {
      const c = svgEl('circle', {
        cx: xAt(i), cy: yAt(h.observed), r: i === sel ? 6 : 4,
        class: 'dot-1 pt', 'data-index': i
      });
      c.appendChild(svgEl('title', null, h.hour + ' 实际 GMV：' + fmt.moneyWan(h.observed) + '；预期：' + fmt.moneyWan(h.expected)));
      c.addEventListener('click', () => {
        state.hour = i;
        renderHourly();
      });
      svg.appendChild(c);
    });

    els.hourlyCaption.textContent = '00:00–14:00 实际低于预期；15:00 回补后累计恢复。点击圆点或切换「查看时点」查看明细；窄屏可在图内左右滑动。';

    els.recoveryNote.textContent = '演示数据：发现时点（14:00）累计同比 ' + detection.cumYoyPct.toFixed(1) +
      '%；15:00 回补后恢复，当日结束累计同比 ' + final.cumYoyPct.toFixed(1) + '%。';

    els.hourSelect.textContent = '';
    hours.forEach((h, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = h.hour;
      els.hourSelect.appendChild(o);
    });
    els.hourSelect.value = String(sel);

    const h = hours[sel];
    els.hourGrid.textContent = '';
    const addDetail = (label, text) => {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = text;
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      els.hourGrid.appendChild(wrap);
    };
    addDetail('时点', h.hour);
    addDetail('预期 GMV', fmt.moneyWan(h.expected));
    addDetail('实际 GMV', fmt.moneyWan(h.observed));
    addDetail('数据完整度', fmt.pct(h.observed / h.expected));
    addDetail('累计同比', (h.cumYoyPct >= 0 ? '+' : '') + h.cumYoyPct.toFixed(1) + '%');
    addDetail('累计实际 GMV', fmt.moneyWan(h.cumObserved));
    els.hourNote.textContent = '演示合成数据；' + detection.hour + ' 累计同比 ' + detection.cumYoyPct.toFixed(1) +
      '%，15:00 回补后恢复。时点明细与时间线联动。';

    els.hourlyTbody.textContent = '';
    hours.forEach((row, i) => {
      const tr = document.createElement('tr');
      if (i === sel) tr.className = 'is-selected';
      const add = (text, cls) => {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = text;
        tr.appendChild(td);
      };
      add(row.hour);
      add(fmt.moneyWan(row.expected), 'num');
      add(fmt.moneyWan(row.observed), 'num');
      add(fmt.pct(row.observed / row.expected), 'num');
      add((row.cumYoyPct >= 0 ? '+' : '') + row.cumYoyPct.toFixed(1) + '%', 'num');
      els.hourlyTbody.appendChild(tr);
    });
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;
    els.highlightPath.addEventListener('click', () => {
      state.highlight = !state.highlight;
      if (state.highlight) {
        const ids = [];
        collectIds(DATA.tree, (n) => n.path && n.children && n.children.length, ids);
        ids.forEach((id) => state.expanded.add(id));
      }
      renderTree();
    });
    els.expandAll.addEventListener('click', () => {
      const ids = [];
      collectIds(DATA.tree, (n) => !!(n.children && n.children.length), ids);
      ids.forEach((id) => state.expanded.add(id));
      renderTree();
    });
    els.collapseAll.addEventListener('click', () => {
      state.expanded = new Set();
      renderTree();
    });
    els.hourSelect.addEventListener('change', () => {
      state.hour = Number(els.hourSelect.value);
      renderHourly();
    });
  }

  function fillResults() {
    const m = DATA.meta;
    const r = DATA.results || {};
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    const signed = (v) => (Number(v) >= 0 ? '+' : '') + Number(v).toFixed(1) + '%';
    set('rcaHeadline', signed(m.headlineYoyPct));
    set('rcaResultYoy', signed(m.headlineYoyPct));
    set('rcaResultCompleteness', fmt.pct(m.missingFactor));
    set('rcaFinalYoy', signed(r.finalCumYoyPct));
  }

  async function init() {
    setState(app, 'loading');
    try {
      DATA = await fetchJSON('./data/case4-rca.json');
      fillResults();
      state.step = 0;
      state.hour = parseInt(DATA.timeline[0].time.slice(0, 2), 10);
      state.selectedNode = null;
      state.highlight = true;
      initExpanded();
      bindEvents();
      setState(app, 'content');
      renderTimeline();
      renderTree();
      renderHourly();
    } catch (err) {
      console.error(err);
      setState(app, 'error');
    }
  }

  bindRetry(app, init);
  init();
})();
