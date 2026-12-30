(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./pivot.js'));
  } else {
    root.ChartAtelier = root.ChartAtelier || {};
    root.ChartAtelier.chartBuilder = factory(root.ChartAtelier.pivot);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (pivot) {
  'use strict';

  const THEMES = {
    obsidian: {
      id: 'obsidian',
      name: '暗夜曜石金',
      desc: '深邃曜石底 · 香槟金奢华质感',
      isDark: true,
      bg: '#0B0D12',
      surface: '#121620',
      surfaceElevated: '#181D2B',
      border: 'rgba(226, 184, 107, 0.16)',
      borderStrong: 'rgba(226, 184, 107, 0.34)',
      textPrimary: '#F3F4F6',
      textSecondary: '#9CA3AF',
      textMuted: '#6B7280',
      axisLine: 'rgba(148, 163, 184, 0.25)',
      splitLine: 'rgba(148, 163, 184, 0.10)',
      accent: '#E2B86B',
      tooltipBg: 'rgba(15, 19, 28, 0.96)',
      tooltipBorder: 'rgba(226, 184, 107, 0.38)',
      palette: ['#E2B86B', '#34D399', '#60A5FA', '#A78BFA', '#FB7185', '#22D3EE', '#F59E0B', '#C084FC'],
      heatmapRange: ['#111827', '#1E3A5F', '#2E7D6F', '#B6924E', '#F3D28B']
    },
    cyber: {
      id: 'cyber',
      name: '赛博流光',
      desc: '霓虹青紫 · 高能科技演示',
      isDark: true,
      bg: '#070B18',
      surface: '#0D1326',
      surfaceElevated: '#131C36',
      border: 'rgba(0, 240, 255, 0.18)',
      borderStrong: 'rgba(0, 240, 255, 0.40)',
      textPrimary: '#E8F7FF',
      textSecondary: '#8BA8C7',
      textMuted: '#587190',
      axisLine: 'rgba(0, 240, 255, 0.24)',
      splitLine: 'rgba(157, 78, 221, 0.14)',
      accent: '#00F0FF',
      tooltipBg: 'rgba(8, 13, 30, 0.96)',
      tooltipBorder: 'rgba(0, 240, 255, 0.45)',
      palette: ['#00F0FF', '#9D4EDD', '#FF2E93', '#4ADE80', '#3B82F6', '#FACC15', '#F97316', '#A855F7'],
      heatmapRange: ['#0B1228', '#1C2D6E', '#6D28D9', '#DB2777', '#00F0FF']
    },
    editorial: {
      id: 'editorial',
      name: '咨询极简白',
      desc: '纸白高对比 · 直贴白底 PPT',
      isDark: false,
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceElevated: '#F1F5F9',
      border: 'rgba(15, 23, 42, 0.10)',
      borderStrong: 'rgba(15, 76, 129, 0.30)',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      axisLine: 'rgba(51, 65, 85, 0.26)',
      splitLine: 'rgba(148, 163, 184, 0.22)',
      accent: '#0F4C81',
      tooltipBg: 'rgba(255, 255, 255, 0.98)',
      tooltipBorder: 'rgba(15, 76, 129, 0.28)',
      palette: ['#0F4C81', '#0D9488', '#D97706', '#BE123C', '#4F46E5', '#475569', '#0284C7', '#65A30D'],
      heatmapRange: ['#EFF6FF', '#BFDBFE', '#60A5FA', '#1D4ED8', '#0F2942']
    },
    morandi: {
      id: 'morandi',
      name: '杂志莫兰迪',
      desc: '暖米灰底 · 高级低饱和色盘',
      isDark: false,
      bg: '#F4F1EC',
      surface: '#FBF9F6',
      surfaceElevated: '#ECE7DF',
      border: 'rgba(92, 82, 74, 0.14)',
      borderStrong: 'rgba(107, 142, 126, 0.38)',
      textPrimary: '#2E2A27',
      textSecondary: '#665E57',
      textMuted: '#8B8178',
      axisLine: 'rgba(102, 94, 87, 0.26)',
      splitLine: 'rgba(139, 129, 120, 0.18)',
      accent: '#6B8E7E',
      tooltipBg: 'rgba(251, 249, 246, 0.98)',
      tooltipBorder: 'rgba(107, 142, 126, 0.34)',
      palette: ['#6B8E7E', '#B57C7E', '#6D8299', '#C49A6C', '#8F817B', '#8C6D8A', '#7FA6A3', '#A6887A'],
      heatmapRange: ['#ECE7DF', '#D6D8C8', '#A5B8AD', '#7B938B', '#4B635C']
    }
  };

  const PALETTE_PRESETS = {
    theme: { label: '跟随主题', colors: null },
    aurora: { label: '极光翡翠', colors: ['#10B981', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6', '#6366F1'] },
    champagne: { label: '黑金流光', colors: ['#E2B86B', '#F5E1A4', '#B88940', '#60A5FA', '#34D399', '#C084FC', '#FB7185', '#94A3B8'] },
    consulting: { label: '经典商研', colors: ['#0F4C81', '#2B6CB0', '#0D9488', '#D97706', '#94A3B8', '#1E293B', '#BE123C', '#4F46E5'] },
    sunset: { label: '日落琥珀', colors: ['#F97316', '#FB7185', '#FACC15', '#A855F7', '#EC4899', '#38BDF8', '#34D399', '#EF4444'] }
  };

  const CHART_CATALOG = [
    { id: 'line', name: '流光面积折线', short: '折线面积', desc: '趋势脉络 · 渐变填充 · 峰值标线', badge: '趋势' },
    { id: 'bar', name: '圆角渐变柱状', short: '渐变柱图', desc: '分组 / 堆叠 / 横向条形切换', badge: '对比' },
    { id: 'race', name: '动态排序条形', short: 'Bar Race', desc: '时间轴逐帧竞赛动画 · 可导出播放', badge: '动态' },
    { id: 'sankey', name: '桑基流向图', short: '桑基流向', desc: '源到目标流转关系 · 悬停高亮', badge: '流向' },
    { id: 'treemap', name: '矩形树图', short: '矩形树图', desc: '层级结构占比 · 点击下钻', badge: '结构' },
    { id: 'heatmap', name: '双维热力矩阵', short: '热力矩阵', desc: '交叉密度色阶 · 数值直读', badge: '矩阵' },
    { id: 'funnel', name: '转化漏斗图', short: '转化漏斗', desc: '阶段留存率与总转化透视', badge: '转化' },
    { id: 'radar', name: '多维雷达对比', short: '雷达对比', desc: '多指标归一化综合画像', badge: '画像' },
    { id: 'scatter', name: '多维气泡散点', short: '气泡散点', desc: '四维映射 · 均值象限虚线', badge: '关联' }
  ];

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#60A5FA').replace('#', '');
    if (clean.length !== 6) return 'rgba(96, 165, 250, ' + alpha + ')';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function makeLinearGradient(x, y, x2, y2, color1, color2) {
    return {
      type: 'linear',
      x: x,
      y: y,
      x2: x2,
      y2: y2,
      colorStops: [
        { offset: 0, color: color1 },
        { offset: 1, color: color2 }
      ]
    };
  }

  function getTheme(themeId) {
    return THEMES[themeId] || THEMES.obsidian;
  }

  function getPalette(theme, paletteId) {
    const preset = PALETTE_PRESETS[paletteId];
    return (preset && preset.colors) ? preset.colors : theme.palette;
  }

  function baseTooltip(theme, trigger) {
    return {
      trigger: trigger || 'item',
      confine: true,
      renderMode: 'richText',
      backgroundColor: theme.tooltipBg,
      borderColor: theme.tooltipBorder,
      borderWidth: 1,
      padding: [10, 14],
      textStyle: {
        color: theme.textPrimary,
        fontSize: 12,
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
      },
      axisPointer: trigger === 'axis' ? {
        type: 'shadow',
        shadowStyle: {
          color: theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)'
        },
        lineStyle: {
          color: hexToRgba(theme.accent, 0.55),
          width: 1,
          type: 'dashed'
        }
      } : undefined
    };
  }

  function baseTitle(theme, title, subtitle) {
    return {
      text: title || '',
      subtext: subtitle || '',
      left: 20,
      top: 14,
      itemGap: 5,
      textStyle: {
        color: theme.textPrimary,
        fontSize: 16,
        fontWeight: 600,
        fontFamily: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
      },
      subtextStyle: {
        color: theme.textSecondary,
        fontSize: 12
      }
    };
  }

  function baseLegend(theme, names, show) {
    return {
      show: show !== false && names && names.length > 0 && names.length <= 16,
      type: names && names.length > 7 ? 'scroll' : 'plain',
      top: 18,
      right: 22,
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 14,
      textStyle: {
        color: theme.textSecondary,
        fontSize: 11.5
      },
      pageTextStyle: { color: theme.textSecondary },
      pageIconColor: theme.accent,
      pageIconInactiveColor: theme.textMuted,
      data: names || []
    };
  }

  function unitSuffix(mapping) {
    return String(mapping.agg || '').toUpperCase() === 'SHARE' ? '%' : '';
  }

  function roundNiceMax(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 100;
    if (n <= 1) return Math.ceil(n * 10) / 10;
    if (n <= 10) return Math.ceil(n * 2) / 2;
    if (n <= 100) return Math.ceil(n);
    const exp = Math.pow(10, Math.floor(Math.log10(n)) - 1);
    return Math.ceil(n / exp) * exp;
  }

  function roundNiceMin(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n >= 0) return 0;
    return -roundNiceMax(Math.abs(n));
  }

  function buildPaddedRange(rawMin, rawMax, padRatio) {
    const ratio = padRatio === undefined ? 0.08 : padRatio;
    let mn = Number.isFinite(rawMin) ? rawMin : 0;
    let mx = Number.isFinite(rawMax) ? rawMax : 100;
    if (mn === mx) {
      const delta = Math.abs(mn) > 0 ? Math.abs(mn) * 0.15 : 1;
      mn -= delta;
      mx += delta;
    } else {
      const span = mx - mn;
      mn -= span * ratio;
      mx += span * ratio;
      if (rawMin >= 0 && mn < 0) mn = 0;
    }
    return {
      min: Math.round(mn * 100) / 100,
      max: Math.round(mx * 100) / 100
    };
  }

  function buildTimelineWatermark(frameKey, theme, chartType) {
    const text = frameKey !== undefined && frameKey !== null ? String(frameKey) : '';
    const isRace = chartType === 'race';
    // Place treemap & heatmap watermarks in unobstructed header whitespace above tiles
    if (chartType === 'treemap' || chartType === 'heatmap') {
      const headerFont = text.length > 8 ? 16 : 22;
      return {
        id: 'tl-watermark',
        type: 'text',
        right: 26,
        top: 16,
        silent: true,
        z: 10,
        invisible: !text,
        style: {
          text: text,
          fill: hexToRgba(theme.accent, theme.isDark ? 0.88 : 0.82),
          font: '700 ' + headerFont + 'px system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif'
        }
      };
    }
    const fontSize = isRace ? 54 : (text.length > 8 ? 30 : 40);
    let bottom = 46;
    let right = 30;
    if (isRace) {
      bottom = 42;
      right = 34;
    } else if (chartType === 'funnel' || chartType === 'radar' || chartType === 'sankey') {
      bottom = 26;
      right = 28;
    }
    return {
      id: 'tl-watermark',
      type: 'text',
      right: right,
      bottom: bottom,
      silent: true,
      z: 0,
      invisible: !text,
      style: {
        text: text,
        fill: hexToRgba(theme.accent, theme.isDark ? 0.22 : 0.16),
        font: '700 ' + fontSize + 'px system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif'
      }
    };
  }

  function buildEmptyGraphic(text, theme) {
    const msg = text ? String(text) : '';
    return {
      id: 'tl-empty-msg',
      type: 'text',
      left: 'center',
      top: 'middle',
      silent: true,
      z: 10,
      invisible: !msg,
      style: {
        text: msg,
        fill: theme.textMuted,
        font: '500 14px system-ui, -apple-system, "PingFang SC", sans-serif'
      }
    };
  }

  function makeStableColorMap(names, palette) {
    const map = {};
    (names || []).forEach((name, idx) => {
      map[name] = palette[idx % palette.length];
    });
    return map;
  }

  function computeValueAxisBounds(matrices, isStack, isShareStack100, isShare) {
    if (isShareStack100) return { min: 0, max: 100 };
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let m = 0; m < matrices.length; m++) {
      const mat = matrices[m];
      if (!mat || !mat.length) continue;
      const catLen = mat[0] ? mat[0].length : 0;
      if (isStack) {
        for (let ci = 0; ci < catLen; ci++) {
          let pos = 0;
          let neg = 0;
          for (let si = 0; si < mat.length; si++) {
            const v = Number(mat[si][ci]);
            if (!Number.isFinite(v)) continue;
            if (v >= 0) pos += v;
            else neg += v;
          }
          if (pos > maxVal) maxVal = pos;
          if (neg < minVal) minVal = neg;
        }
      } else {
        for (let si = 0; si < mat.length; si++) {
          const arr = mat[si] || [];
          for (let ci = 0; ci < arr.length; ci++) {
            const v = Number(arr[ci]);
            if (!Number.isFinite(v)) continue;
            if (v > maxVal) maxVal = v;
            if (v < minVal) minVal = v;
          }
        }
      }
    }
    if (!Number.isFinite(maxVal)) maxVal = 100;
    if (!Number.isFinite(minVal)) minVal = 0;
    const minBound = minVal >= 0 ? 0 : roundNiceMin(minVal * 1.12);
    let maxBound = maxVal > 0 ? roundNiceMax(maxVal * 1.12) : (minBound < 0 ? 0 : 100);
    if (isShare && minBound >= 0 && maxVal <= 100 && maxBound > 100) maxBound = 100;
    if (maxBound <= minBound) maxBound = minBound + 10;
    return { min: minBound, max: maxBound };
  }

  function alignSeriesFrame(rows, mapping, globalCategories, globalSeriesNames) {
    const isShare = String(mapping.agg || '').toUpperCase() === 'SHARE';
    const xField = mapping.x;
    const yField = mapping.y;
    const seriesField = mapping.series || '';
    const agg = mapping.agg || 'SUM';

    const cellMap = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const cat = pivot.safeLabel(row[xField]);
      const ser = seriesField ? pivot.safeLabel(row[seriesField]) : (yField || '指标');
      const key = cat + '\u0001' + ser;
      if (!cellMap.has(key)) cellMap.set(key, []);
      cellMap.get(key).push(row[yField]);
    }

    const mat = globalSeriesNames.map((ser) => {
      return globalCategories.map((cat) => {
        const key = cat + '\u0001' + ser;
        return cellMap.has(key) ? pivot.aggregateValues(cellMap.get(key), isShare ? 'SUM' : agg) : 0;
      });
    });

    if (isShare) {
      const isStackShare = mapping.barMode === 'stack' && globalSeriesNames.length > 1;
      if (isStackShare) {
        for (let ci = 0; ci < globalCategories.length; ci++) {
          let colPos = 0;
          for (let si = 0; si < globalSeriesNames.length; si++) {
            colPos += Math.max(0, pivot.safeFinite(mat[si][ci], 0));
          }
          for (let si = 0; si < globalSeriesNames.length; si++) {
            mat[si][ci] = colPos > 0 ? pivot.roundSmart((Math.max(0, pivot.safeFinite(mat[si][ci], 0)) / colPos) * 100) : 0;
          }
        }
      } else {
        // Compute global denominator on ALL categories in this frame (before Top N truncation)
        let fullPos = 0;
        cellMap.forEach((rawVals) => {
          const v = pivot.aggregateValues(rawVals, 'SUM');
          fullPos += Math.max(0, pivot.safeFinite(v, 0));
        });
        for (let si = 0; si < globalSeriesNames.length; si++) {
          for (let ci = 0; ci < globalCategories.length; ci++) {
            mat[si][ci] = fullPos > 0 ? pivot.roundSmart((Math.max(0, pivot.safeFinite(mat[si][ci], 0)) / fullPos) * 100) : 0;
          }
        }
      }
    }
    return mat;
  }

  function buildLineOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotSeries(rows, mapping);
    const suffix = unitSuffix(mapping);
    const hasMulti = res.seriesNames.length > 1;
    const smooth = opts.smooth !== false;
    const isTimelineFrame = Boolean(opts.timelineFrame);
    const yAxisCfg = {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
      axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
    };
    if (opts.yMin !== undefined) yAxisCfg.min = opts.yMin;
    if (opts.yMax !== undefined) yAxisCfg.max = opts.yMax;

    const series = res.seriesNames.map((name, idx) => {
      const color = (opts.colorMap && opts.colorMap[name]) || palette[idx % palette.length];
      return {
        name: name,
        type: 'line',
        smooth: smooth ? 0.42 : false,
        symbol: 'circle',
        symbolSize: res.categories.length > 24 ? 4 : 6,
        showSymbol: isTimelineFrame ? res.categories.length <= 24 : res.categories.length <= 16,
        data: (opts.overrideMatrix && opts.overrideMatrix[idx]) ? opts.overrideMatrix[idx] : res.matrix[idx],
        lineStyle: {
          width: 2.6,
          color: color,
          shadowColor: theme.isDark ? hexToRgba(color, 0.35) : 'transparent',
          shadowBlur: theme.isDark ? 10 : 0
        },
        itemStyle: {
          color: color,
          borderColor: theme.bg,
          borderWidth: 1.5
        },
        areaStyle: {
          color: makeLinearGradient(0, 0, 0, 1, hexToRgba(color, hasMulti ? 0.24 : 0.38), hexToRgba(color, 0.01))
        },
        label: {
          show: Boolean(opts.showLabels) && res.categories.length <= 14 && res.seriesNames.length <= 3,
          position: 'top',
          color: theme.textSecondary,
          fontSize: 10.5,
          formatter: suffix ? '{c}%' : '{c}'
        },
        emphasis: { focus: 'series' },
        markLine: !isTimelineFrame && idx === 0 && !hasMulti && res.matrix[0].length >= 2 ? {
          symbol: 'none',
          silent: true,
          lineStyle: { color: hexToRgba(theme.accent, 0.65), type: 'dashed', width: 1.2 },
          label: { color: theme.accent, fontSize: 11, formatter: '均值 {c}' + suffix },
          data: [{ type: 'average', name: '平均值' }]
        } : undefined,
        markPoint: !isTimelineFrame && idx === 0 && !hasMulti && res.matrix[0].length >= 2 ? {
          symbolSize: 42,
          itemStyle: { color: color },
          label: { color: theme.isDark ? '#0B0D12' : '#FFFFFF', fontSize: 10, fontWeight: 600 },
          data: [{ type: 'max', name: '峰值' }]
        } : undefined
      };
    });

    const tt = baseTooltip(theme, 'axis');
    tt.axisPointer.type = 'line';

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: tt,
        legend: baseLegend(theme, res.seriesNames, hasMulti),
        grid: { left: 56, right: 28, top: 76, bottom: res.categories.length > 8 ? 56 : 42, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: res.categories,
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11, rotate: res.categories.length > 10 ? 28 : 0 }
        },
        yAxis: yAxisCfg,
        graphic: isTimelineFrame ? [buildTimelineWatermark(opts.frameKey, theme, 'line')] : undefined,
        animationDuration: isTimelineFrame ? 320 : 720,
        animationDurationUpdate: isTimelineFrame ? 520 : 300,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
        series: series
      },
      tooltipMeta: { chartType: 'line', unitSuffix: suffix, shareMode: res.shareMode || '' },
      summaryText: res.categories.length + ' 个节点 · ' + res.seriesNames.length + ' 条序列' + (res.truncated ? ' · 占全量%' : '')
    };
  }

  function buildLineTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const isShare = String(mapping.agg || '').toUpperCase() === 'SHARE';
    const isGrowth = mapping.time === mapping.x;

    if (isGrowth) {
      // Never truncate the time axis with Top N during cumulative growth playback
      const skippedTopN = Number(mapping.topN) > 0;
      const growthMapping = Object.assign({}, mapping, { sort: 'label_asc', topN: 0 });
      const fullRes = pivot.pivotSeries(rows, growthMapping);
      let shareDenominator = null;
      if (isShare) {
        const allSum = pivot.pivotSeries(rows, Object.assign({}, growthMapping, { agg: 'SUM' }));
        shareDenominator = allSum.totals.reduce((acc, v) => acc + Math.max(0, pivot.safeFinite(v, 0)), 0);
      }
      const cats = fullRes.categories;
      const seriesNames = fullRes.seriesNames;
      const colorMap = makeStableColorMap(seriesNames, palette);
      const bounds = computeValueAxisBounds([fullRes.matrix], false, false, isShare);
      const hasMulti = seriesNames.length > 1;
      const smooth = opts.smooth !== false;

      const frames = cats.map((catKey, k) => {
        const slicedMatrix = fullRes.matrix.map((rowVals) => rowVals.map((v, idx) => (idx <= k ? v : null)));
        const tt = baseTooltip(theme, 'axis');
        tt.axisPointer.type = 'line';
        const option = {
          backgroundColor: theme.bg,
          color: palette,
          title: baseTitle(theme, opts.title, opts.subtitle),
          tooltip: tt,
          legend: baseLegend(theme, seriesNames, hasMulti),
          grid: { left: 56, right: 28, top: 76, bottom: cats.length > 8 ? 56 : 42, containLabel: true },
          xAxis: {
            type: 'category',
            boundaryGap: false,
            data: cats,
            axisLine: { lineStyle: { color: theme.axisLine } },
            axisTick: { show: false },
            axisLabel: { color: theme.textSecondary, fontSize: 11, rotate: cats.length > 10 ? 28 : 0 }
          },
          yAxis: {
            type: 'value',
            min: bounds.min,
            max: bounds.max,
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
            axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
          },
          graphic: [buildTimelineWatermark(catKey, theme, 'line')],
          animationDuration: 300,
          animationDurationUpdate: 520,
          animationEasing: 'cubicOut',
          animationEasingUpdate: 'cubicOut',
          series: seriesNames.map((name, idx) => {
            const color = colorMap[name];
            return {
              name: name,
              type: 'line',
              smooth: smooth ? 0.42 : false,
              symbol: 'circle',
              symbolSize: cats.length > 24 ? 4 : 6,
              showSymbol: cats.length <= 24,
              data: slicedMatrix[idx],
              lineStyle: {
                width: 2.6,
                color: color,
                shadowColor: theme.isDark ? hexToRgba(color, 0.35) : 'transparent',
                shadowBlur: theme.isDark ? 10 : 0
              },
              itemStyle: { color: color, borderColor: theme.bg, borderWidth: 1.5 },
              areaStyle: {
                color: makeLinearGradient(0, 0, 0, 1, hexToRgba(color, hasMulti ? 0.24 : 0.38), hexToRgba(color, 0.01))
              },
              label: {
                show: Boolean(opts.showLabels) && cats.length <= 14 && seriesNames.length <= 3,
                position: 'top',
                color: theme.textSecondary,
                fontSize: 10.5,
                formatter: suffix ? '{c}%' : '{c}'
              },
              emphasis: { focus: 'series' }
            };
          })
        };
        return {
          key: catKey,
          option: option,
          tooltipMeta: { chartType: 'line', unitSuffix: suffix, shareMode: fullRes.shareMode || '' }
        };
      });

      return {
        option: frames[0].option,
        timelineFrames: frames,
        tooltipMeta: frames[0].tooltipMeta,
        summaryText: frames.length + ' 帧逐期生长 · ' + seriesNames.length + ' 条序列' + (isShare ? ' · 占全期%' : '') + (skippedTopN ? ' · 已保留全期' : ''),
        timelineMeta: {
          enabled: true,
          field: tl.timeField,
          mode: 'growth',
          frameCount: frames.length,
          frameKeys: frames.map((f) => f.key),
          shareDenominator: shareDenominator,
          shareMode: isShare ? 'global' : '',
          ignoreTopN: true,
          lockedScale: { xLength: cats.length, yMin: bounds.min, yMax: bounds.max }
        }
      };
    }

    // Per-frame slice mode
    const fullRes = pivot.pivotSeries(rows, mapping);
    const globalCategories = fullRes.categories;
    const globalSeriesNames = fullRes.seriesNames;
    const colorMap = makeStableColorMap(globalSeriesNames, palette);
    const perFrameMatrices = tl.frames.map((f) => alignSeriesFrame(f.rows, mapping, globalCategories, globalSeriesNames));
    const bounds = computeValueAxisBounds(perFrameMatrices, false, false, isShare);
    const hasMulti = globalSeriesNames.length > 1;
    const smooth = opts.smooth !== false;

    const frames = tl.frames.map((f, fi) => {
      const mat = perFrameMatrices[fi];
      const tt = baseTooltip(theme, 'axis');
      tt.axisPointer.type = 'line';
      const option = {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: tt,
        legend: baseLegend(theme, globalSeriesNames, hasMulti),
        grid: { left: 56, right: 28, top: 76, bottom: globalCategories.length > 8 ? 56 : 42, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: globalCategories,
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11, rotate: globalCategories.length > 10 ? 28 : 0 }
        },
        yAxis: {
          type: 'value',
          min: bounds.min,
          max: bounds.max,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
          axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
        },
        graphic: [buildTimelineWatermark(f.key, theme, 'line')],
        animationDuration: 300,
        animationDurationUpdate: 520,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
        series: globalSeriesNames.map((name, idx) => {
          const color = colorMap[name];
          return {
            name: name,
            type: 'line',
            smooth: smooth ? 0.42 : false,
            symbol: 'circle',
            symbolSize: globalCategories.length > 24 ? 4 : 6,
            showSymbol: globalCategories.length <= 24,
            data: mat[idx],
            lineStyle: {
              width: 2.6,
              color: color,
              shadowColor: theme.isDark ? hexToRgba(color, 0.35) : 'transparent',
              shadowBlur: theme.isDark ? 10 : 0
            },
            itemStyle: { color: color, borderColor: theme.bg, borderWidth: 1.5 },
            areaStyle: {
              color: makeLinearGradient(0, 0, 0, 1, hexToRgba(color, hasMulti ? 0.24 : 0.38), hexToRgba(color, 0.01))
            },
            label: {
              show: Boolean(opts.showLabels) && globalCategories.length <= 14 && globalSeriesNames.length <= 3,
              position: 'top',
              color: theme.textSecondary,
              fontSize: 10.5,
              formatter: suffix ? '{c}%' : '{c}'
            },
            emphasis: { focus: 'series' }
          };
        })
      };
      return {
        key: f.key,
        option: option,
        tooltipMeta: { chartType: 'line', unitSuffix: suffix, shareMode: fullRes.shareMode || '' }
      };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: frames[0].tooltipMeta,
      summaryText: frames.length + ' 帧时间演进 · ' + globalSeriesNames.length + ' 条序列',
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { xLength: globalCategories.length, yMin: bounds.min, yMax: bounds.max }
      }
    };
  }

  function buildBarOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotSeries(rows, mapping);
    const suffix = unitSuffix(mapping);
    const mode = mapping.barMode || 'group';
    const isHorizontal = mode === 'horizontal';
    const isStack = mode === 'stack';
    const hasMulti = res.seriesNames.length > 1;

    const series = res.seriesNames.map((name, idx) => {
      const color = palette[idx % palette.length];
      const grad = isHorizontal
        ? makeLinearGradient(0, 0, 1, 0, hexToRgba(color, 0.72), color)
        : makeLinearGradient(0, 0, 0, 1, color, hexToRgba(color, 0.56));
      const radius = isStack
        ? (idx === res.seriesNames.length - 1 ? (isHorizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]) : [0, 0, 0, 0])
        : (isHorizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]);

      return {
        name: name,
        type: 'bar',
        stack: isStack ? 'total' : undefined,
        barMaxWidth: hasMulti && !isStack ? 24 : 38,
        data: res.matrix[idx],
        itemStyle: {
          color: grad,
          borderRadius: radius
        },
        label: {
          show: Boolean(opts.showLabels) && (isStack ? false : (res.categories.length * res.seriesNames.length <= 28)),
          position: isHorizontal ? 'right' : 'top',
          color: theme.textSecondary,
          fontSize: 10.5,
          formatter: suffix ? '{c}%' : '{c}'
        },
        emphasis: { focus: 'series' }
      };
    });

    const catAxis = {
      type: 'category',
      data: isHorizontal ? res.categories.slice().reverse() : res.categories,
      axisLine: { lineStyle: { color: theme.axisLine } },
      axisTick: { show: false },
      axisLabel: { color: theme.textSecondary, fontSize: 11, rotate: !isHorizontal && res.categories.length > 8 ? 24 : 0 }
    };
    const valAxis = {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
      axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
    };

    if (isHorizontal) {
      series.forEach((s) => { s.data = s.data.slice().reverse(); });
    }

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'axis'),
        legend: baseLegend(theme, res.seriesNames, hasMulti),
        grid: { left: isHorizontal ? 32 : 52, right: 32, top: 76, bottom: !isHorizontal && res.categories.length > 8 ? 56 : 42, containLabel: true },
        xAxis: isHorizontal ? valAxis : catAxis,
        yAxis: isHorizontal ? catAxis : valAxis,
        animationDuration: 680,
        animationEasing: 'cubicOut',
        series: series
      },
      tooltipMeta: { chartType: 'bar', unitSuffix: suffix, shareMode: res.shareMode || '' },
      summaryText: res.categories.length + ' 组 · ' + (isStack ? (res.shareMode === 'stack100' ? '100% 堆叠' : '堆叠') : isHorizontal ? '横向' : '分组') + (res.truncated && suffix && res.shareMode !== 'stack100' ? ' · 占全量%' : '')
    };
  }

  function buildBarTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const isShare = String(mapping.agg || '').toUpperCase() === 'SHARE';
    const mode = mapping.barMode || 'group';
    const isHorizontal = mode === 'horizontal';
    const isStack = mode === 'stack';

    const fullRes = pivot.pivotSeries(rows, mapping);
    const globalCategories = fullRes.categories;
    const globalSeriesNames = fullRes.seriesNames;
    const hasMulti = globalSeriesNames.length > 1;
    const isStackShare100 = isShare && isStack && hasMulti;
    const colorMap = makeStableColorMap(globalSeriesNames, palette);

    const perFrameMatrices = tl.frames.map((f) => alignSeriesFrame(f.rows, mapping, globalCategories, globalSeriesNames));
    const bounds = computeValueAxisBounds(perFrameMatrices, isStack, isStackShare100, isShare);

    const frames = tl.frames.map((f, fi) => {
      const mat = perFrameMatrices[fi];
      const series = globalSeriesNames.map((name, idx) => {
        const color = colorMap[name];
        const grad = isHorizontal
          ? makeLinearGradient(0, 0, 1, 0, hexToRgba(color, 0.72), color)
          : makeLinearGradient(0, 0, 0, 1, color, hexToRgba(color, 0.56));
        const radius = isStack
          ? (idx === globalSeriesNames.length - 1 ? (isHorizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]) : [0, 0, 0, 0])
          : (isHorizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]);
        return {
          name: name,
          type: 'bar',
          stack: isStack ? 'total' : undefined,
          barMaxWidth: hasMulti && !isStack ? 24 : 38,
          data: isHorizontal ? mat[idx].slice().reverse() : mat[idx],
          itemStyle: { color: grad, borderRadius: radius },
          label: {
            show: Boolean(opts.showLabels) && (isStack ? false : (globalCategories.length * globalSeriesNames.length <= 28)),
            position: isHorizontal ? 'right' : 'top',
            color: theme.textSecondary,
            fontSize: 10.5,
            formatter: suffix ? '{c}%' : '{c}'
          },
          emphasis: { focus: 'series' }
        };
      });

      const catAxis = {
        type: 'category',
        data: isHorizontal ? globalCategories.slice().reverse() : globalCategories,
        axisLine: { lineStyle: { color: theme.axisLine } },
        axisTick: { show: false },
        axisLabel: { color: theme.textSecondary, fontSize: 11, rotate: !isHorizontal && globalCategories.length > 8 ? 24 : 0 }
      };
      const valAxis = {
        type: 'value',
        min: bounds.min,
        max: bounds.max,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
        axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
      };

      const option = {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'axis'),
        legend: baseLegend(theme, globalSeriesNames, hasMulti),
        grid: { left: isHorizontal ? 32 : 52, right: 32, top: 76, bottom: !isHorizontal && globalCategories.length > 8 ? 56 : 42, containLabel: true },
        xAxis: isHorizontal ? valAxis : catAxis,
        yAxis: isHorizontal ? catAxis : valAxis,
        graphic: [buildTimelineWatermark(f.key, theme, 'bar')],
        animationDuration: 300,
        animationDurationUpdate: 580,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
        series: series
      };
      return {
        key: f.key,
        option: option,
        tooltipMeta: { chartType: 'bar', unitSuffix: suffix, shareMode: fullRes.shareMode || '' }
      };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: frames[0].tooltipMeta,
      summaryText: frames.length + ' 帧演进 · ' + globalCategories.length + ' 组 · ' + (isStack ? (isStackShare100 ? '100% 堆叠' : '堆叠') : isHorizontal ? '横向' : '分组') + (isShare && !isStackShare100 ? ' · 占当帧全量%' : ''),
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        shareMode: isShare ? (isStackShare100 ? 'stack100' : 'frame') : '',
        lockedScale: { min: bounds.min, max: bounds.max, categories: globalCategories }
      }
    };
  }

  function buildRaceOption(rows, mapping, theme, palette, opts) {
    const race = pivot.pivotRaceFrames(rows, mapping);
    const suffix = unitSuffix(mapping);
    const frames = race.frames;

    const colorMap = {};
    race.allCategories.forEach((cat, idx) => {
      colorMap[cat] = palette[idx % palette.length];
    });

    // Global max across all frames for steady x-axis feel during race
    let globalMax = 0;
    frames.forEach((f) => {
      f.items.forEach((it) => { if (it.value > globalMax) globalMax = it.value; });
    });
    globalMax = globalMax > 0 ? Math.ceil(globalMax * 1.12) : 100;

    function makeFrameOption(frame) {
      const items = (frame && frame.items) ? frame.items : [];
      const names = items.map((it) => it.name);
      const data = items.map((it) => {
        const c = colorMap[it.name] || palette[0];
        return {
          name: it.name,
          value: it.value,
          itemStyle: {
            color: makeLinearGradient(0, 0, 1, 0, hexToRgba(c, 0.72), c),
            borderRadius: [0, 8, 8, 0]
          }
        };
      });

      return {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'axis'),
        grid: { left: 26, right: 86, top: 76, bottom: 42, containLabel: true },
        xAxis: {
          type: 'value',
          max: globalMax,
          splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
          axisLabel: { color: theme.textSecondary, fontSize: 11, formatter: suffix ? '{value}%' : '{value}' }
        },
        yAxis: {
          type: 'category',
          inverse: true,
          data: names,
          animationDuration: 320,
          animationDurationUpdate: 320,
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textPrimary, fontSize: 12.5, fontWeight: 500 }
        },
        series: [{
          name: mapping.y || '数值',
          type: 'bar',
          realtimeSort: true,
          barMaxWidth: 34,
          data: data,
          label: {
            show: true,
            position: 'right',
            valueAnimation: true,
            color: theme.textPrimary,
            fontSize: 12,
            fontWeight: 600,
            formatter: suffix ? '{c}%' : '{c}'
          }
        }],
        graphic: [buildTimelineWatermark(frame ? frame.key : '', theme, 'race')],
        animationDuration: 0,
        animationDurationUpdate: 650,
        animationEasing: 'linear',
        animationEasingUpdate: 'linear'
      };
    }

    const meta = { chartType: 'race', unitSuffix: suffix };
    const builtFrames = frames.map((f) => ({
      key: f.key,
      option: makeFrameOption(f),
      tooltipMeta: meta
    }));

    return {
      option: builtFrames.length ? builtFrames[0].option : makeFrameOption(null),
      timelineFrames: builtFrames.length > 1 ? builtFrames : null,
      raceFrames: builtFrames,
      tooltipMeta: meta,
      summaryText: builtFrames.length <= 1 ? '仅 1 个时间帧（静态展示）' : (builtFrames.length + ' 帧动态排序'),
      timelineMeta: {
        enabled: builtFrames.length > 1,
        field: race.timeField || mapping.time || '',
        mode: 'race',
        frameCount: builtFrames.length,
        frameKeys: builtFrames.map((f) => f.key),
        lockedScale: { max: globalMax }
      }
    };
  }

  function buildSankeyOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotSankey(rows, mapping);
    const suffix = unitSuffix(mapping);
    const nodes = res.nodes.map((n, idx) => ({
      name: n.name,
      itemStyle: {
        color: palette[idx % palette.length],
        borderColor: theme.bg,
        borderWidth: 1,
        borderRadius: 2
      }
    }));

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: Object.assign(baseTooltip(theme, 'item'), {
          formatter: '{b}: {c}' + suffix
        }),
        animationDuration: 720,
        graphic: res.links.length === 0 ? [{
          type: 'text',
          left: 'center',
          top: 'middle',
          style: {
            text: '当前筛选或指标下无正值流向数据',
            fill: theme.textMuted,
            font: '500 14px system-ui, -apple-system, "PingFang SC", sans-serif'
          }
        }] : undefined,
        series: [{
          type: 'sankey',
          left: 28,
          right: 112,
          top: 76,
          bottom: 26,
          nodeWidth: 18,
          nodeGap: 14,
          draggable: true,
          emphasis: { focus: 'adjacency' },
          data: nodes,
          links: res.links,
          lineStyle: {
            color: 'gradient',
            curveness: 0.48,
            opacity: theme.isDark ? 0.42 : 0.34
          },
          label: {
            color: theme.textPrimary,
            fontSize: 12,
            fontWeight: 500
          }
        }]
      },
      tooltipMeta: { chartType: 'sankey', unitSuffix: suffix },
      summaryText: res.links.length === 0 ? '无有效正流量边' : (res.nodes.length + ' 节点 · ' + res.links.length + ' 条流向')
    };
  }

  function buildSankeyTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const frameResults = tl.frames.map((f) => ({
      key: f.key,
      res: pivot.pivotSankey(f.rows, mapping)
    }));
    const allNodeNames = [];
    const seenNodes = new Set();
    frameResults.forEach(({ res }) => {
      res.nodes.forEach((n) => {
        if (!seenNodes.has(n.name)) {
          seenNodes.add(n.name);
          allNodeNames.push(n.name);
        }
      });
    });
    const colorMap = makeStableColorMap(allNodeNames, palette);
    const meta = { chartType: 'sankey', unitSuffix: suffix };

    const frames = frameResults.map(({ key, res }) => {
      const nodes = res.nodes.map((n) => ({
        name: n.name,
        itemStyle: {
          color: colorMap[n.name] || palette[0],
          borderColor: theme.bg,
          borderWidth: 1,
          borderRadius: 2
        }
      }));
      const option = {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: Object.assign(baseTooltip(theme, 'item'), {
          formatter: '{b}: {c}' + suffix
        }),
        animationDuration: 300,
        animationDurationUpdate: 520,
        graphic: [
          buildTimelineWatermark(key, theme, 'sankey'),
          buildEmptyGraphic(res.links.length === 0 ? '当前时间帧无正值流向数据' : '', theme)
        ],
        series: [{
          type: 'sankey',
          left: 28,
          right: 112,
          top: 76,
          bottom: 26,
          nodeWidth: 18,
          nodeGap: 14,
          draggable: true,
          emphasis: { focus: 'adjacency' },
          data: nodes,
          links: res.links,
          lineStyle: {
            color: 'gradient',
            curveness: 0.48,
            opacity: theme.isDark ? 0.42 : 0.34
          },
          label: {
            color: theme.textPrimary,
            fontSize: 12,
            fontWeight: 500
          }
        }]
      };
      return { key: key, option: option, tooltipMeta: meta };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧流向演进 · ' + allNodeNames.length + ' 个全局节点',
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { nodeCount: allNodeNames.length }
      }
    };
  }

  function buildTreemapOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotTreemap(rows, mapping);
    const suffix = unitSuffix(mapping);

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: Object.assign(baseTooltip(theme, 'item'), {
          formatter: '{b}: {c}' + suffix
        }),
        animationDuration: 680,
        graphic: [
          buildEmptyGraphic(res.data.length === 0 ? '当前筛选或指标下无有效正值分组' : '', theme)
        ],
        series: res.data.length === 0 ? [] : [{
          name: mapping.x || '结构',
          type: 'treemap',
          left: 22,
          right: 22,
          top: 74,
          bottom: 22,
          roam: false,
          nodeClick: 'zoomToNode',
          breadcrumb: {
            show: res.data.length > 0,
            bottom: 4,
            itemStyle: {
              color: theme.surfaceElevated,
              borderColor: theme.border,
              textStyle: { color: theme.textPrimary, fontSize: 11 }
            }
          },
          label: {
            show: true,
            formatter: '{b}\n{c}' + suffix,
            color: '#FFFFFF',
            fontSize: 12.5,
            lineHeight: 18,
            fontWeight: 500
          },
          upperLabel: {
            show: true,
            height: 24,
            color: theme.textPrimary,
            backgroundColor: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.45)',
            fontSize: 12,
            fontWeight: 600,
            padding: [2, 6]
          },
          itemStyle: {
            borderColor: theme.bg,
            borderWidth: 2,
            gapWidth: 2,
            borderRadius: 6
          },
          levels: [
            {
              itemStyle: { borderColor: theme.bg, borderWidth: 3, gapWidth: 4, borderRadius: 8 },
              upperLabel: { show: false }
            },
            {
              colorSaturation: [0.42, 0.72],
              itemStyle: { borderColor: theme.bg, borderWidth: 2, gapWidth: 2, borderRadius: 5 }
            }
          ],
          data: res.data
        }]
      },
      tooltipMeta: { chartType: 'treemap', unitSuffix: suffix },
      summaryText: res.data.length === 0 ? '无有效正值分组' : (res.data.length + ' 个一级分组 · 支持点击下钻')
    };
  }

  function buildTreemapTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const frameResults = tl.frames.map((f) => ({
      key: f.key,
      res: pivot.pivotTreemap(f.rows, mapping)
    }));
    const topNames = [];
    const seen = new Set();
    frameResults.forEach(({ res }) => {
      res.data.forEach((it) => {
        if (!seen.has(it.name)) {
          seen.add(it.name);
          topNames.push(it.name);
        }
      });
    });
    const colorMap = makeStableColorMap(topNames, palette);
    const meta = { chartType: 'treemap', unitSuffix: suffix };

    const frames = frameResults.map(({ key, res }) => {
      const coloredData = res.data.map((it) => {
        const c = colorMap[it.name] || palette[0];
        const copy = Object.assign({}, it, {
          itemStyle: { color: c, borderColor: theme.bg, borderWidth: 3, gapWidth: 4, borderRadius: 8 }
        });
        if (Array.isArray(it.children)) {
          copy.children = it.children.map((ch) => Object.assign({}, ch));
        }
        return copy;
      });
      const option = {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: Object.assign(baseTooltip(theme, 'item'), {
          formatter: '{b}: {c}' + suffix
        }),
        animationDuration: 300,
        animationDurationUpdate: 550,
        graphic: [
          buildTimelineWatermark(key, theme, 'treemap'),
          buildEmptyGraphic(coloredData.length === 0 ? '当前时间帧无有效正值分组' : '', theme)
        ],
        series: coloredData.length === 0 ? [] : [{
          name: mapping.x || '结构',
          type: 'treemap',
          left: 22,
          right: 22,
          top: 74,
          bottom: 22,
          roam: false,
          nodeClick: 'zoomToNode',
          breadcrumb: {
            show: coloredData.length > 0,
            bottom: 4,
            itemStyle: {
              color: theme.surfaceElevated,
              borderColor: theme.border,
              textStyle: { color: theme.textPrimary, fontSize: 11 }
            }
          },
          label: {
            show: true,
            formatter: '{b}\n{c}' + suffix,
            color: '#FFFFFF',
            fontSize: 12.5,
            lineHeight: 18,
            fontWeight: 500
          },
          upperLabel: {
            show: true,
            height: 24,
            color: theme.textPrimary,
            backgroundColor: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.45)',
            fontSize: 12,
            fontWeight: 600,
            padding: [2, 6]
          },
          itemStyle: {
            borderColor: theme.bg,
            borderWidth: 2,
            gapWidth: 2,
            borderRadius: 6
          },
          levels: [
            {
              itemStyle: { borderColor: theme.bg, borderWidth: 3, gapWidth: 4, borderRadius: 8 },
              upperLabel: { show: false }
            },
            {
              colorSaturation: [0.42, 0.72],
              itemStyle: { borderColor: theme.bg, borderWidth: 2, gapWidth: 2, borderRadius: 5 }
            }
          ],
          data: coloredData
        }]
      };
      return { key: key, option: option, tooltipMeta: meta };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧层级演进 · ' + topNames.length + ' 个一级分组',
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { topGroupCount: topNames.length }
      }
    };
  }

  function buildHeatmapOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotHeatmap(rows, mapping);
    const suffix = unitSuffix(mapping);
    const cellCount = res.xLabels.length * res.yLabels.length;

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        grid: { left: 32, right: 32, top: 76, bottom: 72, containLabel: true },
        xAxis: {
          type: 'category',
          data: res.xLabels,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11.5, rotate: res.xLabels.length > 7 ? 24 : 0 }
        },
        yAxis: {
          type: 'category',
          data: res.yLabels,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11.5 }
        },
        visualMap: {
          min: res.min,
          max: res.max,
          calculable: true,
          orient: 'horizontal',
          left: 'center',
          bottom: 16,
          itemWidth: 14,
          itemHeight: 160,
          textStyle: { color: theme.textSecondary, fontSize: 11 },
          inRange: { color: theme.heatmapRange }
        },
        series: [{
          name: mapping.y || '指标',
          type: 'heatmap',
          data: res.data,
          itemStyle: {
            borderColor: theme.bg,
            borderWidth: 2,
            borderRadius: 5
          },
          label: {
            show: opts.showLabels !== false && cellCount <= 80,
            color: theme.isDark ? '#F8FAFC' : '#0F172A',
            fontSize: 11,
            fontWeight: 500,
            formatter: suffix ? '{@[2]}%' : '{@[2]}'
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 14,
              shadowColor: hexToRgba(theme.accent, 0.45)
            }
          }
        }]
      },
      tooltipMeta: {
        chartType: 'heatmap',
        unitSuffix: suffix,
        xField: mapping.x || 'X',
        yField: mapping.series || mapping.x || 'Y',
        valField: mapping.y || '数值',
        xLabels: res.xLabels,
        yLabels: res.yLabels
      },
      summaryText: res.xLabels.length + ' × ' + res.yLabels.length + ' 交叉矩阵'
    };
  }

  function buildHeatmapTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const isShare = String(mapping.agg || '').toUpperCase() === 'SHARE';
    const xField = mapping.x;
    const yDimField = mapping.series || mapping.x;
    const valField = mapping.y;
    const agg = mapping.agg || 'SUM';

    const globalHeat = pivot.pivotHeatmap(rows, mapping);
    const xLabels = globalHeat.xLabels;
    const yLabels = globalHeat.yLabels;
    const cellCount = xLabels.length * yLabels.length;

    let globalMin = Infinity;
    let globalMax = -Infinity;
    const perFrameData = tl.frames.map((f) => {
      const cellMap = new Map();
      for (let i = 0; i < f.rows.length; i++) {
        const row = f.rows[i];
        const xv = pivot.safeLabel(row[xField]);
        const yv = pivot.safeLabel(row[yDimField]);
        const key = xv + '\u0001' + yv;
        if (!cellMap.has(key)) cellMap.set(key, []);
        cellMap.get(key).push(row[valField]);
      }
      const rawCells = [];
      let totalAll = 0;
      for (let xi = 0; xi < xLabels.length; xi++) {
        for (let yi = 0; yi < yLabels.length; yi++) {
          const key = xLabels[xi] + '\u0001' + yLabels[yi];
          const val = cellMap.has(key) ? pivot.aggregateValues(cellMap.get(key), isShare ? 'SUM' : agg) : 0;
          rawCells.push([xi, yi, val]);
          totalAll += Math.max(0, val);
        }
      }
      const data = rawCells.map(([xi, yi, v]) => {
        const val = isShare ? (totalAll > 0 ? pivot.roundSmart((Math.max(0, v) / totalAll) * 100) : 0) : pivot.safeFinite(v, 0);
        if (val < globalMin) globalMin = val;
        if (val > globalMax) globalMax = val;
        return [xi, yi, val];
      });
      return { key: f.key, data: data };
    });

    if (!Number.isFinite(globalMin)) globalMin = 0;
    if (!Number.isFinite(globalMax)) globalMax = 0;
    if (globalMin === globalMax) globalMax = globalMin + 1;
    const vMin = pivot.roundSmart(globalMin);
    const vMax = pivot.roundSmart(globalMax);

    const meta = {
      chartType: 'heatmap',
      unitSuffix: suffix,
      xField: xField || 'X',
      yField: yDimField || 'Y',
      valField: valField || '数值',
      xLabels: xLabels,
      yLabels: yLabels
    };

    const frames = perFrameData.map(({ key, data }) => ({
      key: key,
      tooltipMeta: meta,
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        grid: { left: 32, right: 32, top: 76, bottom: 72, containLabel: true },
        xAxis: {
          type: 'category',
          data: xLabels,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11.5, rotate: xLabels.length > 7 ? 24 : 0 }
        },
        yAxis: {
          type: 'category',
          data: yLabels,
          splitArea: { show: false },
          axisLine: { lineStyle: { color: theme.axisLine } },
          axisTick: { show: false },
          axisLabel: { color: theme.textSecondary, fontSize: 11.5 }
        },
        visualMap: {
          min: vMin,
          max: vMax,
          calculable: true,
          orient: 'horizontal',
          left: 'center',
          bottom: 16,
          itemWidth: 14,
          itemHeight: 160,
          textStyle: { color: theme.textSecondary, fontSize: 11 },
          inRange: { color: theme.heatmapRange }
        },
        graphic: [buildTimelineWatermark(key, theme, 'heatmap')],
        animationDuration: 300,
        animationDurationUpdate: 480,
        series: [{
          name: valField || '指标',
          type: 'heatmap',
          data: data,
          itemStyle: {
            borderColor: theme.bg,
            borderWidth: 2,
            borderRadius: 5
          },
          label: {
            show: opts.showLabels !== false && cellCount <= 80,
            color: theme.isDark ? '#F8FAFC' : '#0F172A',
            fontSize: 11,
            fontWeight: 500,
            formatter: suffix ? '{@[2]}%' : '{@[2]}'
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 14,
              shadowColor: hexToRgba(theme.accent, 0.45)
            }
          }
        }]
      }
    }));

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧矩阵演进 · ' + xLabels.length + ' × ' + yLabels.length,
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { min: vMin, max: vMax, xLabels: xLabels, yLabels: yLabels }
      }
    };
  }

  function buildFunnelOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotFunnel(rows, mapping);
    const suffix = unitSuffix(mapping);
    const data = res.items.map((it, idx) => ({
      name: it.name,
      value: it.value,
      convFromPrev: it.convFromPrev,
      convFromTop: it.convFromTop,
      itemStyle: {
        color: makeLinearGradient(0, 0, 1, 0, hexToRgba(palette[idx % palette.length], 0.85), palette[idx % palette.length])
      }
    }));

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        legend: baseLegend(theme, res.items.map((it) => it.name), true),
        animationDuration: 720,
        series: [{
          name: mapping.y || '漏斗',
          type: 'funnel',
          left: '14%',
          right: '14%',
          top: 78,
          bottom: 34,
          minSize: '18%',
          maxSize: '92%',
          sort: 'none',
          gap: 4,
          label: {
            show: true,
            position: 'inside',
            color: '#FFFFFF',
            fontSize: 12.5,
            fontWeight: 600,
            formatter: '{b}  {c}' + suffix
          },
          itemStyle: {
            borderColor: theme.bg,
            borderWidth: 2,
            borderRadius: 4
          },
          emphasis: {
            label: { fontSize: 14 }
          },
          data: data
        }]
      },
      tooltipMeta: { chartType: 'funnel', unitSuffix: suffix, valField: mapping.y || '数值' },
      summaryText: res.items.length + ' 个阶段 · 顶部→底部转化'
    };
  }

  function buildFunnelTimeline(rows, mapping, theme, palette, opts, tl) {
    const suffix = unitSuffix(mapping);
    const isShare = String(mapping.agg || '').toUpperCase() === 'SHARE';
    const xField = mapping.x;
    const yField = mapping.y;
    const agg = mapping.agg || 'SUM';

    const globalRes = pivot.pivotFunnel(rows, mapping);
    const stageNames = globalRes.items.map((it) => it.name);
    const colorMap = makeStableColorMap(stageNames, palette);

    let globalMax = 0;
    const perFrameItems = tl.frames.map((f) => {
      const map = new Map();
      for (let i = 0; i < f.rows.length; i++) {
        const row = f.rows[i];
        const name = pivot.safeLabel(row[xField]);
        if (!map.has(name)) map.set(name, []);
        map.get(name).push(row[yField]);
      }
      let items = stageNames.map((name) => ({
        name: name,
        value: Math.max(0, map.has(name) ? pivot.aggregateValues(map.get(name), isShare ? 'SUM' : agg) : 0)
      }));
      if (isShare) {
        const total = items.reduce((s, it) => s + it.value, 0);
        items = items.map((it) => ({
          name: it.name,
          value: total > 0 ? pivot.roundSmart((it.value / total) * 100) : 0
        }));
      }
      const topVal = items.length ? items[0].value : 0;
      const enriched = items.map((it, idx) => {
        const prevVal = idx === 0 ? it.value : items[idx - 1].value;
        const val = pivot.roundSmart(it.value);
        if (val > globalMax) globalMax = val;
        return {
          name: it.name,
          value: val,
          convFromPrev: idx === 0 ? (it.value > 0 ? 100 : 0) : (prevVal > 0 ? pivot.roundSmart((it.value / prevVal) * 100) : 0),
          convFromTop: topVal > 0 ? pivot.roundSmart((it.value / topVal) * 100) : 0
        };
      });
      return { key: f.key, items: enriched };
    });

    const lockedMax = globalMax > 0 ? pivot.roundSmart(globalMax) : 100;
    const meta = { chartType: 'funnel', unitSuffix: suffix, valField: yField || '数值' };

    const frames = perFrameItems.map(({ key, items }) => {
      const data = items.map((it) => {
        const c = colorMap[it.name] || palette[0];
        return {
          name: it.name,
          value: it.value,
          convFromPrev: it.convFromPrev,
          convFromTop: it.convFromTop,
          itemStyle: {
            color: makeLinearGradient(0, 0, 1, 0, hexToRgba(c, 0.85), c)
          }
        };
      });
      return {
        key: key,
        tooltipMeta: meta,
        option: {
          backgroundColor: theme.bg,
          color: palette,
          title: baseTitle(theme, opts.title, opts.subtitle),
          tooltip: baseTooltip(theme, 'item'),
          legend: baseLegend(theme, stageNames, true),
          graphic: [buildTimelineWatermark(key, theme, 'funnel')],
          animationDuration: 300,
          animationDurationUpdate: 560,
          series: [{
            name: yField || '漏斗',
            type: 'funnel',
            left: '14%',
            right: '14%',
            top: 78,
            bottom: 34,
            min: 0,
            max: lockedMax,
            minSize: '14%',
            maxSize: '92%',
            sort: 'none',
            gap: 4,
            label: {
              show: true,
              position: 'inside',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 600,
              formatter: '{b}  {c}' + suffix
            },
            itemStyle: {
              borderColor: theme.bg,
              borderWidth: 2,
              borderRadius: 4
            },
            emphasis: {
              label: { fontSize: 14 }
            },
            data: data
          }]
        }
      };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧漏斗演进 · ' + stageNames.length + ' 个阶段',
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { min: 0, max: lockedMax }
      }
    };
  }

  function buildRadarOption(rows, mapping, theme, palette, opts, fields) {
    const res = pivot.pivotRadar(rows, mapping, fields);

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        legend: baseLegend(theme, res.series.map((s) => s.name), true),
        radar: {
          center: ['50%', '56%'],
          radius: '64%',
          splitNumber: 4,
          shape: 'polygon',
          indicator: res.indicators,
          axisName: {
            color: theme.textPrimary,
            fontSize: 12,
            fontWeight: 500
          },
          splitArea: {
            areaStyle: {
              color: theme.isDark
                ? ['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.01)']
                : ['rgba(15,23,42,0.03)', 'rgba(255,255,255,0.4)']
            }
          },
          axisLine: { lineStyle: { color: theme.axisLine } },
          splitLine: { lineStyle: { color: theme.splitLine } }
        },
        animationDuration: 720,
        series: [{
          name: '多维雷达对比',
          type: 'radar',
          symbol: 'circle',
          symbolSize: 6,
          data: res.series.map((s, idx) => {
            const c = palette[idx % palette.length];
            return {
              name: s.name,
              value: s.value,
              rawValue: s.rawValue,
              lineStyle: { width: 2.2, color: c },
              itemStyle: { color: c },
              areaStyle: { color: hexToRgba(c, 0.22) }
            };
          })
        }]
      },
      tooltipMeta: {
        chartType: 'radar',
        indicators: res.indicators.map((ind) => ind.name),
        rawMaxes: res.rawMaxes
      },
      summaryText: (res.mode === 'multi-metric' ? res.indicators.length + ' 项指标归一化对比' : res.indicators.length + ' 个维度归一化对比') +
        (res.effectiveAgg && mapping.agg && String(mapping.agg).toUpperCase() !== res.effectiveAgg ? '（按 ' + res.effectiveAgg + ' 聚合）' : '') +
        (res.hasNegative ? ' · 负值已归零' : '')
    };
  }

  function buildRadarTimeline(rows, mapping, theme, palette, opts, fields, tl) {
    const seriesField = mapping.series;
    const axisField = mapping.x && mapping.x !== seriesField ? mapping.x : '';
    const agg = mapping.agg || 'SUM';
    const numericMetrics = (fields || []).filter((f) => f.type === 'metric').map((f) => f.name);
    const isMultiMetricMode = !axisField && numericMetrics.length >= 3;

    const globalRadar = pivot.pivotRadar(rows, mapping, fields);
    const groups = globalRadar.series.map((s) => s.name);
    const indicatorNames = globalRadar.indicators.map((ind) => ind.name);
    const colorMap = makeStableColorMap(groups, palette);
    const effAgg = isMultiMetricMode
      ? ((agg === 'SHARE' || agg === 'COUNT' || agg === 'DISTINCT') ? 'AVG' : agg)
      : (agg === 'SHARE' ? 'SUM' : agg);

    const frameRawMatrices = tl.frames.map((f) => {
      const groupMap = new Map();
      for (let i = 0; i < f.rows.length; i++) {
        const r = f.rows[i];
        const g = pivot.safeLabel(r[seriesField]);
        if (!groupMap.has(g)) groupMap.set(g, []);
        groupMap.get(g).push(r);
      }
      const rawMatrix = groups.map((g) => {
        const gRows = groupMap.get(g) || [];
        if (isMultiMetricMode) {
          return indicatorNames.map((m) => pivot.aggregateValues(gRows.map((r) => r[m]), effAgg));
        }
        const catField = axisField || mapping.x || seriesField;
        const yField = mapping.y;
        return indicatorNames.map((cat) => {
          const matched = gRows.filter((r) => pivot.safeLabel(r[catField]) === cat).map((r) => r[yField]);
          return pivot.aggregateValues(matched, effAgg);
        });
      });
      return { key: f.key, rawMatrix: rawMatrix };
    });

    const globalRawMaxes = indicatorNames.map((_, mi) => {
      let mx = 0;
      frameRawMatrices.forEach(({ rawMatrix }) => {
        rawMatrix.forEach((rowVals) => {
          if (rowVals[mi] > mx) mx = rowVals[mi];
        });
      });
      return mx > 0 ? pivot.roundSmart(mx * 1.18) : 100;
    });

    const indicators = indicatorNames.map((name) => ({ name: name, max: 100 }));
    const meta = {
      chartType: 'radar',
      indicators: indicatorNames,
      rawMaxes: globalRawMaxes
    };

    const frames = frameRawMatrices.map(({ key, rawMatrix }) => ({
      key: key,
      tooltipMeta: meta,
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        legend: baseLegend(theme, groups, true),
        radar: {
          center: ['50%', '56%'],
          radius: '64%',
          splitNumber: 4,
          shape: 'polygon',
          indicator: indicators,
          axisName: {
            color: theme.textPrimary,
            fontSize: 12,
            fontWeight: 500
          },
          splitArea: {
            areaStyle: {
              color: theme.isDark
                ? ['rgba(255,255,255,0.03)', 'rgba(255,255,255,0.01)']
                : ['rgba(15,23,42,0.03)', 'rgba(255,255,255,0.4)']
            }
          },
          axisLine: { lineStyle: { color: theme.axisLine } },
          splitLine: { lineStyle: { color: theme.splitLine } }
        },
        graphic: [buildTimelineWatermark(key, theme, 'radar')],
        animationDuration: 300,
        animationDurationUpdate: 550,
        series: [{
          name: '多维雷达对比',
          type: 'radar',
          symbol: 'circle',
          symbolSize: 6,
          data: groups.map((g, gi) => {
            const c = colorMap[g] || palette[0];
            const rawVals = rawMatrix[gi];
            const normVals = rawVals.map((v, mi) => pivot.roundSmart((Math.max(0, v) / globalRawMaxes[mi]) * 100));
            return {
              name: g,
              value: normVals,
              rawValue: rawVals,
              lineStyle: { width: 2.2, color: c },
              itemStyle: { color: c },
              areaStyle: { color: hexToRgba(c, 0.22) }
            };
          })
        }]
      }
    }));

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧雷达演进 · ' + indicatorNames.length + ' 个维度锁定' +
        (effAgg !== String(agg).toUpperCase() ? '（按 ' + effAgg + ' 聚合）' : '') +
        (frameRawMatrices.some((fr) => fr.rawMatrix.some((arr) => arr.some((v) => v < 0))) ? ' · 负值已归零' : ''),
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { rawMaxes: globalRawMaxes, indicators: indicatorNames }
      }
    };
  }

  function buildScatterOption(rows, mapping, theme, palette, opts) {
    const res = pivot.pivotScatter(rows, mapping);
    const sSpan = Math.max(0.0001, res.sizeMax - res.sizeMin);

    const groupedSeries = res.groups.map((group, idx) => {
      const color = palette[idx % palette.length];
      const pts = res.points
        .filter((p) => p.group === group)
        .map((p) => {
          const sz = p.size > 0
            ? Math.round(14 + Math.sqrt(Math.max(0, Math.min(1, res.sizeMax === res.sizeMin ? 0.5 : (p.size - res.sizeMin) / sSpan))) * 34)
            : 10;
          return {
            id: p.id,
            name: p.name,
            value: [p.x, p.y, p.size],
            symbolSize: sz
          };
        });

      return {
        name: group,
        type: 'scatter',
        data: pts,
        itemStyle: {
          color: hexToRgba(color, 0.72),
          borderColor: color,
          borderWidth: 1.5,
          shadowBlur: theme.isDark ? 10 : 0,
          shadowColor: theme.isDark ? hexToRgba(color, 0.35) : 'transparent'
        },
        emphasis: {
          scale: 1.25,
          itemStyle: { borderColor: theme.textPrimary, borderWidth: 2 }
        },
        markLine: idx === 0 && res.points.length >= 2 ? {
          symbol: 'none',
          silent: true,
          lineStyle: { type: 'dashed', color: hexToRgba(theme.accent, 0.5), width: 1.2 },
          label: { color: theme.accent, fontSize: 10.5 },
          data: [
            { xAxis: res.xMean, name: 'X均值' },
            { yAxis: res.yMean, name: 'Y均值' }
          ]
        } : undefined
      };
    });

    return {
      option: {
        backgroundColor: theme.bg,
        color: palette,
        title: baseTitle(theme, opts.title, opts.subtitle),
        tooltip: baseTooltip(theme, 'item'),
        legend: baseLegend(theme, res.groups, res.groups.length > 1),
        grid: { left: 56, right: 38, top: 78, bottom: 52, containLabel: true },
        xAxis: {
          type: 'value',
          name: res.xName || '',
          nameLocation: 'middle',
          nameGap: 30,
          nameTextStyle: { color: theme.textSecondary, fontSize: 11.5 },
          scale: true,
          axisLine: { lineStyle: { color: theme.axisLine } },
          splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
          axisLabel: { color: theme.textSecondary, fontSize: 11 }
        },
        yAxis: {
          type: 'value',
          name: res.yName || '',
          nameTextStyle: { color: theme.textSecondary, fontSize: 11.5 },
          scale: true,
          axisLine: { show: false },
          splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
          axisLabel: { color: theme.textSecondary, fontSize: 11 }
        },
        animationDuration: 680,
        series: groupedSeries
      },
      tooltipMeta: {
        chartType: 'scatter',
        xName: res.xName || 'X',
        yName: res.yName || 'Y',
        sizeName: res.sizeName || '气泡大小'
      },
      summaryText: res.points.length + ' 个气泡 · 均值象限虚线'
    };
  }

  function buildScatterTimeline(rows, mapping, theme, palette, opts, tl) {
    const scMapping = Object.assign({}, mapping, { excludeNameFields: [tl.timeField] });
    const globalRes = pivot.pivotScatter(rows, scMapping);
    const groups = globalRes.groups;
    const colorMap = makeStableColorMap(groups, palette);

    let xMinRaw = Infinity;
    let xMaxRaw = -Infinity;
    let yMinRaw = Infinity;
    let yMaxRaw = -Infinity;
    globalRes.points.forEach((p) => {
      if (p.x < xMinRaw) xMinRaw = p.x;
      if (p.x > xMaxRaw) xMaxRaw = p.x;
      if (p.y < yMinRaw) yMinRaw = p.y;
      if (p.y > yMaxRaw) yMaxRaw = p.y;
    });
    const xBounds = buildPaddedRange(xMinRaw, xMaxRaw, 0.08);
    const yBounds = buildPaddedRange(yMinRaw, yMaxRaw, 0.08);
    const sMin = globalRes.sizeMin;
    const sMax = globalRes.sizeMax;
    const sSpan = Math.max(0.0001, sMax - sMin);

    const meta = {
      chartType: 'scatter',
      xName: globalRes.xName || 'X',
      yName: globalRes.yName || 'Y',
      sizeName: globalRes.sizeName || '气泡大小'
    };

    const frames = tl.frames.map((f) => {
      const fRes = pivot.pivotScatter(f.rows, scMapping);
      const groupedSeries = groups.map((group, idx) => {
        const color = colorMap[group] || palette[0];
        const pts = fRes.points
          .filter((p) => p.group === group)
          .sort((a, b) => pivot.compareSmartLabel(a.name, b.name))
          .map((p) => {
            const sz = p.size > 0
              ? Math.round(14 + Math.sqrt(Math.max(0, Math.min(1, sMax === sMin ? 0.5 : (p.size - sMin) / sSpan))) * 34)
              : 10;
            return {
              id: p.id,
              name: p.name,
              value: [p.x, p.y, p.size],
              symbolSize: sz
            };
          });
        return {
          name: group,
          type: 'scatter',
          data: pts,
          itemStyle: {
            color: hexToRgba(color, 0.74),
            borderColor: color,
            borderWidth: 1.5,
            shadowBlur: theme.isDark ? 10 : 0,
            shadowColor: theme.isDark ? hexToRgba(color, 0.35) : 'transparent'
          },
          emphasis: {
            scale: 1.25,
            itemStyle: { borderColor: theme.textPrimary, borderWidth: 2 }
          },
          markLine: idx === 0 && globalRes.points.length >= 2 ? {
            symbol: 'none',
            silent: true,
            lineStyle: { type: 'dashed', color: hexToRgba(theme.accent, 0.45), width: 1.2 },
            label: { color: theme.accent, fontSize: 10.5 },
            data: [
              { xAxis: globalRes.xMean, name: 'X均值' },
              { yAxis: globalRes.yMean, name: 'Y均值' }
            ]
          } : undefined
        };
      });

      return {
        key: f.key,
        tooltipMeta: meta,
        option: {
          backgroundColor: theme.bg,
          color: palette,
          title: baseTitle(theme, opts.title, opts.subtitle),
          tooltip: baseTooltip(theme, 'item'),
          legend: baseLegend(theme, groups, groups.length > 1),
          grid: { left: 56, right: 38, top: 78, bottom: 52, containLabel: true },
          xAxis: {
            type: 'value',
            name: globalRes.xName || '',
            nameLocation: 'middle',
            nameGap: 30,
            nameTextStyle: { color: theme.textSecondary, fontSize: 11.5 },
            min: xBounds.min,
            max: xBounds.max,
            axisLine: { lineStyle: { color: theme.axisLine } },
            splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
            axisLabel: { color: theme.textSecondary, fontSize: 11 }
          },
          yAxis: {
            type: 'value',
            name: globalRes.yName || '',
            nameTextStyle: { color: theme.textSecondary, fontSize: 11.5 },
            min: yBounds.min,
            max: yBounds.max,
            axisLine: { show: false },
            splitLine: { lineStyle: { color: theme.splitLine, type: 'dashed' } },
            axisLabel: { color: theme.textSecondary, fontSize: 11 }
          },
          graphic: [buildTimelineWatermark(f.key, theme, 'scatter')],
          animationDuration: 300,
          animationDurationUpdate: globalRes.hasEntityDim ? 650 : 0,
          animationEasingUpdate: 'cubicInOut',
          series: groupedSeries
        }
      };
    });

    return {
      option: frames[0].option,
      timelineFrames: frames,
      tooltipMeta: meta,
      summaryText: frames.length + ' 帧气泡漂移 · ' + groups.length + ' 个分组' + (globalRes.hasEntityDim ? '' : '（无实体列，已禁跨帧补间）'),
      timelineMeta: {
        enabled: true,
        field: tl.timeField,
        mode: 'slice',
        frameCount: frames.length,
        frameKeys: frames.map((f) => f.key),
        lockedScale: { xMin: xBounds.min, xMax: xBounds.max, yMin: yBounds.min, yMax: yBounds.max, sizeMin: sMin, sizeMax: sMax }
      }
    };
  }

  function attachInteractiveTooltips(option, tooltipMeta) {
    if (!option || typeof option !== 'object') return option;
    const meta = tooltipMeta || {};
    const suffix = meta.unitSuffix || '';
    const ct = meta.chartType || '';
    const baseTip = Object.assign({}, option.tooltip || {}, { renderMode: 'richText' });

    function fmtNum(v) {
      if (v === null || v === undefined || v === '') return '-';
      const n = Number(v);
      if (!Number.isFinite(n)) return '-';
      return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    }

    if (ct === 'radar') {
      const indNames = Array.isArray(meta.indicators) ? meta.indicators : [];
      baseTip.formatter = function (params) {
        const d = params && params.data ? params.data : {};
        const rawVals = Array.isArray(d.rawValue) ? d.rawValue : [];
        const normVals = Array.isArray(d.value) ? d.value : [];
        const lines = [String(params.name || '')];
        for (let i = 0; i < indNames.length; i++) {
          const rv = rawVals[i] !== undefined ? fmtNum(rawVals[i]) : '-';
          const nv = normVals[i] !== undefined ? fmtNum(normVals[i]) : '-';
          lines.push(indNames[i] + '：' + rv + '（相对分 ' + nv + '）');
        }
        return lines.join('\n');
      };
    } else if (ct === 'funnel') {
      baseTip.formatter = function (params) {
        const d = params && params.data ? params.data : {};
        const prev = d.convFromPrev !== undefined ? fmtNum(d.convFromPrev) + '%' : '-';
        const top = d.convFromTop !== undefined ? fmtNum(d.convFromTop) + '%' : '-';
        const lines = [
          String(params.name || ''),
          (meta.valField || '数值') + '：' + fmtNum(params.value) + suffix,
          '较上一步转化率：' + prev,
          '总转化率：' + top
        ];
        return lines.join('\n');
      };
    } else if (ct === 'scatter') {
      baseTip.formatter = function (params) {
        const d = params && params.data ? params.data : {};
        const vals = Array.isArray(params.value) ? params.value : [];
        const label = d.name ? (params.seriesName + ' · ' + d.name) : String(params.seriesName || '');
        return [
          label,
          (meta.xName || 'X') + '：' + fmtNum(vals[0]),
          (meta.yName || 'Y') + '：' + fmtNum(vals[1]),
          (meta.sizeName || '大小') + '：' + fmtNum(vals[2])
        ].join('\n');
      };
    } else if (ct === 'heatmap') {
      const xs = Array.isArray(meta.xLabels) ? meta.xLabels : [];
      const ys = Array.isArray(meta.yLabels) ? meta.yLabels : [];
      baseTip.formatter = function (params) {
        const vals = Array.isArray(params.value) ? params.value : [];
        const xl = xs[vals[0]] !== undefined ? xs[vals[0]] : String(vals[0]);
        const yl = ys[vals[1]] !== undefined ? ys[vals[1]] : String(vals[1]);
        return [
          (meta.xField || 'X') + '：' + xl,
          (meta.yField || 'Y') + '：' + yl,
          (meta.valField || '数值') + '：' + fmtNum(vals[2]) + suffix
        ].join('\n');
      };
    } else if ((ct === 'line' || ct === 'bar' || ct === 'race') && suffix) {
      baseTip.formatter = function (params) {
        const list = Array.isArray(params) ? params : [params];
        if (!list.length) return '';
        const header = String(list[0].axisValueLabel || list[0].name || '');
        const lines = header ? [header] : [];
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          lines.push(String(it.seriesName || '') + '：' + fmtNum(it.value) + suffix);
        }
        return lines.join('\n');
      };
    }

    return Object.assign({}, option, { tooltip: baseTip });
  }

  function buildChartOption(params) {
    const chartType = params.chartType || 'bar';
    const rawRows = params.rows || [];
    const filteredRows = pivot.applyFilters(rawRows, params.filters || {});
    const fields = params.fields || [];
    const mapping = pivot.smartMapForChart(chartType, params.mapping || {}, fields);
    const theme = getTheme(params.themeId || 'obsidian');
    const palette = getPalette(theme, params.paletteId || 'theme');
    const opts = {
      title: params.title || '',
      subtitle: params.subtitle || '',
      smooth: params.smooth !== false,
      showLabels: Boolean(params.showLabels)
    };

    const rowsToUse = filteredRows.length ? filteredRows : [];
    const tl = (chartType !== 'race' && mapping.time)
      ? pivot.getTimelineFrames(rowsToUse, mapping.time)
      : { timeField: '', keys: [], frames: [] };
    const useTimeline = chartType !== 'race' && tl.frames.length > 1;
    let built;

    if (chartType === 'race') {
      built = buildRaceOption(rowsToUse, mapping, theme, palette, opts);
    } else if (useTimeline) {
      if (chartType === 'line') built = buildLineTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'bar') built = buildBarTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'sankey') built = buildSankeyTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'treemap') built = buildTreemapTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'heatmap') built = buildHeatmapTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'funnel') built = buildFunnelTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else if (chartType === 'radar') built = buildRadarTimeline(rowsToUse, mapping, theme, palette, opts, fields, tl);
      else if (chartType === 'scatter') built = buildScatterTimeline(rowsToUse, mapping, theme, palette, opts, tl);
      else built = buildBarTimeline(rowsToUse, mapping, theme, palette, opts, tl);
    } else {
      if (chartType === 'line') built = buildLineOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'bar') built = buildBarOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'sankey') built = buildSankeyOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'treemap') built = buildTreemapOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'heatmap') built = buildHeatmapOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'funnel') built = buildFunnelOption(rowsToUse, mapping, theme, palette, opts);
      else if (chartType === 'radar') built = buildRadarOption(rowsToUse, mapping, theme, palette, opts, fields);
      else if (chartType === 'scatter') built = buildScatterOption(rowsToUse, mapping, theme, palette, opts);
      else built = buildBarOption(rowsToUse, mapping, theme, palette, opts);
    }

    const timelineFrames = built.timelineFrames || null;
    const timelineMeta = built.timelineMeta || {
      enabled: false,
      field: mapping.time || '',
      mode: 'none',
      frameCount: timelineFrames ? timelineFrames.length : 0,
      frameKeys: timelineFrames ? timelineFrames.map((f) => f.key) : [],
      lockedScale: null
    };

    return {
      option: built.option,
      timelineFrames: timelineFrames,
      raceFrames: built.raceFrames || (chartType === 'race' ? timelineFrames : null),
      timelineMeta: timelineMeta,
      tooltipMeta: built.tooltipMeta || { chartType: chartType, unitSuffix: unitSuffix(mapping) },
      mapping: mapping,
      theme: theme,
      meta: {
        chartType: chartType,
        filteredCount: filteredRows.length,
        totalCount: rawRows.length,
        summaryText: built.summaryText || ''
      }
    };
  }

  return {
    THEMES: THEMES,
    PALETTE_PRESETS: PALETTE_PRESETS,
    CHART_CATALOG: CHART_CATALOG,
    getTheme: getTheme,
    getPalette: getPalette,
    hexToRgba: hexToRgba,
    attachInteractiveTooltips: attachInteractiveTooltips,
    buildChartOption: buildChartOption
  };
});
