// Runs axe-core (WCAG 2.0/2.1 A and AA rules) inside every rebuilt story, scoped to #storybook-root.
// Same story list and loading as snapshot-rebuild.mjs, so it can run in the same CI job.
//
// Usage: npm run build-storybook && node scripts/axe-all.mjs
// Writes out/axe-all.json: per story violations, plus totals per rule.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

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

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
const jobs = Object.entries(map);
const result = {};
let done = 0;
async function worker() {
  const page = await ctx.newPage();
  while (jobs.length) {
    const [liveId, m] = jobs.shift();
    const id = idFor[m.file + '#' + m.exportName];
    try {
      await page.goto(`${base}/iframe.html?viewMode=story&id=${id}`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(() => {
        const r = document.querySelector('#storybook-root');
        return (r && r.children.length && document.body.classList.contains('sb-show-main')) || document.body.classList.contains('sb-show-errordisplay');
      }, null, { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(600);
      const empty = await page.evaluate(() => {
        const r = document.querySelector('#storybook-root');
        return !r || !r.children.length || document.body.classList.contains('sb-show-errordisplay');
      });
      if (empty) { result[liveId] = { id, empty: true }; continue; }
      await page.addScriptTag({ content: AXE });
      const v = await page.evaluate(async () => {
        const r = await window.axe.run('#storybook-root', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
        return r.violations.map((x) => ({ rule: x.id, impact: x.impact, nodes: x.nodes.length, sample: x.nodes[0]?.html.slice(0, 160) }));
      });
      result[liveId] = { id, violations: v };
    } catch (e) {
      result[liveId] = { id, fail: String(e.message).slice(0, 200) };
    }
    if (++done % 50 === 0) console.log(`${done}/${Object.keys(map).length}`);
  }
  await page.close();
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
server.close();

const rules = {};
let tested = 0, clean = 0;
for (const r of Object.values(result)) {
  if (!r.violations) continue;
  tested++;
  if (!r.violations.length) clean++;
  for (const v of r.violations) {
    rules[v.rule] ??= { impact: v.impact, stories: 0, nodes: 0 };
    rules[v.rule].stories++;
    rules[v.rule].nodes += v.nodes;
  }
}
const summary = { axe: require('axe-core/package.json').version, stories: Object.keys(result).length, tested, clean, rules };
writeFileSync(join(OUT, 'axe-all.json'), JSON.stringify({ summary, result }, null, 1));
console.log(JSON.stringify(summary, null, 1));
