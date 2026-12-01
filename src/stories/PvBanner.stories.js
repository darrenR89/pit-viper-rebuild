// Rebuilt from the published package. Args copied from the live Storybook story.
import { PvBanner, PvButton } from '@turquoisehealth/pit-viper/components';

export default { title: 'Rebuild/Display/PvBanner', component: PvBanner };

// live id: display-pvbanner--default
export const Default = {
  name: "Default",
  args: {"icon": "lightbulb", "label": "Super Long Banner <b>Label</b> Text. It should only take 2 lines no more!", "description": "This is a <b>description</b> of the banner. It should only take 2 lines no more!"},
  render: (args) => ({
    components: { PvBanner, PvButton },
    setup() { return { args }; },
    template: `<PvBanner v-bind="args"><template #action><PvButton variant="secondary" size="md" label="Cta" /></template></PvBanner>`,
  }),
};
