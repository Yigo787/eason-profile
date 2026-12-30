/* =====================================================================
 * app.js — L'Oréal Luxe 经营测算沙盘交互控制器
 * ===================================================================== */
(function () {
  'use strict';

  const Data = window.BizData;
  const Engine = window.BizEngine;
  const Charts = window.BizCharts;

  if (!Data || !Engine || !Charts) {
    console.error('核心模块未加载：请确认 data.js / engine.js / charts.js 同目录存在。');
    return;
  }

  // 应用状态
  const state = {
    brands: Data.BRANDS.map((b) => ({ ...b, params: { ...b.params } })),
    activeBrandId: Data.BRANDS[0].id,
    activePresetId: 'baseline',
    params: { ...Data.BRANDS[0].params },
    heatmapMode: 'discount_return',
    lockedPlanA: null, // { label, params }
  };

  // DOM 缓存
  const dom = {
    disclaimerText: document.getElementById('disclaimerText'),
    brandPills: document.getElementById('brandPills'),
    activeBrandName: document.getElementById('activeBrandName'),
    activeBrandTier: document.getElementById('activeBrandTier'),
    activeBrandDesc: document.getElementById('activeBrandDesc'),
    presetGrid: document.getElementById('presetGrid'),
    activePresetHint: document.getElementById('activePresetHint'),
    paramGroups: document.getElementById('paramGroups'),
    kpiGrid: document.getElementById('kpiGrid'),
    waterfallChart: document.getElementById('waterfallChart'),
    waterfallSubtitle: document.getElementById('waterfallSubtitle'),
    conservationPill: document.getElementById('conservationPill'),
    heatmapChart: document.getElementById('heatmapChart'),
    compareChart: document.getElementById('compareChart'),
    compareSubtitle: document.getElementById('compareSubtitle'),
    compareLabelA: document.getElementById('compareLabelA'),
    compareLabelB: document.getElementById('compareLabelB'),
    compareTableBody: document.getElementById('compareTableBody'),
    btnClearLockA: document.getElementById('btnClearLockA'),
    leverList: document.getElementById('leverList'),
    diagCards: document.getElementById('diagCards'),
    btnResetBaseline: document.getElementById('btnResetBaseline'),
    btnLockPlanA: document.getElementById('btnLockPlanA'),
    btnImportCsv: document.getElementById('btnImportCsv'),
    btnDownloadTemplate: document.getElementById('btnDownloadTemplate'),
    csvFileInput: document.getElementById('csvFileInput'),
    csvDropzone: document.getElementById('csvDropzone'),
    btnOpenFormula: document.getElementById('btnOpenFormula'),
    btnCloseFormula: document.getElementById('btnCloseFormula'),
    formulaDrawer: document.getElementById('formulaDrawer'),
    btnCopyBrief: document.getElementById('btnCopyBrief'),
    btnCopyBrief2: document.getElementById('btnCopyBrief2'),
    btnCopyPrompt: document.getElementById('btnCopyPrompt'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;
  function showToast(msg, isError = false) {
    dom.toast.textContent = msg;
    dom.toast.classList.toggle('is-error', isError);
    dom.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2600);
  }

  function getActiveBrand() {
    return state.brands.find((b) => b.id === state.activeBrandId) || state.brands[0];
  }

  function getPresetName() {
    if (state.activePresetId === 'custom') return '自定义调参';
    const found = Data.PRESETS.find((p) => p.id === state.activePresetId);
    return found ? found.name : '自定义调参';
  }

  function toDisplayVal(def, internalVal) {
    return internalVal * def.displayScale;
  }

  function fromDisplayVal(def, displayVal) {
    return displayVal / def.displayScale;
  }

  function formatParamDelta(def, curInternal, baseInternal) {
    const diff = toDisplayVal(def, curInternal - baseInternal);
    if (Math.abs(diff) < Math.pow(10, -def.decimals - 1)) return { text: '基准', changed: false };
    const sign = diff > 0 ? '+' : '';
    const u = def.unit === '%' ? 'pp' : def.unit;
    return {
      text: `${sign}${diff.toFixed(def.decimals)}${u}`,
      changed: true,
    };
  }

  function formatKpiDelta(cur, base, type, higherIsBetter = true) {
    const diff = cur - base;
    if (!Number.isFinite(diff) || Math.abs(diff) < (type === 'money' ? 100 : 1e-4)) {
      return { text: '较基准 持平', cls: 'neutral' };
    }
    const isGood = higherIsBetter ? diff > 0 : diff < 0;
    const cls = isGood ? 'up' : 'down';
    if (type === 'money') {
      return { text: `${Charts.fmtSignedWanShort(diff, 1)}`, cls };
    }
    if (type === 'ratio') {
      return { text: `${diff > 0 ? '+' : ''}${diff.toFixed(2)}`, cls };
    }
    if (type === 'pp') {
      return { text: `${diff > 0 ? '+' : ''}${(diff * 100).toFixed(1)}pp`, cls };
    }
    return { text: `${diff > 0 ? '+' : ''}${Math.round(diff)}`, cls };
  }

  function formatMetricValue(val, type) {
    if (val === null || !Number.isFinite(val)) return '—';
    if (type === 'money') return Charts.fmtWanShort(val, 1);
    if (type === 'pct') return `${(val * 100).toFixed(1)}%`;
    if (type === 'ratio') return val.toFixed(2);
    if (type === 'orders') return `${Math.round(val).toLocaleString('zh-CN')} 单`;
    return String(val);
  }

  function formatMetricDiff(diff, type) {
    if (diff === null || !Number.isFinite(diff) || Math.abs(diff) < (type === 'money' ? 100 : type === 'orders' ? 0.5 : 1e-4)) {
      return '—';
    }
    const sign = diff > 0 ? '+' : '';
    if (type === 'money') return Charts.fmtSignedWanShort(diff, 1);
    if (type === 'pct') return `${sign}${(diff * 100).toFixed(1)}pp`;
    if (type === 'ratio') return `${sign}${diff.toFixed(2)}`;
    if (type === 'orders') return `${sign}${Math.round(diff).toLocaleString('zh-CN')}`;
    return `${sign}${diff}`;
  }

  // 复制文本到剪贴板（兼容无 HTTPS 的本地 HTTP 环境）
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch (_) {
      // 回退 execCommand
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) showToast(successMsg);
      else showToast('复制失败，请手动选中复制', true);
    } catch (_) {
      showToast('复制失败，请检查浏览器权限', true);
    }
  }

  // 渲染顶栏品牌 Pills
  function renderBrandPills() {
    dom.brandPills.innerHTML = '';
    state.brands.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `brand-pill${b.id === state.activeBrandId ? ' active' : ''}`;
      btn.setAttribute('aria-pressed', b.id === state.activeBrandId ? 'true' : 'false');
      const dot = document.createElement('span');
      dot.className = 'pill-dot';
      dot.style.background = b.accent || '#D4AF6A';
      const txt = document.createElement('span');
      txt.textContent = b.shortName;
      btn.appendChild(dot);
      btn.appendChild(txt);
      btn.title = `${b.name} — ${b.tag}`;
      btn.addEventListener('click', () => switchBrand(b.id));
      dom.brandPills.appendChild(btn);
    });
  }

  // 渲染 3 个策略预设按钮
  function renderPresets() {
    dom.presetGrid.innerHTML = '';
    Data.PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-btn${state.activePresetId === preset.id ? ' active' : ''}`;
      btn.title = preset.desc;
      btn.innerHTML = `<strong>${preset.name}</strong><span>${preset.subtitle}</span>`;
      btn.addEventListener('click', () => applyPreset(preset.id));
      dom.presetGrid.appendChild(btn);
    });
    dom.activePresetHint.textContent = getPresetName();
  }

  // 构建左侧滑块控件（只需建一次结构，值刷新时同步 DOM 避免拖动失去焦点）
  const paramControls = new Map();
  function buildParamControls() {
    dom.paramGroups.innerHTML = '';
    paramControls.clear();

    Data.PARAM_GROUPS.forEach((group) => {
      const sec = document.createElement('section');
      sec.className = 'param-group';

      const head = document.createElement('div');
      head.className = 'param-group-head';
      head.innerHTML = `<h3>${group.title}</h3><span>${group.subtitle}</span>`;
      sec.appendChild(head);

      Data.PARAM_DEFS.filter((d) => d.group === group.id).forEach((def) => {
        const row = document.createElement('div');
        row.className = 'param-row';

        const top = document.createElement('div');
        top.className = 'param-top';

        const lbl = document.createElement('label');
        lbl.className = 'param-label';
        lbl.htmlFor = `input-${def.key}`;
        lbl.title = def.hint;
        const lblText = document.createElement('span');
        lblText.textContent = def.label;
        const deltaBadge = document.createElement('span');
        deltaBadge.className = 'param-delta';
        deltaBadge.textContent = '基准';
        lbl.appendChild(lblText);
        lbl.appendChild(deltaBadge);

        const wrap = document.createElement('div');
        wrap.className = 'param-input-wrap';
        const numInput = document.createElement('input');
        numInput.type = 'number';
        numInput.id = `input-${def.key}`;
        numInput.className = 'param-num-input';
        numInput.min = String(def.min);
        numInput.max = String(def.max);
        numInput.step = String(def.step);
        const unit = document.createElement('span');
        unit.className = 'param-unit';
        unit.textContent = def.unit;
        wrap.appendChild(numInput);
        if (def.unit) wrap.appendChild(unit);

        top.appendChild(lbl);
        top.appendChild(wrap);

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'param-slider';
        slider.id = `slider-${def.key}`;
        slider.min = String(def.min);
        slider.max = String(def.max);
        slider.step = String(def.step);
        slider.setAttribute('aria-label', def.label);

        const handleChange = (rawVal) => {
          const parsed = Number(rawVal);
          if (!Number.isFinite(parsed)) return;
          const clampedDisp = Math.min(def.max, Math.max(def.min, parsed));
          state.params[def.key] = fromDisplayVal(def, clampedDisp);
          state.activePresetId = 'custom';
          renderAll({ skipBuildControls: true });
        };

        slider.addEventListener('input', (e) => handleChange(e.target.value));
        numInput.addEventListener('change', (e) => handleChange(e.target.value));
        numInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') handleChange(e.target.value);
        });

        row.appendChild(top);
        row.appendChild(slider);
        sec.appendChild(row);

        paramControls.set(def.key, { def, slider, numInput, deltaBadge });
      });

      dom.paramGroups.appendChild(sec);
    });
  }

  function syncParamControls() {
    const base = getActiveBrand().params;
    paramControls.forEach(({ def, slider, numInput, deltaBadge }, key) => {
      const curDisp = toDisplayVal(def, state.params[key]);
      const sliderVal = Math.min(def.max, Math.max(def.min, curDisp));
      slider.value = String(Number(sliderVal.toFixed(def.decimals + 2)));
      const pct = ((sliderVal - def.min) / Math.max(1e-6, def.max - def.min)) * 100;
      slider.style.setProperty('--pct', `${Math.min(100, Math.max(0, pct))}%`);

      if (document.activeElement !== numInput) {
        numInput.value = curDisp.toFixed(def.decimals);
      }

      const delta = formatParamDelta(def, state.params[key], base[key]);
      deltaBadge.textContent = delta.text;
      deltaBadge.classList.toggle('changed', delta.changed);
    });
  }

  // 渲染 6 格核心 KPI
  function renderKpis(cur, base) {
    const profitTone =
      cur.healthStatus === 'idle'
        ? ''
        : cur.netProfit < 0
          ? 'is-loss'
          : cur.netMarginOnNet !== null && cur.netMarginOnNet >= 0.08
            ? 'is-profit'
            : 'is-warn';
    const roiBeTone =
      cur.breakEvenPaidRoi.status === 'ok'
        ? cur.params.paidRoi >= cur.breakEvenPaidRoi.value
          ? 'is-gold'
          : 'is-loss'
        : cur.breakEvenPaidRoi.status === 'unreachable_loss'
          ? 'is-loss'
          : 'is-warn';
    const retBeTone =
      cur.breakEvenReturnRate.status === 'ok'
        ? cur.params.returnRate <= cur.breakEvenReturnRate.value
          ? 'is-gold'
          : 'is-loss'
        : cur.breakEvenReturnRate.status === 'unreachable_loss'
          ? 'is-loss'
          : 'is-profit';

    const dGmv = formatKpiDelta(cur.totalGmv, base.totalGmv, 'money', true);
    const dNet = formatKpiDelta(cur.netSales, base.netSales, 'money', true);
    const dProfit = formatKpiDelta(cur.netProfit, base.netProfit, 'money', true);
    const dMer = formatKpiDelta(cur.blendedRoi, base.blendedRoi, 'ratio', true);

    const roiBuffer =
      cur.breakEvenPaidRoi.status === 'ok'
        ? cur.params.paidRoi - cur.breakEvenPaidRoi.value
        : null;
    const retBuffer =
      cur.breakEvenReturnRate.status === 'ok'
        ? (cur.breakEvenReturnRate.value - cur.params.returnRate) * 100
        : null;

    const cards = [
      {
        label: '活动总 GMV',
        sub: `自然流 ${Charts.fmtWanShort(cur.organicGmv, 0)}`,
        value: Charts.fmtWanShort(cur.totalGmv, 1),
        delta: dGmv,
        tone: 'is-gold',
      },
      {
        label: '净销售额',
        sub: `成交 ${Math.round(cur.netOrders).toLocaleString('zh-CN')} 单`,
        value: Charts.fmtWanShort(cur.netSales, 1),
        delta: dNet,
        tone: '',
      },
      {
        label: '经营净利润',
        sub:
          cur.netMarginOnNet !== null
            ? `净销净利率 ${(cur.netMarginOnNet * 100).toFixed(1)}%`
            : '净销净利率 —',
        value: Charts.fmtWanShort(cur.netProfit, 1),
        delta: dProfit,
        tone: profitTone,
      },
      {
        label: '综合 ROI (MER)',
        sub: `净销 ROI ${cur.netRoi.toFixed(2)}`,
        value: cur.blendedRoi.toFixed(2),
        delta: dMer,
        tone: '',
      },
      {
        label: '盈亏平衡投流 ROI',
        sub: `当前付费 ROI ${cur.params.paidRoi.toFixed(2)}`,
        value: cur.breakEvenPaidRoi.label,
        delta:
          roiBuffer === null
            ? { text: cur.breakEvenPaidRoi.status === 'zero_spend' ? '零投放' : '无解', cls: 'neutral' }
            : {
                text: `余量 ${roiBuffer >= 0 ? '+' : ''}${roiBuffer.toFixed(2)}`,
                cls: roiBuffer >= 0 ? 'up' : 'down',
              },
        tone: roiBeTone,
      },
      {
        label: '最高容忍退货率',
        sub: `当前退货率 ${(cur.params.returnRate * 100).toFixed(1)}%`,
        value: cur.breakEvenReturnRate.label,
        delta:
          retBuffer === null
            ? { text: cur.breakEvenReturnRate.status === 'unreachable_profit' ? '极安全' : '无解', cls: 'neutral' }
            : {
                text: `余量 ${retBuffer >= 0 ? '+' : ''}${retBuffer.toFixed(1)}pp`,
                cls: retBuffer >= 0 ? 'up' : 'down',
              },
        tone: retBeTone,
      },
    ];

    dom.kpiGrid.innerHTML = cards
      .map(
        (c) => `
      <div class="kpi-card ${c.tone}">
        <div class="kpi-label"><span>${c.label}</span></div>
        <div class="kpi-value" title="${c.value}">${c.value}</div>
        <div class="kpi-foot">
          <span>${c.sub}</span>
          <span class="kpi-delta ${c.delta.cls}">${c.delta.text}</span>
        </div>
      </div>`
      )
      .join('');
  }

  // 渲染方案 A vs B 对比
  function renderCompare(curRes, baseRes) {
    const brand = getActiveBrand();
    const isLocked = !!state.lockedPlanA;
    const resA = isLocked ? Engine.calculate(state.lockedPlanA.params) : baseRes;
    const labelA = isLocked ? state.lockedPlanA.label : `${brand.shortName} · 基准`;
    const labelB = `${brand.shortName} · ${getPresetName()}`;

    dom.btnClearLockA.hidden = !isLocked;
    dom.compareLabelA.textContent = `方案 A：${labelA}`;
    dom.compareLabelB.textContent = `方案 B：${labelB}`;
    dom.compareSubtitle.textContent = isLocked
      ? '已锁定自定义对照方案 A，调整任意滑块即可实时比较差值'
      : '默认对比当前品牌基准；点击左侧「锁定为对照方案 A」可跨预设或跨品牌比对';

    Charts.renderCompareChart(dom.compareChart, resA, curRes, labelA, labelB);

    const rows = Engine.compareScenarios(resA, curRes);
    dom.compareTableBody.innerHTML = rows
      .map((r) => {
        const lowerBetter = r.key === 'refundLoss' || r.key === 'adSpend';
        let diffCls = 'diff-flat';
        const diffVal = r.a === null || r.b === null ? null : r.diff;
        if (
          diffVal !== null &&
          Number.isFinite(diffVal) &&
          Math.abs(diffVal) > (r.type === 'money' ? 100 : r.type === 'orders' ? 0.5 : 1e-4)
        ) {
          const good = lowerBetter ? diffVal < 0 : diffVal > 0;
          diffCls = good ? 'diff-pos' : 'diff-neg';
        }
        return `
        <tr>
          <td>${r.label}</td>
          <td>${formatMetricValue(r.a, r.type)}</td>
          <td>${formatMetricValue(r.b, r.type)}</td>
          <td class="${diffCls}">${formatMetricDiff(diffVal, r.type)}</td>
        </tr>`;
      })
      .join('');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 渲染智能诊断
  function renderDiagnostics(diagnostics) {
    dom.diagCards.innerHTML = diagnostics
      .map(
        (d) => `
      <div class="diag-item tone-${escapeHtml(d.tone)}">
        <h4>${escapeHtml(d.title)}</h4>
        <p>${escapeHtml(d.body)}</p>
      </div>`
      )
      .join('');
  }

  // 主渲染入口
  function renderAll(opts = {}) {
    const brand = getActiveBrand();
    dom.activeBrandName.textContent = brand.name;
    dom.activeBrandTier.textContent = brand.tier;
    dom.activeBrandDesc.textContent = brand.description;

    renderBrandPills();
    renderPresets();
    if (!opts.skipBuildControls && paramControls.size === 0) {
      buildParamControls();
    }
    syncParamControls();

    const baseRes = Engine.calculate(brand.params);
    const curRes = Engine.calculate(state.params);
    const leverReport = Engine.analyzeSensitivityLevers(state.params);
    const diagnostics = Engine.generateDiagnostics(curRes, brand.name, leverReport);
    const matrix = Engine.buildSensitivityMatrix(state.params, state.heatmapMode);

    renderKpis(curRes, baseRes);

    const consTol = Math.max(1e-5, Math.abs(curRes.totalGmv) * 1e-12);
    dom.conservationPill.textContent =
      curRes.conservationError <= consTol
        ? `守恒校验通过 (误差 ${curRes.conservationError.toExponential(0)})`
        : `误差 ${curRes.conservationError.toFixed(4)}`;
    dom.waterfallSubtitle.textContent = `总 GMV ${Charts.fmtWanShort(curRes.totalGmv)} − 满减退货 ${Charts.fmtWanShort(curRes.discountCost + curRes.refundLoss)} − 成本费用投流 ${Charts.fmtWanShort(curRes.cogs + curRes.platformFee + curRes.fulfillmentCost + curRes.adSpend)} = 净利润 ${Charts.fmtWanShort(curRes.netProfit)}`;

    Charts.renderWaterfall(dom.waterfallChart, curRes);

    Charts.renderHeatmap(dom.heatmapChart, matrix, {
      onSelect(cell, mat) {
        state.params[mat.xKey] = cell.xVal;
        state.params[mat.yKey] = cell.yVal;
        state.activePresetId = 'custom';
        renderAll({ skipBuildControls: true });
        showToast(`已应用矩阵参数：${mat.xLabel} ${cell.xLabel}，${mat.yLabel} ${cell.yLabel}`);
      },
    });

    renderCompare(curRes, baseRes);
    Charts.renderLeverBars(dom.leverList, leverReport.all);
    renderDiagnostics(diagnostics);

    // 缓存最新用于复制简报/Prompt
    state.lastSnapshot = { curRes, brand, leverReport, diagnostics };
  }

  function switchBrand(brandId) {
    const target = state.brands.find((b) => b.id === brandId);
    if (!target) return;
    state.activeBrandId = target.id;
    state.activePresetId = 'baseline';
    state.params = { ...target.params };
    renderAll({ skipBuildControls: true });
    showToast(`已切换至：${target.name}`);
  }

  function applyPreset(presetId) {
    const preset = Data.PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const base = getActiveBrand().params;
    state.activePresetId = preset.id;
    state.params = preset.apply(base);
    renderAll({ skipBuildControls: true });
    showToast(`已应用策略预设：${preset.name}`);
  }

  // 下载 UTF-8 BOM CSV 模板
  function downloadCsvTemplate() {
    const csv = Data.generateCsvTemplate(Data.SINGLE_BRANDS);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '高端美妆大促测算_脱敏模板.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已下载 UTF-8 BOM 标准 CSV 模板（Excel 打开无乱码）');
  }

  // 导入 CSV 文件
  function handleCsvFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { brands, errors } = Data.parseCsvBrands(text);
      if (!brands.length) {
        showToast(errors[0] || 'CSV 解析失败，请先下载模板核对表头', true);
        return;
      }
      state.brands.push(...brands);
      switchBrand(brands[0].id);
      const warn = errors.length ? `（跳过 ${errors.length} 行异常）` : '';
      showToast(`成功导入 ${brands.length} 套方案${warn}，已加入顶部品牌栏`);
    };
    reader.onerror = () => showToast('读取文件失败', true);
    reader.readAsText(file, 'utf-8');
  }

  // 抽屉控制
  function setDrawerOpen(open) {
    dom.formulaDrawer.classList.toggle('open', open);
    dom.formulaDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  // 事件绑定
  function bindEvents() {
    dom.disclaimerText.textContent = Data.DISCLAIMER_TEXT;

    dom.btnResetBaseline.addEventListener('click', () => applyPreset('baseline'));
    dom.btnLockPlanA.addEventListener('click', () => {
      const brand = getActiveBrand();
      state.lockedPlanA = {
        label: `${brand.shortName} · ${getPresetName()}`,
        params: { ...state.params },
      };
      renderAll({ skipBuildControls: true });
      showToast(`已锁定对照方案 A：${state.lockedPlanA.label}`);
    });
    dom.btnClearLockA.addEventListener('click', () => {
      state.lockedPlanA = null;
      renderAll({ skipBuildControls: true });
      showToast('已解除方案 A 锁定，恢复对比当前品牌基准');
    });

    // 热力图视角切换
    document.querySelectorAll('[data-hm-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-hm-mode');
        if (!mode || mode === state.heatmapMode) return;
        state.heatmapMode = mode;
        document.querySelectorAll('[data-hm-mode]').forEach((b) => {
          const active = b.getAttribute('data-hm-mode') === mode;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        renderAll({ skipBuildControls: true });
      });
    });

    // CSV 导入与下载
    dom.btnDownloadTemplate.addEventListener('click', downloadCsvTemplate);
    dom.btnImportCsv.addEventListener('click', () => dom.csvFileInput.click());
    dom.csvFileInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) handleCsvFile(f);
      e.target.value = '';
    });

    // 拖拽上传
    dom.csvDropzone.addEventListener('click', () => dom.csvFileInput.click());
    dom.csvDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.csvFileInput.click();
      }
    });
    ['dragenter', 'dragover'].forEach((ev) => {
      dom.csvDropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dom.csvDropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      dom.csvDropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dom.csvDropzone.classList.remove('dragover');
      });
    });
    dom.csvDropzone.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleCsvFile(f);
    });

    // 复制简报 & AI Prompt
    const doCopyBrief = () => {
      if (!state.lastSnapshot) return;
      const { curRes, brand, leverReport, diagnostics } = state.lastSnapshot;
      const md = Engine.buildMarkdownBrief(curRes, brand, getPresetName(), leverReport, diagnostics);
      copyText(md, '已复制 Markdown 经营测算简报');
    };
    dom.btnCopyBrief.addEventListener('click', doCopyBrief);
    dom.btnCopyBrief2.addEventListener('click', doCopyBrief);
    dom.btnCopyPrompt.addEventListener('click', () => {
      if (!state.lastSnapshot) return;
      const { curRes, brand, leverReport } = state.lastSnapshot;
      const prompt = Engine.buildAiPrompt(curRes, brand, getPresetName(), leverReport);
      copyText(prompt, '已复制 AI 深度复盘 Prompt');
    });

    // 公式抽屉
    dom.btnOpenFormula.addEventListener('click', () => setDrawerOpen(true));
    dom.btnCloseFormula.addEventListener('click', () => setDrawerOpen(false));
    dom.formulaDrawer.addEventListener('click', (e) => {
      if (e.target === dom.formulaDrawer) setDrawerOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dom.formulaDrawer.classList.contains('open')) {
        setDrawerOpen(false);
      }
    });
  }

  // 启动
  bindEvents();
  buildParamControls();
  renderAll({ skipBuildControls: true });
})();
