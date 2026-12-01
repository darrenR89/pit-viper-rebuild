// The README says: load pit-viper-v3.css in <head> and inline sprite-v2.svg in <body>.
// The CSS is loaded with a <link> in preview-head.html, not imported here. That matters:
// the Web Components copy global styles into their shadow roots by looking for
// <link href*="pit-viper-v3">. A bundler import (which is what `import '...css'` gives you)
// produces no such link, and every Web Component renders unstyled with only a console warning.

import { setup } from '@storybook/vue3-vite';

// Web Component stories use <pv-*> tags in Vue templates. Tell Vue they are custom elements.
setup((app) => {
  app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith('pv-') || tag === 'ask-tq-buddy';
});

const SPRITE_URL = '/pv-assets/sprite-v2.svg';

async function injectSprite() {
  if (document.getElementById('pv-sprite')) return;
  const svg = await fetch(SPRITE_URL).then((r) => r.text());
  const holder = document.createElement('div');
  holder.id = 'pv-sprite';
  holder.hidden = true;
  holder.innerHTML = svg;
  document.body.prepend(holder);
}

export default {
  loaders: [async () => { await injectSprite(); return {}; }],
  parameters: { layout: 'padded' },
};
