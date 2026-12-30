/* =====================================================================
 * charts.js — 原生 SVG 交互式图表渲染引擎（零外部依赖）
 * 包含：8 柱经营利润瀑布图、7×7 双因素敏感性热力矩阵、
 *       方案 A/B 双柱对比图、边际利润杠杆排名条形图
 * ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BizCharts = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v != null) node.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function fmtWanShort(val, decimals = 1) {
    if (val === null || !Number.isFinite(val)) return '—';
    if (decimals === 1 && Math.abs(val) < 500) return '¥0.0万';
    const w = val / 1e4;
    const sign = w < 0 ? '-' : '';
    const abs = Math.abs(w);
    if (abs >= 1000) return `${sign}¥${Math.round(abs).toLocaleString('zh-CN')}万`;
    return `${sign}¥${abs.toFixed(decimals)}万`;
  }

  function fmtSignedWanShort(val, decimals = 1) {
    if (val === null || !Number.isFinite(val)) return '—';
    if (Math.abs(val) < (decimals === 1 ? 500 : 50)) return '¥0';
    return `${val > 0 ? '+' : ''}${fmtWanShort(val, decimals)}`;
  }

  function fmtMoneyYuan(val) {
    if (val === null || !Number.isFinite(val)) return '—';
    const sign = val < 0 ? '-' : '';
    return `${sign}¥${Math.round(Math.abs(val)).toLocaleString('zh-CN')}`;
  }

  function fmtPct(ratio) {
    if (ratio === null || !Number.isFinite(ratio)) return '—';
    return `${(ratio * 100).toFixed(1)}%`;
  }

  // 在图表容器内创建或复用浮动 Tooltip
  function ensureTooltip(container) {
    let tip = container.querySelector('.chart-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'chart-tooltip';
      tip.setAttribute('aria-hidden', 'true');
      container.appendChild(tip);
    }
    return tip;
  }

  function positionTooltip(container, tip, clientX, clientY) {
    const rect = container.getBoundingClientRect();
    let x = clientX - rect.left + 14;
    let y = clientY - rect.top - 12;
    const tipW = tip.offsetWidth || 210;
    const tipH = tip.offsetHeight || 96;
    if (x + tipW > rect.width - 8) {
      x = clientX - rect.left - tipW - 14;
    }
    if (x < 6) x = 6;
    if (y + tipH > rect.height - 6) {
      y = rect.height - tipH - 6;
    }
    if (y < 6) y = 6;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  }

  /**
   * 1. 经营利润瀑布图（原生 SVG，8 柱严格守恒）
   */
  function renderWaterfall(container, result) {
    if (!container || !result) return;
    container.innerHTML = '';
    const tip = ensureTooltip(container);

    const steps = result.waterfallSteps;
    const width = 820;
    const height = 340;
    const pad = { top: 38, right: 20, bottom: 56, left: 66 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    // 计算纵轴范围（兼顾负利润）
    let minVal = 0;
    let maxVal = 0;
    for (const s of steps) {
      minVal = Math.min(minVal, s.start, s.end);
      maxVal = Math.max(maxVal, s.start, s.end);
    }
    if (maxVal - minVal < 1000) {
      maxVal = 1000;
      minVal = 0;
    }
    const span = maxVal - minVal;
    const yMax = maxVal + span * 0.14;
    const yMin = minVal < 0 ? minVal - span * 0.14 : 0;
    const ySpan = Math.max(1, yMax - yMin);

    const toY = (v) => pad.top + ((yMax - v) / ySpan) * plotH;
    const zeroY = toY(0);

    const svg = el(
      'svg',
      {
        viewBox: `0 0 ${width} ${height}`,
        class: 'biz-svg waterfall-svg',
        role: 'img',
        'aria-label': '经营利润瀑布图',
      },
      container
    );

    // 渐变定义
    const defs = el('defs', {}, svg);
    const makeGrad = (id, c1, c2) => {
      const g = el('linearGradient', { id, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
      el('stop', { offset: '0%', 'stop-color': c1 }, g);
      el('stop', { offset: '100%', 'stop-color': c2 }, g);
    };
    makeGrad('wf-gold', '#E5C682', '#A8823B');
    makeGrad('wf-emerald', '#3DE6B6', '#1B9A77');
    makeGrad('wf-coral', '#F47B7B', '#B83D3D');
    makeGrad('wf-deduct', '#D87272', '#8F3F49');
    makeGrad('wf-cogs', '#9B89B3', '#5D4E75');

    // 背景水平网格线
    const tickCount = 5;
    for (let i = 0; i <= tickCount; i++) {
      const val = yMin + (ySpan * i) / tickCount;
      const y = toY(val);
      el(
        'line',
        {
          x1: pad.left,
          y1: y,
          x2: width - pad.right,
          y2: y,
          class: 'wf-grid-line',
        },
        svg
      );
      const t = el(
        'text',
        {
          x: pad.left - 10,
          y: y + 4,
          'text-anchor': 'end',
          class: 'wf-axis-label',
        },
        svg
      );
      t.textContent = fmtWanShort(val, Math.abs(val) >= 1e6 ? 0 : 1);
    }

    // 零基准线强调
    el(
      'line',
      {
        x1: pad.left,
        y1: zeroY,
        x2: width - pad.right,
        y2: zeroY,
        class: yMin < 0 ? 'wf-zero-line wf-zero-active' : 'wf-zero-line',
      },
      svg
    );

    // 净销售额参考虚线标签（位于退货扣减柱与商品成本柱交界）
    const netSalesY = toY(result.netSales);
    if (result.netSales > 0) {
      el(
        'line',
        {
          x1: pad.left,
          y1: netSalesY,
          x2: width - pad.right,
          y2: netSalesY,
          class: 'wf-ref-line',
        },
        svg
      );
      const refLbl = el(
        'text',
        {
          x: width - pad.right - 2,
          y: Math.max(pad.top + 10, netSalesY - 5),
          'text-anchor': 'end',
          class: 'wf-ref-label',
        },
        svg
      );
      refLbl.textContent = `净销售额 ${fmtWanShort(result.netSales)}`;
    }

    const slotW = plotW / steps.length;
    const barW = Math.min(62, slotW * 0.62);

    // 先画连接桥（虚线）
    for (let i = 0; i < steps.length - 1; i++) {
      const cur = steps[i];
      const next = steps[i + 1];
      const x1 = pad.left + i * slotW + slotW / 2 + barW / 2;
      const x2 = pad.left + (i + 1) * slotW + slotW / 2 - barW / 2;
      const y = toY(cur.end);
      el(
        'line',
        {
          x1,
          y1: y,
          x2,
          y2: y,
          class: 'wf-connector',
        },
        svg
      );
    }

    // 绘制 8 根柱子
    steps.forEach((s, i) => {
      const cx = pad.left + i * slotW + slotW / 2;
      const x = cx - barW / 2;
      const yTop = toY(Math.max(s.start, s.end));
      const yBot = toY(Math.min(s.start, s.end));
      const h = Math.max(2, yBot - yTop);

      let fill = 'url(#wf-deduct)';
      if (s.type === 'start') fill = 'url(#wf-gold)';
      else if (s.type === 'total') fill = s.value >= 0 ? 'url(#wf-emerald)' : 'url(#wf-coral)';
      else if (s.key === 'cogs') fill = 'url(#wf-cogs)';

      const g = el('g', { class: 'wf-bar-group', tabindex: '0' }, svg);

      // 透明宽热区方便 hover
      el(
        'rect',
        {
          x: pad.left + i * slotW + 2,
          y: pad.top,
          width: slotW - 4,
          height: plotH + 40,
          fill: 'transparent',
        },
        g
      );

      el(
        'rect',
        {
          x,
          y: yTop,
          width: barW,
          height: h,
          rx: 5,
          fill,
          class: 'wf-bar-rect',
        },
        g
      );

      // 柱顶/柱底金额标签
      const isNegativeTotal = s.type === 'total' && s.value < 0;
      const labelY = isNegativeTotal ? yBot + 15 : yTop - 7;
      const valText =
        s.type === 'start' || s.type === 'total'
          ? fmtWanShort(s.value, 1)
          : fmtSignedWanShort(s.value, 1);
      const valColorClass =
        s.type === 'total'
          ? s.value >= 0
            ? 'wf-val-profit'
            : 'wf-val-loss'
          : s.type === 'start'
            ? 'wf-val-gold'
            : 'wf-val-deduct';

      const vt = el(
        'text',
        {
          x: cx,
          y: Math.max(pad.top - 12, labelY),
          'text-anchor': 'middle',
          class: `wf-bar-value ${valColorClass}`,
        },
        g
      );
      vt.textContent = valText;

      // X 轴标签
      const xl = el(
        'text',
        {
          x: cx,
          y: height - 30,
          'text-anchor': 'middle',
          class: 'wf-x-label',
        },
        g
      );
      xl.textContent = s.shortLabel;

      // 占 GMV 百分比副标签
      const pctGmv = result.totalGmv > 0 ? Math.abs(s.value) / result.totalGmv : 0;
      const sub = el(
        'text',
        {
          x: cx,
          y: height - 13,
          'text-anchor': 'middle',
          class: 'wf-x-sub',
        },
        g
      );
      sub.textContent =
        s.type === 'start'
          ? '100%'
          : s.type === 'total'
            ? `${s.value < 0 ? '-' : ''}${(pctGmv * 100).toFixed(1)}%`
            : `-${(pctGmv * 100).toFixed(1)}%`;

      // 交互 Tooltip
      const showTip = (ev) => {
        const gmvRatio = result.totalGmv > 0 ? s.value / result.totalGmv : 0;
        const netRatio = result.netSales > 0 ? s.value / result.netSales : 0;
        const signClass = s.type === 'start' ? 'gold' : s.value >= 0 ? 'profit' : 'loss';
        tip.innerHTML = `
          <div class="tt-title">${s.label}</div>
          <div class="tt-main ${signClass}">${fmtWanShort(s.value, 2)} <span class="tt-yuan">(${fmtMoneyYuan(s.value)})</span></div>
          <div class="tt-row"><span>占总 GMV 比例</span><span>${fmtPct(Math.abs(gmvRatio))}</span></div>
          <div class="tt-row"><span>占净销售额比例</span><span>${result.netSales > 0 ? fmtPct(Math.abs(netRatio)) : '—'}</span></div>
          ${s.key === 'fulfillmentCost' ? `<div class="tt-note">按发货单 ${Math.round(result.shippedOrders).toLocaleString('zh-CN')} 单计提</div>` : ''}
          ${s.key === 'totalGmv' ? `<div class="tt-note">付费 ${fmtWanShort(result.paidGmv)} + 自然 ${fmtWanShort(result.organicGmv)}</div>` : ''}
          ${s.key === 'netProfit' ? `<div class="tt-note">瀑布守恒误差 ${result.conservationError.toExponential(1)}</div>` : ''}
        `;
        tip.classList.add('visible');
        if (ev && typeof ev.clientX === 'number') {
          positionTooltip(container, tip, ev.clientX, ev.clientY);
        }
      };

      const hideTip = () => tip.classList.remove('visible');

      g.addEventListener('pointerenter', showTip);
      g.addEventListener('pointermove', (ev) => {
        if (tip.classList.contains('visible')) {
          positionTooltip(container, tip, ev.clientX, ev.clientY);
        }
      });
      g.addEventListener('pointerleave', hideTip);
      g.addEventListener('focus', () => {
        const box = g.getBoundingClientRect();
        showTip({ clientX: box.left + box.width / 2, clientY: box.top + 10 });
      });
      g.addEventListener('blur', hideTip);
    });
  }

  /**
   * 2. 7×7 双因素敏感性热力矩阵（支持悬停 + 点击应用到沙盘）
   */
  function cellColor(cell, minProfit, maxProfit) {
    if (cell.status === 'loss') {
      const denom = Math.max(1, Math.abs(Math.min(minProfit, -1)));
      const intensity = Math.min(1, Math.abs(cell.netProfit) / denom);
      const alpha = 0.22 + intensity * 0.56;
      return `rgba(240, 100, 100, ${alpha.toFixed(3)})`;
    }
    if (cell.status === 'warning') {
      return 'rgba(232, 184, 75, 0.30)';
    }
    const denom = Math.max(1, maxProfit);
    const intensity = Math.min(1, cell.netProfit / denom);
    const alpha = 0.20 + intensity * 0.54;
    return `rgba(43, 212, 164, ${alpha.toFixed(3)})`;
  }

  function renderHeatmap(container, matrix, options = {}) {
    if (!container || !matrix) return;
    const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
    container.innerHTML = '';
    const tip = ensureTooltip(container);

    const wrap = document.createElement('div');
    wrap.className = 'hm-wrap';

    // Y 轴标题
    const yAxisTitle = document.createElement('div');
    yAxisTitle.className = 'hm-y-title';
    yAxisTitle.textContent = matrix.yLabel;
    wrap.appendChild(yAxisTitle);

    const gridArea = document.createElement('div');
    gridArea.className = 'hm-grid-area';

    const grid = document.createElement('div');
    grid.className = 'hm-grid';
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', matrix.title);

    // 逐行渲染（上方为较低退货率/较高 AOV：对于 discount_return 让小退货率在顶部？按数学常规或直觉，保留 matrix.rows 顺序并在顶部列标清晰展示）
    matrix.rows.forEach((row) => {
      const yLbl = document.createElement('div');
      yLbl.className = 'hm-axis-y';
      yLbl.textContent = row[0].yLabel;
      grid.appendChild(yLbl);

      row.forEach((cell) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `hm-cell status-${cell.status}${cell.isCenter ? ' is-center' : ''}`;
        btn.style.background = cellColor(cell, matrix.minProfit, matrix.maxProfit);
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute(
          'aria-label',
          `${matrix.xLabel} ${cell.xLabel}, ${matrix.yLabel} ${cell.yLabel}, 净利润 ${fmtWanShort(cell.netProfit)}, 净利率 ${fmtPct(cell.netMarginOnNet)}`
        );

        const pSpan = document.createElement('span');
        pSpan.className = 'hm-val';
        pSpan.textContent = fmtWanShort(cell.netProfit, Math.abs(cell.netProfit) >= 1e6 ? 0 : 1).replace('¥', '');

        const mSpan = document.createElement('span');
        mSpan.className = 'hm-margin';
        mSpan.textContent = fmtPct(cell.netMarginOnNet);

        btn.appendChild(pSpan);
        btn.appendChild(mSpan);

        const showTip = (ev) => {
          const tone = cell.status === 'loss' ? 'loss' : cell.status === 'warning' ? 'gold' : 'profit';
          const statusLabel = cell.status === 'loss' ? '亏损红区' : cell.status === 'warning' ? '警戒微利 (<8%)' : '安全盈利';
          tip.innerHTML = `
            <div class="tt-title">${cell.isCenter ? '● 当前沙盘参数点' : statusLabel}</div>
            <div class="tt-main ${tone}">${fmtWanShort(cell.netProfit, 2)} <span class="tt-yuan">净利率 ${fmtPct(cell.netMarginOnNet)}</span></div>
            <div class="tt-row"><span>${matrix.xLabel}</span><span>${cell.xLabel}</span></div>
            <div class="tt-row"><span>${matrix.yLabel}</span><span>${cell.yLabel}</span></div>
            <div class="tt-row"><span>总 GMV</span><span>${fmtWanShort(cell.totalGmv, 1)}</span></div>
            <div class="tt-note">点击即可将此组合应用到沙盘</div>
          `;
          tip.classList.add('visible');
          if (ev && typeof ev.clientX === 'number') {
            positionTooltip(container, tip, ev.clientX, ev.clientY);
          }
        };

        btn.addEventListener('pointerenter', showTip);
        btn.addEventListener('pointermove', (ev) => {
          if (tip.classList.contains('visible')) {
            positionTooltip(container, tip, ev.clientX, ev.clientY);
          }
        });
        btn.addEventListener('pointerleave', () => tip.classList.remove('visible'));
        btn.addEventListener('click', () => {
          if (onSelect) onSelect(cell, matrix);
        });

        grid.appendChild(btn);
      });
    });

    // 左下角空白
    const corner = document.createElement('div');
    corner.className = 'hm-corner';
    corner.textContent = `${matrix.yLabel.slice(0, 2)}\\${matrix.xLabel.slice(0, 2)}`;
    grid.appendChild(corner);

    // X 轴刻度
    matrix.xValues.forEach((xv, xi) => {
      const xLbl = document.createElement('div');
      xLbl.className = `hm-axis-x${xi === matrix.centerXi ? ' is-center' : ''}`;
      xLbl.textContent = matrix.formatX(xv);
      grid.appendChild(xLbl);
    });

    gridArea.appendChild(grid);

    const xAxisTitle = document.createElement('div');
    xAxisTitle.className = 'hm-x-title';
    xAxisTitle.textContent = matrix.xLabel;
    gridArea.appendChild(xAxisTitle);

    wrap.appendChild(gridArea);
    container.appendChild(wrap);
  }

  /**
   * 3. 方案 A vs B 原生 SVG 双柱对比图
   */
  function renderCompareChart(container, resA, resB, labelA, labelB) {
    if (!container || !resA || !resB) return;
    container.innerHTML = '';

    const items = [
      { label: '总 GMV', a: resA.totalGmv, b: resB.totalGmv },
      { label: '净销售额', a: resA.netSales, b: resB.netSales },
      {
        label: '商品毛利',
        a: resA.grossProfit,
        b: resB.grossProfit,
      },
      {
        label: '投放+履约',
        a: resA.adSpend + resA.fulfillmentCost,
        b: resB.adSpend + resB.fulfillmentCost,
      },
      { label: '经营净利润', a: resA.netProfit, b: resB.netProfit },
    ];

    const width = 620;
    const height = 212;
    const pad = { top: 24, right: 16, bottom: 36, left: 60 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    let minV = 0;
    let maxV = 0;
    for (const it of items) {
      minV = Math.min(minV, it.a, it.b);
      maxV = Math.max(maxV, it.a, it.b);
    }
    const span = Math.max(1000, maxV - minV);
    const yMax = maxV + span * 0.16;
    const yMin = minV < 0 ? minV - span * 0.16 : 0;
    const ySpan = Math.max(1, yMax - yMin);
    const toY = (v) => pad.top + ((yMax - v) / ySpan) * plotH;
    const zeroY = toY(0);

    const svg = el(
      'svg',
      {
        viewBox: `0 0 ${width} ${height}`,
        class: 'biz-svg compare-svg',
        role: 'img',
        'aria-label': '方案 A 与 B 对比柱状图',
      },
      container
    );

    // 网格
    for (let i = 0; i <= 4; i++) {
      const val = yMin + (ySpan * i) / 4;
      const y = toY(val);
      el('line', { x1: pad.left, y1: y, x2: width - pad.right, y2: y, class: 'wf-grid-line' }, svg);
      const t = el('text', { x: pad.left - 8, y: y + 4, 'text-anchor': 'end', class: 'wf-axis-label' }, svg);
      t.textContent = fmtWanShort(val, 0);
    }
    el('line', { x1: pad.left, y1: zeroY, x2: width - pad.right, y2: zeroY, class: 'wf-zero-line' }, svg);

    const slotW = plotW / items.length;
    const barW = Math.min(26, slotW * 0.28);
    const gap = 6;

    items.forEach((it, idx) => {
      const cx = pad.left + idx * slotW + slotW / 2;

      const drawBar = (val, x, color, isB) => {
        const y1 = toY(Math.max(0, val));
        const y2 = toY(Math.min(0, val));
        const h = Math.max(2, y2 - y1);
        el(
          'rect',
          {
            x,
            y: y1,
            width: barW,
            height: h,
            rx: 4,
            fill: color,
            opacity: isB ? 1 : 0.72,
          },
          svg
        );
        const vt = el(
          'text',
          {
            x: x + barW / 2,
            y: val >= 0 ? y1 - 5 : y2 + 12,
            'text-anchor': 'middle',
            class: isB ? 'cmp-val-b' : 'cmp-val-a',
          },
          svg
        );
        vt.textContent = fmtWanShort(val, 0).replace('¥', '');
      };

      drawBar(it.a, cx - barW - gap / 2, '#7D8798', false);
      drawBar(it.b, cx + gap / 2, it.label === '经营净利润' && it.b < 0 ? '#F06464' : '#D4AF6A', true);

      const lbl = el(
        'text',
        { x: cx, y: height - 14, 'text-anchor': 'middle', class: 'wf-x-label' },
        svg
      );
      lbl.textContent = it.label;
    });
  }

  /**
   * 4. 边际利润杠杆排名条形图
   */
  function renderLeverBars(container, levers) {
    if (!container || !Array.isArray(levers)) return;
    container.innerHTML = '';
    const maxAbs = Math.max(1, ...levers.map((l) => Math.abs(l.profitDelta)));

    levers.forEach((l, idx) => {
      const row = document.createElement('div');
      row.className = `lever-row${idx < 3 ? ' is-top3' : ''}`;

      const rank = document.createElement('span');
      rank.className = 'lever-rank';
      rank.textContent = `0${idx + 1}`;

      const meta = document.createElement('div');
      meta.className = 'lever-meta';
      const title = document.createElement('div');
      title.className = 'lever-label';
      title.textContent = l.label;
      const track = document.createElement('div');
      track.className = 'lever-track';
      const fill = document.createElement('div');
      fill.className = `lever-fill${l.profitDelta < 0 ? ' is-neg' : ''}`;
      fill.style.width = `${Math.max(4, Math.min(100, (Math.abs(l.profitDelta) / maxAbs) * 100))}%`;
      track.appendChild(fill);
      meta.appendChild(title);
      meta.appendChild(track);

      const val = document.createElement('div');
      val.className = `lever-value${l.profitDelta >= 0 ? ' is-pos' : ' is-neg'}`;
      const marginSub =
        l.marginDeltaPp === null || !Number.isFinite(l.marginDeltaPp)
          ? '—'
          : `${l.marginDeltaPp >= 0 ? '+' : ''}${l.marginDeltaPp.toFixed(2)}pp`;
      val.innerHTML = `<strong>${fmtSignedWanShort(l.profitDelta, 1)}</strong><span>${marginSub}</span>`;

      row.appendChild(rank);
      row.appendChild(meta);
      row.appendChild(val);
      container.appendChild(row);
    });
  }

  return {
    renderWaterfall,
    renderHeatmap,
    renderCompareChart,
    renderLeverBars,
    fmtWanShort,
    fmtSignedWanShort,
    fmtMoneyYuan,
    fmtPct,
  };
});
