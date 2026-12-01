// Compares out/rebuild-snapshot.json with reference/live-snapshot-all.json and sorts every
// story into one outcome. Writes out/report-all.json and out/report-all.md.
//
// Usage: node scripts/snapshot-rebuild.mjs && node scripts/compare-all.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
  // Animated SVGs (AskTQ Buddy) change their path data every frame.
  .replace(/ (d|gradientTransform|x1|y1|x2|y2|transform)="[^"]*"/g, '')
  // Company logos load from static-assets.turquoise.health, which this environment can't reach.
  .replace(/<img src="https:\/\/static[^"]*turquoise\.health[^"]*"[^>]*>/g, '')
  // Browsers serialise inline colours differently (hex as written vs rgb()).
  .replace(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g, (m, r, g, b) => '#' + [r, g, b].map((n) => (+n).toString(16).padStart(2, '0')).join(''))
  // Attribute order depends on how the element was created, not on what it is.
  .replace(/<([a-z][\w-]*)((?:\s+[^\s=>\/]+(?:="[^"]*")?)+)\s*(\/?)>/g, (m, tag, attrs, sl) => `<${tag} ${(attrs.match(/[^\s=>\/]+(?:="[^"]*")?/g) || []).sort().join(' ')}${sl}>`)
  // Animated SVG shapes (AskTQ Buddy's eyes and body) are caught mid-animation, at a different frame each time.
  .replace(/<(rect|path|circle|ellipse)\b[^>]*>/g, (t) => t.replace(/ (x|y|width|height|rx|ry|cx|cy|r|stroke-width)="[-0-9.]+"/g, ''))
  // AG Charts marks its own animation state on the wrapper.
  .replace(/ data-(animating|update-pending|scene-renders)="[^"]*"/g, '')
  // Inline images generated at render time (AskTQ Buddy's grain texture) differ on every render.
  .replace(/(href|src)="data:[^"]*"/g, '$1="data:*"')
  .replace(/(href|src)="data:[^"]*$/, '$1="data:*"')
  .replace(/:\s*0(;|")/g, ': 0px$1')
  .replace(/--[a-z]?[0-9a-f]{8}\b/g, '--v*')
  .replace(/style="([^"]*?);?"/g, (m, v) => `style="${v.replace(/;\s*/g, '; ').trim()}"`)
  .replace(/\b(id|for|aria-controls|aria-labelledby|aria-describedby|aria-owns|aria-activedescendant|list|name)="[^"]*"/g, '$1="*"')
  .replace(/\bv-\d+\b/g, 'v-N')
  .replace(/0\.\d{6,}/g, 'RAND')
  .replace(/\s+/g, ' ')
  .replace(/>\s+</g, '><')
  .replace(/>\s+/g, '>')
  .replace(/\s+</g, '<')
  .trim();

const FIELDS = ['element', 'color', 'background', 'font-size', 'font-weight', 'line-height', 'padding', 'border', 'radius', 'height', 'gap'];
function styleDiffs(a = [], b = []) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = (a[i] || '').split('|');
    const y = (b[i] || '').split('|');
    FIELDS.forEach((f, j) => {
      // The Inter web font is blocked in this environment, so text heights can be a few px off.
      if (f === 'height' && x[j] && y[j] && Math.abs(parseFloat(x[j]) - parseFloat(y[j])) <= 8) return;
      // SVG shapes in animated illustrations are measured mid-animation.
      if (f === 'height' && /^(rect|path|circle|ellipse|mask|image)\b/.test(x[0] || '')) return;
      if (x[j] !== y[j]) out.push({ i, element: x[0] || y[0], field: f, live: x[j] ?? null, rebuild: y[j] ?? null });
    });
  }
  return out;
}
// Is b a contiguous run inside a? (the live story wraps the same output in a decorator)
function containsRun(a = [], b = []) {
  // Both lists are capped at 60 elements, so a wrapped run may be cut short at the end.
  if (!b.length) return -1;
  for (let i = 0; i < a.length; i++) {
    const n = Math.min(b.length, a.length - i);
    if (n >= Math.min(b.length, 3) && b.slice(0, n).every((v, j) => v === a[i + j])) return i;
  }
  return -1;
}
function firstDiff(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 60);
  return { at: i, live: a.slice(from, i + 140), rebuild: b.slice(from, i + 140) };
}

// A side that was cut off is only known up to its length, so the other side is compared up to there too.
// A side that wasn't cut off ended naturally, so it is never shortened.
function cutToCommon(a, b, aCut, bCut) {
  const lens = [aCut && a.length, bCut && b.length].filter(Boolean);
  if (!lens.length || !a || !b) return [a, b];
  const n = Math.min(...lens);
  const end = (x) => { if (x.length <= n) return x; const i = x.lastIndexOf('>', n - 1); return i < 0 ? x.slice(0, n) : x.slice(0, i + 1); };
  return [end(a), end(b)];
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
  notCaptured: 'Live snapshot not captured',
};

// Live stories often add a decorator: a plain <div style="..."> around the story.
function unwrap(h, s) {
  const m = h.match(/^<div style="[^"]*">/);
  if (!m || !h.endsWith('</div>')) return null;
  return { h: h.slice(m[0].length, -6), s: (s || []).slice(1) };
}

const rows = [];
for (const [id, m] of Object.entries(meta)) {
  const L = live[id] || {};
  const R = mine[id] || {};
  let lh = norm(L.h);
  let rh = norm(R.h);
  // Snapshots stop at 6,000 characters. When either side was cut off, compare only the part both have,
  // ending at the last complete tag.
  [lh, rh] = cutToCommon(lh, rh, (L.h || '').length >= 5990, (R.h || '').length >= 5990);
  const refErrors = (R.pageErrors || []).map((e) => e.match(/(\w+) is not defined/)?.[1]).filter(Boolean);
  if (R.fallback) { const n = R.fallback.match(/(\w+) is not defined/)?.[1]; if (n) refErrors.push(n); }
  const row = { id, title: m.t, name: m.n, kind: /\/([a-z0-9]+-)+[a-z0-9]+$/.test(m.t) ? 'web' : 'vue', missing: [...new Set(refErrors)] };
  const sd = styleDiffs(L.s, R.s);
  if (summary.missingComponent[m.t]) row.outcome = 'notReleased';
  else if (L.fail || !live[id]) row.outcome = 'notCaptured';
  else if (L.err) { row.outcome = 'liveBroken'; row.liveError = L.err; }
  else if (!lh && !rh) row.outcome = 'bothEmpty';
  else if (lh === rh && !sd.length) row.outcome = 'exact';
  else if (rh && !rh.startsWith('<div style') && unwrap(lh, L.s) && unwrap(lh, L.s).h === rh && !styleDiffs(unwrap(lh, L.s).s, R.s).length) row.outcome = 'wrapped';
  else if (rh && (lh.includes(rh) || lh.includes(rh.slice(0, Math.max(200, rh.length - 400)))) && containsRun(L.s, R.s) >= 0) row.outcome = 'wrapped';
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


// Data for public/compare.html, the side-by-side viewer served with the Storybook build.
const storyMap = read('reference/story-map.json');
const viewer = rows.map((r) => ({
  id: r.id, t: r.title, n: r.name, k: r.kind, o: r.outcome,
  f: storyMap[r.id]?.file, e: storyMap[r.id]?.exportName,
  x: r.missing.length ? r.missing : undefined,
  re: !(mine[r.id]?.h || '').trim() || undefined,
  sc: (/WebComponentStory/.test(meta[r.id].src || '') && /<pv-[\w-]+[^>]*\/>/.test(meta[r.id].src || '')) || undefined,
  err: (mine[r.id]?.pageErrors || []).map((e) => e.match(/^\w*Error: [^\n]*/)?.[0]).find(Boolean),
  le: (live[r.id] && !live[r.id].fail && !(live[r.id].h || '').trim()) || undefined,
  s: r.outcome !== 'style' ? undefined : (r.styleDiffs || []).slice(0, 4).map((d) => `${d.element} ${d.field}: ${d.live} → ${d.rebuild}`),
}));
writeFileSync(join(ROOT, 'public/compare-data.json'), JSON.stringify({ outcomes: OUTCOMES, generated: new Date().toISOString().slice(0, 10), rows: viewer }));

// One file per story for the viewer: the "Show code" source and a line diff of the normalised markup.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function pretty(h) {
  const out = []; let depth = 0;
  for (const tok of h.split(/(?=<)|(?<=>)/).map((t) => t.trim()).filter(Boolean)) {
    if (tok.startsWith('</')) { depth = Math.max(0, depth - 1); out.push('  '.repeat(depth) + tok); continue; }
    out.push('  '.repeat(depth) + tok);
    const tag = tok.match(/^<([a-zA-Z][\w-]*)/)?.[1]?.toLowerCase();
    if (tag && !VOID.has(tag) && !tok.endsWith('/>')) depth++;
  }
  return out;
}
function lineDiff(a, b) {
  // Compare without indentation, so a wrapper element doesn't mark every line inside it as changed.
  const A = a.map((x) => x.trim()), B = b.map((x) => x.trim());
  const n = a.length, m = b.length;
  if (n * m > 4e6) return null;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { ops.push([' ', b[j]]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) ops.push(['-', a[i++]]);
    else ops.push(['+', b[j++]]);
  }
  while (i < n) ops.push(['-', a[i++]]);
  while (j < m) ops.push(['+', b[j++]]);
  // Keep 3 lines of context around changes.
  const keep = ops.map((o, k) => o[0] !== ' ' || ops.slice(Math.max(0, k - 3), k + 4).some((x) => x[0] !== ' '));
  const res = []; let skipped = 0;
  ops.forEach((o, k) => { if (keep[k]) { if (skipped) res.push(['~', skipped]); skipped = 0; res.push(o); } else skipped++; });
  if (skipped) res.push(['~', skipped]);
  return res;
}
mkdirSync(join(ROOT, 'public/compare'), { recursive: true });
for (const r of rows) {
  const L = live[r.id] || {}; const R = mine[r.id] || {};
  let lh = norm(L.h), rh = norm(R.h);
  [lh, rh] = cutToCommon(lh, rh, (L.h || '').length >= 5990, (R.h || '').length >= 5990);
  // For a wrapped story, show the diff without the live story's padding wrapper.
  if (r.outcome === 'wrapped') { const u = unwrap(lh, L.s); if (u && rh.startsWith(u.h.slice(0, 50))) lh = u.h; }
  const diff = lh && rh && lh !== rh ? lineDiff(pretty(lh), pretty(rh)) : null;
  writeFileSync(join(ROOT, `public/compare/${r.id}.json`), JSON.stringify({
    src: meta[r.id].src || '',
    diff,
    same: !!lh && lh === rh,
    truncated: (L.h || '').length >= 5990 || (R.h || '').length >= 5990,
  }));
}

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
writeFileSync(join(ROOT, 'docs/report-all.md'), md);
console.log(totals.all);
