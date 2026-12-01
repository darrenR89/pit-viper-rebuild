// After `storybook build`: move Storybook to storybook.html and put the audit at the site root.
import { renameSync, copyFileSync } from 'node:fs';
const out = 'storybook-static';
renameSync(`${out}/index.html`, `${out}/storybook.html`);
copyFileSync('site/index.html', `${out}/index.html`);
copyFileSync('site/coinbase.html', `${out}/coinbase.html`);
console.log('cover: audit at /, Storybook at /storybook.html');
