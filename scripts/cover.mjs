// After `storybook build` and `build-cover`: move Storybook to storybook.html and put the audit at the site root.
// Safe to run twice: only moves index.html when it is still Storybook's.
import { renameSync, copyFileSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
const out = 'storybook-static';
if (readFileSync(`${out}/index.html`, 'utf8').includes('sb-manager')) renameSync(`${out}/index.html`, `${out}/storybook.html`);
// The main page is the Web Component build (site/index-wc.html); the Vue build stays at /vue.html.
copyFileSync('.cover-dist/index.html', `${out}/vue.html`);
copyFileSync('site/index-wc.html', `${out}/index.html`);
cpSync('.cover-dist/cover-assets', `${out}/cover-assets`, { recursive: true });
copyFileSync('.cover-dist/long.html', `${out}/long.html`);
copyFileSync('site/index-wc.html', `${out}/short.html`);
copyFileSync('site/coinbase.html', `${out}/coinbase.html`);
// Vercel Web Analytics: anonymous page views, no cookies. The script only loads once Analytics is enabled on the project.
// Story iframes are left out so they don't count as views.
const VA = '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script><script defer src="/_vercel/insights/script.js"></script>';
for (const f of ['index', 'short', 'vue', 'long', 'coinbase', 'compare', 'storybook']) {
  const file = `${out}/${f}.html`; const html = readFileSync(file, 'utf8');
  if (!html.includes('/_vercel/insights/script.js')) writeFileSync(file, html.replace('</head>', VA + '</head>'));
}
console.log('cover: audit at /, Storybook at /storybook.html');
