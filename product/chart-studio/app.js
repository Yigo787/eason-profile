(function () {
  'use strict';

  const datasetsApi = window.ChartAtelier.datasets;
  const pivotApi = window.ChartAtelier.pivot;
  const builderApi = window.ChartAtelier.chartBuilder;
  const exporterApi = window.ChartAtelier.exporter;
  const esc = datasetsApi.escapeHtml;

  const CHART_ICONS = {
    line: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-5 4 3 9-9"/><path d="M3 20h18" opacity="0.4"/></svg>',
    bar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="11" width="3.5" height="9" rx="1"/><rect x="10.2" y="6" width="3.5" height="14" rx="1"/><rect x="16.5" y="9" width="3.5" height="11" rx="1"/></svg>',
    race: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h14M4 12h10M4 18h6"/><path d="M18 14l3 2-3 2"/></svg>',
    sankey: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6c6 0 12 10 18 10"/><path d="M3 16c6 0 12-10 18-10" opacity="0.55"/><path d="M3 11h18" opacity="0.4"/></svg>',
    treemap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="10" height="16" rx="1.5"/><rect x="15" y="4" width="6" height="9" rx="1.5"/><rect x="15" y="15" width="6" height="5" rx="1.5"/></svg>',
    heatmap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="5" height="5" rx="1" fill="currentColor" opacity="0.25"/><rect x="9.5" y="4" width="5" height="5" rx="1" fill="currentColor" opacity="0.6"/><rect x="16" y="4" width="5" height="5" rx="1" fill="currentColor"/><rect x="3" y="10.5" width="5" height="5" rx="1" fill="currentColor" opacity="0.7"/><rect x="9.5" y="10.5" width="5" height="5" rx="1" fill="currentColor" opacity="0.35"/><rect x="16" y="10.5" width="5" height="5" rx="1" fill="currentColor" opacity="0.8"/><rect x="3" y="17" width="18" height="3" rx="1" opacity="0.35"/></svg>',
    funnel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/></svg>',
    radar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><polygon points="12,3 20,9 17,19 7,19 4,9"/><polygon points="12,7 16,11 14.5,16 9.5,16 8,11" fill="currentColor" opacity="0.25"/></svg>',
    scatter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="14" r="3" fill="currentColor" opacity="0.35"/><circle cx="15" cy="9" r="4" fill="currentColor" opacity="0.5"/><circle cx="18" cy="16" r="2" fill="currentColor" opacity="0.7"/><path d="M4 20h16M4 4v16" opacity="0.5"/></svg>'
  };

  const builtinDatasets = datasetsApi.getBuiltinDatasets();
  const state = {
    datasets: builtinDatasets.slice(),
    activeDatasetId: builtinDatasets[0].id,
    fields: [],
    chartType: builtinDatasets[0].recommendedChart || 'race',
    themeId: 'obsidian',
    paletteId: 'theme',
    title: '',
    subtitle: '',
    titleDirty: false,
    subtitleDirty: false,
    showLabels: false,
    smooth: true,
    mapping: {},
    filters: {},
    pivotOpen: false,
    lastBuilt: null,
    lastPivotTable: null,
    dragFieldName: '',
    timeline: {
      playing: false,
      index: 0,
      speedMs: 1050,
      loop: true,
      timer: null
    },
    cachedEchartsCode: null
  };

  let chart = null;

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg, kind) {
    const stack = $('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3000);
  }

  function getActiveDataset() {
    return state.datasets.find((d) => d.id === state.activeDatasetId) || state.datasets[0];
  }

  function getActiveTimelineFrames() {
    if (!state.lastBuilt) return null;
    if (Array.isArray(state.lastBuilt.timelineFrames) && state.lastBuilt.timelineFrames.length > 1) {
      return state.lastBuilt.timelineFrames;
    }
    if (Array.isArray(state.lastBuilt.raceFrames) && state.lastBuilt.raceFrames.length > 1) {
      return state.lastBuilt.raceFrames;
    }
    return null;
  }

  function stopTimelineTimer() {
    if (state.timeline.timer) {
      clearInterval(state.timeline.timer);
      state.timeline.timer = null;
    }
  }

  function updateTimelineToggleBtn() {
    const btn = $('btnTimelineToggle');
    if (!btn) return;
    const frames = getActiveTimelineFrames();
    const active = Boolean(frames && frames.length > 1);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = active ? '⏱ 时间轴：开' : '⏱ 时间轴动画';
  }

  function formatFrameLabel(key, idx, total) {
    return String(key) + ' (' + (idx + 1) + ' / ' + total + ')';
  }

  function getRowsForCurrentScope() {
    const ds = getActiveDataset();
    const filtered = pivotApi.applyFilters(ds.rows, state.filters);
    const frames = getActiveTimelineFrames();
    const tm = state.lastBuilt && state.lastBuilt.timelineMeta;
    if (!frames || !tm || !tm.enabled || !tm.field) {
      return { rows: filtered, isFramed: false, label: '全量汇总' };
    }
    const idx = Math.max(0, Math.min(frames.length - 1, state.timeline.index));
    const currentKey = String(frames[idx].key);
    if (tm.mode === 'growth') {
      const allowed = new Set(frames.slice(0, idx + 1).map((f) => String(f.key)));
      const sliced = filtered.filter((r) => allowed.has(pivotApi.safeLabel(r[tm.field])));
      return { rows: sliced, isFramed: true, label: '累计至：' + currentKey };
    }
    const sliced = filtered.filter((r) => pivotApi.safeLabel(r[tm.field]) === currentKey);
    return { rows: sliced, isFramed: true, label: '当前帧：' + currentKey };
  }

  function updatePivotScopeBadgeOnly() {
    const badge = $('pivotScopeBadge');
    if (!badge) return;
    const frames = getActiveTimelineFrames();
    const tm = state.lastBuilt && state.lastBuilt.timelineMeta;
    if (!frames || !tm || !tm.enabled || !tm.field) {
      badge.textContent = '全量汇总';
      badge.classList.remove('framed');
      return;
    }
    const idx = Math.max(0, Math.min(frames.length - 1, state.timeline.index));
    const key = String(frames[idx].key);
    badge.textContent = (tm.mode === 'growth' ? '累计至：' : '当前帧：') + key;
    badge.classList.add('framed');
  }

  function startTimelineTimer() {
    stopTimelineTimer();
    const frames = getActiveTimelineFrames();
    if (!frames || frames.length <= 1) return;
    state.timeline.playing = true;
    const playBtn = $('timelinePlayBtn');
    if (playBtn) playBtn.textContent = '暂停';

    state.timeline.timer = setInterval(function () {
      const curFrames = getActiveTimelineFrames();
      if (!curFrames || curFrames.length <= 1) {
        stopTimelineTimer();
        return;
      }
      if (state.timeline.index + 1 < curFrames.length) {
        applyTimelineFrame(state.timeline.index + 1, { skipPivotDom: true });
      } else if (state.timeline.loop) {
        applyTimelineFrame(0, { skipPivotDom: true });
      } else {
        state.timeline.playing = false;
        if (playBtn) playBtn.textContent = '播放';
        stopTimelineTimer();
        renderPivotTable();
      }
    }, state.timeline.speedMs);
  }

  function applyTimelineFrame(nextIdx, options) {
    const opts = options || {};
    const frames = getActiveTimelineFrames();
    if (!frames || !frames.length || !chart) return;
    state.timeline.index = Math.max(0, Math.min(frames.length - 1, nextIdx));
    const frame = frames[state.timeline.index];
    const meta = frame.tooltipMeta || state.lastBuilt.tooltipMeta;
    const updateOpt = (meta && meta.chartType === 'treemap') ? { replaceMerge: ['series', 'graphic'] } : false;
    chart.setOption(builderApi.attachInteractiveTooltips(frame.option, meta), updateOpt);
    const slider = $('timelineSlider');
    const label = $('timelineFrameLabel');
    if (slider) slider.value = String(state.timeline.index);
    if (label) label.textContent = formatFrameLabel(frame.key, state.timeline.index, frames.length);
    if (opts.skipPivotDom) {
      updatePivotScopeBadgeOnly();
    } else {
      renderPivotTable();
    }
  }

  function toggleTimelinePlayPause() {
    const frames = getActiveTimelineFrames();
    if (!frames || frames.length <= 1) return;
    const playBtn = $('timelinePlayBtn');
    if (state.timeline.playing) {
      state.timeline.playing = false;
      if (playBtn) playBtn.textContent = '播放';
      stopTimelineTimer();
      renderPivotTable();
    } else {
      if (state.timeline.index >= frames.length - 1) applyTimelineFrame(0, { skipPivotDom: true });
      startTimelineTimer();
    }
  }

  function handleTimelineToggleButton() {
    const ds = getActiveDataset();
    const frames = getActiveTimelineFrames();
    const active = Boolean(frames && frames.length > 1);
    if (active) {
      if (state.chartType === 'race') {
        if (state.timeline.playing) {
          state.timeline.playing = false;
          stopTimelineTimer();
          if ($('timelinePlayBtn')) $('timelinePlayBtn').textContent = '播放';
          renderPivotTable();
        }
        showToast('Bar Race 为动态排行图，已暂停；切换其他图表可关闭时间轴恢复全量汇总');
        return;
      }
      state.mapping.time = '';
      state.timeline.playing = false;
      state.timeline.index = 0;
      stopTimelineTimer();
      renderMappingSlots();
      updateChart();
      showToast('已关闭时间轴动画，恢复全量静态汇总');
      return;
    }

    const filtered = pivotApi.applyFilters(ds.rows, state.filters);
    let candidate = state.mapping.time || '';
    if (!candidate || pivotApi.countDistinctValues(filtered, candidate) < 2) {
      candidate = pivotApi.pickAutoTimelineField(state.fields, filtered);
    }
    if (!candidate || pivotApi.countDistinctValues(filtered, candidate) < 2) {
      showToast('当前数据集暂无可分帧的时间/顺序字段（至少需要 2 个不同取值）', 'error');
      return;
    }
    state.mapping.time = candidate;
    renderMappingSlots();
    updateChart();
    showToast('已开启时间轴演进（按「' + candidate + '」分帧）', 'success');
  }

  function syncDefaultTitle(forceReset) {
    const ds = getActiveDataset();
    const chartMeta = builderApi.CHART_CATALOG.find((c) => c.id === state.chartType);
    if (forceReset || !state.titleDirty) {
      state.title = (ds ? ds.shortName : '数据图表') + ' · ' + (chartMeta ? chartMeta.name : '可视化');
      if (forceReset) state.titleDirty = false;
      const titleEl = $('titleInput');
      if (titleEl) titleEl.value = state.title;
    }
    if (forceReset || !state.subtitleDirty) {
      state.subtitle = ds ? (ds.tag + ' · ' + (state.mapping.y ? state.mapping.y + ' (' + (state.mapping.agg || 'SUM') + ')' : '')) : '';
      if (forceReset) state.subtitleDirty = false;
      const subEl = $('subtitleInput');
      if (subEl) subEl.value = state.subtitle;
    }
  }

  function loadDataset(datasetId, autoSwitchChart) {
    state.activeDatasetId = datasetId;
    const ds = getActiveDataset();
    state.fields = datasetsApi.inferFieldMeta(ds.rows, ds.columns);
    state.filters = {};
    if (autoSwitchChart && ds.recommendedChart) {
      state.chartType = ds.recommendedChart;
    }
    state.mapping = pivotApi.smartMapForChart(state.chartType, { agg: 'SUM', sort: 'auto', topN: 0, barMode: 'group' }, state.fields);
    syncDefaultTitle(true);
    renderAll();
  }

  function renderDatasets() {
    const box = $('datasetList');
    if (!box) return;
    box.innerHTML = state.datasets.map((ds) => {
      const active = ds.id === state.activeDatasetId ? ' active' : '';
      return '<button type="button" class="dataset-card' + active + '" data-dataset-id="' + esc(ds.id) + '">' +
        '<div class="dataset-title"><span>' + esc(ds.shortName || ds.name) + '</span><span class="dataset-tag">' + ds.rows.length + '行</span></div>' +
        '<div class="dataset-desc">' + esc(ds.description || ds.tag || '') + '</div>' +
        '</button>';
    }).join('');
    const ds = getActiveDataset();
    if ($('rowCountPill')) $('rowCountPill').textContent = ds.rows.length + ' 行';
    if ($('datasetBadge')) $('datasetBadge').textContent = ds.tag + ' · 支持拖入 CSV 或直接从 Excel 粘贴';
  }

  function fieldTypeBadgeText(t) {
    if (t === 'time') return '时';
    if (t === 'metric') return '数';
    return '维';
  }

  function cycleFieldType(fieldName) {
    const order = ['dimension', 'metric', 'time'];
    const target = state.fields.find((f) => f.name === fieldName);
    if (!target) return;
    const next = order[(order.indexOf(target.type) + 1) % order.length];
    target.type = next;
    state.mapping = pivotApi.smartMapForChart(state.chartType, state.mapping, state.fields);
    renderFields();
    renderMappingSlots();
    updateChart();
    showToast('字段「' + fieldName + '」已切换为' + (next === 'metric' ? '指标' : next === 'time' ? '时间' : '维度'));
  }

  function quickAssignField(fieldName) {
    const meta = state.fields.find((f) => f.name === fieldName);
    if (!meta) return;
    const spec = pivotApi.CHART_SLOT_SPECS[state.chartType];
    if (!spec) return;

    let targetSlot = spec.slots.find((s) => s.accept.includes(meta.type) && !state.mapping[s.key]);
    if (!targetSlot) {
      targetSlot = spec.slots.find((s) => s.accept.includes(meta.type)) || spec.slots[0];
    }
    if (targetSlot) {
      state.mapping[targetSlot.key] = fieldName;
      renderMappingSlots();
      updateChart();
      showToast('已将「' + fieldName + '」填入「' + targetSlot.label + '」');
    }
  }

  function renderFields() {
    const box = $('fieldList');
    if (!box) return;
    box.innerHTML = state.fields.map((f) => {
      const cls = f.type === 'time' ? 'time' : f.type === 'metric' ? 'metric' : 'dim';
      return '<div class="field-item" draggable="true" data-field="' + esc(f.name) + '">' +
        '<div class="field-item-left">' +
        '<button type="button" class="field-type-btn ' + cls + '" data-toggle-type="' + esc(f.name) + '" title="点击切换字段类型">' + fieldTypeBadgeText(f.type) + '</button>' +
        '<span class="field-name" title="' + esc(f.name) + '">' + esc(f.name) + '</span>' +
        '</div>' +
        '<button type="button" class="field-quick-add" data-quick-add="' + esc(f.name) + '" title="快速填入推荐槽位">＋</button>' +
        '</div>';
    }).join('');
  }

  function renderMappingSlots() {
    const wrap = $('mappingSlots');
    const spec = pivotApi.CHART_SLOT_SPECS[state.chartType];
    if (!wrap || !spec) return;

    wrap.innerHTML = spec.slots.map((slot) => {
      const currentVal = state.mapping[slot.key] || '';
      const optsHtml = (slot.required ? '' : '<option value="">（不指定）</option>') +
        state.fields.map((f) => {
          const sel = f.name === currentVal ? ' selected' : '';
          const typeTag = f.type === 'metric' ? ' [数]' : f.type === 'time' ? ' [时]' : '';
          return '<option value="' + esc(f.name) + '"' + sel + '>' + esc(f.name + typeTag) + '</option>';
        }).join('');

      return '<div class="slot-box" data-slot="' + esc(slot.key) + '">' +
        '<div class="slot-label"><span>' + esc(slot.label) + (slot.required ? ' *' : '') + '</span></div>' +
        '<div class="slot-value-row">' +
        '<select class="slot-select" data-slot-select="' + esc(slot.key) + '">' + optsHtml + '</select>' +
        (!slot.required && currentVal ? '<button type="button" class="slot-clear" data-slot-clear="' + esc(slot.key) + '" title="清空槽位">×</button>' : '') +
        '</div>' +
        '</div>';
    }).join('');

    if ($('aggSelect')) $('aggSelect').value = state.mapping.agg || 'SUM';
    if ($('sortSelect')) $('sortSelect').value = state.mapping.sort || 'auto';
    if ($('topNSelect')) $('topNSelect').value = String(state.mapping.topN || 0);

    const barBar = $('barModeBar');
    if (barBar) {
      barBar.hidden = state.chartType !== 'bar';
      barBar.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-barmode') === (state.mapping.barMode || 'group'));
      });
    }

    updateFilterBadge();
  }

  function updateFilterBadge() {
    const activeCount = Object.values(state.filters).filter((arr) => Array.isArray(arr) && arr.length > 0).length;
    const badge = $('filterCountBadge');
    if (!badge) return;
    badge.textContent = String(activeCount);
    badge.hidden = activeCount === 0;
  }

  function renderChartGallery() {
    const box = $('chartGallery');
    if (!box) return;
    box.innerHTML = builderApi.CHART_CATALOG.map((c) => {
      const active = c.id === state.chartType ? ' active' : '';
      return '<button type="button" class="chart-card' + active + '" data-chart-id="' + esc(c.id) + '" title="' + esc(c.desc) + '">' +
        (CHART_ICONS[c.id] || '') +
        '<span class="chart-card-name">' + esc(c.short) + '</span>' +
        '<span class="chart-card-badge">' + esc(c.badge) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderThemeGrid() {
    const box = $('themeGrid');
    if (!box) return;
    box.innerHTML = Object.values(builderApi.THEMES).map((t) => {
      const active = t.id === state.themeId ? ' active' : '';
      const swatches = [t.bg].concat(t.palette.slice(0, 4)).map((color) => {
        return '<span class="swatch" style="background:' + esc(color) + '"></span>';
      }).join('');
      return '<button type="button" class="theme-card' + active + '" data-theme-id="' + esc(t.id) + '" title="' + esc(t.desc) + '">' +
        '<div class="theme-swatches">' + swatches + '</div>' +
        '<span class="theme-name">' + esc(t.name) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderStaticSelects() {
    const aggSel = $('aggSelect');
    if (aggSel) {
      aggSel.innerHTML = pivotApi.AGG_LIST.map((a) => {
        return '<option value="' + esc(a.key) + '">' + esc(a.label) + '</option>';
      }).join('');
    }
    const palSel = $('paletteSelect');
    if (palSel) {
      palSel.innerHTML = Object.entries(builderApi.PALETTE_PRESETS).map(([key, p]) => {
        return '<option value="' + esc(key) + '">' + esc(p.label) + '</option>';
      }).join('');
      palSel.value = state.paletteId;
    }
  }

  function renderPivotTable() {
    const scope = getRowsForCurrentScope();
    const tm = state.lastBuilt && state.lastBuilt.timelineMeta;
    const badge = $('pivotScopeBadge');
    let scopeText = scope.label;
    if (tm && tm.enabled && String(state.mapping.agg || '').toUpperCase() === 'SHARE') {
      if (tm.mode === 'growth') scopeText += '（占全期%）';
      else if (tm.shareMode === 'stack100') scopeText += '（100% 堆叠）';
      else if (tm.shareMode === 'frame') scopeText += '（占当帧%）';
    }
    if (badge) {
      badge.textContent = scopeText;
      badge.classList.toggle('framed', scope.isFramed);
    }
    const ptOpts = (tm && tm.enabled) ? {
      shareDenominator: tm.shareDenominator,
      shareMode: tm.shareMode,
      ignoreTopN: Boolean(tm.ignoreTopN)
    } : undefined;
    const pt = pivotApi.buildPivotTable(scope.rows, state.mapping, state.chartType, ptOpts);
    state.lastPivotTable = pt;

    const countEl = $('pivotRowCount');
    if (countEl) countEl.textContent = pt.rowCount + ' 行';

    const wrap = $('pivotTableWrap');
    if (!wrap) return;
    if (!pt.columns.length) {
      wrap.innerHTML = '<div style="padding:14px;color:var(--text-muted)">暂无可汇总数据</div>';
      return;
    }

    const headHtml = '<thead><tr>' + pt.columns.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>';
    const bodyHtml = '<tbody>' + pt.rows.map((r) => {
      return '<tr>' + r.map((cell, ci) => {
        const text = ci === 0 ? esc(cell) : esc(typeof cell === 'number' ? cell.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) : cell);
        return '<td>' + text + '</td>';
      }).join('') + '</tr>';
    }).join('') + (pt.totalRow ? '<tr class="total-row">' + pt.totalRow.map((cell, ci) => {
      const text = ci === 0 ? esc(cell) : esc(typeof cell === 'number' ? cell.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) : cell);
      return '<td>' + text + '</td>';
    }).join('') + '</tr>' : '') + '</tbody>';

    wrap.innerHTML = '<table class="pivot-table">' + headHtml + bodyHtml + '</table>';
  }

  function updateChart() {
    stopTimelineTimer();
    const ds = getActiveDataset();
    if (!chart) {
      if (typeof window.echarts === 'undefined') {
        showToast('本地离线 ECharts 未能加载，请检查 vendor/echarts.min.js', 'error');
        return;
      }
      chart = window.echarts.init($('chartContainer'), null, { renderer: 'canvas' });
    }

    const built = builderApi.buildChartOption({
      chartType: state.chartType,
      rows: ds.rows,
      fields: state.fields,
      mapping: state.mapping,
      filters: state.filters,
      themeId: state.themeId,
      paletteId: state.paletteId,
      title: state.title,
      subtitle: state.subtitle,
      smooth: state.smooth,
      showLabels: state.showLabels
    });

    state.lastBuilt = built;
    state.mapping = built.mapping;
    chart.setOption(builderApi.attachInteractiveTooltips(built.option, built.tooltipMeta), true);

    const chartMeta = builderApi.CHART_CATALOG.find((c) => c.id === state.chartType);
    if ($('activeChartChip')) $('activeChartChip').textContent = chartMeta ? chartMeta.name : state.chartType;
    if ($('canvasSummary')) $('canvasSummary').textContent = built.meta.summaryText || '已渲染';
    if ($('canvasFilterStat')) $('canvasFilterStat').textContent = built.meta.filteredCount + ' / ' + built.meta.totalCount + ' 行';

    // Universal timeline controls (only shown when > 1 frame so no dead buttons appear)
    const tlBar = $('timelineControls');
    const frames = getActiveTimelineFrames();
    const hasTimeline = Boolean(frames && frames.length > 1);
    if (tlBar) {
      tlBar.hidden = !hasTimeline;
      if (hasTimeline) {
        state.timeline.index = 0;
        const slider = $('timelineSlider');
        const label = $('timelineFrameLabel');
        if (slider) {
          slider.max = String(Math.max(0, frames.length - 1));
          slider.value = '0';
        }
        if (label) label.textContent = formatFrameLabel(frames[0].key, 0, frames.length);
        renderPivotTable();
        startTimelineTimer();
      } else {
        state.timeline.playing = false;
        state.timeline.index = 0;
        renderPivotTable();
      }
    } else {
      renderPivotTable();
    }

    updateTimelineToggleBtn();
  }

  function renderAll() {
    document.documentElement.setAttribute('data-theme', state.themeId);
    renderDatasets();
    renderFields();
    renderMappingSlots();
    renderChartGallery();
    renderThemeGrid();
    updateChart();
  }

  function sanitizeFilename(name) {
    return String(name || 'chart').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 60) || 'chart';
  }

  async function ensureEchartsCode() {
    if (state.cachedEchartsCode) return state.cachedEchartsCode;
    const res = await fetch('./vendor/echarts.min.js', { cache: 'no-cache' });
    if (!res.ok) throw new Error('读取本地 vendor/echarts.min.js 失败 (HTTP ' + res.status + ')');
    state.cachedEchartsCode = await res.text();
    return state.cachedEchartsCode;
  }

  async function handleExportHtml() {
    if (!state.lastBuilt) return;
    try {
      showToast('正在打包零外链独立交互 HTML...');
      const code = await ensureEchartsCode();
      const ds = getActiveDataset();
      const html = exporterApi.buildStandaloneHtml({
        title: state.title || ds.name,
        subtitle: state.subtitle,
        badgeText: ds.tag + ' · 离线可交互',
        theme: state.lastBuilt.theme,
        option: state.lastBuilt.option,
        tooltipMeta: state.lastBuilt.tooltipMeta,
        chartType: state.chartType,
        timelineFrames: state.lastBuilt.timelineFrames,
        raceFrames: state.lastBuilt.raceFrames,
        timelineSpeedMs: state.timeline.speedMs,
        timelineLoop: state.timeline.loop,
        echartsCode: code
      });
      const filename = sanitizeFilename((ds.shortName || '图表') + '_' + state.chartType) + '_交互版.html';
      exporterApi.triggerDownload(html, filename, 'text/html;charset=utf-8', false);
      showToast('已导出独立离线交互 HTML：' + filename, 'success');
    } catch (err) {
      showToast('导出 HTML 失败：' + (err.message || err), 'error');
    }
  }

  function handleExportPng() {
    if (!chart || !state.lastBuilt) return;
    try {
      const url = exporterApi.exportPngDataUrl(chart, state.lastBuilt.theme.bg);
      const filename = sanitizeFilename(state.title || 'chart') + '_2x.png';
      exporterApi.triggerDownload(url, filename, 'image/png', true);
      showToast('已导出 2× 高清 PNG', 'success');
    } catch (err) {
      showToast('导出 PNG 失败：' + (err.message || err), 'error');
    }
  }

  function handleExportSvg() {
    if (!state.lastBuilt || typeof window.echarts === 'undefined') return;
    try {
      const el = $('chartContainer');
      const w = (el && el.clientWidth) ? el.clientWidth : 960;
      const h = (el && el.clientHeight) ? el.clientHeight : 560;
      const frames = getActiveTimelineFrames();
      const activeOpt = (frames && frames[state.timeline.index] && frames[state.timeline.index].option)
        ? frames[state.timeline.index].option
        : state.lastBuilt.option;
      const svg = exporterApi.renderSvgString(window.echarts, activeOpt, w, h);
      const filename = sanitizeFilename(state.title || 'chart') + '.svg';
      exporterApi.triggerDownload(svg, filename, 'image/svg+xml;charset=utf-8', false);
      showToast('已导出真矢量 SVG', 'success');
    } catch (err) {
      showToast('导出 SVG 失败：' + (err.message || err), 'error');
    }
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(okMsg, 'success');
    } catch (_err) {
      showToast('复制失败，请检查浏览器剪贴板权限', 'error');
    }
  }

  function ingestCustomDataset(parsed, customName, sourceLabel) {
    if (!parsed || !parsed.rows || !parsed.rows.length) {
      showToast((parsed && parsed.warning) || '未能解析有效数据行', 'error');
      return false;
    }
    const id = 'custom_' + Date.now();
    const title = String(customName || '').trim() || ('自定义数据_' + new Date().toTimeString().slice(0, 5));
    const newDs = {
      id: id,
      name: title,
      shortName: title.slice(0, 12),
      tag: sourceLabel + ' · ' + parsed.rows.length + '行',
      description: '字段：' + parsed.columns.slice(0, 6).join(' / ') + (parsed.columns.length > 6 ? ' 等' : ''),
      recommendedChart: 'bar',
      columns: parsed.columns,
      rows: parsed.rows
    };
    state.datasets.unshift(newDs);
    loadDataset(id, true);
    showToast('已载入「' + title + '」（' + parsed.rows.length + ' 行，' + parsed.columns.length + ' 列）', 'success');
    return true;
  }

  function handleFileImport(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const decoded = datasetsApi.decodeBufferWithHint(reader.result);
      const parsed = datasetsApi.parseDelimitedText(decoded.text, { delimiter: 'auto' });
      const baseName = file.name.replace(/\.(csv|tsv|txt)$/i, '');
      const ok = ingestCustomDataset(parsed, baseName, '导入(' + decoded.encoding + ')');
      if (ok && decoded.encoding === 'GBK') {
        showToast('检测到 GBK 编码，已自动转码载入', 'success');
      }
    };
    reader.onerror = function () {
      showToast('读取文件失败', 'error');
    };
    reader.readAsArrayBuffer(file);
  }

  function openFilterModal() {
    const ds = getActiveDataset();
    const body = $('filterModalBody');
    if (!body) return;
    const filterableFields = state.fields.filter((f) => f.type !== 'metric').slice(0, 6);
    if (!filterableFields.length) {
      body.innerHTML = '<p class="modal-tip">当前数据集没有可筛选的维度/时间字段。</p>';
    } else {
      body.innerHTML = filterableFields.map((f) => {
        const vals = Array.from(new Set(ds.rows.map((r) => pivotApi.safeLabel(r[f.name])))).sort(pivotApi.compareSmartLabel).slice(0, 40);
        const activeSet = new Set(state.filters[f.name] || []);
        const opts = vals.map((v) => {
          const checked = activeSet.has(v) ? ' checked' : '';
          return '<label class="filter-chip"><input type="checkbox" data-filter-field="' + esc(f.name) + '" value="' + esc(v) + '"' + checked + ' /><span>' + esc(v) + '</span></label>';
        }).join('');
        return '<div class="filter-group"><div class="filter-group-head"><span>' + esc(f.name) + '</span><span class="hint-text">' + vals.length + ' 项</span></div><div class="filter-options">' + opts + '</div></div>';
      }).join('');
    }
    $('filterModal').hidden = false;
  }

  function bindEvents() {
    // Datasets
    $('datasetList').addEventListener('click', function (e) {
      const card = e.target.closest('[data-dataset-id]');
      if (!card) return;
      loadDataset(card.getAttribute('data-dataset-id'), true);
    });

    // Fields drag & quick actions
    const fieldList = $('fieldList');
    fieldList.addEventListener('dragstart', function (e) {
      const item = e.target.closest('[data-field]');
      if (!item) return;
      state.dragFieldName = item.getAttribute('data-field');
      item.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.setData('text/plain', state.dragFieldName);
        e.dataTransfer.effectAllowed = 'copyMove';
      }
    });
    fieldList.addEventListener('dragend', function (e) {
      const item = e.target.closest('[data-field]');
      if (item) item.classList.remove('dragging');
      document.querySelectorAll('.slot-box.drag-over').forEach((s) => s.classList.remove('drag-over'));
    });
    fieldList.addEventListener('click', function (e) {
      const toggleBtn = e.target.closest('[data-toggle-type]');
      if (toggleBtn) {
        cycleFieldType(toggleBtn.getAttribute('data-toggle-type'));
        return;
      }
      const addBtn = e.target.closest('[data-quick-add]');
      if (addBtn) {
        quickAssignField(addBtn.getAttribute('data-quick-add'));
      }
    });

    // Mapping slots dragover / drop / change / clear
    const slots = $('mappingSlots');
    slots.addEventListener('dragover', function (e) {
      const box = e.target.closest('[data-slot]');
      if (!box) return;
      e.preventDefault();
      box.classList.add('drag-over');
    });
    slots.addEventListener('dragleave', function (e) {
      const box = e.target.closest('[data-slot]');
      if (box) box.classList.remove('drag-over');
    });
    slots.addEventListener('drop', function (e) {
      const box = e.target.closest('[data-slot]');
      if (!box) return;
      e.preventDefault();
      box.classList.remove('drag-over');
      const slotKey = box.getAttribute('data-slot');
      const fieldName = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || state.dragFieldName;
      if (slotKey && fieldName) {
        state.mapping[slotKey] = fieldName;
        renderMappingSlots();
        updateChart();
      }
    });
    slots.addEventListener('change', function (e) {
      const sel = e.target.closest('[data-slot-select]');
      if (!sel) return;
      state.mapping[sel.getAttribute('data-slot-select')] = sel.value;
      renderMappingSlots();
      updateChart();
    });
    slots.addEventListener('click', function (e) {
      const clr = e.target.closest('[data-slot-clear]');
      if (!clr) return;
      state.mapping[clr.getAttribute('data-slot-clear')] = '';
      renderMappingSlots();
      updateChart();
    });

    // Mapping controls
    $('aggSelect').addEventListener('change', function () {
      state.mapping.agg = this.value;
      syncDefaultTitle();
      updateChart();
    });
    $('sortSelect').addEventListener('change', function () {
      state.mapping.sort = this.value;
      updateChart();
    });
    $('topNSelect').addEventListener('change', function () {
      state.mapping.topN = Number(this.value) || 0;
      updateChart();
    });
    $('btnSmartRemap').addEventListener('click', function () {
      state.mapping = pivotApi.smartMapForChart(state.chartType, { agg: state.mapping.agg, sort: state.mapping.sort, topN: state.mapping.topN, barMode: state.mapping.barMode }, state.fields);
      renderMappingSlots();
      updateChart();
      showToast('已重新智能映射字段');
    });

    // Bar mode
    $('barModeBar').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-barmode]');
      if (!btn) return;
      state.mapping.barMode = btn.getAttribute('data-barmode');
      renderMappingSlots();
      updateChart();
    });

    // Chart gallery
    $('chartGallery').addEventListener('click', function (e) {
      const card = e.target.closest('[data-chart-id]');
      if (!card) return;
      state.chartType = card.getAttribute('data-chart-id');
      state.mapping = pivotApi.smartMapForChart(state.chartType, state.mapping, state.fields);
      syncDefaultTitle();
      renderChartGallery();
      renderMappingSlots();
      updateChart();
    });

    // Theme gallery
    $('themeGrid').addEventListener('click', function (e) {
      const card = e.target.closest('[data-theme-id]');
      if (!card) return;
      state.themeId = card.getAttribute('data-theme-id');
      document.documentElement.setAttribute('data-theme', state.themeId);
      renderThemeGrid();
      updateChart();
    });

    // Style controls
    $('paletteSelect').addEventListener('change', function () {
      state.paletteId = this.value;
      updateChart();
    });
    function syncFramesTitle(patch) {
      if (!state.lastBuilt) return;
      state.lastBuilt.option.title = Object.assign({}, state.lastBuilt.option.title, patch);
      [state.lastBuilt.timelineFrames, state.lastBuilt.raceFrames].forEach(function (list) {
        if (!Array.isArray(list)) return;
        list.forEach(function (fr) {
          if (fr && fr.option) {
            fr.option.title = Object.assign({}, fr.option.title, patch);
          }
        });
      });
    }
    $('titleInput').addEventListener('input', function () {
      state.title = this.value;
      state.titleDirty = this.value.trim().length > 0;
      if (chart && state.lastBuilt) {
        syncFramesTitle({ text: state.title });
        chart.setOption({ title: { text: state.title } }, false);
      } else {
        updateChart();
      }
    });
    $('subtitleInput').addEventListener('input', function () {
      state.subtitle = this.value;
      state.subtitleDirty = this.value.trim().length > 0;
      if (chart && state.lastBuilt) {
        syncFramesTitle({ subtext: state.subtitle });
        chart.setOption({ title: { subtext: state.subtitle } }, false);
      } else {
        updateChart();
      }
    });
    $('toggleLabels').addEventListener('change', function () {
      state.showLabels = this.checked;
      updateChart();
    });
    $('toggleSmooth').addEventListener('change', function () {
      state.smooth = this.checked;
      updateChart();
    });

    // Universal timeline controls & toggle
    $('btnTimelineToggle').addEventListener('click', handleTimelineToggleButton);
    $('timelinePlayBtn').addEventListener('click', toggleTimelinePlayPause);
    $('timelineReplayBtn').addEventListener('click', function () {
      applyTimelineFrame(0, { skipPivotDom: true });
      startTimelineTimer();
    });
    $('timelineSlider').addEventListener('input', function () {
      state.timeline.playing = false;
      $('timelinePlayBtn').textContent = '播放';
      stopTimelineTimer();
      applyTimelineFrame(Number(this.value) || 0, { skipPivotDom: false });
    });
    $('timelineSpeedSelect').addEventListener('change', function () {
      state.timeline.speedMs = Number(this.value) || 1050;
      if (state.timeline.playing) startTimelineTimer();
    });
    $('timelineLoopBtn').addEventListener('click', function () {
      state.timeline.loop = !state.timeline.loop;
      this.classList.toggle('active', state.timeline.loop);
      this.setAttribute('aria-pressed', String(state.timeline.loop));
      showToast(state.timeline.loop ? '已开启循环播放' : '已关闭循环播放');
    });

    // Keyboard Space shortcut for timeline play/pause
    document.addEventListener('keydown', function (e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const frames = getActiveTimelineFrames();
      if (!frames || frames.length <= 1) return;
      const modalOpen = ($('pasteModal') && !$('pasteModal').hidden) || ($('filterModal') && !$('filterModal').hidden);
      if (modalOpen) return;
      const tgt = e.target;
      const tag = tgt && tgt.tagName ? tgt.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || (tgt && tgt.isContentEditable)) return;
      e.preventDefault();
      toggleTimelinePlayPause();
    });

    // Pivot drawer
    $('btnTogglePivot').addEventListener('click', function () {
      state.pivotOpen = !state.pivotOpen;
      $('pivotBody').hidden = !state.pivotOpen;
      $('pivotChevron').classList.toggle('open', state.pivotOpen);
      this.setAttribute('aria-expanded', String(state.pivotOpen));
      if (state.pivotOpen) renderPivotTable();
    });
    $('btnCopyTsv').addEventListener('click', function () {
      renderPivotTable();
      const tsv = pivotApi.pivotTableToTSV(state.lastPivotTable);
      if (!tsv) {
        showToast('当前没有可复制的汇总数据', 'error');
        return;
      }
      copyText(tsv, '已复制透视表 TSV，可直接 Ctrl+V 粘贴到 Excel');
    });

    // Export actions
    $('btnExportHtml').addEventListener('click', handleExportHtml);
    $('btnExportPng').addEventListener('click', handleExportPng);
    $('btnExportSvg').addEventListener('click', handleExportSvg);
    $('btnCopyIframe').addEventListener('click', function () {
      const ds = getActiveDataset();
      const fname = sanitizeFilename((ds.shortName || '图表') + '_' + state.chartType) + '_交互版.html';
      const snippet = exporterApi.buildIframeSnippet({
        title: state.title || ds.name,
        src: './' + fname,
        height: 560
      });
      copyText(snippet, '已复制 iframe 嵌入代码');
    });

    // Import CSV / Paste modal
    $('btnImportFile').addEventListener('click', function () {
      $('csvFileInput').click();
    });
    $('csvFileInput').addEventListener('change', function () {
      if (this.files && this.files[0]) {
        handleFileImport(this.files[0]);
        this.value = '';
      }
    });
    $('btnPasteData').addEventListener('click', function () {
      $('pasteStatus').textContent = '';
      $('pasteModal').hidden = false;
      $('pasteTextarea').focus();
    });
    $('btnConfirmPaste').addEventListener('click', function () {
      const parsed = datasetsApi.parseDelimitedText($('pasteTextarea').value, { delimiter: 'auto' });
      const ok = ingestCustomDataset(parsed, $('pasteDatasetName').value, '粘贴导入');
      if (ok) {
        $('pasteModal').hidden = true;
        $('pasteTextarea').value = '';
        $('pasteDatasetName').value = '';
      } else {
        $('pasteStatus').textContent = parsed.warning || '解析失败，请确认包含表头和数据行。';
      }
    });

    // Filter modal
    $('btnFilterOpen').addEventListener('click', openFilterModal);
    $('btnResetFilters').addEventListener('click', function () {
      state.filters = {};
      $('filterModal').hidden = true;
      updateFilterBadge();
      updateChart();
      showToast('已清空全部筛选');
    });
    $('btnApplyFilters').addEventListener('click', function () {
      const nextFilters = {};
      $('filterModalBody').querySelectorAll('input[type="checkbox"]:checked').forEach((chk) => {
        const f = chk.getAttribute('data-filter-field');
        if (!nextFilters[f]) nextFilters[f] = [];
        nextFilters[f].push(chk.value);
      });
      state.filters = nextFilters;
      $('filterModal').hidden = true;
      updateFilterBadge();
      updateChart();
      showToast('筛选条件已应用');
    });

    // Modal closes
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', function () {
        const target = $(btn.getAttribute('data-close'));
        if (target) target.hidden = true;
      });
    });

    // Global file drop
    let dragCounter = 0;
    window.addEventListener('dragenter', function (e) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        dragCounter++;
        $('fileDropOverlay').hidden = false;
      }
    });
    window.addEventListener('dragleave', function (e) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        dragCounter = Math.max(0, dragCounter - 1);
        if (dragCounter === 0) $('fileDropOverlay').hidden = true;
      }
    });
    window.addEventListener('dragover', function (e) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
      }
    });
    window.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        dragCounter = 0;
        $('fileDropOverlay').hidden = true;
        handleFileImport(e.dataTransfer.files[0]);
      }
    });

    // Global Ctrl+V shortcut (when not typing inside input/textarea)
    document.addEventListener('paste', function (e) {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || !$('pasteModal').hidden) return;
      const text = e.clipboardData && e.clipboardData.getData('text/plain');
      if (text && (text.includes('\t') || text.includes('\n'))) {
        $('pasteTextarea').value = text;
        $('pasteStatus').textContent = '已捕获剪贴板表格数据，点击「解析并载入画布」即可。';
        $('pasteModal').hidden = false;
      }
    });

    // Responsive resize
    window.addEventListener('resize', function () {
      if (chart) chart.resize();
    });
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(function () {
        if (chart) chart.resize();
      }).observe($('chartContainer'));
    }
  }

  function init() {
    renderStaticSelects();
    bindEvents();
    loadDataset(builtinDatasets[0].id, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
