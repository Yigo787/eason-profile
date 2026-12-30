/* =====================================================================
 * data.js — L'Oréal Luxe 大促经营测算沙盘 · 脱敏示范数据与 CSV 工具
 * 说明：所有数据均基于公开高端美妆电商行业基准构建，仅用于模型演示，
 *       非任何品牌真实财务或经营数据。
 * ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BizData = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DISCLAIMER_TEXT =
    '脱敏模拟数据 · 基于公开高端美妆电商行业基准构建，仅用于经营测算模型演示，非品牌真实财务数据';

  // 参数元数据：控制滑块范围、步长、单位与分组
  const PARAM_DEFS = [
    // 流量与投放
    {
      key: 'adSpend',
      group: 'traffic',
      label: '付费投流预算',
      shortLabel: '投流预算',
      unit: '万元',
      displayScale: 1e-4, // 内部存元，界面显示万元
      min: 0,
      max: 1500,
      step: 10,
      decimals: 0,
      hint: '信息流、搜索、达播坑位等直接付费投放费用（万元）',
    },
    {
      key: 'paidRoi',
      group: 'traffic',
      label: '付费投流 ROI',
      shortLabel: '付费 ROI',
      unit: '',
      displayScale: 1,
      min: 0.5,
      max: 10,
      step: 0.05,
      decimals: 2,
      hint: '每投入 ¥1 付费广告带来的折前付费成交 GMV',
    },
    {
      key: 'organicShare',
      group: 'traffic',
      label: '自然流量占比',
      shortLabel: '自然流占比',
      unit: '%',
      displayScale: 100,
      min: 0,
      max: 85,
      step: 0.5,
      decimals: 1,
      hint: '品牌词搜索、复购、私域及免费内容带来的 GMV 占比（上限 85%）',
    },
    // 价格与补贴
    {
      key: 'aov',
      group: 'pricing',
      label: '标价客单价 (AOV)',
      shortLabel: '客单价',
      unit: '元',
      displayScale: 1,
      min: 100,
      max: 5000,
      step: 10,
      decimals: 0,
      hint: '折前平均单笔订单吊牌金额（决定发货订单量与单均履约摊销）',
    },
    {
      key: 'discountRate',
      group: 'pricing',
      label: '满减折扣率',
      shortLabel: '折扣率',
      unit: '%',
      displayScale: 100,
      min: 0,
      max: 60,
      step: 0.5,
      decimals: 1,
      hint: '满减、跨店券、会员券等直接价格补贴占总 GMV 比例',
    },
    {
      key: 'returnRate',
      group: 'pricing',
      label: '退货退款率',
      shortLabel: '退货率',
      unit: '%',
      displayScale: 100,
      min: 0,
      max: 60,
      step: 0.5,
      decimals: 1,
      hint: '售前仅退款与售后退货占折后支付 GMV 的比例',
    },
    // 成本与损耗
    {
      key: 'grossMarginRate',
      group: 'cost',
      label: '商品毛利率',
      shortLabel: '毛利率',
      unit: '%',
      displayScale: 100,
      min: 20,
      max: 95,
      step: 0.5,
      decimals: 1,
      hint: '净销售额扣除商品生产/采购成本（COGS）后的毛利率',
    },
    {
      key: 'commissionRate',
      group: 'cost',
      label: '平台佣金率',
      shortLabel: '佣金率',
      unit: '%',
      displayScale: 100,
      min: 0,
      max: 25,
      step: 0.25,
      decimals: 2,
      hint: '天猫/抖音等平台技术服务费及支付通道费占净销比例',
    },
    {
      key: 'fulfillmentPerOrder',
      group: 'cost',
      label: '单均履约与礼盒',
      shortLabel: '单均履约',
      unit: '元',
      displayScale: 1,
      min: 0,
      max: 300,
      step: 1,
      decimals: 0,
      hint: '按发货订单数计提的仓储物流、防损包装、小样与礼盒成本',
    },
  ];

  const PARAM_GROUPS = [
    { id: 'traffic', title: '流量与投放', subtitle: 'Traffic & Paid Media' },
    { id: 'pricing', title: '价格与补贴', subtitle: 'Pricing & Returns' },
    { id: 'cost', title: '成本与损耗', subtitle: 'COGS & Fulfillment' },
  ];

  // 单品牌脱敏基准数据（内部统一使用元与小数比率）
  const SINGLE_BRANDS = [
    {
      id: 'lancome',
      name: '兰蔻 Lancôme',
      shortName: '兰蔻',
      tier: '高端旗舰',
      tag: '618 综合旗舰标杆',
      accent: '#D4AF6A',
      description: '中高端护肤+彩妆双引擎，大促满减力度适中，品牌心智与自然复购基础厚实。',
      params: {
        aov: 680,
        grossMarginRate: 0.72,
        discountRate: 0.14,
        returnRate: 0.135,
        commissionRate: 0.055,
        fulfillmentPerOrder: 38,
        adSpend: 3200000,
        paidRoi: 3.6,
        organicShare: 0.38,
      },
    },
    {
      id: 'ysl',
      name: '圣罗兰 YSL',
      shortName: 'YSL',
      tier: '先锋高化',
      tag: '彩妆礼盒 · 达播冲量型',
      accent: '#E07A8F',
      description: '口红/气垫礼盒强社交种草，投流占比与退货率偏高，适合演练“冲量 vs 侵蚀利润”。',
      params: {
        aov: 520,
        grossMarginRate: 0.70,
        discountRate: 0.16,
        returnRate: 0.185,
        commissionRate: 0.055,
        fulfillmentPerOrder: 32,
        adSpend: 2600000,
        paidRoi: 3.1,
        organicShare: 0.26,
      },
    },
    {
      id: 'hr',
      name: '赫莲娜 HR',
      shortName: '赫莲娜',
      tier: '顶奢护肤',
      tag: '高客单 · 保利标杆型',
      accent: '#9EC5AB',
      description: '黑绷带等顶奢单品客单高、折扣克制、退货极低、自然流充沛，典型高毛利稳盈模型。',
      params: {
        aov: 2680,
        grossMarginRate: 0.78,
        discountRate: 0.06,
        returnRate: 0.095,
        commissionRate: 0.05,
        fulfillmentPerOrder: 95,
        adSpend: 1800000,
        paidRoi: 4.2,
        organicShare: 0.46,
      },
    },
  ];

  // 计算跨品牌精确加权组合参数（保证与三品牌逐项求和严格相等）
  function buildPortfolioBrand(brands) {
    let totalAdSpend = 0;
    let totalPaidGmv = 0;
    let totalGmv = 0;
    let totalDiscountCost = 0;
    let totalPaidOrderGmv = 0;
    let totalRefundLoss = 0;
    let totalNetSales = 0;
    let totalShippedOrders = 0;
    let totalCogs = 0;
    let totalPlatformFee = 0;
    let totalFulfillmentCost = 0;

    for (const b of brands) {
      const p = b.params;
      const organic = Math.min(0.85, Math.max(0, p.organicShare));
      const paidGmv = p.adSpend * p.paidRoi;
      const gmv = paidGmv / (1 - organic);
      const disc = gmv * p.discountRate;
      const paidOrdGmv = gmv - disc;
      const refund = paidOrdGmv * p.returnRate;
      const net = paidOrdGmv - refund;
      const shipped = paidOrdGmv / p.aov;
      const cogs = net * (1 - p.grossMarginRate);
      const fee = net * p.commissionRate;
      const ful = shipped * p.fulfillmentPerOrder;

      totalAdSpend += p.adSpend;
      totalPaidGmv += paidGmv;
      totalGmv += gmv;
      totalDiscountCost += disc;
      totalPaidOrderGmv += paidOrdGmv;
      totalRefundLoss += refund;
      totalNetSales += net;
      totalShippedOrders += shipped;
      totalCogs += cogs;
      totalPlatformFee += fee;
      totalFulfillmentCost += ful;
    }

    return {
      id: 'portfolio',
      name: '欧莱雅高化组合',
      shortName: '全矩阵',
      tier: '集团矩阵',
      tag: '兰蔻 + YSL + 赫莲娜加权汇总',
      accent: '#C9B3E6',
      isPortfolio: true,
      description: '三品牌精确口径加权汇总视图，各项金额与单品牌逐项相加严格守恒，支持整体组合调参。',
      params: {
        aov: totalShippedOrders > 0 ? totalPaidOrderGmv / totalShippedOrders : 0,
        grossMarginRate: totalNetSales > 0 ? 1 - totalCogs / totalNetSales : 0,
        discountRate: totalGmv > 0 ? totalDiscountCost / totalGmv : 0,
        returnRate: totalPaidOrderGmv > 0 ? totalRefundLoss / totalPaidOrderGmv : 0,
        commissionRate: totalNetSales > 0 ? totalPlatformFee / totalNetSales : 0,
        fulfillmentPerOrder: totalShippedOrders > 0 ? totalFulfillmentCost / totalShippedOrders : 0,
        adSpend: totalAdSpend,
        paidRoi: totalAdSpend > 0 ? totalPaidGmv / totalAdSpend : 0,
        organicShare: totalGmv > 0 ? 1 - totalPaidGmv / totalGmv : 0,
      },
      // 保留四舍五入前的精确基准，确保全矩阵加总零误差
      components: brands.map((b) => ({ id: b.id, name: b.shortName })),
    };
  }

  const BRANDS = [...SINGLE_BRANDS, buildPortfolioBrand(SINGLE_BRANDS)];

  // 3 个一键策略预设（相对当前品牌基准参数的偏移量）
  const PRESETS = [
    {
      id: 'baseline',
      name: '稳利基准',
      subtitle: 'Baseline',
      desc: '当前所选品牌的默认大促基准参数',
      apply(base) {
        return { ...base };
      },
    },
    {
      id: 'volume_push',
      name: '大促冲量',
      subtitle: '加预算 · 深满减 · 达播',
      desc: '投流预算 +40%、折扣率 +5pp、退货率 +2.5pp、付费 ROI -0.35',
      apply(base) {
        return {
          ...base,
          adSpend: Math.max(0, base.adSpend * 1.4),
          discountRate: Math.min(0.6, Math.max(0, base.discountRate + 0.05)),
          returnRate: Math.min(0.6, Math.max(0, base.returnRate + 0.025)),
          paidRoi: Math.max(0.5, Number((base.paidRoi - 0.35).toFixed(4))),
        };
      },
    },
    {
      id: 'profit_guard',
      name: '控退保利',
      subtitle: '收折扣 · 降退货 · 提自然',
      desc: '折扣率 -3.5pp、退货率 -3pp、自然流量占比 +6pp、付费 ROI +0.25',
      apply(base) {
        return {
          ...base,
          discountRate: Math.min(0.6, Math.max(0, base.discountRate - 0.035)),
          returnRate: Math.min(0.6, Math.max(0, base.returnRate - 0.03)),
          organicShare: Math.min(0.85, Math.max(0, base.organicShare + 0.06)),
          paidRoi: Math.min(10, Number((base.paidRoi + 0.25).toFixed(4))),
        };
      },
    },
  ];

  // CSV 导出/导入字段定义（中文表头便于业务/面试官在 Excel 查看）
  const CSV_COLUMNS = [
    { key: 'name', header: '方案名称', type: 'string' },
    { key: 'tier', header: '品牌层级', type: 'string' },
    { key: 'tag', header: '活动标签', type: 'string' },
    { key: 'aov', header: '标价客单价_元', type: 'number' },
    { key: 'grossMarginPct', header: '毛利率_百分比', type: 'pct', paramKey: 'grossMarginRate' },
    { key: 'discountPct', header: '满减折扣率_百分比', type: 'pct', paramKey: 'discountRate' },
    { key: 'returnPct', header: '退货退款率_百分比', type: 'pct', paramKey: 'returnRate' },
    { key: 'commissionPct', header: '平台佣金率_百分比', type: 'pct', paramKey: 'commissionRate' },
    { key: 'fulfillmentPerOrder', header: '单均履约成本_元', type: 'number' },
    { key: 'adSpendWan', header: '付费投流预算_万元', type: 'wan', paramKey: 'adSpend' },
    { key: 'paidRoi', header: '付费投流ROI', type: 'number' },
    { key: 'organicPct', header: '自然流量占比_百分比', type: 'pct', paramKey: 'organicShare' },
  ];

  function escapeCsvCell(val) {
    const s = String(val == null ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function generateCsvTemplate(includeBrands) {
    const list = Array.isArray(includeBrands) && includeBrands.length ? includeBrands : SINGLE_BRANDS;
    const header = CSV_COLUMNS.map((c) => escapeCsvCell(c.header)).join(',');
    const rows = list.map((b) => {
      const p = b.params;
      return CSV_COLUMNS.map((c) => {
        if (c.key === 'name') return escapeCsvCell(b.name);
        if (c.key === 'tier') return escapeCsvCell(b.tier || '自定义');
        if (c.key === 'tag') return escapeCsvCell(b.tag || 'CSV 导入方案');
        if (c.type === 'pct') return escapeCsvCell((p[c.paramKey] * 100).toFixed(2));
        if (c.type === 'wan') return escapeCsvCell((p[c.paramKey] / 1e4).toFixed(2));
        return escapeCsvCell(Number(p[c.key]).toFixed(c.key === 'paidRoi' ? 2 : 0));
      }).join(',');
    });
    // 带 UTF-8 BOM，确保 Windows Excel 直接打开零乱码
    return '\uFEFF' + [header, ...rows].join('\r\n');
  }

  // RFC 4180 简化解析器，支持双引号转义与 CRLF/LF，自动剥离 UTF-8 BOM
  function splitCsvLine(line) {
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  function parseCsvNumber(raw, fallback) {
    if (raw == null || raw === '') return fallback;
    const cleaned = String(raw).replace(/[¥￥,\s%]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function parseCsvBrands(csvText) {
    if (typeof csvText !== 'string') {
      return { brands: [], errors: ['CSV 内容必须是文本字符串'] };
    }
    const stripped = csvText.replace(/^\uFEFF/, '');
    const rawLines = stripped.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (rawLines.length < 2) {
      return { brands: [], errors: ['CSV 至少需要 1 行表头和 1 行数据'] };
    }

    const headers = splitCsvLine(rawLines[0]);
    const headerIndex = new Map();
    headers.forEach((h, idx) => headerIndex.set(h.trim(), idx));

    // 表头基础校验
    if (!headerIndex.has(CSV_COLUMNS[0].header) && !headerIndex.has(CSV_COLUMNS[0].key)) {
      return {
        brands: [],
        errors: [`表头缺少必填列「${CSV_COLUMNS[0].header}」，请先下载标准 CSV 模板核对列名`],
      };
    }

    // 换算后的内部单位合理边界（防止 Infinity 溢出或极端非法值静默归零）
    const IMPORT_BOUNDS = {
      aov: { min: 1, max: 1e6, inclusiveMin: true },
      grossMarginRate: { min: 0, max: 0.98, inclusiveMin: true },
      discountRate: { min: 0, max: 0.95, inclusiveMin: true },
      returnRate: { min: 0, max: 0.95, inclusiveMin: true },
      commissionRate: { min: 0, max: 0.5, inclusiveMin: true },
      fulfillmentPerOrder: { min: 0, max: 1e5, inclusiveMin: true },
      adSpend: { min: 0, max: 1e12, inclusiveMin: true },
      paidRoi: { min: 0, max: 1e3, inclusiveMin: true },
      organicShare: { min: 0, max: 0.85, inclusiveMin: true },
    };

    const brands = [];
    const errors = [];

    for (let r = 1; r < rawLines.length; r++) {
      const cells = splitCsvLine(rawLines[r]);
      const getVal = (col) => {
        const idx = headerIndex.has(col.header)
          ? headerIndex.get(col.header)
          : headerIndex.has(col.key)
            ? headerIndex.get(col.key)
            : -1;
        return idx >= 0 ? cells[idx] : '';
      };

      const name = (getVal(CSV_COLUMNS[0]) || '').trim();
      if (!name) {
        errors.push(`第 ${r + 1} 行缺少「方案名称」，已跳过`);
        continue;
      }

      const params = {};
      let rowValid = true;
      for (const col of CSV_COLUMNS) {
        if (col.type === 'string') continue;
        const raw = getVal(col);
        const num = parseCsvNumber(raw, NaN);
        if (!Number.isFinite(num)) {
          errors.push(`第 ${r + 1} 行（${name}）字段「${col.header}」数值无效：${raw || '空'}`);
          rowValid = false;
          break;
        }
        const targetKey = col.paramKey || col.key;
        const converted =
          col.type === 'pct' ? num / 100 : col.type === 'wan' ? num * 1e4 : num;
        if (!Number.isFinite(converted)) {
          errors.push(`第 ${r + 1} 行（${name}）字段「${col.header}」换算后溢出：${raw}`);
          rowValid = false;
          break;
        }
        const bound = IMPORT_BOUNDS[targetKey];
        if (bound) {
          const tooLow = bound.inclusiveMin ? converted < bound.min : converted <= bound.min;
          if (tooLow || converted > bound.max) {
            errors.push(
              `第 ${r + 1} 行（${name}）字段「${col.header}」超出允许范围：${raw}`
            );
            rowValid = false;
            break;
          }
        }
        params[targetKey] = converted;
      }

      if (!rowValid) continue;

      brands.push({
        id: `csv_${Date.now()}_${r}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        shortName: name.length > 6 ? name.slice(0, 6) : name,
        tier: getVal(CSV_COLUMNS[1]) || '自定义',
        tag: getVal(CSV_COLUMNS[2]) || 'CSV 导入方案',
        accent: '#6EC8E0',
        isCustom: true,
        description: '通过本地 CSV 导入的自定义测算方案，参数可实时微调。',
        params,
      });
    }

    return { brands, errors };
  }

  return {
    DISCLAIMER_TEXT,
    PARAM_DEFS,
    PARAM_GROUPS,
    SINGLE_BRANDS,
    BRANDS,
    PRESETS,
    CSV_COLUMNS,
    buildPortfolioBrand,
    generateCsvTemplate,
    parseCsvBrands,
  };
});
