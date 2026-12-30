/* Shared helpers for the interactive case pages. No external dependencies. */
(function () {
  'use strict';

  const nf0 = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmt = {
    int(n) { return nf0.format(Math.round(n)); },
    wan(n) {
      if (!isFinite(n)) return '—';
      const v = n / 10000;
      return (Math.abs(v) >= 100 ? nf0.format(v) : nf1.format(v)) + ' 万';
    },
    moneyWan(n) {
      if (!isFinite(n)) return '—';
      return '¥' + fmt.wan(n);
    },
    money(n) {
      if (!isFinite(n)) return '—';
      return '¥' + (Math.abs(n) >= 1000 ? nf0.format(n) : nf1.format(n));
    },
    pct(ratio, digits) {
      if (!isFinite(ratio)) return '—';
      return (digits === 2 ? nf2 : nf1).format(ratio * 100) + '%';
    },
    signedPct(ratio) {
      if (!isFinite(ratio)) return '—';
      const v = ratio * 100;
      const sign = v > 0 ? '+' : '';
      return sign + nf1.format(v) + '%';
    },
    signedPts(v) {
      if (!isFinite(v)) return '—';
      return (v > 0 ? '+' : '') + nf1.format(v) + 'pt';
    },
    ratio(numerator, denominator) {
      return denominator ? numerator / denominator : NaN;
    }
  };

  function trendClass(v) {
    if (!isFinite(v) || Math.abs(v) < 0.0005) return 'flat';
    return v > 0 ? 'up' : 'down';
  }
  function arrow(v) {
    if (!isFinite(v) || Math.abs(v) < 0.0005) return '→';
    return v > 0 ? '↑' : '↓';
  }

  async function fetchJSON(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function setState(root, state) {
    // state: 'loading' | 'error' | 'content'
    const loading = root.querySelector('[data-state="loading"]');
    const error = root.querySelector('[data-state="error"]');
    const content = root.querySelector('[data-state="content"]');
    if (loading) loading.hidden = state !== 'loading';
    if (error) error.hidden = state !== 'error';
    if (content) content.hidden = state !== 'content';
    root.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  }

  function bindRetry(root, retry) {
    const btn = root.querySelector('[data-action="retry"]');
    if (btn) btn.addEventListener('click', retry);
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(name, attrs, text) {
    const el = document.createElementNS(SVG_NS, name);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, String(attrs[k]));
      });
    }
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function niceMax(value) {
    if (!isFinite(value) || value <= 0) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const f = value / exp;
    let nice;
    if (f <= 1) nice = 1;
    else if (f <= 1.5) nice = 1.5;
    else if (f <= 2) nice = 2;
    else if (f <= 2.5) nice = 2.5;
    else if (f <= 3) nice = 3;
    else if (f <= 4) nice = 4;
    else if (f <= 5) nice = 5;
    else if (f <= 6) nice = 6;
    else if (f <= 8) nice = 8;
    else nice = 10;
    return nice * exp;
  }

  window.GY = { fmt, trendClass, arrow, fetchJSON, setState, bindRetry, svgEl, niceMax };
})();
