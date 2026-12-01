// Compares out/rebuild-snapshot.json with reference/live-snapshot-all.json and sorts every
// story into one outcome. Writes out/report-all.json and out/report-all.md.
//
// Usage: node scripts/snapshot-rebuild.mjs && node scripts/compare-all.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const live = read('reference/live-snapshot-all.json');
const meta = read('reference/live-stories-all.json');
const summary = read('reference/generate-summary.json');
const mine = read('out/rebuild-snapshot.json');

// Strip what is meant to differ between two renders: Vue scoped-style hashes, generated ids,
// and CSS variable names derived from those hashes.
const norm = (h = '') => h
  .replace(/ data-v-[0-9a-f]{8}(="")?/g, '')
  .replace(/--v[0-9a-f]{8}/g, '--v*')
  .replace(/\b(id|for|aria-controls|aria-labelledby|aria-describedby|aria-owns|aria-activedescendant|list|name)="[^"]*"/g, '$1="*"')
  .replace(/\bv-\d+\b/g, 'v-N')
  .replace(/0\.\d{6,}/g, 'RAND')
  .replace(/\s+/g, ' ')
  .trim();

const FIELDS = ['element', 'color', 'background', 'font-size', 'font-weight', 'line-height', 'padding', 'border', 'radius', 'height', 'gap'];
function styleDiffs(a = [], b = []) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = (a[i] || '').split('|');
    const y = (b[i] || '').split('|');
    FIELDS.forEach((f, j) => { if (x[j] !== y[j]) out.push({ i, element: x[0] || y[0], field: f, live: x[j] ?? null, rebuild: y[j] ?? null }); });
  }
  return out;
}
// Is b a contiguous run inside a? (the live story wraps the same output in a decorator)
function containsRun(a = [], b = []) {
  if (!b.length || b.length > a.length) return -1;
  for (let i = 0; i + b.length <= a.length; i++) if (b.every((v, j) => v === a[i + j])) return i;
  return -1;
}
function firstDiff(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 60);
  return { at: i, live: a.slice(from, i + 140), rebuild: b.slice(from, i + 140) };
}

const OUTCOMES = {
  exact: 'Exact match',
  wrapped: 'Exact match inside a story wrapper',
  style: 'Same markup, different styles',
  markup: 'Different markup',
  incomplete: '"Show code" refers to code it doesn\'t show',
  notReleased: 'Component not in the npm package',
  bothEmpty: 'Renders nothing in either',
  liveBroken: 'Live story errors',
};

const rows = [];
for (const [id, m] of Object.entries(meta)) {
  const L = live[id] || {};
  const R = mine[id] || {};
  const lh = norm(L.h);
  const rh = norm(R.h);
  const refErrors = (R.pageErrors || []).map((e) => e.match(/(\w+) is not defined/)?.[1]).filter(Boolean);
  if (R.fallback) { const n = R.fallback.match(/(\w+) is not defined/)?.[1]; if (n) refErrors.push(n); }
  const row = { id, title: m.t, name: m.n, kind: /\/([a-z0-9]+-)+[a-z0-9]+$/.test(m.t) ? 'web' : 'vue', missing: [...new Set(refErrors)] };
  const sd = styleDiffs(L.s, R.s);
  if (summary.missingComponent[m.t]) row.outcome = 'notReleased';
  else if (L.err || L.fail) { row.outcome = 'liveBroken'; row.liveError = L.err || L.fail; }
  else if (!lh && !rh) row.outcome = 'bothEmpty';
  else if (lh === rh && !sd.length) row.outcome = 'exact';
  else if (rh && lh.includes(rh) && containsRun(L.s, R.s) >= 0) row.outcome = 'wrapped';
  else if (row.missing.length) row.outcome = 'incomplete';
  else if (lh === rh) { row.outcome = 'style'; row.styleDiffs = sd.slice(0, 12); row.styleDiffCount = sd.length; }
  else { row.outcome = 'markup'; row.diff = firstDiff(lh, rh); row.styleDiffCount = sd.length; row.styleDiffs = sd.slice(0, 6); }
  rows.push(row);
}

const count = (f) => Object.fromEntries(Object.keys(OUTCOMES).map((k) => [k, rows.filter((r) => r.outcome === k && f(r)).length]));
const totals = { all: count(() => true), vue: count((r) => r.kind === 'vue'), web: count((r) => r.kind === 'web') };
const missingIds = {};
for (const r of rows) for (const n of r.missing) (missingIds[n] ||= []).push(r.id);
const styleFields = {};
for (const r of rows) for (const d of r.styleDiffs || []) styleFields[d.field] = (styleFields[d.field] || 0) + 1;

writeFileSync(join(ROOT, 'out/report-all.json'), JSON.stringify({ totals, missingIds, styleFields, rows }, null, 1));

const md = [
  '# Every story, compared',
  '',
  `| Outcome | All (${rows.length}) | Vue | Web Components |`,
  '| --- | ---: | ---: | ---: |',
  ...Object.entries(OUTCOMES).map(([k, label]) => `| ${label} | ${totals.all[k]} | ${totals.vue[k]} | ${totals.web[k]} |`),
  '',
  '## Names "Show code" uses but never defines',
  '',
  '| Name | Stories |',
  '| --- | ---: |',
  ...Object.entries(missingIds).sort((a, b) => b[1].length - a[1].length).map(([n, ids]) => `| \`${n}\` | ${ids.length} |`),
  '',
  '## By title',
  '',
  '| Title | Stories | Exact | Wrapped | Style | Markup | Incomplete | Other |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...Object.entries(rows.reduce((acc, r) => ((acc[r.title] ||= []).push(r), acc), {})).map(([t, rs]) => {
    const n = (k) => rs.filter((r) => r.outcome === k).length;
    return `| ${t} | ${rs.length} | ${n('exact')} | ${n('wrapped')} | ${n('style')} | ${n('markup')} | ${n('incomplete')} | ${rs.length - n('exact') - n('wrapped') - n('style') - n('markup') - n('incomplete')} |`;
  }),
  '',
].join('\n');
writeFileSync(join(ROOT, 'out/report-all.md'), md);
console.log(totals.all);
