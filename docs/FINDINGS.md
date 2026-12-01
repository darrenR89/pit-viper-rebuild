# Findings

I rebuilt 10 live Storybook stories from `@turquoisehealth/pit-viper@2.274.0`, using only the public setup docs. Then I compared each one with the live Storybook on 30 Nov 2026.

## Headline

**9 of 10 stories match the live Storybook exactly**: same markup, and the same computed styles on every element. So for released components, the npm package and Storybook agree. Where things went wrong was in getting set up, not in the components themselves.

| Story | Result |
| --- | --- |
| PvButton · Default | Exact match |
| PvButton · Destructive | Exact match |
| PvButton · With Icon | Exact match |
| PvPill · Default | Exact match |
| PvTag · Default | Exact match |
| PvCheckbox · Default | Exact match |
| PvSwitch · Default | Exact match |
| PvInput · Error State | **Differs**: the live story shows an "Upper Label" that its args and "Show code" don't produce |
| PvBanner · Default | Exact match |
| PvCounterBadge · Default | Exact match |

## Setup: following the docs as written

1. **The documented import doesn't resolve.** The Storybook Introduction page says `import { PvButton } from "@turquoishealth/pit-viper/components"`. The scope is misspelled: it's missing the "e" in "turquoise". Copying it gives `ERR_MODULE_NOT_FOUND`. The visualizations import below it has the same typo.
2. **The README's CSS and sprite can't be imported by package name.** The README tells you to load `_site/assets/css/pit-viper-v3.css` and `_src/assets/sprite-v2.svg`. The package's `exports` map only lists `manifest.json` and the three component entry points, so `@turquoisehealth/pit-viper/_site/assets/css/pit-viper-v3.css` fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. The only way in is a relative `node_modules/...` path, which is what this repo uses. Adding `"./css/*"` and `"./sprite"` to `exports` would fix it.
3. **The Web Component path in the docs is out of date.** The docs show `/dist/web/pv-button/pv-button.js`. In the package the file is at `pv-components/dist/web/components/pv-button/pv-button.js`.
4. **Consumers need Node 24.** `engines.node` is `>=24.0.0`, so every install on Node 22 LTS prints `EBADENGINE`. That rule fits the monorepo, but it ships to everyone who installs the package.
5. **The setup links go in a circle or to private pages.** On the Storybook Introduction page, "setup instructions" links to the CSS docs home page, which has no Vue setup. The "Dev Guide" is a private Notion page. `package.json` has `"main": "README.md"`.
6. **Support channels disagree.** The package README says to file GitHub issues. The docs site says to submit a ticket on a private Jira board.
7. **The Storybook Introduction page links out to Storybook's own docs.** It links to Storybook's Decorators, Webpack, Vite and Environment Variables pages, apparently left over from the starter template.

## Inconsistencies the rebuild surfaced

8. **PvInput's "Show code" doesn't reproduce the story.** The live Error State story shows an "Upper Label" heading, but neither its args nor its source snippet includes it. A developer who copies the snippet gets an input with no visible label. In the diff, the live story has a `<label>` element that the rebuild doesn't have.
9. **Button size names mean different things in CSS and in Vue.** In Vue, `size="md"` renders the CSS class `pv-button-small`, `lg` renders the default with no class, and `xl` renders `pv-button-large`. The CSS docs use the names Small, default and Large. Leaving `size` unset gives the 24px button, the same as `lg`, but no default is documented. PvBanner's action button passes `size="md"`, so it renders 20px tall.
10. **Two ways of making ids.** PvInput uses a random number for its id (`id="0.3899043385304396"`). It starts with a digit, changes on every render and can't be predicted in tests. PvSwitch uses Vue's `useId()` (`id="v-0"`). Using `useId()` everywhere would make the ids stable.
11. **One error state, two reds.** In PvInput's error state, the border is `#FF471A` and the helper text is `#E85E33` (3.4:1 on white, below AA). Neither colour is a token on `:root`.
12. **The banner's hover text shows raw HTML.** PvBanner renders `label` and `description` as HTML. It also copies them into a `title` attribute, so hovering shows `Super Long Banner <b>Label</b> Text`.
13. **PvPill is a PvTag underneath.** PvPill renders `class="pv-tag-tertiary"` with `data-style="rounded"`. That's fine as an implementation detail. But the two components have different variant names: Pill uses default, success, warning, critical and so on, while Tag uses primary, secondary, tertiary and transparent. Both end up on the same CSS classes.

## Not tested

- Visualizations (AG Grid and AG Charts need enterprise licences).
- Web Component builds, beyond checking the documented paths.
- Components that are in Storybook but not yet released (for example PvLink).
