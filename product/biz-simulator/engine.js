/* =====================================================================
 * engine.js — 纯函数财务测算引擎（严格瀑布守恒 · 零 NaN/Infinity）
 * ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BizEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EPS = 1e-10;

  function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function safeDiv(num, den, fallback = 0) {
    if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < EPS) {
      return fallback;
    }
    const r = num / den;
    return Number.isFinite(r) ? r : fallback;
  }

  function sanitizeParams(input) {
    const p = input || {};
    return {
      aov: Math.max(1, Number.isFinite(Number(p.aov)) ? Number(p.aov) : 1),
      grossMarginRate: clamp(p.grossMarginRate, 0, 0.98),
      discountRate: clamp(p.discountRate, 0, 0.95),
      returnRate: clamp(p.returnRate, 0, 0.95),
      commissionRate: clamp(p.commissionRate, 0, 0.5),
      fulfillmentPerOrder: Math.max(0, Number.isFinite(Number(p.fulfillmentPerOrder)) ? Number(p.fulfillmentPerOrder) : 0),
      adSpend: Math.max(0, Number.isFinite(Number(p.adSpend)) ? Number(p.adSpend) : 0),
      paidRoi: Math.max(0, Number.isFinite(Number(p.paidRoi)) ? Number(p.paidRoi) : 0),
      organicShare: clamp(p.organicShare, 0, 0.85),
    };
  }

  /**
   * 求解三大盈亏平衡点（净利润 = 0 时）
   * 推导：netProfit = totalGmv * K - adSpend
   *   其中 K = (1 - d) * ((1 - r) * (m - c) - f / A)
   */
  function solveBreakEvens(p, totalGmv) {
    const d = p.discountRate;
    const r = p.returnRate;
    const m = p.grossMarginRate;
    const c = p.commissionRate;
    const f = p.fulfillmentPerOrder;
    const A = p.aov;
    const o = p.organicShare;
    const S = p.adSpend;

    const unitMarginAfterFee = m - c; // 每元净销在毛利与佣金后的剩余
    const fulRatio = f / A; // 每元折后支付 GMV 对应的履约成本
    const U = (1 - r) * unitMarginAfterFee - fulRatio; // 每元折后支付 GMV 的广告前贡献
    const K = (1 - d) * U; // 每元总 GMV 的广告前贡献

    // 1. 盈亏平衡付费投流 ROI
    let breakEvenPaidRoi;
    if (S === 0) {
      breakEvenPaidRoi = {
        value: null,
        status: 'zero_spend',
        label: '无投放成本',
        detail: '当前付费投流预算为 ¥0，无投放回本线约束',
      };
    } else if (K <= EPS) {
      breakEvenPaidRoi = {
        value: null,
        status: 'unreachable_loss',
        label: '结构性无解',
        detail: '当前扣减结构下单均贡献 ≤ 0，提高投流 ROI 仍无法盈利',
      };
    } else {
      const val = (1 - o) / K;
      breakEvenPaidRoi = {
        value: Number.isFinite(val) ? val : null,
        status: Number.isFinite(val) ? 'ok' : 'unreachable_loss',
        label: Number.isFinite(val) ? val.toFixed(2) : '结构性无解',
        detail: `付费投流 ROI 低于 ${val.toFixed(2)} 时进入亏损区`,
      };
    }

    // 2. 最高容忍退货率
    let breakEvenReturnRate;
    if (totalGmv <= EPS) {
      breakEvenReturnRate = {
        value: null,
        status: S === 0 ? 'zero_spend' : 'unreachable_loss',
        label: S === 0 ? '无成交规模' : '恒亏无解',
        detail: S === 0 ? '当前总 GMV 为 0' : '有投放但无成交，调整退货率无法回本',
      };
    } else if (unitMarginAfterFee <= EPS || 1 - d <= EPS) {
      breakEvenReturnRate = {
        value: null,
        status: 'unreachable_loss',
        label: '结构性无解',
        detail: '毛利率未覆盖平台佣金或折扣过深，退货率为 0% 仍亏损',
      };
    } else {
      const targetK = S / totalGmv;
      const rawR = 1 - (targetK / (1 - d) + fulRatio) / unitMarginAfterFee;
      if (!Number.isFinite(rawR) || rawR < 0) {
        breakEvenReturnRate = {
          value: null,
          rawValue: rawR,
          status: 'unreachable_loss',
          label: '0% 退货仍亏',
          detail: '即便退货率压降至 0%，当前模型仍处于亏损状态',
        };
      } else if (rawR > 0.95) {
        // 超过引擎允许的退货率上限 95%
        breakEvenReturnRate = {
          value: null,
          rawValue: rawR,
          status: 'unreachable_profit',
          label: rawR <= 1 ? '>95%' : '恒盈 (>100%)',
          detail:
            rawR <= 1
              ? `理论盈亏平衡退货率 ${(rawR * 100).toFixed(1)}%，已超过模型 95% 上限`
              : '当前投放成本极低，极端退货下仍保本',
        };
      } else {
        breakEvenReturnRate = {
          value: rawR,
          rawValue: rawR,
          status: 'ok',
          label: `${(rawR * 100).toFixed(1)}%`,
          detail: `退货率高于 ${(rawR * 100).toFixed(1)}% 将跌破盈亏平衡线`,
        };
      }
    }

    // 3. 最大可承受满减折扣率
    let breakEvenDiscountRate;
    if (totalGmv <= EPS) {
      breakEvenDiscountRate = {
        value: null,
        status: S === 0 ? 'zero_spend' : 'unreachable_loss',
        label: S === 0 ? '无成交规模' : '恒亏无解',
        detail: S === 0 ? '当前总 GMV 为 0' : '有投放但无成交，调整折扣率无法回本',
      };
    } else if (U <= EPS) {
      breakEvenDiscountRate = {
        value: null,
        status: 'unreachable_loss',
        label: '零折扣仍亏',
        detail: '当前退货率与履约成本下，即便零折扣也无法覆盖变动成本',
      };
    } else {
      const targetK = S / totalGmv;
      const rawD = 1 - targetK / U;
      if (!Number.isFinite(rawD) || rawD < 0) {
        breakEvenDiscountRate = {
          value: null,
          rawValue: rawD,
          status: 'unreachable_loss',
          label: '0% 折扣仍亏',
          detail: '即便取消全部满减补贴，当前 ROI 下仍无法回本',
        };
      } else if (rawD > 1) {
        breakEvenDiscountRate = {
          value: null,
          rawValue: rawD,
          status: 'unreachable_profit',
          label: '恒盈 (>100%)',
          detail: '当前投放成本极低，理论折扣上限超过 100%',
        };
      } else {
        breakEvenDiscountRate = {
          value: rawD,
          rawValue: rawD,
          status: 'ok',
          label: `${(rawD * 100).toFixed(1)}%`,
          detail: `满减折扣率高于 ${(rawD * 100).toFixed(1)}% 将跌破盈亏平衡线`,
        };
      }
    }

    return {
      breakEvenPaidRoi,
      breakEvenReturnRate,
      breakEvenDiscountRate,
    };
  }

  /**
   * 核心财务测算纯函数
   */
  function calculate(rawParams) {
    const p = sanitizeParams(rawParams);

    const paidGmv = p.adSpend * p.paidRoi;
    const totalGmv = paidGmv / (1 - p.organicShare);
    const organicGmv = totalGmv - paidGmv;
    const discountCost = totalGmv * p.discountRate;
    const paidOrderGmv = totalGmv - discountCost;
    const refundLoss = paidOrderGmv * p.returnRate;
    const netSales = paidOrderGmv - refundLoss;

    const shippedOrders = paidOrderGmv / p.aov;
    const netOrders = netSales / p.aov;
    const cogs = netSales * (1 - p.grossMarginRate);
    const grossProfit = netSales - cogs;
    const platformFee = netSales * p.commissionRate;
    const fulfillmentCost = shippedOrders * p.fulfillmentPerOrder;
    const totalCostAndDeduction = discountCost + refundLoss + cogs + platformFee + fulfillmentCost + p.adSpend;
    const netProfit = netSales - cogs - platformFee - fulfillmentCost - p.adSpend;

    // 瀑布守恒误差（理论上为浮点舍入级 < 1e-9）
    const conservationCheck = totalGmv - totalCostAndDeduction;
    const conservationError = Math.abs(conservationCheck - netProfit);

    const netMarginOnNet = netSales > EPS ? safeDiv(netProfit, netSales, null) : null;
    const netMarginOnGmv = totalGmv > EPS ? safeDiv(netProfit, totalGmv, null) : null;
    const blendedRoi = safeDiv(totalGmv, p.adSpend, 0);
    const netRoi = safeDiv(netSales, p.adSpend, 0);
    const adSpendRatioOnNet = netSales > EPS ? safeDiv(p.adSpend, netSales, null) : null;
    const fulfillmentRatioOnNet = netSales > EPS ? safeDiv(fulfillmentCost, netSales, null) : null;

    const breakEvens = solveBreakEvens(p, totalGmv);

    // 经营状态评级
    let healthStatus = 'profit';
    if (totalGmv <= EPS && p.adSpend <= EPS) healthStatus = 'idle';
    else if (netProfit < 0) healthStatus = 'loss';
    else if (netMarginOnNet === null || netMarginOnNet < 0.08) healthStatus = 'warning';

    // 8 柱标准经营利润瀑布数据
    const waterfallSteps = [
      { key: 'totalGmv', label: '活动总 GMV', shortLabel: '总 GMV', value: totalGmv, type: 'start', start: 0, end: totalGmv },
      { key: 'discountCost', label: '满减与券补贴', shortLabel: '满减补贴', value: -discountCost, type: 'deduct', start: totalGmv, end: totalGmv - discountCost },
      { key: 'refundLoss', label: '退货退款扣减', shortLabel: '退货扣减', value: -refundLoss, type: 'deduct', start: paidOrderGmv, end: netSales },
      { key: 'cogs', label: '商品销售成本', shortLabel: '商品成本', value: -cogs, type: 'deduct', start: netSales, end: netSales - cogs },
      { key: 'platformFee', label: '平台佣金费用', shortLabel: '平台佣金', value: -platformFee, type: 'deduct', start: grossProfit, end: grossProfit - platformFee },
      {
        key: 'fulfillmentCost',
        label: '履约与礼盒小样',
        shortLabel: '履约小样',
        value: -fulfillmentCost,
        type: 'deduct',
        start: grossProfit - platformFee,
        end: grossProfit - platformFee - fulfillmentCost,
      },
      {
        key: 'adSpend',
        label: '付费投流费用',
        shortLabel: '付费投流',
        value: -p.adSpend,
        type: 'deduct',
        start: grossProfit - platformFee - fulfillmentCost,
        end: netProfit,
      },
      { key: 'netProfit', label: '经营净利润', shortLabel: '经营净利', value: netProfit, type: 'total', start: 0, end: netProfit },
    ];

    return {
      params: p,
      paidGmv,
      organicGmv,
      totalGmv,
      discountCost,
      paidOrderGmv,
      refundLoss,
      netSales,
      shippedOrders,
      netOrders,
      cogs,
      grossProfit,
      platformFee,
      fulfillmentCost,
      adSpend: p.adSpend,
      netProfit,
      netMarginOnNet,
      netMarginOnGmv,
      blendedRoi,
      netRoi,
      adSpendRatioOnNet,
      fulfillmentRatioOnNet,
      conservationError,
      healthStatus,
      waterfallSteps,
      ...breakEvens,
    };
  }

  /**
   * 边际敏感度分析（6 大核心杠杆各正向改善 1 个标准步长）
   */
  function analyzeSensitivityLevers(rawParams) {
    const base = calculate(rawParams);
    const p = base.params;

    const specs = [
      {
        key: 'returnRate',
        label: '退货率 -1.0pp',
        action: '退货退款率压降 1 个百分点',
        stepLabel: '-1.0pp',
        apply: { ...p, returnRate: Math.max(0, p.returnRate - 0.01) },
      },
      {
        key: 'discountRate',
        label: '折扣率 -1.0pp',
        action: '满减折扣率收紧 1 个百分点',
        stepLabel: '-1.0pp',
        apply: { ...p, discountRate: Math.max(0, p.discountRate - 0.01) },
      },
      {
        key: 'grossMarginRate',
        label: '毛利率 +1.0pp',
        action: '商品毛利率提升 1 个百分点',
        stepLabel: '+1.0pp',
        apply: { ...p, grossMarginRate: Math.min(0.98, p.grossMarginRate + 0.01) },
      },
      {
        key: 'paidRoi',
        label: '付费 ROI +0.10',
        action: '付费投流 ROI 提升 0.10',
        stepLabel: '+0.10',
        apply: { ...p, paidRoi: p.paidRoi + 0.1 },
      },
      {
        key: 'fulfillmentPerOrder',
        label: '单均履约 -¥5',
        action: '单均履约与礼盒成本压降 ¥5',
        stepLabel: '-¥5',
        apply: { ...p, fulfillmentPerOrder: Math.max(0, p.fulfillmentPerOrder - 5) },
      },
      {
        key: 'organicShare',
        label: '自然流占比 +1.0pp',
        action: '自然流量占比提升 1 个百分点',
        stepLabel: '+1.0pp',
        apply: { ...p, organicShare: Math.min(0.85, p.organicShare + 0.01) },
      },
    ];

    const levers = specs.map((spec) => {
      const next = calculate(spec.apply);
      const profitDelta = next.netProfit - base.netProfit;
      const marginDeltaPp =
        base.netMarginOnNet !== null && next.netMarginOnNet !== null
          ? (next.netMarginOnNet - base.netMarginOnNet) * 100
          : null;
      const gmvDelta = next.totalGmv - base.totalGmv;
      return {
        key: spec.key,
        label: spec.label,
        action: spec.action,
        stepLabel: spec.stepLabel,
        profitDelta,
        marginDeltaPp,
        gmvDelta,
        nextProfit: next.netProfit,
      };
    });

    levers.sort((a, b) => b.profitDelta - a.profitDelta);
    return {
      all: levers,
      top3: levers.slice(0, 3),
    };
  }

  /**
   * 生成边界平移且严格单调的 7 点轴值（与左侧滑块范围严格一致，零重复）
   */
  function buildAxisValues(cur, step, min, max, decimals) {
    const windowSpan = 6 * step;
    const maxStart = Math.max(min, max - windowSpan);
    const start = clamp(cur - 3 * step, min, maxStart);
    const values = [];
    for (let i = 0; i < 7; i++) {
      const v = clamp(start + i * step, min, max);
      values.push(Number(v.toFixed(decimals)));
    }
    return values;
  }

  function findNearestIndex(values, target) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < values.length; i++) {
      const d = Math.abs(values[i] - target);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /**
   * 7×7 双因素敏感性热力矩阵
   * mode: 'discount_return' | 'roi_aov'
   */
  function buildSensitivityMatrix(rawParams, mode = 'discount_return') {
    const base = calculate(rawParams);
    const p = base.params;

    let config;
    if (mode === 'roi_aov') {
      const aovStep = p.aov >= 1500 ? 150 : p.aov >= 800 ? 80 : 50;
      const xValues = buildAxisValues(p.paidRoi, 0.25, 0.5, 10, 2);
      const yValues = buildAxisValues(p.aov, aovStep, 100, 5000, 0);
      config = {
        mode: 'roi_aov',
        title: '付费投流 ROI × 标价客单价 (AOV)',
        xKey: 'paidRoi',
        xLabel: '付费投流 ROI',
        yKey: 'aov',
        yLabel: '客单价 (元)',
        xValues,
        yValues,
        centerXi: findNearestIndex(xValues, p.paidRoi),
        centerYi: findNearestIndex(yValues, p.aov),
        formatX: (v) => v.toFixed(2),
        formatY: (v) => `¥${Math.round(v).toLocaleString('zh-CN')}`,
      };
    } else {
      const xValues = buildAxisValues(p.discountRate, 0.02, 0, 0.6, 4);
      const yValues = buildAxisValues(p.returnRate, 0.02, 0, 0.6, 4);
      config = {
        mode: 'discount_return',
        title: '满减折扣率 × 退货退款率',
        xKey: 'discountRate',
        xLabel: '满减折扣率',
        yKey: 'returnRate',
        yLabel: '退货退款率',
        xValues,
        yValues,
        centerXi: findNearestIndex(xValues, p.discountRate),
        centerYi: findNearestIndex(yValues, p.returnRate),
        formatX: (v) => `${(v * 100).toFixed(1)}%`,
        formatY: (v) => `${(v * 100).toFixed(1)}%`,
      };
    }

    let minProfit = Infinity;
    let maxProfit = -Infinity;
    const rows = [];

    for (let yi = 0; yi < config.yValues.length; yi++) {
      const yVal = config.yValues[yi];
      const row = [];
      for (let xi = 0; xi < config.xValues.length; xi++) {
        const xVal = config.xValues[xi];
        const cellParams = {
          ...p,
          [config.xKey]: xVal,
          [config.yKey]: yVal,
        };
        const res = calculate(cellParams);
        const status =
          res.netProfit < 0
            ? 'loss'
            : res.netMarginOnNet === null || res.netMarginOnNet < 0.08
              ? 'warning'
              : 'profit';
        if (res.netProfit < minProfit) minProfit = res.netProfit;
        if (res.netProfit > maxProfit) maxProfit = res.netProfit;
        row.push({
          xi,
          yi,
          xVal,
          yVal,
          xLabel: config.formatX(xVal),
          yLabel: config.formatY(yVal),
          isCenter: xi === config.centerXi && yi === config.centerYi,
          netProfit: res.netProfit,
          netMarginOnNet: res.netMarginOnNet,
          totalGmv: res.totalGmv,
          netSales: res.netSales,
          status,
        });
      }
      rows.push(row);
    }

    return {
      ...config,
      rows,
      minProfit: Number.isFinite(minProfit) ? minProfit : 0,
      maxProfit: Number.isFinite(maxProfit) ? maxProfit : 0,
      centerProfit: base.netProfit,
    };
  }

  /**
   * 金额格式化工具（用于诊断与报告文本）
   */
  function fmtWan(val, decimals = 1) {
    if (!Number.isFinite(val)) return '—';
    if (decimals === 1 && Math.abs(val) < 500) return '¥0.0万';
    const w = val / 1e4;
    const sign = w < 0 ? '-' : '';
    return `${sign}¥${Math.abs(w).toLocaleString('zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}万`;
  }

  function fmtSignedWan(val, decimals = 1) {
    if (!Number.isFinite(val)) return '—';
    if (Math.abs(val) < (decimals === 1 ? 500 : 0.05)) return '¥0.0万';
    return `${val > 0 ? '+' : ''}${fmtWan(val, decimals)}`;
  }

  function fmtPctOrDash(ratio, decimals = 1) {
    if (ratio === null || !Number.isFinite(ratio)) return '—';
    return `${(ratio * 100).toFixed(decimals)}%`;
  }

  function fmtMarginPp(pp) {
    if (pp === null || !Number.isFinite(pp)) return '比率不适用';
    return `净利率 ${pp >= 0 ? '+' : ''}${pp.toFixed(2)}pp`;
  }

  /**
   * 方案 A vs B 对比计算
   */
  function compareScenarios(resA, resB) {
    const metrics = [
      { key: 'totalGmv', label: '活动总 GMV', type: 'money' },
      { key: 'netSales', label: '净销售额', type: 'money' },
      { key: 'netProfit', label: '经营净利润', type: 'money' },
      { key: 'netMarginOnNet', label: '净销净利率', type: 'pct' },
      { key: 'blendedRoi', label: '综合 ROI (MER)', type: 'ratio' },
      { key: 'adSpend', label: '付费投流预算', type: 'money' },
      { key: 'refundLoss', label: '退货退款损失', type: 'money' },
      { key: 'shippedOrders', label: '发货订单量', type: 'orders' },
    ];
    return metrics.map((m) => {
      const a = resA[m.key];
      const b = resB[m.key];
      if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) {
        return { ...m, a, b, diff: null, pctChange: null };
      }
      const diff = b - a;
      const pctChange = Math.abs(a) > EPS ? diff / Math.abs(a) : null;
      return { ...m, a, b, diff, pctChange };
    });
  }

  /**
   * 智能经营诊断（3~4 条结构化中文结论）
   */
  function generateDiagnostics(result, brandName, leverReport) {
    const p = result.params;
    const items = [];
    const marginText =
      result.netMarginOnNet !== null
        ? `净销净利率 ${(result.netMarginOnNet * 100).toFixed(1)}%`
        : '当前零成交/无净销售额，净利率不适用';

    // 1. 总体盈亏态势与安全垫
    if (result.healthStatus === 'idle') {
      items.push({
        tone: 'info',
        title: '尚未配置付费投放预算',
        body: `「${brandName}」当前付费投流预算为 ¥0，测算总 GMV 与经营净利润均为 ¥0。请先在左侧调整「付费投流预算」与「付费 ROI」启动经营测算。`,
      });
    } else if (result.netProfit > 0) {
      const roiBuffer =
        result.breakEvenPaidRoi.status === 'ok'
          ? p.paidRoi - result.breakEvenPaidRoi.value
          : null;
      items.push({
        tone: result.netMarginOnNet !== null && result.netMarginOnNet >= 0.08 ? 'good' : 'warn',
        title:
          result.netMarginOnNet !== null && result.netMarginOnNet >= 0.08
            ? '整体处于安全盈利区间'
            : '盈利偏薄，需严防波动跌穿盈亏线',
        body: `「${brandName}」预计实现净销售额 ${fmtWan(result.netSales)}，经营净利润 ${fmtWan(result.netProfit)}（${marginText}，综合 MER ${result.blendedRoi.toFixed(2)}）。${
          roiBuffer !== null
            ? `付费投流 ROI 距盈亏平衡线（${result.breakEvenPaidRoi.value.toFixed(2)}）有 +${roiBuffer.toFixed(2)} 的安全缓冲。`
            : ''
        }`,
      });
    } else if (result.netProfit < 0) {
      const roiGap =
        result.breakEvenPaidRoi.status === 'ok'
          ? result.breakEvenPaidRoi.value - p.paidRoi
          : null;
      items.push({
        tone: 'bad',
        title: '当前参数组合处于经营亏损红区',
        body: `「${brandName}」测算净亏损 ${fmtWan(Math.abs(result.netProfit))}（${marginText}）。${
          roiGap !== null
            ? `付费 ROI 需至少提升 +${roiGap.toFixed(2)} 至 ${result.breakEvenPaidRoi.value.toFixed(2)} 才可扭亏为盈。`
            : '当前单均变动贡献为负，须先优化折扣、退货或毛利结构。'
        }`,
      });
    } else {
      items.push({
        tone: 'warn',
        title: '当前处于盈亏平衡临界点',
        body: `「${brandName}」预计经营净利润约 ¥0，任何折扣加深或退货反弹都将导致亏损。`,
      });
    }

    // 2. 退货与折扣双侵蚀诊断（只要有成交规模始终展示，包括双结构性亏损场景）
    if (result.totalGmv > EPS) {
      const parts = [];
      if (result.breakEvenReturnRate.status === 'ok') {
        const returnHeadroom = (result.breakEvenReturnRate.value - p.returnRate) * 100;
        parts.push(
          `退货率距上限（${(result.breakEvenReturnRate.value * 100).toFixed(1)}%）${
            returnHeadroom >= 0 ? `余量 ${returnHeadroom.toFixed(1)}pp` : `已超 ${Math.abs(returnHeadroom).toFixed(1)}pp`
          }`
        );
      } else if (result.breakEvenReturnRate.status === 'unreachable_loss') {
        parts.push(`退货警示：${result.breakEvenReturnRate.detail}`);
      } else if (result.breakEvenReturnRate.status === 'unreachable_profit') {
        parts.push(`退货安全垫充足（${result.breakEvenReturnRate.label}）`);
      }

      if (result.breakEvenDiscountRate.status === 'ok') {
        const discHeadroom = (result.breakEvenDiscountRate.value - p.discountRate) * 100;
        parts.push(
          `满减折扣率距上限（${(result.breakEvenDiscountRate.value * 100).toFixed(1)}%）${
            discHeadroom >= 0 ? `余量 ${discHeadroom.toFixed(1)}pp` : `已超 ${Math.abs(discHeadroom).toFixed(1)}pp`
          }`
        );
      } else if (result.breakEvenDiscountRate.status === 'unreachable_loss') {
        parts.push(`折扣警示：${result.breakEvenDiscountRate.detail}`);
      } else if (result.breakEvenDiscountRate.status === 'unreachable_profit') {
        parts.push(`折扣安全垫充足（${result.breakEvenDiscountRate.label}）`);
      }

      const bothUnreachable =
        result.breakEvenReturnRate.status === 'unreachable_loss' ||
        result.breakEvenDiscountRate.status === 'unreachable_loss';
      const returnTight =
        result.breakEvenReturnRate.status === 'ok' &&
        (result.breakEvenReturnRate.value - p.returnRate) * 100 < 4;
      const discTight =
        result.breakEvenDiscountRate.status === 'ok' &&
        (result.breakEvenDiscountRate.value - p.discountRate) * 100 < 4;

      const erodeTotal = result.discountCost + result.refundLoss;
      items.push({
        tone: bothUnreachable ? 'bad' : returnTight || discTight ? 'warn' : 'info',
        title: bothUnreachable ? '高危警示：补贴与退货已击穿盈亏结构' : '价格补贴与退货损耗监测',
        body: `满减补贴 ${fmtWan(result.discountCost)} + 退货扣减 ${fmtWan(result.refundLoss)} 合计吞噬总 GMV 的 ${(safeDiv(erodeTotal, result.totalGmv, 0) * 100).toFixed(1)}%（共 ${fmtWan(erodeTotal)}）${
          parts.length ? `；${parts.join('，')}` : ''
        }。`,
      });
    } else if (result.adSpend > EPS) {
      items.push({
        tone: 'bad',
        title: '零成交警示：投放费用完全空耗',
        body: `当前付费投流预算 ${fmtWan(result.adSpend)}，但付费 ROI 为 0 导致总 GMV 与净销售额均为 ¥0。请检查投放转化链路或调整付费 ROI。`,
      });
    }

    // 3. 投放与履约效率诊断
    if (result.netSales <= EPS) {
      items.push({
        tone: result.healthStatus === 'idle' ? 'info' : 'warn',
        title: '投放与履约费用率透视',
        body: `当前净销售额为 ¥0，投放与履约占净销比率不适用（付费投流 ${fmtWan(result.adSpend)}，履约及礼盒小样 ${fmtWan(result.fulfillmentCost)}）。`,
      });
    } else {
      const adPct = result.adSpendRatioOnNet * 100;
      const fulPct = result.fulfillmentRatioOnNet * 100;
      items.push({
        tone: adPct > 35 || fulPct > 12 ? 'warn' : 'info',
        title: '投放与履约费用率透视',
        body: `付费投流费占净销比 ${adPct.toFixed(1)}%（${fmtWan(result.adSpend)}），履约及礼盒小样占净销比 ${fulPct.toFixed(1)}%（按 ${Math.round(result.shippedOrders).toLocaleString('zh-CN')} 发货单计提 ${fmtWan(result.fulfillmentCost)}，含已退货单正向运费与小样沉淀）。`,
      });
    }

    // 4. 头号提利杠杆建议
    const top1 = leverReport && leverReport.top3 && leverReport.top3[0];
    const top2 = leverReport && leverReport.top3 && leverReport.top3[1];
    if (result.healthStatus === 'idle' || (top1 && Math.abs(top1.profitDelta) < EPS)) {
      items.push({
        tone: 'info',
        title: '待配置经营规模后生成提利抓手',
        body: '当前所有单一杠杆边际利润增量均为 ¥0，请先配置正向投流预算与合理 ROI 后查看 Top 3 利润杠杆排序。',
      });
    } else if (top1) {
      items.push({
        tone: 'gold',
        title: `头号利润杠杆：${top1.label}`,
        body: `优先推动「${top1.action}」可带来约 ${fmtSignedWan(top1.profitDelta)} 净利润增量（${fmtMarginPp(top1.marginDeltaPp)}）${
          top2 ? `；其次为「${top2.label}」（${fmtSignedWan(top2.profitDelta)}）` : ''
        }，建议在大促复盘与货盘策略会上列为第一优先级抓手。`,
      });
    }

    return items;
  }

  /**
   * 生成可复制的 Markdown 经营测算简报
   */
  function buildMarkdownBrief(result, brand, presetName, leverReport, diagnostics) {
    const p = result.params;
    const lines = [
      `# ${brand.name} · 大促经营测算简报`,
      `> 场景模式：${presetName || '自定义调参'} ｜ 数据声明：脱敏模拟数据（基于公开高端美妆行业基准构建）`,
      '',
      '## 一、核心经营指标',
      '| 指标 | 测算值 | 口径备注 |',
      '| --- | --- | --- |',
      `| 活动总 GMV | ${fmtWan(result.totalGmv)} | 付费 ${fmtWan(result.paidGmv)} + 自然 ${fmtWan(result.organicGmv)} |`,
      `| 折后支付 GMV | ${fmtWan(result.paidOrderGmv)} | 扣除满减补贴 ${fmtWan(result.discountCost)} |`,
      `| 净销售额 | ${fmtWan(result.netSales)} | 扣除退货退款 ${fmtWan(result.refundLoss)} |`,
      `| 经营净利润 | **${fmtWan(result.netProfit)}** | 净销净利率 ${fmtPctOrDash(result.netMarginOnNet)} / GMV 净利率 ${fmtPctOrDash(result.netMarginOnGmv)} |`,
      `| 综合 ROI (MER) | ${result.blendedRoi.toFixed(2)} | 总 GMV / 付费投流（净销 ROI ${result.netRoi.toFixed(2)}） |`,
      `| 盈亏平衡付费 ROI | ${result.breakEvenPaidRoi.label} | ${result.breakEvenPaidRoi.detail} |`,
      `| 最高容忍退货率 | ${result.breakEvenReturnRate.label} | ${result.breakEvenReturnRate.detail} |`,
      `| 最大可承受折扣率 | ${result.breakEvenDiscountRate.label} | ${result.breakEvenDiscountRate.detail} |`,
      '',
      '## 二、关键输入参数',
      `- 客单价：¥${Math.round(p.aov).toLocaleString('zh-CN')} ｜ 毛利率：${(p.grossMarginRate * 100).toFixed(1)}% ｜ 平台佣金：${(p.commissionRate * 100).toFixed(2)}% ｜ 单均履约与礼盒：¥${Math.round(p.fulfillmentPerOrder)}`,
      `- 满减折扣率：${(p.discountRate * 100).toFixed(1)}% ｜ 退货退款率：${(p.returnRate * 100).toFixed(1)}% ｜ 付费预算：${fmtWan(p.adSpend, 0)} ｜ 付费 ROI：${p.paidRoi.toFixed(2)} ｜ 自然流占比：${(p.organicShare * 100).toFixed(1)}%`,
      '',
      '## 三、Top 3 利润提升杠杆',
      ...leverReport.top3.map(
        (l, idx) => `${idx + 1}. **${l.label}**（${l.action}）→ 净利润预计 ${fmtSignedWan(l.profitDelta)}（${fmtMarginPp(l.marginDeltaPp)}）`
      ),
      '',
      '## 四、经营诊断结论',
      ...diagnostics.map((d) => `- **${d.title}**：${d.body}`),
    ];
    return lines.join('\n');
  }

  /**
   * 生成大模型深度复盘 Prompt
   */
  function buildAiPrompt(result, brand, presetName, leverReport) {
    const p = result.params;
    return [
      `请你扮演欧莱雅高端美妆部门（L'Oréal Luxe）资深商业分析 BP / 电商财务总监，基于以下大促经营测算沙盘数据（脱敏模拟数据），输出一份可直接提交给品牌总经理（GM）的复盘与行动建议。`,
      '',
      `【测算对象】${brand.name}（${brand.tier} · ${presetName || '自定义场景'}）`,
      `【核心参数】`,
      `- 标价客单价 AOV：¥${Math.round(p.aov)}`,
      `- 满减折扣率：${(p.discountRate * 100).toFixed(1)}%｜退货退款率：${(p.returnRate * 100).toFixed(1)}%`,
      `- 商品毛利率：${(p.grossMarginRate * 100).toFixed(1)}%｜平台佣金率：${(p.commissionRate * 100).toFixed(2)}%｜单均履约含小样/礼盒：¥${Math.round(p.fulfillmentPerOrder)}`,
      `- 付费投流预算：${fmtWan(p.adSpend, 0)}｜付费投流 ROI：${p.paidRoi.toFixed(2)}｜自然流量占比：${(p.organicShare * 100).toFixed(1)}%`,
      '',
      `【财务结果（严格瀑布守恒）】`,
      `- 活动总 GMV：${fmtWan(result.totalGmv)}（付费 ${fmtWan(result.paidGmv)} + 自然 ${fmtWan(result.organicGmv)}）`,
      `- 满减补贴：-${fmtWan(result.discountCost)}｜退货扣减：-${fmtWan(result.refundLoss)}｜净销售额：${fmtWan(result.netSales)}`,
      `- 商品成本：-${fmtWan(result.cogs)}｜平台佣金：-${fmtWan(result.platformFee)}｜履约礼盒：-${fmtWan(result.fulfillmentCost)}｜付费投流：-${fmtWan(result.adSpend)}`,
      `- 经营净利润：${fmtWan(result.netProfit)}（净销净利率 ${fmtPctOrDash(result.netMarginOnNet)}，综合 MER ${result.blendedRoi.toFixed(2)}）`,
      `- 盈亏平衡线：付费 ROI=${result.breakEvenPaidRoi.label}｜退货率上限=${result.breakEvenReturnRate.label}｜折扣率上限=${result.breakEvenDiscountRate.label}`,
      '',
      `【边际敏感度 Top 3 杠杆】`,
      ...leverReport.top3.map((l, i) => `${i + 1}. ${l.label}：净利润 ${fmtSignedWan(l.profitDelta)}`),
      '',
      `请从以下 4 个维度给出结构化建议（避免空话，量化到具体动作与目标值）：`,
      `1. 大促损益健康度一句话定性与最核心风险点；`,
      `2. 货盘与礼盒机制优化（如何在不伤高端品牌调性下守住折后毛利与降低单均履约）；`,
      `3. 投放结构与自然流放大策略（自播/达播/会员复购/品牌词配比调整）；`,
      `4. 针对高退货环节的具体管控举措与预期利润回收估算。`,
    ].join('\n');
  }

  return {
    sanitizeParams,
    calculate,
    solveBreakEvens,
    analyzeSensitivityLevers,
    buildSensitivityMatrix,
    compareScenarios,
    generateDiagnostics,
    buildMarkdownBrief,
    buildAiPrompt,
    fmtWan,
    fmtSignedWan,
  };
});
