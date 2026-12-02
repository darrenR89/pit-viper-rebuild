// Mounts Pit Viper Vue components (from the npm package) into the static audit page.
import { createApp, h } from 'vue';
import { PvDistributionBar, PvCard, PvSplitPane, PvTag, PvWidget, PvTooltipV2, PvButton, PvAccordion, PvBanner, PvTableOfContents, PvCounterBadge } from '@turquoisehealth/pit-viper/components';

const html = (markup) => () => h('div', { innerHTML: markup });

// Breakdown: one PvDistributionBar for all 900 stories. With data-labels, a row of
// PvTooltipV2 triggers sits over the bar, one per segment, at the same widths and gap.
const dist = document.getElementById('pv-dist');
if (dist) {
  const values = dist.dataset.values.split(',').map(Number);
  const labels = dist.dataset.labels ? dist.dataset.labels.split('|') : null;
  const total = values.reduce((a, b) => a + b, 0);
  const bar = () => h(PvDistributionBar, { values, ...(dist.dataset.size ? { size: dist.dataset.size } : {}) });
  const tips = () => h('div', { class: 'pv-flex dist-tips', style: { '--flex-gap': '4px' } },
    values.map((v, i) => h(PvTooltipV2, {
      description: `${v} ${labels[i]}`, position: 'top-center', useTeleport: true, disableInteractive: true,
      style: { width: `${(v / total) * 100}%`, height: '100%' },
    }, { trigger: () => h('span', { class: 'dist-hit', role: 'img', tabindex: 0, 'aria-label': `${v} ${labels[i]}` }) })));
  createApp({ render: () => (labels ? [bar(), tips()] : bar()) }).mount(dist);
}

// Cards: PvCard, as a link when data-href is set.
document.querySelectorAll('[data-pv-card]').forEach((el) => {
  const markup = el.innerHTML;
  const props = { class: 'pv-full-width', ...(el.dataset.href ? { href: el.dataset.href } : {}), ...(el.dataset.target ? { target: el.dataset.target, rel: 'noopener' } : {}) };
  createApp({ render: () => h(PvCard, props, { default: html(markup) }) }).mount(el);
});

// Sections: PvSplitPane on wide screens (heading and quote | content). Narrow screens keep the stacked layout.
if (window.matchMedia('(min-width: 1025px)').matches) {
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
  createApp({ render: () => h(PvWidget, { class: 'pv-full-width' }, { default: html(markup) }) }).mount(el); });

// Sticky header: a PvButton that copies the email address.
document.querySelectorAll('[data-pv-copy]').forEach((el) => {
  const text = el.dataset.pvCopy;
  createApp({
    data: () => ({ label: 'Copy email' }),
    render() {
      const phone = window.matchMedia('(max-width: 600px)').matches;
      return h(PvButton, { ...(phone ? { ariaLabel: this.label } : { label: this.label }), variant: 'secondary', leftIcon: phone && this.label === 'Copied' ? 'check' : 'copy', onClick: async () => {
        try { await navigator.clipboard.writeText(text); this.label = 'Copied'; } catch { window.location.href = `mailto:${text}`; }
        setTimeout(() => { this.label = 'Copy email'; }, 2000);
      } });
    },
  }).mount(el);
});

// Color swatches: each one is a PvTooltipV2 trigger that shows the token's hex value.
document.querySelectorAll('.sw > div').forEach((el) => {
  const swatch = el.querySelector('i');
  if (!swatch) return;
  const hex = swatch.style.background.startsWith('rgb')
    ? '#' + swatch.style.background.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
    : swatch.style.background;
  const name = el.textContent.trim();
  el.textContent = '';
  createApp({ render: () => h(PvTooltipV2, { description: hex, position: 'top-center', useTeleport: true, disableInteractive: true }, {
    trigger: () => h('span', { class: 'sw-item', tabindex: 0, 'aria-label': `${name}, ${hex}` }, [h('i', { style: { background: hex } }), name]),
  }) }).mount(el);
});

// Section numbers: PvCounterBadge. Runs after PvSplitPane so the badge mounts in the live DOM.
document.querySelectorAll('[data-pv-num]').forEach((el) => {
  createApp({ render: () => h(PvCounterBadge, { value: Number(el.dataset.pvNum), variant: 'primary', size: 'md', rounded: true }) }).mount(el); });

// Collapsed detail: PvAccordion, header text from data-header, content from the markup.
document.querySelectorAll('[data-pv-accordion]').forEach((el) => {
  const markup = el.innerHTML;
  createApp({ render: () => h(PvAccordion, { header: el.dataset.header }, { default: html(markup) }) }).mount(el); });

// Suggestions: PvBanner.
document.querySelectorAll('[data-pv-banner]').forEach((el) => {
  createApp({ render: () => h(PvBanner, { label: el.dataset.label, description: el.dataset.description, variant: 'Universal', accentColor: 'Green', orientation: 'Vertical' }) }).mount(el); });

// Contents list: PvTableOfContents, inside the PvWidget mounted above.
document.querySelectorAll('[data-pv-toc]').forEach((el) => {
  const items = JSON.parse(el.dataset.pvToc);
  createApp({
    data: () => ({ active: '' }),
    render() { return h(PvTableOfContents, { items, modelValue: this.active, 'onUpdate:modelValue': (v) => { this.active = v; },
      onHandleSelect: (item) => { document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', '#' + item.id); } }); },
  }).mount(el);
});
