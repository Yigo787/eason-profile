(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChartAtelier = root.ChartAtelier || {};
    root.ChartAtelier.pivot = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AGG_LIST = [
    { key: 'SUM', label: '求和 (SUM)', short: '求和' },
    { key: 'AVG', label: '平均 (AVG)', short: '均值' },
    { key: 'COUNT', label: '计数 (COUNT)', short: '计数' },
    { key: 'DISTINCT', label: '去重计数 (DISTINCT)', short: '去重' },
    { key: 'MAX', label: '最大值 (MAX)', short: '最大' },
    { key: 'MIN', label: '最小值 (MIN)', short: '最小' },
    { key: 'SHARE', label: '占比 % (SHARE)', short: '占比%' }
  ];

  const STAGE_ORDER = ['曝光', '展现', '浏览', '点击', '访问', '加购', '收藏', '下单', '支付', '成交', '复购'];
  const QUARTER_ORDER = { Q1: 1, Q2: 2, Q3: 3, Q4: 4, 第一季度: 1, 第二季度: 2, 第三季度: 3, 第四季度: 4 };
  const WAVE_ORDER = { 预热期: 1, 蓄水期: 2, 抢先购: 3, 开门红: 4, 爆发期: 5, 狂欢日: 6, 返场期: 7 };

  const CHART_SLOT_SPECS = {
    line: {
      label: '流光面积折线图',
      slots: [
        { key: 'x', label: '横轴 / 时间', accept: ['time', 'dimension'], required: true },
        { key: 'y', label: '数值指标', accept: ['metric', 'dimension'], required: true },
        { key: 'series', label: '分组系列', accept: ['dimension', 'time'], required: false },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    bar: {
      label: '圆角渐变柱状图',
      slots: [
        { key: 'x', label: '分类维度', accept: ['dimension', 'time'], required: true },
        { key: 'y', label: '数值指标', accept: ['metric', 'dimension'], required: true },
        { key: 'series', label: '分组 / 堆叠系列', accept: ['dimension', 'time'], required: false },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    race: {
      label: '动态排序条形图',
      slots: [
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: true },
        { key: 'x', label: '排行对象', accept: ['dimension'], required: true },
        { key: 'y', label: '排行指标', accept: ['metric', 'dimension'], required: true }
      ]
    },
    sankey: {
      label: '桑基流向图',
      slots: [
        { key: 'source', label: '源维度', accept: ['dimension', 'time'], required: true },
        { key: 'target', label: '目标维度', accept: ['dimension', 'time'], required: true },
        { key: 'y', label: '流量指标', accept: ['metric', 'dimension'], required: true },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    treemap: {
      label: '矩形树图',
      slots: [
        { key: 'x', label: '一级层级', accept: ['dimension', 'time'], required: true },
        { key: 'series', label: '二级层级', accept: ['dimension', 'time'], required: false },
        { key: 'y', label: '面积指标', accept: ['metric', 'dimension'], required: true },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    heatmap: {
      label: '双维热力矩阵',
      slots: [
        { key: 'x', label: '横向维度', accept: ['dimension', 'time'], required: true },
        { key: 'series', label: '纵向维度', accept: ['dimension', 'time'], required: true },
        { key: 'y', label: '色阶指标', accept: ['metric', 'dimension'], required: true },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    funnel: {
      label: '转化漏斗图',
      slots: [
        { key: 'x', label: '阶段维度', accept: ['dimension', 'time'], required: true },
        { key: 'y', label: '转化指标', accept: ['metric', 'dimension'], required: true },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    radar: {
      label: '多维雷达对比图',
      slots: [
        { key: 'series', label: '对比对象', accept: ['dimension', 'time'], required: true },
        { key: 'x', label: '评估维度（可选）', accept: ['dimension', 'time'], required: false },
        { key: 'y', label: '核心指标（主）', accept: ['metric', 'dimension'], required: true },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    },
    scatter: {
      label: '多维气泡散点图',
      slots: [
        { key: 'xMetric', label: 'X 轴数值', accept: ['metric'], required: true },
        { key: 'y', label: 'Y 轴数值', accept: ['metric'], required: true },
        { key: 'size', label: '气泡大小', accept: ['metric'], required: false },
        { key: 'series', label: '分组着色', accept: ['dimension', 'time'], required: false },
        { key: 'time', label: '时间轴 / 播放帧', accept: ['time', 'dimension'], required: false }
      ]
    }
  };

  function toNumber(val) {
    if (val === null || val === undefined) return NaN;
    if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
    const s = String(val).trim();
    if (!s || s === '-' || s === '--' || s === 'N/A' || s === 'null') return NaN;
    const cleaned = s
      .replace(/[,，\s]/g, '')
      .replace(/^[¥$€£￥]/, '')
      .replace(/%$/, '')
      .replace(/[万元亿件单人]+$/, '');
    if (!cleaned || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function safeFinite(num, fallback) {
    return Number.isFinite(num) ? num : (fallback === undefined ? 0 : fallback);
  }

  function roundSmart(num) {
    const n = safeFinite(num, 0);
    return Math.round(n * 100) / 100;
  }

  function safeLabel(val) {
    if (val === null || val === undefined) return '(空)';
    const s = String(val).trim();
    return s === '' ? '(空)' : s;
  }

  function aggregateValues(rawValues, aggType) {
    const agg = String(aggType || 'SUM').toUpperCase();
    const list = rawValues || [];

    if (agg === 'COUNT') {
      return list.length;
    }
    if (agg === 'DISTINCT') {
      const set = new Set();
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (v !== null && v !== undefined && String(v).trim() !== '') {
          set.add(String(v).trim());
        }
      }
      return set.size;
    }

    const nums = [];
    for (let i = 0; i < list.length; i++) {
      const n = toNumber(list[i]);
      if (Number.isFinite(n)) nums.push(n);
    }
    if (!nums.length) return 0;

    if (agg === 'SUM' || agg === 'SHARE') {
      let s = 0;
      for (let i = 0; i < nums.length; i++) s += nums[i];
      return roundSmart(s);
    }
    if (agg === 'AVG') {
      let s = 0;
      for (let i = 0; i < nums.length; i++) s += nums[i];
      return roundSmart(s / nums.length);
    }
    if (agg === 'MAX') {
      let m = nums[0];
      for (let i = 1; i < nums.length; i++) if (nums[i] > m) m = nums[i];
      return roundSmart(m);
    }
    if (agg === 'MIN') {
      let m = nums[0];
      for (let i = 1; i < nums.length; i++) if (nums[i] < m) m = nums[i];
      return roundSmart(m);
    }

    let total = 0;
    for (let i = 0; i < nums.length; i++) total += nums[i];
    return roundSmart(total);
  }

  function applyFilters(rows, filters) {
    const src = rows || [];
    if (!filters || typeof filters !== 'object') return src;
    const activeEntries = Object.entries(filters).filter(([, allowed]) => Array.isArray(allowed) && allowed.length > 0);
    if (!activeEntries.length) return src;
    const sets = activeEntries.map(([field, allowed]) => [field, new Set(allowed.map((v) => safeLabel(v)))]);
    return src.filter((row) => {
      for (let i = 0; i < sets.length; i++) {
        const [field, allowedSet] = sets[i];
        if (!allowedSet.has(safeLabel(row[field]))) return false;
      }
      return true;
    });
  }

  function compareSmartLabel(a, b) {
    const sa = String(a);
    const sb = String(b);
    const idxA = STAGE_ORDER.indexOf(sa);
    const idxB = STAGE_ORDER.indexOf(sb);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;

    const wa = WAVE_ORDER[sa];
    const wb = WAVE_ORDER[sb];
    if (wa && wb) return wa - wb;

    const qa = QUARTER_ORDER[sa.toUpperCase()] || QUARTER_ORDER[sa];
    const qb = QUARTER_ORDER[sb.toUpperCase()] || QUARTER_ORDER[sb];
    if (qa && qb) return qa - qb;

    const ma = sa.match(/^(\d{1,2})月$/);
    const mb = sb.match(/^(\d{1,2})月$/);
    if (ma && mb) return Number(ma[1]) - Number(mb[1]);

    return sa.localeCompare(sb, 'zh-CN', { numeric: true });
  }

  function isStageLikeList(labels) {
    if (!labels || !labels.length) return false;
    let hit = 0;
    for (let i = 0; i < labels.length; i++) {
      if (STAGE_ORDER.indexOf(String(labels[i])) !== -1) hit++;
    }
    return hit >= Math.min(2, labels.length);
  }

  function isTimeOrderedList(labels) {
    if (!labels || !labels.length) return false;
    let hit = 0;
    for (let i = 0; i < labels.length; i++) {
      const s = String(labels[i]).trim();
      if (/^\d{4}[-/年]\d{1,2}/.test(s) || /^[Qq][1-4]$/.test(s) || /^(\d{1,2})月$/.test(s) || QUARTER_ORDER[s] || WAVE_ORDER[s]) {
        hit++;
      }
    }
    return hit >= Math.ceil(labels.length * 0.6);
  }

  function normalizeShares(values) {
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      const v = safeFinite(values[i], 0);
      if (v > 0) sum += v;
    }
    if (sum <= 0) return values.map(() => 0);
    return values.map((v) => roundSmart((Math.max(0, safeFinite(v, 0)) / sum) * 100));
  }

  function sortItems(items, sortMode, getValue, getLabel) {
    const arr = items.slice();
    const mode = sortMode || 'auto';
    if (mode === 'desc') {
      arr.sort((a, b) => getValue(b) - getValue(a));
    } else if (mode === 'asc') {
      arr.sort((a, b) => getValue(a) - getValue(b));
    } else if (mode === 'label_asc') {
      arr.sort((a, b) => compareSmartLabel(getLabel(a), getLabel(b)));
    } else if (mode === 'label_desc') {
      arr.sort((a, b) => compareSmartLabel(getLabel(b), getLabel(a)));
    } else {
      const labels = arr.map(getLabel);
      if (isTimeOrderedList(labels) || isStageLikeList(labels)) {
        arr.sort((a, b) => compareSmartLabel(getLabel(a), getLabel(b)));
      } else {
        arr.sort((a, b) => getValue(b) - getValue(a));
      }
    }
    return arr;
  }

  function applyTopN(items, topN) {
    const n = Number(topN);
    if (!Number.isFinite(n) || n <= 0 || n >= items.length) return items;
    return items.slice(0, Math.floor(n));
  }

  function getMetricNames(fields) {
    return (fields || []).filter((f) => f.type === 'metric').map((f) => f.name);
  }
  function getTimeNames(fields) {
    return (fields || []).filter((f) => f.type === 'time').map((f) => f.name);
  }
  function getDimNames(fields) {
    return (fields || []).filter((f) => f.type === 'dimension').map((f) => f.name);
  }
  function countDistinctValues(rows, fieldName) {
    if (!fieldName || !rows || !rows.length) return 0;
    const set = new Set();
    for (let i = 0; i < rows.length; i++) {
      set.add(safeLabel(rows[i][fieldName]));
    }
    return set.size;
  }

  function pickAutoTimelineField(fields, rows) {
    const fieldList = fields || [];
    const dataRows = rows || [];
    const times = fieldList.filter((f) => f.type === 'time').map((f) => f.name);
    for (let i = 0; i < times.length; i++) {
      if (countDistinctValues(dataRows, times[i]) >= 2) return times[i];
    }
    const orderedPattern = /月|季|周|日|波段|年|date|month|quarter|week|day|year|period|wave/i;
    const dims = fieldList.filter((f) => f.type === 'dimension').map((f) => f.name);
    for (let i = 0; i < dims.length; i++) {
      if (orderedPattern.test(dims[i]) && countDistinctValues(dataRows, dims[i]) >= 2) {
        return dims[i];
      }
    }
    return '';
  }

  function getTimelineFrames(rows, timeField) {
    const src = rows || [];
    if (!timeField || !src.length) {
      return { timeField: timeField || '', keys: [], frames: [] };
    }
    const byKey = new Map();
    for (let i = 0; i < src.length; i++) {
      const row = src[i];
      const key = safeLabel(row[timeField]);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(row);
    }
    const keys = Array.from(byKey.keys()).sort(compareSmartLabel);
    const frames = keys.map((key) => ({ key: key, rows: byKey.get(key) }));
    return { timeField: timeField, keys: keys, frames: frames };
  }

  function pickFirst(pool, excludeList) {
    const ex = new Set((excludeList || []).filter(Boolean));
    for (let i = 0; i < pool.length; i++) {
      if (!ex.has(pool[i])) return pool[i];
    }
    return pool[0] || '';
  }

  function smartMapForChart(chartType, currentMapping, fields) {
    const fieldList = fields || [];
    const valid = new Set(fieldList.map((f) => f.name));
    const keep = (name) => (name && valid.has(name) ? name : '');

    const metrics = getMetricNames(fieldList);
    const times = getTimeNames(fieldList);
    const dims = getDimNames(fieldList);
    const allCats = dims.concat(times);
    const allFields = fieldList.map((f) => f.name);
    const fallbackMetric = metrics[0] || allFields[allFields.length - 1] || '';

    const cur = currentMapping || {};
    const m = {
      x: keep(cur.x),
      y: keep(cur.y),
      series: keep(cur.series),
      time: keep(cur.time),
      source: keep(cur.source),
      target: keep(cur.target),
      xMetric: keep(cur.xMetric),
      size: keep(cur.size),
      agg: cur.agg || 'SUM',
      sort: cur.sort || 'auto',
      topN: cur.topN !== undefined ? Number(cur.topN) : 0,
      barMode: cur.barMode || 'group'
    };

    if (!m.y || (metrics.length && !metrics.includes(m.y) && m.agg !== 'COUNT' && m.agg !== 'DISTINCT')) {
      m.y = fallbackMetric;
    }

    if (chartType === 'line') {
      if (!m.x) m.x = times[0] || dims[0] || allFields[0] || '';
      if (times.length && !times.includes(m.x) && (!cur.x || !valid.has(cur.x))) m.x = times[0];
      if (!m.series && dims.length > 0) m.series = pickFirst(dims, [m.x]);
      if (m.series === m.x) m.series = '';
    } else if (chartType === 'bar') {
      if (!m.x) m.x = dims[0] || times[0] || allFields[0] || '';
      if (!m.series) {
        const alt = pickFirst(allCats, [m.x]);
        if (alt && alt !== m.x) m.series = alt;
      }
      if (m.series === m.x) m.series = '';
    } else if (chartType === 'race') {
      if (!m.time) m.time = times[0] || dims[dims.length - 1] || allFields[0] || '';
      if (!m.x || m.x === m.time) m.x = pickFirst(dims.length ? dims : allCats, [m.time]) || allFields[0] || '';
      m.series = '';
    } else if (chartType === 'sankey') {
      if (!m.source) m.source = dims[0] || times[0] || allFields[0] || '';
      if (!m.target || m.target === m.source) {
        m.target = pickFirst(allCats, [m.source]) || allFields[1] || m.source;
      }
    } else if (chartType === 'treemap') {
      if (!m.x) m.x = dims[0] || times[0] || allFields[0] || '';
      if (!m.series || m.series === m.x) {
        const second = pickFirst(dims.length > 1 ? dims : allCats, [m.x]);
        m.series = second && second !== m.x ? second : '';
      }
    } else if (chartType === 'heatmap') {
      if (!m.x) m.x = dims[0] || times[0] || allFields[0] || '';
      if (!m.series || m.series === m.x) {
        m.series = pickFirst(allCats, [m.x]) || m.x;
      }
    } else if (chartType === 'funnel') {
      const stageField = dims.find((d) => /阶段|漏斗|环节|步骤|stage|step/.test(d.toLowerCase()));
      if (!m.x) m.x = stageField || dims[0] || times[0] || allFields[0] || '';
      m.series = '';
    } else if (chartType === 'radar') {
      if (!m.series) m.series = dims[0] || times[0] || allFields[0] || '';
      if (m.x === m.series) m.x = '';
      if (!m.x && metrics.length < 3) {
        m.x = pickFirst(allCats, [m.series]);
      }
    } else if (chartType === 'scatter') {
      if (!m.xMetric || !metrics.includes(m.xMetric)) {
        m.xMetric = metrics[0] || fallbackMetric;
      }
      if (!m.y || !metrics.includes(m.y) || (metrics.length > 1 && m.y === m.xMetric)) {
        m.y = pickFirst(metrics, [m.xMetric]) || m.xMetric;
      }
      if (!m.size || !metrics.includes(m.size) || m.size === m.xMetric || m.size === m.y) {
        m.size = metrics.length >= 3 ? pickFirst(metrics, [m.xMetric, m.y]) : m.y;
      }
      if (!m.series) {
        m.series = dims[0] || times[0] || '';
      }
    }

    return m;
  }

  function pivotSeries(rows, config) {
    const xField = config.x;
    const yField = config.y;
    const seriesField = config.series || '';
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';

    const catMap = new Map();
    const seriesSet = new Set();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const cat = safeLabel(row[xField]);
      const ser = seriesField ? safeLabel(row[seriesField]) : (yField || '指标');
      seriesSet.add(ser);
      if (!catMap.has(cat)) catMap.set(cat, new Map());
      const sm = catMap.get(cat);
      if (!sm.has(ser)) sm.set(ser, []);
      sm.get(ser).push(row[yField]);
    }

    const seriesNames = Array.from(seriesSet).sort(compareSmartLabel);
    let entries = Array.from(catMap.entries()).map(([cat, sm]) => {
      const vals = seriesNames.map((s) => aggregateValues(sm.get(s) || [], isShare ? 'SUM' : agg));
      const total = vals.reduce((a, b) => a + safeFinite(b, 0), 0);
      return { cat: cat, values: vals, total: roundSmart(total) };
    });

    const isStackShare = isShare && config.barMode === 'stack' && seriesNames.length > 1;
    // Compute denominator on ALL categories before Top N truncation
    const fullPosTotal = entries.reduce((acc, e) => {
      return acc + e.values.reduce((s, v) => s + Math.max(0, safeFinite(v, 0)), 0);
    }, 0);

    entries = sortItems(entries, config.sort || 'auto', (e) => e.total, (e) => e.cat);
    const totalCategoryCount = entries.length;
    entries = applyTopN(entries, config.topN);
    const truncated = entries.length < totalCategoryCount;

    if (isShare) {
      if (isStackShare) {
        // 100% stacked bar: each category column normalizes independently to 100%
        entries.forEach((e) => {
          const colPos = e.values.reduce((s, v) => s + Math.max(0, safeFinite(v, 0)), 0);
          if (colPos > 0) {
            e.values = e.values.map((v) => roundSmart((Math.max(0, safeFinite(v, 0)) / colPos) * 100));
            e.total = 100;
          } else {
            e.values = e.values.map(() => 0);
            e.total = 0;
          }
        });
      } else if (fullPosTotal > 0) {
        entries.forEach((e) => {
          e.values = e.values.map((v) => roundSmart((Math.max(0, safeFinite(v, 0)) / fullPosTotal) * 100));
          e.total = roundSmart(e.values.reduce((a, b) => a + b, 0));
        });
      } else {
        entries.forEach((e) => {
          e.values = e.values.map(() => 0);
          e.total = 0;
        });
      }
    }

    return {
      categories: entries.map((e) => e.cat),
      seriesNames: seriesNames,
      matrix: seriesNames.map((_, si) => entries.map((e) => safeFinite(e.values[si], 0))),
      totals: entries.map((e) => safeFinite(e.total, 0)),
      entries: entries,
      shareMode: isShare ? (isStackShare ? 'stack100' : 'global') : '',
      truncated: truncated,
      totalCategoryCount: totalCategoryCount
    };
  }

  function pivotRaceFrames(rows, config) {
    const timeField = config.time || config.x;
    const catField = config.x;
    const yField = config.y;
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';
    const topN = Number(config.topN) > 0 ? Math.floor(Number(config.topN)) : 10;

    const frameMap = new Map();
    const catSet = new Set();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const t = safeLabel(row[timeField]);
      const c = safeLabel(row[catField]);
      catSet.add(c);
      if (!frameMap.has(t)) frameMap.set(t, new Map());
      const cm = frameMap.get(t);
      if (!cm.has(c)) cm.set(c, []);
      cm.get(c).push(row[yField]);
    }

    const frameKeys = Array.from(frameMap.keys()).sort(compareSmartLabel);
    const allCats = Array.from(catSet).sort(compareSmartLabel);

    const frames = frameKeys.map((key) => {
      const cm = frameMap.get(key);
      let items = allCats.map((cat) => ({
        name: cat,
        value: aggregateValues(cm.get(cat) || [], isShare ? 'SUM' : agg)
      }));
      if (isShare) {
        const shares = normalizeShares(items.map((it) => it.value));
        items = items.map((it, idx) => ({ name: it.name, value: shares[idx] }));
      }
      items.sort((a, b) => b.value - a.value);
      items = items.slice(0, topN);
      return { key: key, items: items };
    });

    return {
      frames: frames,
      allCategories: allCats,
      timeField: timeField,
      catField: catField
    };
  }

  function removeSankeyCycles(links) {
    // Greedy DFS cycle breaker guarantees a strict DAG even on adversarial data
    const adj = new Map();
    const kept = [];
    function canReach(start, goal) {
      if (start === goal) return true;
      const visited = new Set([start]);
      const stack = [start];
      while (stack.length > 0) {
        const cur = stack.pop();
        const nbrs = adj.get(cur);
        if (!nbrs) continue;
        for (let i = 0; i < nbrs.length; i++) {
          const nxt = nbrs[i];
          if (nxt === goal) return true;
          if (!visited.has(nxt)) {
            visited.add(nxt);
            stack.push(nxt);
          }
        }
      }
      return false;
    }

    for (let i = 0; i < links.length; i++) {
      const lk = links[i];
      if (!lk || lk.source === lk.target || lk.value <= 0) continue;
      // Adding edge source -> target creates a cycle iff target can already reach source
      if (canReach(lk.target, lk.source)) continue;
      kept.push(lk);
      if (!adj.has(lk.source)) adj.set(lk.source, []);
      adj.get(lk.source).push(lk.target);
    }
    return kept;
  }

  function pivotSankey(rows, config) {
    const sourceField = config.source;
    const targetField = config.target;
    const yField = config.y;
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';

    const sourceVals = new Set();
    const targetVals = new Set();
    for (let i = 0; i < rows.length; i++) {
      sourceVals.add(safeLabel(rows[i][sourceField]));
      targetVals.add(safeLabel(rows[i][targetField]));
    }

    // Build collision-free bijective node name maps across both source and target sets
    const usedNames = new Set();
    const srcNameMap = new Map();
    const tgtNameMap = new Map();
    const sameField = sourceField === targetField;

    function allocUnique(baseName, suffixHint) {
      let cand = baseName;
      if (!usedNames.has(cand)) {
        usedNames.add(cand);
        return cand;
      }
      cand = baseName + suffixHint;
      let idx = 2;
      while (usedNames.has(cand)) {
        cand = baseName + suffixHint + idx;
        idx++;
      }
      usedNames.add(cand);
      return cand;
    }

    sourceVals.forEach((v) => {
      srcNameMap.set(v, allocUnique(v, ' (源)'));
    });
    targetVals.forEach((v) => {
      if (!sameField && !sourceVals.has(v)) {
        tgtNameMap.set(v, allocUnique(v, ' (目标)'));
      } else {
        tgtNameMap.set(v, allocUnique(v, ' (目标)'));
      }
    });

    const linkMap = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const s = srcNameMap.get(safeLabel(row[sourceField]));
      const t = tgtNameMap.get(safeLabel(row[targetField]));
      if (!s || !t || s === t) continue;
      const key = s + '\u0001' + t;
      if (!linkMap.has(key)) linkMap.set(key, { source: s, target: t, raw: [] });
      linkMap.get(key).raw.push(row[yField]);
    }

    let links = Array.from(linkMap.values())
      .map((lk) => ({
        source: lk.source,
        target: lk.target,
        value: aggregateValues(lk.raw, isShare ? 'SUM' : agg)
      }))
      .filter((lk) => Number.isFinite(lk.value) && lk.value > 0);

    links.sort((a, b) => b.value - a.value);
    const fullLinkTotal = links.reduce((acc, l) => acc + l.value, 0);

    if (Number(config.topN) > 0 && Number(config.topN) < links.length) {
      links = links.slice(0, Math.floor(Number(config.topN)));
    }
    if (isShare) {
      if (fullLinkTotal > 0) {
        links = links
          .map((l) => ({ source: l.source, target: l.target, value: roundSmart((l.value / fullLinkTotal) * 100) }))
          .filter((l) => l.value > 0);
      } else {
        links = [];
      }
    }

    links = removeSankeyCycles(links);

    const activeNodes = new Set();
    links.forEach((l) => {
      activeNodes.add(l.source);
      activeNodes.add(l.target);
    });

    return {
      nodes: Array.from(activeNodes).map((name) => ({ name: name })),
      links: links
    };
  }

  function pivotTreemap(rows, config) {
    const l1Field = config.x;
    const l2Field = config.series && config.series !== config.x ? config.series : '';
    const yField = config.y;
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';

    const treeMap = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const l1 = safeLabel(row[l1Field]);
      if (!treeMap.has(l1)) treeMap.set(l1, { raw: [], children: new Map() });
      const node = treeMap.get(l1);
      node.raw.push(row[yField]);
      if (l2Field) {
        const l2 = safeLabel(row[l2Field]);
        if (!node.children.has(l2)) node.children.set(l2, []);
        node.children.get(l2).push(row[yField]);
      }
    }

    let items = Array.from(treeMap.entries()).map(([name, info]) => {
      if (!l2Field) {
        const val = Math.max(0, aggregateValues(info.raw, isShare ? 'SUM' : agg));
        return { name: name, value: val };
      }
      const children = Array.from(info.children.entries())
        .map(([cname, raw]) => ({ name: cname, value: Math.max(0, aggregateValues(raw, isShare ? 'SUM' : agg)) }))
        .filter((c) => c.value > 0)
        .sort((a, b) => b.value - a.value);
      // Parent value strictly equals sum of kept positive children (conservation invariant)
      const parentSum = roundSmart(children.reduce((s, c) => s + c.value, 0));
      return { name: name, value: parentSum, children: children };
    }).filter((it) => it.value > 0);

    items.sort((a, b) => b.value - a.value);
    const fullGrand = items.reduce((s, it) => s + it.value, 0);
    items = applyTopN(items, config.topN);

    if (isShare) {
      if (fullGrand > 0) {
        items.forEach((it) => {
          if (it.children && it.children.length) {
            it.children.forEach((c) => {
              c.value = roundSmart((c.value / fullGrand) * 100);
            });
            it.value = roundSmart(it.children.reduce((s, c) => s + c.value, 0));
          } else {
            it.value = roundSmart((it.value / fullGrand) * 100);
          }
        });
      } else {
        items = [];
      }
    }

    return { data: items };
  }

  function pivotHeatmap(rows, config) {
    const xField = config.x;
    const yDimField = config.series || config.x;
    const valField = config.y;
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';

    const xSet = new Set();
    const ySet = new Set();
    const cellMap = new Map();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const xv = safeLabel(row[xField]);
      const yv = safeLabel(row[yDimField]);
      xSet.add(xv);
      ySet.add(yv);
      const key = xv + '\u0001' + yv;
      if (!cellMap.has(key)) cellMap.set(key, []);
      cellMap.get(key).push(row[valField]);
    }

    const xLabels = Array.from(xSet).sort(compareSmartLabel);
    const yLabels = Array.from(ySet).sort(compareSmartLabel);
    const rawCells = [];
    let totalAll = 0;

    for (let xi = 0; xi < xLabels.length; xi++) {
      for (let yi = 0; yi < yLabels.length; yi++) {
        const key = xLabels[xi] + '\u0001' + yLabels[yi];
        const val = cellMap.has(key) ? aggregateValues(cellMap.get(key), isShare ? 'SUM' : agg) : 0;
        rawCells.push([xi, yi, val]);
        totalAll += Math.max(0, val);
      }
    }

    let min = Infinity;
    let max = -Infinity;
    const data = rawCells.map(([xi, yi, v]) => {
      const val = isShare && totalAll > 0 ? roundSmart((Math.max(0, v) / totalAll) * 100) : safeFinite(v, 0);
      if (val < min) min = val;
      if (val > max) max = val;
      return [xi, yi, val];
    });

    if (!Number.isFinite(min)) min = 0;
    if (!Number.isFinite(max)) max = 0;
    if (min === max) max = min + 1;

    return {
      xLabels: xLabels,
      yLabels: yLabels,
      data: data,
      min: roundSmart(min),
      max: roundSmart(max)
    };
  }

  function pivotFunnel(rows, config) {
    const xField = config.x;
    const yField = config.y;
    const agg = config.agg || 'SUM';
    const isShare = String(agg).toUpperCase() === 'SHARE';

    const map = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = safeLabel(row[xField]);
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(row[yField]);
    }

    let items = Array.from(map.entries()).map(([name, raw]) => ({
      name: name,
      value: Math.max(0, aggregateValues(raw, isShare ? 'SUM' : agg))
    }));

    const mode = config.sort || 'auto';
    if (mode === 'auto') {
      const labels = items.map((it) => it.name);
      if (isStageLikeList(labels)) {
        items.sort((a, b) => compareSmartLabel(a.name, b.name));
      } else {
        items.sort((a, b) => b.value - a.value);
      }
    } else {
      items = sortItems(items, mode, (it) => it.value, (it) => it.name);
    }

    const fullFunnelTotal = items.reduce((s, it) => s + Math.max(0, it.value), 0);
    items = applyTopN(items, config.topN);

    if (isShare) {
      items = items.map((it) => ({
        name: it.name,
        value: fullFunnelTotal > 0 ? roundSmart((Math.max(0, it.value) / fullFunnelTotal) * 100) : 0
      }));
    }

    const topVal = items.length ? Math.max(0.0001, items[0].value) : 1;
    items = items.map((it, idx) => {
      const prevVal = idx === 0 ? it.value : items[idx - 1].value;
      const convPrev = idx === 0 ? (it.value > 0 ? 100 : 0) : (prevVal > 0 ? roundSmart((it.value / prevVal) * 100) : 0);
      const convTop = topVal > 0 ? roundSmart((it.value / topVal) * 100) : 0;
      return {
        name: it.name,
        value: roundSmart(it.value),
        convFromPrev: convPrev,
        convFromTop: convTop
      };
    });

    return { items: items, topValue: topVal };
  }

  function pivotRadar(rows, config, fields) {
    const seriesField = config.series;
    const axisField = config.x && config.x !== seriesField ? config.x : '';
    const agg = config.agg || 'SUM';
    const numericMetrics = getMetricNames(fields || []);
    const isMultiMetricMode = !axisField && numericMetrics.length >= 3;

    const groupMap = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const g = safeLabel(row[seriesField]);
      if (!groupMap.has(g)) groupMap.set(g, []);
      groupMap.get(g).push(row);
    }

    let groups = Array.from(groupMap.keys()).sort(compareSmartLabel);
    const maxSeries = Number(config.topN) > 0 ? Math.min(8, Math.floor(Number(config.topN))) : 5;
    groups = groups.slice(0, maxSeries);

    if (isMultiMetricMode) {
      // Prioritize user-chosen y metric first, then up to 5 more numeric metrics
      const orderedMetrics = [];
      if (config.y && numericMetrics.includes(config.y)) orderedMetrics.push(config.y);
      numericMetrics.forEach((m) => {
        if (!orderedMetrics.includes(m) && orderedMetrics.length < 6) orderedMetrics.push(m);
      });

      const effAgg = (agg === 'SHARE' || agg === 'COUNT' || agg === 'DISTINCT') ? 'AVG' : agg;
      const rawMatrix = groups.map((g) => {
        const gRows = groupMap.get(g);
        return orderedMetrics.map((m) => aggregateValues(gRows.map((r) => r[m]), effAgg));
      });
      const hasNegative = rawMatrix.some((arr) => arr.some((v) => v < 0));

      const maxPerMetric = orderedMetrics.map((_, mi) => {
        let m = 0;
        rawMatrix.forEach((rowVals) => {
          if (rowVals[mi] > m) m = rowVals[mi];
        });
        return m > 0 ? roundSmart(m * 1.18) : 100;
      });

      return {
        mode: 'multi-metric',
        effectiveAgg: effAgg,
        hasNegative: hasNegative,
        indicators: orderedMetrics.map((m) => ({ name: m, max: 100 })),
        rawMaxes: maxPerMetric,
        series: groups.map((g, gi) => ({
          name: g,
          value: rawMatrix[gi].map((v, mi) => roundSmart((Math.max(0, v) / maxPerMetric[mi]) * 100)),
          rawValue: rawMatrix[gi]
        }))
      };
    }

    // Dimension-axis mode
    const yField = config.y;
    const catField = axisField || config.x || seriesField;
    const catSet = new Set();
    rows.forEach((r) => catSet.add(safeLabel(r[catField])));
    const indicatorsList = Array.from(catSet).sort(compareSmartLabel).slice(0, 8);

    const effAgg = agg === 'SHARE' ? 'SUM' : agg;
    const rawMatrix = groups.map((g) => {
      const gRows = groupMap.get(g);
      return indicatorsList.map((cat) => {
        const matched = gRows.filter((r) => safeLabel(r[catField]) === cat).map((r) => r[yField]);
        return aggregateValues(matched, effAgg);
      });
    });
    const hasNegative = rawMatrix.some((arr) => arr.some((v) => v < 0));

    let globalMax = 0;
    rawMatrix.forEach((arr) => arr.forEach((v) => { if (v > globalMax) globalMax = v; }));
    const axisMax = globalMax > 0 ? roundSmart(globalMax * 1.18) : 100;

    return {
      mode: 'dimension',
      effectiveAgg: effAgg,
      hasNegative: hasNegative,
      indicators: indicatorsList.map((name) => ({ name: name, max: 100 })),
      rawMaxes: indicatorsList.map(() => axisMax),
      series: groups.map((g, gi) => ({
        name: g,
        value: rawMatrix[gi].map((v) => roundSmart((Math.max(0, v) / axisMax) * 100)),
        rawValue: rawMatrix[gi]
      }))
    };
  }

  function pivotScatter(rows, config) {
    const xField = config.xMetric || config.y;
    const yField = config.y;
    const sizeField = config.size || yField;
    const groupField = config.series || '';

    const rawPoints = [];
    let xSum = 0;
    let ySum = 0;
    let sMin = Infinity;
    let sMax = -Infinity;
    let hasEntityDim = false;
    const nameOccur = new Map();

    const excludeKeys = new Set(Array.isArray(config.excludeNameFields) ? config.excludeNameFields.filter(Boolean) : []);
    excludeKeys.add(xField);
    excludeKeys.add(yField);
    excludeKeys.add(sizeField);
    if (groupField) excludeKeys.add(groupField);

    const groupsSet = new Set();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const xv = toNumber(row[xField]);
      const yv = toNumber(row[yField]);
      if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue;
      const svRaw = toNumber(row[sizeField]);
      // Treat zero, negative, or non-finite sizes strictly as 0 (never clamp to 1)
      const sv = Number.isFinite(svRaw) && svRaw > 0 ? svRaw : 0;
      const group = groupField ? safeLabel(row[groupField]) : '数据点';
      groupsSet.add(group);
      xSum += xv;
      ySum += yv;
      if (sv > 0) {
        if (sv < sMin) sMin = sv;
        if (sv > sMax) sMax = sv;
      }
      const nameParts = [];
      const rowKeys = Object.keys(row);
      for (let k = 0; k < rowKeys.length; k++) {
        const key = rowKeys[k];
        if (excludeKeys.has(key)) continue;
        const v = row[key];
        if (typeof v === 'string' && v.trim() !== '') nameParts.push(v.trim());
      }
      if (nameParts.length > 0) hasEntityDim = true;
      const baseName = nameParts.length ? nameParts.join(' · ') : (group + ' #' + (i + 1));
      const baseKey = group + '||' + baseName;
      const seenCount = nameOccur.get(baseKey) || 0;
      nameOccur.set(baseKey, seenCount + 1);
      const uniqueId = seenCount === 0 ? baseKey : (baseKey + '#' + (seenCount + 1));
      const pointName = seenCount === 0 ? baseName : (baseName + ' #' + (seenCount + 1));

      rawPoints.push({
        id: uniqueId,
        name: pointName,
        group: group,
        x: roundSmart(xv),
        y: roundSmart(yv),
        size: roundSmart(sv),
        row: row
      });
    }

    const count = rawPoints.length || 1;
    const xMean = roundSmart(xSum / count);
    const yMean = roundSmart(ySum / count);
    if (!Number.isFinite(sMin)) {
      sMin = 0;
      sMax = 0;
    }

    return {
      points: rawPoints,
      groups: Array.from(groupsSet).sort(compareSmartLabel),
      xMean: xMean,
      yMean: yMean,
      sizeMin: sMin,
      sizeMax: sMax,
      hasEntityDim: hasEntityDim,
      xName: xField,
      yName: yField,
      sizeName: sizeField
    };
  }

  function buildPivotTable(rows, mapping, chartType, options) {
    const src = rows || [];
    const opts = options || {};
    const primaryDim = chartType === 'sankey'
      ? (mapping.source || mapping.x)
      : chartType === 'scatter'
        ? (mapping.series || mapping.x)
        : (mapping.x || mapping.time);
    const secondaryDim = chartType === 'sankey'
      ? mapping.target
      : (chartType === 'race' ? mapping.time : (mapping.series !== primaryDim ? mapping.series : ''));
    const metric = mapping.y;
    const agg = mapping.agg || 'SUM';

    if (!primaryDim || !metric || !src.length) {
      return { columns: [], rows: [], totalRow: null, rowCount: 0, sourceRowCount: src.length };
    }

    const isShare = String(agg).toUpperCase() === 'SHARE';
    const effTopN = opts.ignoreTopN ? 0 : mapping.topN;
    const extDenom = (isShare && Number.isFinite(opts.shareDenominator) && opts.shareDenominator > 0)
      ? opts.shareDenominator : null;

    if (!secondaryDim || secondaryDim === primaryDim) {
      const grouped = new Map();
      src.forEach((r) => {
        const k = safeLabel(r[primaryDim]);
        if (!grouped.has(k)) grouped.set(k, []);
        grouped.get(k).push(r[metric]);
      });

      let list = Array.from(grouped.entries()).map(([k, raw]) => ({
        key: k,
        val: aggregateValues(raw, isShare ? 'SUM' : agg),
        cnt: raw.length
      }));
      list = sortItems(list, mapping.sort || 'auto', (it) => it.val, (it) => it.key);
      const localPosTotal = list.reduce((s, it) => s + Math.max(0, safeFinite(it.val, 0)), 0);
      const denom = extDenom !== null ? extDenom : localPosTotal;
      list = applyTopN(list, effTopN);

      const grandRaw = src.map((r) => r[metric]);
      let displayedShareTotal = 0;
      if (isShare) {
        if (denom > 0) {
          list = list.map((it) => {
            const pct = roundSmart((Math.max(0, safeFinite(it.val, 0)) / denom) * 100);
            displayedShareTotal += pct;
            return { key: it.key, val: pct, cnt: it.cnt };
          });
          displayedShareTotal = roundSmart(displayedShareTotal);
        } else {
          list = list.map((it) => ({ key: it.key, val: 0, cnt: it.cnt }));
          displayedShareTotal = 0;
        }
      }

      return {
        columns: [primaryDim, metric + ' (' + agg + ')', '记录数'],
        rows: list.map((it) => [it.key, it.val, it.cnt]),
        totalRow: ['合计 / 汇总', isShare ? displayedShareTotal : aggregateValues(grandRaw, agg), src.length],
        rowCount: list.length,
        sourceRowCount: src.length
      };
    }

    // 2D Cross-tab pivot
    const colSet = new Set();
    const rowMap = new Map();
    src.forEach((r) => {
      const rk = safeLabel(r[primaryDim]);
      const ck = safeLabel(r[secondaryDim]);
      colSet.add(ck);
      if (!rowMap.has(rk)) rowMap.set(rk, new Map());
      const cm = rowMap.get(rk);
      if (!cm.has(ck)) cm.set(ck, []);
      cm.get(ck).push(r[metric]);
    });

    const colKeys = Array.from(colSet).sort(compareSmartLabel).slice(0, 12);
    let rowEntries = Array.from(rowMap.entries()).map(([rk, cm]) => {
      const vals = colKeys.map((ck) => aggregateValues(cm.get(ck) || [], isShare ? 'SUM' : agg));
      const rowTotal = roundSmart(vals.reduce((a, b) => a + safeFinite(b, 0), 0));
      return { key: rk, vals: vals, total: rowTotal };
    });

    rowEntries = sortItems(rowEntries, mapping.sort || 'auto', (e) => e.total, (e) => e.key);
    const localGrandPos = rowEntries.reduce((s, e) => s + e.vals.reduce((a, v) => a + Math.max(0, safeFinite(v, 0)), 0), 0);
    const denom = extDenom !== null ? extDenom : localGrandPos;
    const isStack100 = isShare && opts.shareMode === 'stack100';
    rowEntries = applyTopN(rowEntries, effTopN);

    if (isShare) {
      if (isStack100) {
        rowEntries = rowEntries.map((e) => {
          const rowPos = e.vals.reduce((a, v) => a + Math.max(0, safeFinite(v, 0)), 0);
          if (rowPos > 0) {
            const pctVals = e.vals.map((v) => roundSmart((Math.max(0, safeFinite(v, 0)) / rowPos) * 100));
            return { key: e.key, vals: pctVals, total: 100 };
          }
          return { key: e.key, vals: e.vals.map(() => 0), total: 0 };
        });
      } else if (denom > 0) {
        rowEntries = rowEntries.map((e) => {
          const pctVals = e.vals.map((v) => roundSmart((Math.max(0, safeFinite(v, 0)) / denom) * 100));
          return { key: e.key, vals: pctVals, total: roundSmart(pctVals.reduce((a, b) => a + b, 0)) };
        });
      } else {
        rowEntries = rowEntries.map((e) => ({ key: e.key, vals: e.vals.map(() => 0), total: 0 }));
      }
    }

    const colTotals = colKeys.map((_, ci) => roundSmart(rowEntries.reduce((s, e) => s + safeFinite(e.vals[ci], 0), 0)));
    const tableGrand = roundSmart(rowEntries.reduce((s, e) => s + safeFinite(e.total, 0), 0));

    return {
      columns: [primaryDim + ' \\ ' + secondaryDim].concat(colKeys).concat(['行汇总']),
      rows: rowEntries.map((e) => [e.key].concat(e.vals).concat([e.total])),
      totalRow: ['列汇总'].concat(colTotals).concat([tableGrand]),
      rowCount: rowEntries.length,
      sourceRowCount: src.length
    };
  }

  function pivotTableToTSV(pivotTable) {
    if (!pivotTable || !pivotTable.columns || !pivotTable.columns.length) return '';
    const lines = [pivotTable.columns.join('\t')];
    (pivotTable.rows || []).forEach((r) => {
      lines.push(r.join('\t'));
    });
    if (pivotTable.totalRow) {
      lines.push(pivotTable.totalRow.join('\t'));
    }
    return lines.join('\n');
  }

  return {
    AGG_LIST: AGG_LIST,
    CHART_SLOT_SPECS: CHART_SLOT_SPECS,
    toNumber: toNumber,
    safeFinite: safeFinite,
    roundSmart: roundSmart,
    safeLabel: safeLabel,
    aggregateValues: aggregateValues,
    applyFilters: applyFilters,
    compareSmartLabel: compareSmartLabel,
    countDistinctValues: countDistinctValues,
    pickAutoTimelineField: pickAutoTimelineField,
    getTimelineFrames: getTimelineFrames,
    isTimeOrderedList: isTimeOrderedList,
    smartMapForChart: smartMapForChart,
    pivotSeries: pivotSeries,
    pivotRaceFrames: pivotRaceFrames,
    pivotSankey: pivotSankey,
    pivotTreemap: pivotTreemap,
    pivotHeatmap: pivotHeatmap,
    pivotFunnel: pivotFunnel,
    pivotRadar: pivotRadar,
    pivotScatter: pivotScatter,
    buildPivotTable: buildPivotTable,
    pivotTableToTSV: pivotTableToTSV
  };
});
