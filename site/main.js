// Mounts Pit Viper Vue components (from the npm package) into the static audit page.
import { createApp, h } from 'vue';
import { PvDistributionBar, PvCard, PvSplitPane, PvTag, PvWidget } from '@turquoisehealth/pit-viper/components';

const html = (markup) => () => h('div', { innerHTML: markup });

// Breakdown: one PvDistributionBar for all 900 stories.
const dist = document.getElementById('pv-dist');
if (dist) {
  const values = dist.dataset.values.split(',').map(Number);
  createApp({ render: () => h(PvDistributionBar, { values, ...(dist.dataset.size ? { size: dist.dataset.size } : {}) }) }).mount(dist);
}

// Cards: PvCard, as a link when data-href is set.
document.querySelectorAll('[data-pv-card]').forEach((el) => {
  const markup = el.innerHTML;
  const props = { class: 'pv-full-width', ...(el.dataset.href ? { href: el.dataset.href } : {}) };
  createApp({ render: () => h(PvCard, props, { default: html(markup) }) }).mount(el);
});

// Sections: PvSplitPane on wide screens (heading and quote | content). Narrow screens keep the stacked layout.
if (window.matchMedia('(min-width: 861px)').matches) {
  document.querySelectorAll('[data-pv-split]').forEach((el) => {
    const start = el.querySelector('.sec-side').innerHTML;
    const end = el.querySelector('.sec-body').innerHTML;
    el.classList.add('pv-split-host');
    createApp({
      render: () => h(PvSplitPane, { defaultSize: 320, minSize: 240, maxSize: 480, ariaLabel: 'Resize section heading' }, {
        start: () => h('div', { class: 'sec-side', innerHTML: start }),
        end: () => h('div', { class: 'sec-body', innerHTML: end }),
      }),
    }).mount(el);
  });
}

document.querySelectorAll('[data-pv-tag]').forEach((el) => {
  createApp({ render: () => h(PvTag, { label: el.dataset.pvTag, variant: 'secondary' }) }).mount(el); });
document.querySelectorAll('[data-pv-widget]').forEach((el) => { const markup = el.innerHTML;
  createApp({ render: () => h(PvWidget, null, { default: html(markup) }) }).mount(el); });
