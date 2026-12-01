// Rebuilt from the published package. Args copied from the live Storybook story.
import { PvInput } from '@turquoisehealth/pit-viper/components';

export default { title: 'Rebuild/Input/PvInput', component: PvInput,
  // The live story wraps PvInput in a 250px box; copied so widths compare fairly.
  decorators: [() => ({ template: '<div style="width: 250px;"><story /></div>' })] };

// live id: input-pvinput--error-state
export const ErrorState = {
  name: "Error State",
  args: {"type": "text", "error": true, "placeholder": "Invalid input", "lowerLabel": "This field is required", "variant": "white"},
};
