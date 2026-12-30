(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChartAtelier = root.ChartAtelier || {};
    root.ChartAtelier.exporter = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeJsonForInlineScript(data) {
    return JSON.stringify(data)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  function escapeInlineScriptCode(code) {
    return String(code || '').replace(/<\/(script)/gi, '<\\/$1');
  }

  function safeCssToken(val, fallback) {
    const s = String(val || '').trim();
    if (/^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\))$/.test(s)) {
      return s;
    }
    return fallback;
  }

  function buildStandaloneHtml(params) {
    const title = params.title || '透视画坊 · 交互图表';
    const subtitle = params.subtitle || '';
    const badgeText = params.badgeText || '脱敏示范数据 · 离线可交互';
    const theme = params.theme || { bg: '#0B0D12', surface: '#121620', border: 'rgba(226,184,107,0.18)', textPrimary: '#F3F4F6', textSecondary: '#9CA3AF', accent: '#E2B86B', isDark: true };
    const option = params.option || {};
    const chartType = params.chartType || 'bar';
    const tooltipMeta = params.tooltipMeta || { chartType: chartType, unitSuffix: '' };
    const rawFrames = Array.isArray(params.timelineFrames) && params.timelineFrames.length
      ? params.timelineFrames
      : (Array.isArray(params.raceFrames) ? params.raceFrames : []);
    const hasTimeline = rawFrames.length > 1;
    const timelineFrames = hasTimeline ? rawFrames.map((f) => ({
      key: String(f && f.key !== undefined ? f.key : ''),
      option: (f && f.option) || {},
      tooltipMeta: (f && f.tooltipMeta) || tooltipMeta
    })) : [];
    const defaultSpeedMs = [2100, 1050, 700, 520].includes(Number(params.timelineSpeedMs))
      ? Number(params.timelineSpeedMs) : 1050;
    const defaultLoop = params.timelineLoop !== false;
    const echartsCode = escapeInlineScriptCode(params.echartsCode || '');
    const safeTitle = escapeHtml(title);
    const safeSubtitle = escapeHtml(subtitle);
    const safeBadge = escapeHtml(badgeText);
    const exportedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

    const optionJson = safeJsonForInlineScript(option);
    const metaJson = safeJsonForInlineScript(tooltipMeta);
    const timelineJson = hasTimeline ? safeJsonForInlineScript(timelineFrames) : 'null';

    const timelineControlsHtml = hasTimeline ? [
      '    <div class="timeline-bar" id="timelineBar">',
      '      <button type="button" class="ctrl-btn primary" id="timelinePlayBtn">暂停</button>',
      '      <button type="button" class="ctrl-btn" id="timelineReplayBtn">重播</button>',
      '      <input type="range" id="timelineSlider" min="0" max="' + Math.max(0, timelineFrames.length - 1) + '" value="0" aria-label="时间轴进度" />',
      '      <span class="timeline-label" id="timelineLabel">' + escapeHtml(timelineFrames[0].key + ' (1 / ' + timelineFrames.length + ')') + '</span>',
      '      <select id="timelineSpeed" aria-label="播放速度">',
      '        <option value="2100"' + (defaultSpeedMs === 2100 ? ' selected' : '') + '>0.5×</option>',
      '        <option value="1050"' + (defaultSpeedMs === 1050 ? ' selected' : '') + '>1×</option>',
      '        <option value="700"' + (defaultSpeedMs === 700 ? ' selected' : '') + '>1.5×</option>',
      '        <option value="520"' + (defaultSpeedMs === 520 ? ' selected' : '') + '>2×</option>',
      '      </select>',
      '      <button type="button" class="ctrl-btn' + (defaultLoop ? ' active' : '') + '" id="timelineLoopBtn" aria-pressed="' + (defaultLoop ? 'true' : 'false') + '">循环</button>',
      '    </div>'
    ].join('\n') : '';

    const html = [
      '<!DOCTYPE html>',
      '<html lang="zh-CN">',
      '<head>',
      '  <meta charset="UTF-8" />',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      '  <title>' + safeTitle + ' · 透视画坊</title>',
      '  <style>',
      '    :root {',
      '      --bg: ' + safeCssToken(theme.bg, '#0B0D12') + ';',
      '      --surface: ' + safeCssToken(theme.surface, '#121620') + ';',
      '      --border: ' + safeCssToken(theme.border, 'rgba(226,184,107,0.18)') + ';',
      '      --text: ' + safeCssToken(theme.textPrimary, '#F3F4F6') + ';',
      '      --muted: ' + safeCssToken(theme.textSecondary, '#9CA3AF') + ';',
      '      --accent: ' + safeCssToken(theme.accent, '#E2B86B') + ';',
      '    }',
      '    * { box-sizing: border-box; margin: 0; padding: 0; }',
      '    html, body {',
      '      height: 100%;',
      '      background: var(--bg);',
      '      color: var(--text);',
      '      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;',
      '    }',
      '    .shell {',
      '      min-height: 100%;',
      '      display: flex;',
      '      flex-direction: column;',
      '      padding: 20px 24px 16px;',
      '      gap: 12px;',
      '    }',
      '    .topbar {',
      '      display: flex;',
      '      align-items: center;',
      '      justify-content: space-between;',
      '      gap: 16px;',
      '      flex-wrap: wrap;',
      '    }',
      '    .heading h1 { font-size: 18px; font-weight: 600; letter-spacing: 0.2px; }',
      '    .heading p { font-size: 12px; color: var(--muted); margin-top: 3px; }',
      '    .badge {',
      '      font-size: 11px;',
      '      color: var(--accent);',
      '      border: 1px solid var(--border);',
      '      background: var(--surface);',
      '      padding: 4px 10px;',
      '      border-radius: 999px;',
      '      white-space: nowrap;',
      '    }',
      '    .stage {',
      '      flex: 1;',
      '      min-height: 440px;',
      '      border: 1px solid var(--border);',
      '      border-radius: 16px;',
      '      background: var(--bg);',
      '      overflow: hidden;',
      '      display: flex;',
      '      flex-direction: column;',
      '    }',
      '    #chart { flex: 1; width: 100%; min-height: 420px; }',
      '    .timeline-bar {',
      '      display: flex;',
      '      align-items: center;',
      '      gap: 9px;',
      '      padding: 10px 16px;',
      '      border-top: 1px solid var(--border);',
      '      background: var(--surface);',
      '      flex-wrap: wrap;',
      '    }',
      '    .ctrl-btn, .timeline-bar select {',
      '      border: 1px solid var(--border);',
      '      background: transparent;',
      '      color: var(--text);',
      '      border-radius: 8px;',
      '      padding: 5px 11px;',
      '      font-size: 12px;',
      '      cursor: pointer;',
      '    }',
      '    .ctrl-btn.primary {',
      '      background: var(--accent);',
      '      color: ' + (theme.isDark ? '#0B0D12' : '#FFFFFF') + ';',
      '      border-color: transparent;',
      '      font-weight: 600;',
      '    }',
      '    .ctrl-btn.active {',
      '      border-color: var(--accent);',
      '      color: var(--accent);',
      '      font-weight: 600;',
      '    }',
      '    .timeline-bar select option { background: var(--surface); color: var(--text); }',
      '    #timelineSlider { flex: 1; min-width: 120px; accent-color: var(--accent); }',
      '    .timeline-label { min-width: 118px; text-align: center; font-variant-numeric: tabular-nums; font-size: 12px; color: var(--accent); font-weight: 600; white-space: nowrap; }',
      '    .footer { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); }',
      '  </style>',
      '</head>',
      '<body>',
      '  <div class="shell">',
      '    <div class="topbar">',
      '      <div class="heading">',
      '        <h1>' + safeTitle + '</h1>',
      (safeSubtitle ? '        <p>' + safeSubtitle + '</p>' : ''),
      '      </div>',
      '      <span class="badge">' + safeBadge + '</span>',
      '    </div>',
      '    <div class="stage">',
      '      <div id="chart"></div>',
      timelineControlsHtml,
      '    </div>',
      '    <div class="footer">',
      '      <span>由 透视画坊 · ChartAtelier 生成（纯本地离线交互，零外链依赖）</span>',
      '      <span>导出时间：' + escapeHtml(exportedAt) + '</span>',
      '    </div>',
      '  </div>',
      '  <script>',
      echartsCode,
      '  </script>',
      '  <script>',
      '    (function () {',
      '      var chartEl = document.getElementById("chart");',
      '      var option = ' + optionJson + ';',
      '      var tooltipMeta = ' + metaJson + ';',
      '      var timelineFrames = ' + timelineJson + ';',
      '      var loopEnabled = ' + (defaultLoop ? 'true' : 'false') + ';',
      '      function fmtNum(v) { if (v === null || v === undefined || v === "") return "-"; var n = Number(v); return Number.isFinite(n) ? n.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "-"; }',
      '      function attachInteractiveTooltips(opt, meta) {',
      '        if (!opt || typeof opt !== "object") return opt;',
      '        var m = meta || {};',
      '        var suffix = m.unitSuffix || "";',
      '        var ct = m.chartType || "";',
      '        var tip = Object.assign({}, opt.tooltip || {}, { renderMode: "richText" });',
      '        if (ct === "radar") {',
      '          var indNames = Array.isArray(m.indicators) ? m.indicators : [];',
      '          tip.formatter = function (params) {',
      '            var d = params && params.data ? params.data : {};',
      '            var rawVals = Array.isArray(d.rawValue) ? d.rawValue : [];',
      '            var normVals = Array.isArray(d.value) ? d.value : [];',
      '            var lines = [String(params.name || "")];',
      '            for (var i = 0; i < indNames.length; i++) {',
      '              lines.push(indNames[i] + "：" + (rawVals[i] !== undefined ? fmtNum(rawVals[i]) : "-") + "（相对分 " + (normVals[i] !== undefined ? fmtNum(normVals[i]) : "-") + "）");',
      '            }',
      '            return lines.join("\\n");',
      '          };',
      '        } else if (ct === "funnel") {',
      '          tip.formatter = function (params) {',
      '            var d = params && params.data ? params.data : {};',
      '            return [String(params.name || ""), (m.valField || "数值") + "：" + fmtNum(params.value) + suffix, "较上一步转化率：" + (d.convFromPrev !== undefined ? fmtNum(d.convFromPrev) + "%" : "-"), "总转化率：" + (d.convFromTop !== undefined ? fmtNum(d.convFromTop) + "%" : "-")].join("\\n");',
      '          };',
      '        } else if (ct === "scatter") {',
      '          tip.formatter = function (params) {',
      '            var d = params && params.data ? params.data : {};',
      '            var vals = Array.isArray(params.value) ? params.value : [];',
      '            var lbl = d.name ? (params.seriesName + " · " + d.name) : String(params.seriesName || "");',
      '            return [lbl, (m.xName || "X") + "：" + fmtNum(vals[0]), (m.yName || "Y") + "：" + fmtNum(vals[1]), (m.sizeName || "大小") + "：" + fmtNum(vals[2])].join("\\n");',
      '          };',
      '        } else if (ct === "heatmap") {',
      '          var xs = Array.isArray(m.xLabels) ? m.xLabels : [];',
      '          var ys = Array.isArray(m.yLabels) ? m.yLabels : [];',
      '          tip.formatter = function (params) {',
      '            var vals = Array.isArray(params.value) ? params.value : [];',
      '            return [(m.xField || "X") + "：" + (xs[vals[0]] !== undefined ? xs[vals[0]] : String(vals[0])), (m.yField || "Y") + "：" + (ys[vals[1]] !== undefined ? ys[vals[1]] : String(vals[1])), (m.valField || "数值") + "：" + fmtNum(vals[2]) + suffix].join("\\n");',
      '          };',
      '        } else if ((ct === "line" || ct === "bar" || ct === "race") && suffix) {',
      '          tip.formatter = function (params) {',
      '            var list = Array.isArray(params) ? params : [params];',
      '            if (!list.length) return "";',
      '            var lines = [];',
      '            var h = String(list[0].axisValueLabel || list[0].name || "");',
      '            if (h) lines.push(h);',
      '            for (var i = 0; i < list.length; i++) { lines.push(String(list[i].seriesName || "") + "：" + fmtNum(list[i].value) + suffix); }',
      '            return lines.join("\\n");',
      '          };',
      '        }',
      '        return Object.assign({}, opt, { tooltip: tip });',
      '      }',
      '      var chart = echarts.init(chartEl, null, { renderer: "canvas" });',
      '      chart.setOption(attachInteractiveTooltips(option, tooltipMeta), true);',
      '      function handleResize() { chart.resize(); }',
      '      window.addEventListener("resize", handleResize);',
      '      if (typeof ResizeObserver !== "undefined") {',
      '        new ResizeObserver(handleResize).observe(chartEl);',
      '      }',
      '      if (timelineFrames && timelineFrames.length > 1) {',
      '        var idx = 0;',
      '        var playing = true;',
      '        var timer = null;',
      '        var total = timelineFrames.length;',
      '        var playBtn = document.getElementById("timelinePlayBtn");',
      '        var replayBtn = document.getElementById("timelineReplayBtn");',
      '        var slider = document.getElementById("timelineSlider");',
      '        var label = document.getElementById("timelineLabel");',
      '        var speedSel = document.getElementById("timelineSpeed");',
      '        var loopBtn = document.getElementById("timelineLoopBtn");',
      '        function showFrame(nextIdx) {',
      '          idx = Math.max(0, Math.min(total - 1, nextIdx));',
      '          var fr = timelineFrames[idx];',
      '          var activeMeta = fr.tooltipMeta || tooltipMeta;',
      '          var updateOpt = (activeMeta && activeMeta.chartType === "treemap") ? { replaceMerge: ["series", "graphic"] } : false;',
      '          chart.setOption(attachInteractiveTooltips(fr.option, activeMeta), updateOpt);',
      '          if (slider) slider.value = String(idx);',
      '          if (label) label.textContent = String(fr.key) + " (" + (idx + 1) + " / " + total + ")";',
      '        }',
      '        function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }',
      '        function startTimer() {',
      '          stopTimer();',
      '          var ms = Number(speedSel ? speedSel.value : ' + defaultSpeedMs + ') || ' + defaultSpeedMs + ';',
      '          timer = setInterval(function () {',
      '            if (idx + 1 < total) { showFrame(idx + 1); }',
      '            else if (loopEnabled) { showFrame(0); }',
      '            else { playing = false; if (playBtn) playBtn.textContent = "播放"; stopTimer(); }',
      '          }, ms);',
      '        }',
      '        function togglePlay() {',
      '          if (playing) { playing = false; if (playBtn) playBtn.textContent = "播放"; stopTimer(); }',
      '          else { if (idx >= total - 1) showFrame(0); playing = true; if (playBtn) playBtn.textContent = "暂停"; startTimer(); }',
      '        }',
      '        if (playBtn) playBtn.addEventListener("click", togglePlay);',
      '        if (replayBtn) replayBtn.addEventListener("click", function () {',
      '          showFrame(0); playing = true; if (playBtn) playBtn.textContent = "暂停"; startTimer();',
      '        });',
      '        if (slider) slider.addEventListener("input", function () {',
      '          playing = false; if (playBtn) playBtn.textContent = "播放"; stopTimer(); showFrame(Number(slider.value) || 0);',
      '        });',
      '        if (speedSel) speedSel.addEventListener("change", function () { if (playing) startTimer(); });',
      '        if (loopBtn) loopBtn.addEventListener("click", function () {',
      '          loopEnabled = !loopEnabled;',
      '          loopBtn.classList.toggle("active", loopEnabled);',
      '          loopBtn.setAttribute("aria-pressed", String(loopEnabled));',
      '        });',
      '        document.addEventListener("keydown", function (e) {',
      '          if (e.code !== "Space" && e.key !== " ") return;',
      '          var tgt = e.target;',
      '          var tag = tgt && tgt.tagName ? tgt.tagName.toLowerCase() : "";',
      '          if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button" || (tgt && tgt.isContentEditable)) return;',
      '          e.preventDefault();',
      '          togglePlay();',
      '        });',
      '        startTimer();',
      '      }',
      '    })();',
      '  </script>',
      '</body>',
      '</html>'
    ].join('\n');

    return html;
  }

  function exportPngDataUrl(chartInstance, bgColor) {
    if (!chartInstance) throw new Error('图表实例未就绪');
    return chartInstance.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: bgColor || '#0B0D12'
    });
  }

  function renderSvgString(echartsLib, option, width, height) {
    if (!echartsLib) throw new Error('ECharts 未加载');
    const w = Math.max(480, Math.round(Number(width) || 960));
    const h = Math.max(320, Math.round(Number(height) || 560));
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-99999px';
    container.style.top = '0';
    container.style.width = w + 'px';
    container.style.height = h + 'px';
    container.style.pointerEvents = 'none';
    document.body.appendChild(container);

    let tempChart = null;
    try {
      tempChart = echartsLib.init(container, null, { renderer: 'svg', width: w, height: h });
      const staticOption = Object.assign({}, option, { animation: false });
      tempChart.setOption(staticOption, true);
      const svgEl = container.querySelector('svg');
      if (!svgEl) throw new Error('SVG 渲染失败');
      if (!svgEl.getAttribute('xmlns')) {
        svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      }
      return svgEl.outerHTML;
    } finally {
      if (tempChart) {
        try { tempChart.dispose(); } catch (_err) {}
      }
      if (container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  }

  function buildIframeSnippet(params) {
    const title = escapeHtml((params && params.title) || '透视画坊图表');
    const src = escapeHtml((params && params.src) || './exported-chart.html');
    const height = Math.round((params && params.height) || 560);
    return '<iframe src="' + src + '" title="' + title + '" width="100%" height="' + height + '" style="border:0;border-radius:12px;overflow:hidden;" loading="lazy"></iframe>';
  }

  function triggerDownload(content, filename, mimeType, isDataUrl) {
    const a = document.createElement('a');
    if (isDataUrl) {
      a.href = content;
    } else {
      const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      a.href = url;
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return {
    escapeHtml: escapeHtml,
    safeJsonForInlineScript: safeJsonForInlineScript,
    escapeInlineScriptCode: escapeInlineScriptCode,
    buildStandaloneHtml: buildStandaloneHtml,
    exportPngDataUrl: exportPngDataUrl,
    renderSvgString: renderSvgString,
    buildIframeSnippet: buildIframeSnippet,
    triggerDownload: triggerDownload
  };
});
