// Renders each rebuilt story and compares its DOM and computed styles with the
// snapshot taken from the live Storybook (reference/live-storybook.json).
//
// Usage: npm run build-storybook && npm run compare
// Writes out/report.json and out/<story>.png (one screenshot per story).
import { createRequire } from 'node:module';
// Playwright is not a dependency of this repo: install it once with `npx playwright install chromium`
// or use a machine that already has it.
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const STATIC = join(ROOT, 'storybook-static');
const OUT = join(ROOT, 'out');
const live = JSON.parse(readFileSync(join(ROOT, 'reference/live-storybook.json'), 'utf8'));
const meta = JSON.parse(readFileSync(join(ROOT, 'reference/live-stories.json'), 'utf8'));
mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let p = join(STATIC, decodeURIComponent(req.url.split('?')[0]));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

// Same probe the live snapshot used: tag.firstClass|color|bg|size|weight|line-height|padding|border|radius|height|gap
const PROBE = () => {
  const root = document.querySelector('#storybook-root');
  const P = ['color', 'background-color', 'font-size', 'font-weight', 'line-height', 'padding', 'border', 'border-radius', 'height', 'gap'];
  const els = [...root.querySelectorAll('*')].slice(0, 25).filter((e) => !['g', 'path'].includes(e.tagName.toLowerCase()));
  return {
    html: root.innerHTML.replace(/<path d="[^"]*"/g, '<path').replace(/<!---->/g, ''),
    sig: els.map((e) => {
      const cs = getComputedStyle(e);
      const cls = (e.getAttribute('class') || '').split(' ')[0];
      return [e.tagName.toLowerCase() + (cls ? '.' + cls : ''), ...P.map((p) => cs.getPropertyValue(p))].join('|');
    }),
  };
};
const FIELDS = ['element', 'color', 'background', 'font-size', 'font-weight', 'line-height', 'padding', 'border', 'radius', 'height', 'gap'];
const attrs = (html) => [...html.matchAll(/<(\w+)([^>]*)>/g)].map((m) => m[1] + m[2].replace(/data-v-[0-9a-f]+=""/g, 'data-v-*').replace(/id="[^"]*"|for="[^"]*"/g, ''));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 500 }, deviceScaleFactor: 2 });
const report = [];
for (const [liveId, ref] of Object.entries(live)) {
  const id = 'rebuild-' + liveId;
  await page.goto(`${base}/iframe.html?viewMode=story&id=${id}`);
  await page.waitForSelector('#storybook-root > *', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const mine = await page.evaluate(PROBE);
  const box = await page.locator('#storybook-root').boundingBox();
  await page.screenshot({ path: join(OUT, `${liveId}.png`), clip: { x: 0, y: 0, width: 1000, height: Math.min(200, Math.ceil((box?.y || 0) + (box?.height || 60) + 16)) } });
  const styleDiffs = [];
  const n = Math.max(ref.sig.length, mine.sig.length);
  for (let i = 0; i < n; i++) {
    const a = (ref.sig[i] || '').split('|');
    const b = (mine.sig[i] || '').split('|');
    FIELDS.forEach((f, j) => { if (a[j] !== b[j]) styleDiffs.push({ i, element: a[0] || b[0], field: f, live: a[j] ?? null, rebuild: b[j] ?? null }); });
  }
  const la = attrs(ref.html), ra = attrs(mine.html);
  const markupDiffs = la.map((t, i) => (t !== ra[i] ? { live: t, rebuild: ra[i] ?? null } : null)).filter(Boolean);
  if (ra.length > la.length) ra.slice(la.length).forEach((t) => markupDiffs.push({ live: null, rebuild: t }));
  report.push({ liveId, title: meta[liveId].title, name: meta[liveId].name, styleDiffs, markupDiffs, liveHtml: ref.html, rebuildHtml: mine.html });
  console.log(`${liveId}: ${styleDiffs.length} style, ${markupDiffs.length} markup differences`);
}
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
await browser.close();
server.close();
