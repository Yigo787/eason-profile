(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChartAtelier = root.ChartAtelier || {};
    root.ChartAtelier.datasets = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function buildBeautySalesDataset() {
    const rand = mulberry32(20260118);
    const months = [
      '2026-01', '2026-02', '2026-03', '2026-04',
      '2026-05', '2026-06', '2026-07', '2026-08',
      '2026-09', '2026-10', '2026-11', '2026-12'
    ];
    const seasonFactor = [0.92, 0.85, 1.04, 0.96, 1.15, 1.38, 0.90, 0.98, 1.08, 1.24, 1.62, 1.32];

    const profiles = [
      { brand: '兰蔻', channel: '天猫旗舰', category: '护肤', base: 480, margin: 0.64, adRate: 0.16, retRate: 0.06 },
      { brand: 'YSL', channel: '抖音自播', category: '彩妆', base: 340, margin: 0.61, adRate: 0.22, retRate: 0.09 },
      { brand: '赫莲娜', channel: '天猫旗舰', category: '护肤', base: 410, margin: 0.72, adRate: 0.14, retRate: 0.04 },
      { brand: '阿玛尼', channel: '京东自营', category: '彩妆', base: 265, margin: 0.58, adRate: 0.15, retRate: 0.07 },
      { brand: '科颜氏', channel: '线下专柜', category: '护肤', base: 290, margin: 0.60, adRate: 0.10, retRate: 0.03 },
      { brand: '兰蔻', channel: '抖音自播', category: '香氛', base: 230, margin: 0.63, adRate: 0.24, retRate: 0.10 },
      { brand: 'YSL', channel: '线下专柜', category: '香氛', base: 215, margin: 0.66, adRate: 0.11, retRate: 0.03 },
      { brand: '科颜氏', channel: '京东自营', category: '护肤', base: 195, margin: 0.57, adRate: 0.17, retRate: 0.08 }
    ];

    const rows = [];
    months.forEach((month, mIdx) => {
      const s = seasonFactor[mIdx];
      profiles.forEach((p, pIdx) => {
        const trend = 1 + (mIdx / 11) * (p.channel === '抖音自播' ? 0.34 : p.brand === '赫莲娜' ? 0.24 : 0.10);
        const noise = 0.88 + rand() * 0.24;
        const promoBoost = (mIdx === 5 || mIdx === 10) && (p.channel === '天猫旗舰' || p.channel === '抖音自播') ? 1.16 : 1.0;
        const gmv = round1(p.base * s * trend * noise * promoBoost);
        const retRate = p.retRate * (0.85 + rand() * 0.35);
        const retAmt = round1(gmv * retRate);
        const netSales = round1(gmv - retAmt);
        const aov = p.brand === '赫莲娜' ? 2150 : p.brand === '兰蔻' ? 980 : p.brand === '阿玛尼' ? 760 : p.brand === 'YSL' ? 680 : 520;
        const orders = Math.max(120, Math.round((gmv * 10000) / (aov * (0.92 + rand() * 0.16))));
        const marginAmt = round1(netSales * (p.margin * (0.96 + rand() * 0.08)));
        const adSpend = round1(gmv * (p.adRate * (0.88 + rand() * 0.26) + (mIdx === 10 ? 0.03 : 0)));

        rows.push({
          '月份': month,
          '品牌': p.brand,
          '渠道': p.channel,
          '品类': p.category,
          'GMV(万)': gmv,
          '净销售额(万)': netSales,
          '订单数': orders,
          '毛利额(万)': marginAmt,
          '投流费用(万)': adSpend,
          '退货额(万)': retAmt
        });
      });
    });

    return {
      id: 'beauty_sales',
      name: '高端美妆全渠道销售宽表',
      shortName: '美妆全渠道',
      tag: '脱敏示范 · 96行',
      description: '覆盖 2026 年 12 个月、5 大高端美妆品牌、4 大核心渠道与 3 大品类的销售、订单、毛利与投流数据。',
      recommendedChart: 'race',
      columns: ['月份', '品牌', '渠道', '品类', 'GMV(万)', '净销售额(万)', '订单数', '毛利额(万)', '投流费用(万)', '退货额(万)'],
      rows: rows
    };
  }

  function buildCampaignFlowDataset() {
    const rand = mulberry32(20260409);
    const waves = ['预热期', '抢先购', '开门红', '狂欢日'];
    const waveFactors = {
      '预热期': { reach: 0.78, gmv: 0.56, cvr: 0.80 },
      '抢先购': { reach: 1.04, gmv: 1.12, cvr: 1.02 },
      '开门红': { reach: 1.32, gmv: 1.56, cvr: 1.18 },
      '狂欢日': { reach: 1.58, gmv: 2.08, cvr: 1.32 }
    };
    const sources = ['小红书种草', '抖音达播', '品牌自播', '站内搜索', '私域老客'];
    const landings = ['大促会场', '单品直播间', '旗舰店首页'];
    const stages = ['曝光', '点击', '加购', '下单', '成交'];
    const brands = ['兰蔻', 'YSL', '赫莲娜', '阿玛尼', '科颜氏'];

    const sourceReachBase = {
      '小红书种草': 115,
      '抖音达播': 152,
      '品牌自播': 106,
      '站内搜索': 72,
      '私域老客': 50
    };
    const stageReachRatio = {
      '曝光': 1.0,
      '点击': 0.24,
      '加购': 0.082,
      '下单': 0.036,
      '成交': 0.029
    };
    const sourceCvrBase = {
      '小红书种草': 2.6,
      '抖音达播': 3.4,
      '品牌自播': 4.8,
      '站内搜索': 6.2,
      '私域老客': 9.1
    };
    const stageAov = {
      '曝光': 0.008,
      '点击': 0.045,
      '加购': 0.19,
      '下单': 0.58,
      '成交': 0.86
    };

    const rows = [];
    // 4 waves x 5 sources x 5 stages = 100 balanced rows so every frame covers all sources, landings, stages, and brands
    for (let w = 0; w < waves.length; w++) {
      const wave = waves[w];
      const wf = waveFactors[wave];
      for (let s = 0; s < sources.length; s++) {
        const src = sources[s];
        for (let st = 0; st < stages.length; st++) {
          const stage = stages[st];
          const landing = landings[(w + s + st) % landings.length];
          const brand = brands[(w + s * 2 + st) % brands.length];
          const waveSrcBias = (wave === '预热期' && src === '小红书种草') ? 1.24
            : (wave === '狂欢日' && (src === '抖音达播' || src === '私域老客')) ? 1.18
            : (wave === '开门红' && src === '品牌自播') ? 1.16 : 1.0;

          const reach = round1(sourceReachBase[src] * stageReachRatio[stage] * wf.reach * waveSrcBias * (0.9 + rand() * 0.2));
          const gmv = round1(sourceReachBase[src] * stageReachRatio[stage] * stageAov[stage] * wf.gmv * waveSrcBias * (1 + sourceCvrBase[src] * 0.14) * (0.9 + rand() * 0.2));
          const stageCvrMult = stage === '曝光' ? 0.55 : stage === '点击' ? 0.85 : stage === '加购' ? 1.05 : stage === '下单' ? 1.25 : 1.15;
          const cvr = round2(sourceCvrBase[src] * wf.cvr * stageCvrMult * (0.92 + rand() * 0.16));

          rows.push({
            '活动波段': wave,
            '流量来源': src,
            '承接阵地': landing,
            '转化阶段': stage,
            '品牌': brand,
            '触达人次(万)': reach,
            '成交GMV(万)': gmv,
            '转化率(%)': cvr
          });
        }
      }
    }

    return {
      id: 'campaign_flow',
      name: '大促内容投放与转化流向宽表',
      shortName: '大促投放流向',
      tag: '脱敏示范 · 100行',
      description: '涵盖 4 大活动波段、5 大流量来源、3 类承接阵地、5 大转化阶段与品牌的触达、成交与转化率数据，天然适配桑基图、漏斗图与波段演进。',
      recommendedChart: 'sankey',
      columns: ['活动波段', '流量来源', '承接阵地', '转化阶段', '品牌', '触达人次(万)', '成交GMV(万)', '转化率(%)'],
      rows: rows
    };
  }

  function buildStoreOpsDataset() {
    const rand = mulberry32(20260721);
    const regions = ['华东', '华南', '华北', '西南'];
    const tiers = ['一线', '新一线', '二线'];
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];

    const regionFactor = { '华东': 1.26, '华南': 1.08, '华北': 1.02, '西南': 0.88 };
    const tierFactor = { '一线': 1.38, '新一线': 1.06, '二线': 0.78 };
    const quarterFactor = { 'Q1': 0.94, 'Q2': 1.06, 'Q3': 0.98, 'Q4': 1.22 };

    const rows = [];
    regions.forEach((region) => {
      tiers.forEach((tier) => {
        quarters.forEach((quarter) => {
          const rf = regionFactor[region];
          const tf = tierFactor[tier];
          const qf = quarterFactor[quarter];
          const traffic = Math.round(620 * rf * tf * qf * (0.9 + rand() * 0.2));
          const aov = Math.round(780 * (tier === '一线' ? 1.22 : tier === '新一线' ? 1.0 : 0.84) * (region === '华东' ? 1.08 : region === '西南' ? 0.92 : 1.0) * (0.92 + rand() * 0.16));
          const cvr = round2((12.5 + (tier === '一线' ? 2.4 : tier === '新一线' ? 1.2 : -0.8) + (quarter === 'Q4' ? 1.8 : 0)) * (0.9 + rand() * 0.2));
          const monthlySales = round1((traffic * (cvr / 100) * aov * 30) / 10000);
          const salesPerSqm = Math.round(monthlySales * 10000 / (tier === '一线' ? 240 : tier === '新一线' ? 210 : 180));
          const repurchase = round1((38 + (region === '华东' ? 6.5 : region === '华南' ? 3.5 : region === '华北' ? 2.0 : 1.5) + (tier === '一线' ? 4.2 : 1.2)) * (0.92 + rand() * 0.14));
          const nps = Math.round(Math.min(92, Math.max(48, (64 + (region === '华东' ? 8 : region === '华南' ? 4 : 2) + (quarter === 'Q2' || quarter === 'Q4' ? 3 : 0)) * (0.92 + rand() * 0.14))));

          rows.push({
            '大区': region,
            '城市级别': tier,
            '季度': quarter,
            '日均客流': traffic,
            '客单价(元)': aov,
            '转化率(%)': cvr,
            '月销售额(万)': monthlySales,
            '坪效(元/㎡)': salesPerSqm,
            '会员复购率(%)': repurchase,
            'NPS评分': nps
          });
        });
      });
    });

    return {
      id: 'store_ops',
      name: '区域核心门店月度经营评估表',
      shortName: '门店经营评估',
      tag: '脱敏示范 · 48行',
      description: '4 大区 × 3 城市级别 × 4 季度的客流、客单价、转化率、月销售额、坪效、会员复购率与 NPS 评估表，适合热力矩阵、雷达图与气泡图。',
      recommendedChart: 'heatmap',
      columns: ['大区', '城市级别', '季度', '日均客流', '客单价(元)', '转化率(%)', '月销售额(万)', '坪效(元/㎡)', '会员复购率(%)', 'NPS评分'],
      rows: rows
    };
  }

  function getBuiltinDatasets() {
    return [
      buildBeautySalesDataset(),
      buildCampaignFlowDataset(),
      buildStoreOpsDataset()
    ];
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseNumeric(val) {
    if (val === null || val === undefined) return NaN;
    if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
    const s = String(val).trim();
    if (!s || s === '-' || s === '--' || s === 'N/A' || s === 'n/a' || s === 'NULL' || s === 'null') return NaN;
    const cleaned = s
      .replace(/[,，\s]/g, '')
      .replace(/^[¥$€£￥]/, '')
      .replace(/%$/, '')
      .replace(/[万元亿件单人]+$/, '');
    if (!cleaned || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
      return NaN;
    }
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function isTimeLikeValue(val) {
    const s = String(val || '').trim();
    if (!s) return false;
    return (
      /^\d{4}[-/年]\d{1,2}([-/月]\d{1,2}日?)?$/.test(s) ||
      /^\d{4}\s*[Qq]\s*[1-4]$/.test(s) ||
      /^[Qq]\s*[1-4]$/.test(s) ||
      /^第?[一二三四]季度$/.test(s) ||
      /^(1[0-2]|0?[1-9])月$/.test(s) ||
      /^(20\d{2}|19\d{2})年?$/.test(s) ||
      /^(预热期|蓄水期|抢先购|开门红|爆发期|狂欢日|返场期)$/.test(s)
    );
  }

  function inferFieldMeta(rows, columns) {
    const sampleRows = (rows || []).slice(0, 200);
    const cols = columns && columns.length ? columns : (sampleRows[0] ? Object.keys(sampleRows[0]) : []);

    return cols.map((name) => {
      const lower = String(name).toLowerCase();
      let nonEmpty = 0;
      let numericCount = 0;
      let timeCount = 0;
      const uniq = new Set();

      for (let i = 0; i < sampleRows.length; i++) {
        const raw = sampleRows[i][name];
        const s = raw === null || raw === undefined ? '' : String(raw).trim();
        if (!s) continue;
        nonEmpty++;
        uniq.add(s);
        if (isTimeLikeValue(s)) timeCount++;
        if (Number.isFinite(parseNumeric(raw))) numericCount++;
      }

      const nameLooksTime = /月|年|季|日期|时间|波段|date|month|year|quarter|week|day|period|wave/.test(lower);
      const nameLooksMetric = /gmv|额|数|率|费|单价|客流|坪效|评分|nps|金额|收入|利润|成本|销量|数量|占比|amount|revenue|sales|price|cost|count|rate|score|qty/.test(lower);

      let type = 'dimension';
      if (nonEmpty > 0 && timeCount / nonEmpty >= 0.75) {
        type = 'time';
      } else if (nameLooksTime && nonEmpty > 0 && numericCount / nonEmpty < 0.95) {
        type = 'time';
      } else if (nonEmpty > 0 && numericCount / nonEmpty >= 0.8) {
        // Pure years like 2024, 2025 with time name become time
        if (nameLooksTime && timeCount / nonEmpty >= 0.6) {
          type = 'time';
        } else {
          type = 'metric';
        }
      } else if (nameLooksMetric && nonEmpty > 0 && numericCount / nonEmpty >= 0.5) {
        type = 'metric';
      }

      return {
        name: name,
        type: type,
        uniqueCount: uniq.size,
        sampleValues: Array.from(uniq).slice(0, 6)
      };
    });
  }

  function detectDelimiter(text) {
    const lines = text.split(/\r\n|\n|\r/).slice(0, 8).filter((l) => l.trim().length > 0);
    if (!lines.length) return ',';
    const candidates = ['\t', ',', ';'];
    let best = ',';
    let bestScore = -1;

    candidates.forEach((delim) => {
      const counts = lines.map((line) => {
        let count = 0;
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === delim && !inQuotes) {
            count++;
          }
        }
        return count;
      });
      const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
      if (avg <= 0) return;
      const variance = counts.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / counts.length;
      const score = avg / (1 + variance);
      if (score > bestScore) {
        bestScore = score;
        best = delim;
      }
    });

    return best;
  }

  function parseRFC4180(text, delimiter) {
    const records = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    const len = text.length;

    for (let i = 0; i < len; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"' && field.length === 0) {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(field);
          field = '';
        } else if (ch === '\r') {
          if (i + 1 < len && text[i + 1] === '\n') i++;
          row.push(field);
          records.push(row);
          row = [];
          field = '';
        } else if (ch === '\n') {
          row.push(field);
          records.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      records.push(row);
    }

    const filtered = records.filter((r) => r.some((cell) => String(cell).trim().length > 0));
    return { records: filtered, unclosedQuote: inQuotes };
  }

  function parseDelimitedText(rawText, options) {
    const opts = options || {};
    let text = String(rawText || '');
    let hadBom = false;
    if (text.charCodeAt(0) === 0xFEFF) {
      text = text.slice(1);
      hadBom = true;
    }
    text = text.replace(/^\s*\n+/, '');
    if (!text.trim()) {
      return { columns: [], rows: [], delimiter: ',', hadBom: hadBom, warning: '内容为空，请粘贴表格数据或选择 CSV 文件。' };
    }

    const delimiter = (!opts.delimiter || opts.delimiter === 'auto') ? detectDelimiter(text) : opts.delimiter;
    const parsedRecs = parseRFC4180(text, delimiter);
    const records = parsedRecs.records;
    if (records.length < 2) {
      const warn = parsedRecs.unclosedQuote
        ? '检测到未闭合的引号（"），请检查 CSV 内容后重试。'
        : '至少需要 1 行表头 + 1 行数据。';
      return { columns: [], rows: [], delimiter: delimiter, hadBom: hadBom, warning: warn };
    }

    const rawHeaders = records[0];
    const usedNames = new Map();
    const columns = rawHeaders.map((h, i) => {
      let clean = String(h || '').trim();
      if (!clean) clean = '字段' + (i + 1);
      const seen = usedNames.get(clean) || 0;
      usedNames.set(clean, seen + 1);
      return seen === 0 ? clean : clean + '_' + (seen + 1);
    });

    const rows = [];
    for (let r = 1; r < records.length; r++) {
      const rec = records[r];
      const obj = {};
      for (let c = 0; c < columns.length; c++) {
        obj[columns[c]] = rec[c] !== undefined ? String(rec[c]).trim() : '';
      }
      rows.push(obj);
    }

    const meta = inferFieldMeta(rows, columns);
    const metricSet = new Set(meta.filter((m) => m.type === 'metric').map((m) => m.name));
    const normalizedRows = rows.map((row) => {
      const copy = {};
      columns.forEach((col) => {
        if (metricSet.has(col)) {
          const n = parseNumeric(row[col]);
          copy[col] = Number.isFinite(n) ? n : null;
        } else {
          copy[col] = row[col];
        }
      });
      return copy;
    });

    const warning = parsedRecs.unclosedQuote
      ? '检测到未闭合的引号（"），部分单元格可能合并，请核对解析结果。'
      : '';
    return {
      columns: columns,
      rows: normalizedRows,
      fieldMeta: meta,
      delimiter: delimiter,
      hadBom: hadBom,
      warning: warning
    };
  }

  function decodeBufferWithHint(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    let encoding = 'UTF-8';
    let hadBom = false;
    let slice = bytes;

    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      hadBom = true;
      encoding = 'UTF-8-BOM';
      slice = bytes.subarray(3);
    }

    try {
      const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
      return { text: utf8Decoder.decode(slice), encoding: encoding, hadBom: hadBom };
    } catch (_err) {
      try {
        const gbkDecoder = new TextDecoder('gbk');
        return { text: gbkDecoder.decode(slice), encoding: 'GBK', hadBom: false };
      } catch (_err2) {
        const fallback = new TextDecoder('utf-8');
        return { text: fallback.decode(slice), encoding: 'UTF-8(容错)', hadBom: hadBom };
      }
    }
  }

  function formatValue(val, fieldName) {
    const num = Number(val);
    if (!Number.isFinite(num)) return '-';
    const name = String(fieldName || '');
    if (/%|率/.test(name)) {
      return num.toFixed(1) + '%';
    }
    if (Math.abs(num) >= 10000 && /客流|订单|人次|件/.test(name)) {
      return (num / 10000).toFixed(2) + '万';
    }
    if (Math.abs(num) >= 1000) {
      return num.toLocaleString('zh-CN', { maximumFractionDigits: Number.isInteger(num) ? 0 : 1 });
    }
    if (Number.isInteger(num)) {
      return num.toLocaleString('zh-CN');
    }
    return num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }

  return {
    getBuiltinDatasets: getBuiltinDatasets,
    inferFieldMeta: inferFieldMeta,
    parseDelimitedText: parseDelimitedText,
    decodeBufferWithHint: decodeBufferWithHint,
    parseNumeric: parseNumeric,
    isTimeLikeValue: isTimeLikeValue,
    formatValue: formatValue,
    escapeHtml: escapeHtml
  };
});
