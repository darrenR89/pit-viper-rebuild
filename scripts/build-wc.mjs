// Builds site/index-wc.html: the audit page with Pit Viper's Web Components instead of its Vue components.
// It takes site/index.html, swaps each data-pv-* placeholder for the matching <pv-*> tag, drops the Vue
// entry point, and loads the one script from the package (plus the v2 tooltip, which that script leaves out).
// Usage: node scripts/build-wc.mjs. Run it after any change to site/index.html or site/wc.js, and commit
// site/index-wc.html: Vercel's build has no browser, so cover.mjs only copies the result.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const src = readFileSync('site/index.html', 'utf8');
const wcJs = readFileSync('site/wc.js', 'utf8');
const browser = await chromium.launch();
const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
await page.setContent(src);
const out = await page.evaluate((wcJs) => {
  const el = (tag, attrs = {}) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); return e; };
  const wrapChildren = (host, tag, attrs) => { const c = el(tag, attrs); while (host.firstChild) c.appendChild(host.firstChild); host.appendChild(c); return c; };

  document.querySelectorAll('[data-pv-widget]').forEach((h) => { wrapChildren(h, 'pv-widget', { class: 'pv-full-width' }); h.removeAttribute('data-pv-widget'); h.setAttribute('data-wc', ''); });
  document.querySelectorAll('[data-pv-card]').forEach((h) => { wrapChildren(h, 'pv-card', { class: 'pv-full-width', href: h.dataset.href, target: h.dataset.target, rel: h.dataset.target ? 'noopener' : null }); h.removeAttribute('data-pv-card'); h.removeAttribute('data-href'); h.removeAttribute('data-target'); h.setAttribute('data-wc', ''); });
  document.querySelectorAll('[data-pv-accordion]').forEach((h) => { wrapChildren(h, 'pv-accordion', { header: h.dataset.header }); h.removeAttribute('data-pv-accordion'); h.removeAttribute('data-header'); });
  document.querySelectorAll('[data-pv-tag]').forEach((h) => { h.appendChild(el('pv-tag', { label: h.dataset.pvTag, variant: 'secondary' })); h.removeAttribute('data-pv-tag'); });
  document.querySelectorAll('[data-pv-num]').forEach((h) => { h.appendChild(el('pv-counter-badge', { value: h.dataset.pvNum, variant: 'primary', size: 'md', rounded: true })); h.removeAttribute('data-pv-num'); });
  document.querySelectorAll('[data-pv-banner]').forEach((h) => { h.appendChild(el('pv-banner', { label: h.dataset.label, description: h.dataset.description, variant: 'Universal', 'accent-color': 'Green', orientation: 'Vertical' })); for (const a of ['data-pv-banner', 'data-label', 'data-description']) h.removeAttribute(a); });
  document.querySelectorAll('[data-pv-toc]').forEach((h) => { h.appendChild(el('pv-table-of-contents', { 'data-items': h.dataset.pvToc })); h.removeAttribute('data-pv-toc'); });
  document.querySelectorAll('[data-pv-copy]').forEach((h) => { h.appendChild(el('pv-button', { label: 'Copy email', variant: 'secondary', 'left-icon': 'copy', 'data-copy': h.dataset.pvCopy })); h.removeAttribute('data-pv-copy'); });

  // Breakdown bar: values are an array, so wc.js sets them as a property. Tooltips sit over each segment.
  const dist = document.getElementById('pv-dist');
  if (dist) {
    const values = dist.dataset.values.split(',').map(Number); const labels = dist.dataset.labels.split('|'); const total = values.reduce((a, b) => a + b, 0);
    dist.appendChild(el('pv-distribution-bar', { size: dist.dataset.size, 'data-values': dist.dataset.values }));
    const tips = el('div', { class: 'pv-flex dist-tips', style: '--flex-gap:4px' });
    values.forEach((v, i) => {
      const t = el('pv-tooltip-v2', { description: `${v} ${labels[i]}`, position: 'top-center', 'disable-interactive': true, style: `width:${(v / total) * 100}%;height:100%` });
      t.appendChild(el('span', { slot: 'trigger', class: 'dist-hit', role: 'img', tabindex: '0', 'aria-label': `${v} ${labels[i]}` }));
      tips.appendChild(t);
    });
    dist.appendChild(tips);
    for (const a of ['data-values', 'data-labels', 'data-size']) dist.removeAttribute(a);
  }

  // Color swatches: a pv-tooltip-v2 with the hex value, the swatch as its trigger.
  document.querySelectorAll('.sw > div').forEach((d) => {
    const i = d.querySelector('i'); if (!i) return;
    const hex = i.getAttribute('style').replace('background:', '').trim(); const name = d.textContent.trim();
    const t = el('pv-tooltip-v2', { description: hex, position: 'top-center', 'disable-interactive': true });
    const trig = el('span', { slot: 'trigger', class: 'sw-item', tabindex: '0', 'aria-label': `${name}, ${hex}` });
    trig.appendChild(el('i', { style: `background:${hex}` })); trig.append(name);
    t.appendChild(trig); d.textContent = ''; d.appendChild(t);
  });

  // Say so on the page: this version is the plain-HTML case from section 1.
  const setup = [...document.querySelectorAll('#wc p')].find((p) => p.textContent.startsWith('Setup has a couple of gaps'));
  if (setup) { const n = el('p'); n.innerHTML = 'This page is built that way. Every component on it is a <code>&lt;pv-*&gt;</code> tag from that one script, plus the v2 tooltip through an import map, wired up with a few lines of plain JavaScript and no Vue code of my own.'; setup.after(n); }

  // Scripts: no Vue entry point. One script registers the components; the v2 tooltip is only shipped as a module.
  document.querySelector('script[type=module][src="./main.js"]')?.remove();
  const head = document.head;
  head.appendChild(el('script', { src: '/pv-web/pv-components.iife.js' }));
  const map = el('script', { type: 'importmap' }); map.textContent = '{"imports":{"vue":"/pv-web/vue.runtime.esm-browser.prod.js"}}'; head.appendChild(map);
  head.appendChild(el('script', { type: 'module', src: '/pv-web/components/pv-tooltip-v2/pv-tooltip-v2.js' }));
  const s = el('script'); s.textContent = wcJs; document.body.appendChild(s);
  return '<!doctype html>\n' + document.documentElement.outerHTML;
}, wcJs);
await browser.close();
writeFileSync('site/index-wc.html', out);
console.log('wc: wrote site/index-wc.html');
