// After `storybook build` and `build-cover`: move Storybook to storybook.html and put the audit at the site root.
// Safe to run twice: only moves index.html when it is still Storybook's.
import { renameSync, copyFileSync, readFileSync, cpSync } from 'node:fs';
const out = 'storybook-static';
if (readFileSync(`${out}/index.html`, 'utf8').includes('sb-manager')) renameSync(`${out}/index.html`, `${out}/storybook.html`);
// The main page is the Web Component build (site/index-wc.html); the Vue build stays at /vue.html.
copyFileSync('.cover-dist/index.html', `${out}/vue.html`);
copyFileSync('site/index-wc.html', `${out}/index.html`);
cpSync('.cover-dist/cover-assets', `${out}/cover-assets`, { recursive: true });
copyFileSync('.cover-dist/long.html', `${out}/long.html`);
copyFileSync('site/index-wc.html', `${out}/short.html`);
copyFileSync('site/coinbase.html', `${out}/coinbase.html`);
console.log('cover: audit at /, Storybook at /storybook.html');
