/** Storybook for the rebuild. Uses only the published npm package. */
const PV = '../node_modules/@turquoisehealth/pit-viper';
export default {
  framework: { name: '@storybook/vue3-vite', options: {} },
  stories: ['../src/stories/**/*.stories.@(js|ts)'],
  staticDirs: [
    { from: `${PV}/_src/assets`, to: '/pv-assets' },
    // Web Components: the docs point at /dist/web/pv-button/pv-button.js, which doesn't exist.
    // The package ships one bundle that registers every element: pv-components/dist/web/pv-components.iife.js.
    { from: `${PV}/pv-components/dist/web`, to: '/pv-web' },
    // Served as a file so it can be loaded with <link>; see preview.js.
    { from: `${PV}/_site/assets/css`, to: '/pv-css' },
    // compare.html: live and rebuilt stories side by side.
    { from: '../public', to: '/' },
  ],
};
