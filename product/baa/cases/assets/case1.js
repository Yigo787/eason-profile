(function () {
  'use strict';
  const { fmt, trendClass, arrow, fetchJSON, setState, bindRetry, svgEl, niceMax } = window.GY;

  const app = document.getElementById('app');
  const els = {
    periodLabel: document.getElementById('periodLabel'),
    live: document.getElementById('liveRegion'),
    channelChips: document.getElementById('channelChips'),
    categorySelect: document.getElementById('categorySelect'),
    regionSelect: document.getElementById('regionSelect'),
    resetFilters: document.getElementById('resetFilters'),
    kpiGrid: document.getElementById('kpiGrid'),
    trendSvg: document.getElementById('trendSvg'),
    trendLegend: document.getElementById('trendLegend'),
    trendCaption: document.getElementById('trendCaption'),
    pointSelect: document.getElementById('pointSelect'),
    pointGrid: document.getElementById('pointGrid'),
    pointNote: document.getElementById('pointNote'),
    trendTbody: document.getElementById('trendTbody'),
    budgetBig: document.getElementById('budgetBig'),
    budgetStatus: document.getElementById('budgetStatus'),
    budgetTrack: document.getElementById('budgetTrack'),
    budgetFill: document.getElementById('budgetFill'),
    budgetActual: document.getElementById('budgetActual'),
    budgetPlan: document.getElementById('budgetPlan'),
    budgetPct: document.getElementById('budgetPct'),
    channelBars: document.getElementById('channelBars'),
    categoryBars: document.getElementById('categoryBars'),
    regionBars: document.getElementById('regionBars')
  };

  const state = {
    gran: 'month',
    channel: 'all',
    category: 'all',
    region: 'all',
    compare: 'yoy',
    selected: null
  };

  let DATA = null;
  let dims = null;
  let eventsBound = false;

  const METRICS = [
    { id: 'gmv', label: 'GMV', actual: (s) => s.gmv, budget: (s) => s.gmvBudget, format: (v) => fmt.moneyWan(v) },
    { id: 'orders', label: '订单数', actual: (s) => s.orders, budget: (s) => s.ordersBudget, format: (v) => fmt.wan(v) + '单' },
    { id: 'aov', label: '客单价', actual: (s) => s.aov, budget: (s) => s.aovBudget, format: (v) => fmt.money(v) },
    { id: 'cvr', label: '转化率', actual: (s) => s.cvr, budget: (s) => s.cvrBudget, format: (v) => fmt.pct(v, 2) },
    { id: 'visitors', label: '访客数', actual: (s) => s.visitors, budget: (s) => s.visitorsBudget, format: (v) => fmt.wan(v) }
  ];

  function getArray() {
    return state.gran === 'month' ? DATA.months : DATA.weeks;
  }

  function cellIndex(ci, ki, ri) {
    const nK = dims.categories.length;
    const nR = dims.regions.length;
    return (ci * nK + ki) * nR + ri;
  }

  function aggregate(period, f) {
    const nC = dims.channels.length;
    const nK = dims.categories.length;
    const nR = dims.regions.length;
    const sum = [0, 0, 0, 0, 0, 0];
    for (let ci = 0; ci < nC; ci++) {
      if (f.channel !== 'all' && f.channel !== dims.channels[ci].id) continue;
      for (let ki = 0; ki < nK; ki++) {
        if (f.category !== 'all' && f.category !== dims.categories[ki].id) continue;
        for (let ri = 0; ri < nR; ri++) {
          if (f.region !== 'all' && f.region !== dims.regions[ri].id) continue;
          const cell = period.cells[cellIndex(ci, ki, ri)];
          for (let t = 0; t < 6; t++) sum[t] += cell[t];
        }
      }
    }
    const gmv = sum[0], orders = sum[1], visitors = sum[2];
    const gmvBudget = sum[3], ordersBudget = sum[4], visitorsBudget = sum[5];
    return {
      gmv, orders, visitors, gmvBudget, ordersBudget, visitorsBudget,
      aov: orders ? gmv / orders : NaN,
      cvr: visitors ? orders / visitors : NaN,
      aovBudget: ordersBudget ? gmvBudget / ordersBudget : NaN,
      cvrBudget: visitorsBudget ? ordersBudget / visitorsBudget : NaN,
      budgetAttain: gmvBudget ? gmv / gmvBudget : NaN
    };
  }

  function yoyOf(arr, period) {
    const m = /^(\d{4})-(\d{2})$/.exec(period.key);
    const w = /^(\d{4})-W(\d{2})$/.exec(period.key);
    let key = null;
    if (m) key = (Number(m[1]) - 1) + '-' + m[2];
    else if (w) key = (Number(w[1]) - 1) + '-W' + w[2];
    if (!key) return null;
    return arr.find((p) => p.key === key) || null;
  }

  function filterDesc() {
    const parts = [];
    if (state.channel !== 'all') parts.push('渠道=' + dims.channels.find((c) => c.id === state.channel).name);
    if (state.category !== 'all') parts.push('品类=' + dims.categories.find((c) => c.id === state.category).name);
    if (state.region !== 'all') parts.push('区域=' + dims.regions.find((c) => c.id === state.region).name);
    return parts.length ? '（' + parts.join('，') + '）' : '（全部渠道 / 品类 / 区域）';
  }

  function div(cls, text) {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  }

  function buildChips() {
    els.channelChips.textContent = '';
    const items = [{ id: 'all', name: '全部渠道' }].concat(dims.channels);
    items.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.channel = item.id;
      b.textContent = item.name;
      b.addEventListener('click', () => {
        state.channel = item.id;
        render();
      });
      els.channelChips.appendChild(b);
    });
  }

  function fillSelect(select, items, allLabel) {
    select.textContent = '';
    const all = document.createElement('option');
    all.value = 'all';
    all.textContent = allLabel;
    select.appendChild(all);
    items.forEach((item) => {
      const o = document.createElement('option');
      o.value = item.id;
      o.textContent = item.name;
      select.appendChild(o);
    });
  }

  function renderKpis() {
    const arr = getArray();
    const latest = arr[arr.length - 1];
    const prev = arr.length > 1 ? arr[arr.length - 2] : null;
    const yoy = yoyOf(arr, latest);
    const cur = aggregate(latest, state);
    const prevS = prev ? aggregate(prev, state) : null;
    const yoyS = yoy ? aggregate(yoy, state) : null;

    els.kpiGrid.textContent = '';
    METRICS.forEach((metric) => {
      const value = metric.actual(cur);
      const prevValue = prevS ? metric.actual(prevS) : NaN;
      const yoyValue = yoyS ? metric.actual(yoyS) : NaN;
      const budget = metric.budget(cur);
      const mom = prevS && prevValue ? value / prevValue - 1 : NaN;
      const yoyRatio = yoyS && yoyValue ? value / yoyValue - 1 : NaN;
      const attain = budget ? value / budget : NaN;

      const card = document.createElement('article');
      card.className = 'kpi-card';
      card.appendChild(div('kpi-label', metric.label));
      card.appendChild(div('kpi-value', metric.format(value)));

      const trends = div('kpi-trends');
      const addRow = (label, text, cls) => {
        const row = div('row');
        row.appendChild(document.createElement('span')).textContent = label;
        const v = document.createElement('span');
        v.className = cls || '';
        v.textContent = text;
        row.appendChild(v);
        trends.appendChild(row);
      };
      addRow('环比', isFinite(mom) ? arrow(mom) + ' ' + fmt.signedPct(mom) : '—', trendClass(mom));
      addRow('同比', isFinite(yoyRatio) ? arrow(yoyRatio) + ' ' + fmt.signedPct(yoyRatio) : '—', trendClass(yoyRatio));
      addRow('预算达成', isFinite(attain) ? fmt.pct(attain) : '—', isFinite(attain) && attain >= 1 ? 'up' : 'flat');
      card.appendChild(trends);
      els.kpiGrid.appendChild(card);
    });
  }

  function axisLabel(v) {
    if (v === 0) return '0';
    const w = v / 10000;
    return (w >= 100 ? fmt.int(w) : w.toFixed(1)) + '万';
  }

  function renderTrend() {
    const arr = getArray();
    const start = Math.max(0, arr.length - 12);
    const rows = [];
    for (let i = start; i < arr.length; i++) {
      const p = arr[i];
      const prev = i > 0 ? arr[i - 1] : null;
      const yoy = yoyOf(arr, p);
      const cur = aggregate(p, state);
      const prevS = prev ? aggregate(prev, state) : null;
      const yoyS = yoy ? aggregate(yoy, state) : null;
      const compareValue = state.compare === 'yoy'
        ? (yoyS ? yoyS.gmv : null)
        : cur.gmvBudget;
      rows.push({
        period: p,
        actual: cur.gmv,
        budget: cur.gmvBudget,
        lastYear: yoyS ? yoyS.gmv : null,
        compare: compareValue,
        mom: prevS && prevS.gmv ? cur.gmv / prevS.gmv - 1 : NaN,
        yoy: yoyS && yoyS.gmv ? cur.gmv / yoyS.gmv - 1 : NaN,
        attain: cur.gmvBudget ? cur.gmv / cur.gmvBudget : NaN
      });
    }

    if (state.selected === null || state.selected < 0 || state.selected >= rows.length) {
      state.selected = rows.length - 1;
    }
    const sel = state.selected;
    const selectedRow = rows[sel];

    // Legend
    els.trendLegend.textContent = '';
    const legendItems = [
      { cls: 'legend-line', text: '实际 GMV' },
      { cls: 'legend-line dashed', text: state.compare === 'yoy' ? '去年同期 GMV' : '预算 GMV' }
    ];
    legendItems.forEach((it) => {
      const span = document.createElement('span');
      span.className = 'legend-item';
      const mark = document.createElement('span');
      mark.className = it.cls;
      mark.setAttribute('aria-hidden', 'true');
      span.appendChild(mark);
      span.appendChild(document.createTextNode(it.text));
      els.trendLegend.appendChild(span);
    });

    // Chart
    const svg = els.trendSvg;
    svg.textContent = '';
    const W = 720, H = 300, padL = 64, padR = 18, padT = 18, padB = 42;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('aria-labelledby', 'trendTitle trendDesc');

    const title = svgEl('title', { id: 'trendTitle' });
    title.textContent = 'GMV 趋势：' + rows[0].period.label + ' 至 ' + rows[rows.length - 1].period.label;
    svg.appendChild(title);
    const desc = svgEl('desc', { id: 'trendDesc' });
    desc.textContent = '近 ' + rows.length + ' 期实际 GMV 与' + (state.compare === 'yoy' ? '去年同期' : '预算') +
      '对比；最近一期 ' + selectedRow.period.label + ' 实际 ' + fmt.moneyWan(selectedRow.actual) + '。详细数值见下方数据表。';
    svg.appendChild(desc);

    const allValues = [];
    rows.forEach((r) => {
      if (isFinite(r.actual)) allValues.push(r.actual);
      if (r.compare !== null && isFinite(r.compare)) allValues.push(r.compare);
    });
    const maxVal = niceMax((allValues.length ? Math.max.apply(null, allValues) : 1) * 1.05);
    const xAt = (i) => rows.length <= 1 ? (padL + W - padR) / 2 : padL + (i * (W - padL - padR)) / (rows.length - 1);
    const yAt = (v) => H - padB - (v / maxVal) * (H - padT - padB);

    for (let t = 0; t <= 4; t++) {
      const val = (maxVal * t) / 4;
      const y = yAt(val);
      svg.appendChild(svgEl('line', { x1: padL, y1: y, x2: W - padR, y2: y, class: t === 0 ? 'axis-line' : 'grid-line' }));
      svg.appendChild(svgEl('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end' }, axisLabel(val)));
    }
    rows.forEach((r, i) => {
      if (rows.length <= 6 || i % 2 === 0 || i === rows.length - 1) {
        svg.appendChild(svgEl('text', { x: xAt(i), y: H - padB + 20, 'text-anchor': 'middle' }, r.period.label));
      }
    });

    const pathFor = (getter) => {
      let d = '';
      let pen = false;
      rows.forEach((r, i) => {
        const v = getter(r);
        if (v === null || v === undefined || !isFinite(v)) { pen = false; return; }
        d += (pen ? 'L' : 'M') + xAt(i).toFixed(1) + ' ' + yAt(v).toFixed(1);
        pen = true;
      });
      return d;
    };
    const comparePath = pathFor((r) => r.compare);
    if (comparePath) svg.appendChild(svgEl('path', { d: comparePath, class: 'series-2' }));
    svg.appendChild(svgEl('path', { d: pathFor((r) => r.actual), class: 'series-1' }));

    // Crosshair for the selected period
    svg.appendChild(svgEl('line', { x1: xAt(sel), y1: padT, x2: xAt(sel), y2: H - padB, class: 'crosshair' }));

    rows.forEach((r, i) => {
      if (r.compare !== null && isFinite(r.compare)) {
        const c = svgEl('circle', { cx: xAt(i), cy: yAt(r.compare), r: 3, class: 'dot-2' });
        c.appendChild(svgEl('title', null, r.period.label + ' ' + (state.compare === 'yoy' ? '去年同期' : '预算') + '：' + fmt.moneyWan(r.compare)));
        svg.appendChild(c);
      }
      const c = svgEl('circle', {
        cx: xAt(i), cy: yAt(r.actual), r: i === sel ? 6 : 4.5,
        class: 'dot-1 pt', 'data-index': i
      });
      c.appendChild(svgEl('title', null, r.period.label + ' 实际 GMV：' + fmt.moneyWan(r.actual)));
      c.addEventListener('click', () => {
        state.selected = i;
        render();
      });
      svg.appendChild(c);
    });

    els.trendCaption.textContent = '近 ' + rows.length + ' 期（' + rows[0].period.label + ' 至 ' +
      rows[rows.length - 1].period.label + '）实际 GMV 与' +
      (state.compare === 'yoy' ? '去年同期' : '预算') + '对比；点击圆点或下方「查看周期」查看明细，窄屏可在图内左右滑动。';

    // Period select + detail
    els.pointSelect.textContent = '';
    rows.forEach((r, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = r.period.label;
      els.pointSelect.appendChild(o);
    });
    els.pointSelect.value = String(sel);

    els.pointGrid.textContent = '';
    const addDetail = (label, text) => {
      const wrap = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = text;
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      els.pointGrid.appendChild(wrap);
    };
    addDetail('周期', selectedRow.period.label);
    addDetail('实际 GMV', fmt.moneyWan(selectedRow.actual));
    addDetail('预算 GMV', fmt.moneyWan(selectedRow.budget));
    addDetail('去年同期 GMV', selectedRow.lastYear === null ? '—' : fmt.moneyWan(selectedRow.lastYear));
    addDetail('环比', isFinite(selectedRow.mom) ? fmt.signedPct(selectedRow.mom) : '—');
    addDetail('同比', isFinite(selectedRow.yoy) ? fmt.signedPct(selectedRow.yoy) : '—');
    addDetail('预算达成', isFinite(selectedRow.attain) ? fmt.pct(selectedRow.attain) : '—');
    addDetail('对比值', selectedRow.compare === null ? '—' : fmt.moneyWan(selectedRow.compare));
    els.pointNote.textContent = '演示合成数据；点击图中圆点或切换「查看周期」可查看其他周期。';

    // Table
    els.trendTbody.textContent = '';
    rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (i === sel) tr.className = 'is-selected';
      const add = (text, cls) => {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = text;
        tr.appendChild(td);
      };
      add(r.period.label);
      add(fmt.moneyWan(r.actual), 'num');
      add(fmt.moneyWan(r.budget), 'num');
      add(r.lastYear === null ? '—' : fmt.moneyWan(r.lastYear), 'num');
      add(isFinite(r.mom) ? fmt.signedPct(r.mom) : '—', 'num');
      add(isFinite(r.yoy) ? fmt.signedPct(r.yoy) : '—', 'num');
      add(isFinite(r.attain) ? fmt.pct(r.attain) : '—', 'num');
      els.trendTbody.appendChild(tr);
    });
  }

  function renderBudget() {
    const arr = getArray();
    const latest = arr[arr.length - 1];
    const s = aggregate(latest, state);
    const pct = s.budgetAttain;
    els.budgetBig.textContent = fmt.moneyWan(s.gmv);
    els.budgetActual.textContent = fmt.moneyWan(s.gmv);
    els.budgetPlan.textContent = fmt.moneyWan(s.gmvBudget);
    els.budgetPct.textContent = isFinite(pct) ? fmt.pct(pct) : '—';
    const capped = isFinite(pct) ? Math.min(Math.max(pct, 0), 1) : 0;
    els.budgetFill.style.width = (capped * 100).toFixed(1) + '%';
    els.budgetFill.classList.toggle('over', isFinite(pct) && pct >= 1);
    els.budgetTrack.setAttribute('aria-valuenow', String(Math.round(capped * 100)));
    els.budgetTrack.setAttribute('aria-valuetext', 'GMV 预算达成率 ' + (isFinite(pct) ? fmt.pct(pct) : '—'));
    if (isFinite(pct)) {
      const diff = Math.abs(1 - pct);
      els.budgetStatus.textContent = pct >= 1
        ? '达成 ' + fmt.pct(pct) + ' · 超出预算 ' + fmt.pct(diff)
        : '达成 ' + fmt.pct(pct) + ' · 低于预算 ' + fmt.pct(diff);
      els.budgetStatus.className = 'small ' + (pct >= 1 ? 'up' : 'down');
    } else {
      els.budgetStatus.textContent = '—';
      els.budgetStatus.className = 'small';
    }
  }

  function renderDistribution() {
    const arr = getArray();
    const latest = arr[arr.length - 1];
    const groups = [
      { key: 'channel', items: dims.channels, el: els.channelBars, label: '渠道' },
      { key: 'category', items: dims.categories, el: els.categoryBars, label: '品类' },
      { key: 'region', items: dims.regions, el: els.regionBars, label: '区域' }
    ];

    groups.forEach((group) => {
      const totals = group.items.map((item) => {
        const f = { channel: state.channel, category: state.category, region: state.region };
        f[group.key] = item.id;
        return { id: item.id, name: item.name, gmv: aggregate(latest, f).gmv };
      });
      const total = totals.reduce((a, b) => a + b.gmv, 0);
      const max = Math.max.apply(null, totals.map((t) => t.gmv).concat([1]));

      group.el.textContent = '';
      totals.forEach((t) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bar-btn';
        btn.setAttribute('aria-pressed', state[group.key] === t.id ? 'true' : 'false');
        btn.setAttribute('aria-label', group.label + ' ' + t.name + '：GMV ' + fmt.moneyWan(t.gmv) + '，占比 ' + fmt.pct(total ? t.gmv / total : 0) + '，点击筛选');
        btn.addEventListener('click', () => {
          state[group.key] = state[group.key] === t.id ? 'all' : t.id;
          render();
        });

        const head = div('bar-head');
        const name = document.createElement('span');
        name.textContent = t.name;
        const val = document.createElement('span');
        val.className = 'v';
        val.textContent = fmt.moneyWan(t.gmv) + ' · ' + fmt.pct(total ? t.gmv / total : 0);
        head.appendChild(name);
        head.appendChild(val);
        btn.appendChild(head);

        const track = div('bar-track');
        const fill = div('bar-fill');
        fill.style.width = (t.gmv / max * 100).toFixed(1) + '%';
        track.appendChild(fill);
        btn.appendChild(track);
        group.el.appendChild(btn);
      });
    });
  }

  function updateControls() {
    document.querySelectorAll('[data-gran]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.gran === state.gran ? 'true' : 'false');
    });
    document.querySelectorAll('[data-compare]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.compare === state.compare ? 'true' : 'false');
    });
    els.channelChips.querySelectorAll('[data-channel]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.channel === state.channel ? 'true' : 'false');
    });
    els.categorySelect.value = state.category;
    els.regionSelect.value = state.region;
  }

  function render() {
    if (!DATA) return;
    const arr = getArray();
    const latest = arr[arr.length - 1];
    const periodText = latest.label + (latest.start ? '（' + latest.start.slice(5) + ' ~ ' + latest.end.slice(5) + '）' : '');
    els.periodLabel.textContent = periodText;
    updateControls();
    renderKpis();
    renderTrend();
    renderBudget();
    renderDistribution();

    const prev = arr.length > 1 ? arr[arr.length - 2] : null;
    const cur = aggregate(latest, state);
    const prevS = prev ? aggregate(prev, state) : null;
    const mom = prevS && prevS.gmv ? cur.gmv / prevS.gmv - 1 : NaN;
    els.live.textContent = '已更新：' + latest.label + filterDesc() + '，GMV ' + fmt.moneyWan(cur.gmv) +
      '，环比 ' + (isFinite(mom) ? fmt.signedPct(mom) : '—') +
      '，预算达成 ' + (isFinite(cur.budgetAttain) ? fmt.pct(cur.budgetAttain) : '—') + '。';
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;
    document.querySelectorAll('[data-gran]').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.gran === b.dataset.gran) return;
        state.gran = b.dataset.gran;
        state.selected = null;
        render();
      });
    });
    document.querySelectorAll('[data-compare]').forEach((b) => {
      b.addEventListener('click', () => {
        state.compare = b.dataset.compare;
        render();
      });
    });
    els.categorySelect.addEventListener('change', () => {
      state.category = els.categorySelect.value;
      render();
    });
    els.regionSelect.addEventListener('change', () => {
      state.region = els.regionSelect.value;
      render();
    });
    els.pointSelect.addEventListener('change', () => {
      state.selected = Number(els.pointSelect.value);
      render();
    });
    els.resetFilters.addEventListener('click', () => {
      state.channel = 'all';
      state.category = 'all';
      state.region = 'all';
      render();
    });
  }

  function fillResults() {
    const r = DATA.results;
    if (!r) return;
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('heroResult', '合成演示：' + fmt.int(r.reports) + ' 份月度复盘 · 采纳率 ' + fmt.pct(r.adoptionRate));
    set('resultReports', fmt.int(r.reports));
    set('resultAdoption', fmt.pct(r.adoptionRate));
    set('resultAdopted', fmt.int(r.adopted));
    set('resultTotal', fmt.int(r.reports));
  }

  async function init() {
    setState(app, 'loading');
    try {
      DATA = await fetchJSON('./data/case1-dashboard.json');
      dims = DATA.meta.dimensions;
      fillResults();
      buildChips();
      fillSelect(els.categorySelect, dims.categories, '全部品类');
      fillSelect(els.regionSelect, dims.regions, '全部区域');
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
