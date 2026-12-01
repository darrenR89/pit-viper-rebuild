// Rebuilt from the published package. Args copied from the live Storybook story.
import { PvButton } from '@turquoisehealth/pit-viper/components';

export default { title: 'Rebuild/Buttons/PvButton', component: PvButton };

// live id: buttons-pvbutton--default
export const Default = {
  name: "Default",
  args: {"label": "Example Button"},
};

// live id: buttons-pvbutton--destructive
export const Destructive = {
  name: "Destructive",
  args: {"label": "Delete", "variant": "destructive"},
};

// live id: buttons-pvbutton--with-icon
export const WithIcon = {
  name: "With Icon",
  args: {"label": "Submit", "rightIcon": "check"},
};
