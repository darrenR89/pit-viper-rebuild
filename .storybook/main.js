/** Storybook for the rebuild. Uses only the published npm package. */
export default {
  framework: { name: '@storybook/vue3-vite', options: {} },
  stories: ['../src/stories/**/*.stories.js'],
  staticDirs: [{ from: '../node_modules/@turquoisehealth/pit-viper/_src/assets', to: '/pv-assets' }],
};
