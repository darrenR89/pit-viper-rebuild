// The README says: load pit-viper-v3.css in <head> and inline sprite-v2.svg in <body>.
// Neither file is in the package "exports" map, so `@turquoisehealth/pit-viper/_site/...`
// fails to resolve. A relative node_modules path is the only way in.
import '../node_modules/@turquoisehealth/pit-viper/_site/assets/css/pit-viper-v3.css';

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
