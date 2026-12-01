// After `storybook build`: move Storybook to storybook.html and put the audit at the site root.
// Safe to run twice: only moves index.html when it is still Storybook's.
import { renameSync, copyFileSync, readFileSync } from 'node:fs';
const out = 'storybook-static';
if (readFileSync(`${out}/index.html`, 'utf8').includes('sb-manager')) renameSync(`${out}/index.html`, `${out}/storybook.html`);
copyFileSync('site/index.html', `${out}/index.html`);
copyFileSync('site/coinbase.html', `${out}/coinbase.html`);
console.log('cover: audit at /, Storybook at /storybook.html');
