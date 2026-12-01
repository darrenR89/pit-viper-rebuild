// Renders every rebuilt story and records the same snapshot the live Storybook run took:
// normalised root innerHTML (first 6000 chars) and a style signature for up to 60 elements.
//
// Usage: npm run build-storybook && node scripts/snapshot-rebuild.mjs
// Writes out/rebuild-snapshot.json, keyed by live story id.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
// Playwright is not a dependency of this repo: `npx playwright install chromium` once.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = new URL('..', import.meta.url).pathname;
const STATIC = join(ROOT, 'storybook-static');
const OUT = join(ROOT, 'out');
mkdirSync(OUT, { recursive: true });
const map = JSON.parse(readFileSync(join(ROOT, 'reference/story-map.json'), 'utf8'));
const index = JSON.parse(readFileSync(join(STATIC, 'index.json'), 'utf8')).entries;
const idFor = {};
for (const e of Object.values(index)) if (e.type === 'story') idFor[e.importPath + '#' + e.exportName] = e.id;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png' };
const server = createServer((req, res) => {
  let p = join(STATIC, decodeURIComponent(req.url.split('?')[0]));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

// Identical to the probe run against the live Storybook.
const PROBE = () => {
  const P = ['color', 'background-color', 'font-size', 'font-weight', 'line-height', 'padding', 'border', 'border-radius', 'height', 'gap'];
  const r = document.querySelector('#storybook-root');
  const skip = ['g', 'path', 'defs', 'use', 'symbol', 'clippath', 'lineargradient', 'stop'];
  const els = [...r.querySelectorAll('*')].filter((e) => !skip.includes(e.tagName.toLowerCase())).slice(0, 60);
  return {
    h: r.innerHTML.replace(/<path d="[^"]*"/g, '<path').replace(/<!---->/g, '').slice(0, 6000),
    s: els.map((e) => {
      const cs = getComputedStyle(e);
      const c = (e.getAttribute('class') || '').split(' ')[0];
      return [e.tagName.toLowerCase() + (c ? '.' + c : ''), ...P.map((p) => cs.getPropertyValue(p))].join('|');
    }),
    err: document.body.classList.contains('sb-show-errordisplay') ? (document.querySelector('#error-message')?.innerText || 'err').slice(0, 200) : null,
  };
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
const jobs = Object.entries(map);
const snap = {};
let done = 0;
async function worker() {
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(String(e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  while (jobs.length) {
    const [liveId, m] = jobs.shift();
    const id = idFor[m.file + '#' + m.exportName];
    logs.length = 0;
    try {
      await page.goto(`${base}/iframe.html?viewMode=story&id=${id}`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(() => {
        const r = document.querySelector('#storybook-root');
        return (r && r.children.length && document.body.classList.contains('sb-show-main')) || document.body.classList.contains('sb-show-errordisplay');
      }, null, { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(600);
      snap[liveId] = { id, ...(await page.evaluate(PROBE)), pageErrors: [...logs] };
      snap[liveId].fallback = await page.evaluate(() => {
        const s = window.__STORYBOOK_PREVIEW__?.currentRender?.story;
        return s?.parameters?.rebuild?.fallback || null;
      }).catch(() => null);
    } catch (e) {
      snap[liveId] = { id, fail: String(e.message).slice(0, 200) };
    }
    if (++done % 50 === 0) console.log(`${done}/${Object.keys(map).length}`);
  }
  await page.close();
}
await Promise.all([...Array(6)].map(worker));
writeFileSync(join(OUT, 'rebuild-snapshot.json'), JSON.stringify(snap));
await browser.close();
server.close();
console.log('done', Object.keys(snap).length);
