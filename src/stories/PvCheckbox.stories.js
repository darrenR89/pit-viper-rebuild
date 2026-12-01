// Rebuilt from the published package. Args copied from the live Storybook story.
import { ref } from 'vue';
import { PvCheckbox } from '@turquoisehealth/pit-viper/components';

export default { title: 'Rebuild/Input/PvCheckbox', component: PvCheckbox };

// live id: input-pvcheckbox--default
export const Default = {
  name: "Default",
  args: {"disabled": false, "indeterminate": false},
  render: (args) => ({
    components: { PvCheckbox },
    setup() { const checked = ref(false); return { args, checked }; },
    template: `<label class="pv-label pv-flex pv-gap-2"><PvCheckbox v-model="checked" v-bind="args" /> Accept terms </label>`,
  }),
};
