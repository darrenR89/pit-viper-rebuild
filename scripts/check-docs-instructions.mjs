// Step 1 of the docs: the import line exactly as the Storybook Introduction page prints it.
try { await import('@turquoishealth/pit-viper/components'); console.log('typo import: ok'); }
catch (e) { console.log('typo import:', e.code); }
// Step 2: the README's CSS file, through the package name.
try { await import.meta.resolve('@turquoisehealth/pit-viper/_site/assets/css/pit-viper-v3.css'); console.log('css via package name: ok'); }
catch (e) { console.log('css via package name:', e.code); }
try { await import.meta.resolve('@turquoisehealth/pit-viper/_src/assets/sprite-v2.svg'); console.log('sprite via package name: ok'); }
catch (e) { console.log('sprite via package name:', e.code); }
