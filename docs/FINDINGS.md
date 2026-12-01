# Findings

I rebuilt every live Storybook story (900 stories across 173 titles) from `@turquoisehealth/pit-viper@2.274.0`, as a consumer would. For each story I pasted its "Show code" source into a story file, imported components only from the npm package, and used the live args. Then I rendered both versions and compared the markup and the computed styles of up to 60 elements. The live measurements were taken on 30 Nov and 1 Dec 2026.

## Full rebuild: headline

Of the 698 stories I could capture from the live site, **446 match exactly**: 366 directly, plus 80 where the live story only adds a padding wrapper. A further 27 have the same markup with a few style differences, mostly image heights, because image hosts are blocked here.

| Outcome | Stories | Vue | Web Components |
| --- | ---: | ---: | ---: |
| Exact match | 366 | 204 | 162 |
| Exact match inside a story wrapper | 80 | 77 | 3 |
| Same markup, different styles | 27 | 22 | 5 |
| Different markup | 112 | 104 | 8 |
| "Show code" refers to code it doesn't show | 103 | 97 | 6 |
| Component not in the npm package | 7 | 7 | 0 |
| Renders nothing in either | 3 | 3 | 0 |
| Live snapshot not captured (site throttled repeated loads) | 202 | 153 | 49 |

Results by title are in [report-all.md](report-all.md). `npm run compare-all` writes the per-story detail to `out/report-all.json`.

**The components themselves are solid.** Web Components match almost everywhere: 165 of 184 captured. The problems are mostly in setup and in the reference snippets, not in the components.

## Building from npm: what a consumer runs into

Teams build from the package, and Storybook is their reference. The rebuild worked the same way: every component came from npm. These findings affect anyone building that way.

1. **Web Components render unstyled unless the CSS is a `<link>` tag.** The bundle copies global styles into each shadow root only if it finds a `<link>` whose `href` contains `pit-viper-v3`. Importing the CSS through a bundler (`import '.../pit-viper-v3.css'`), which is what most Vite apps do, leaves every Web Component unstyled. The only sign is a console warning, "No global styles found for Pit Viper components". This isn't documented.
2. **Three components shown in Storybook aren't in the package**: `AskTqChat`, `PvTableOverlayMenuItemRenderer` and `PvSelect` (used in a PvWidget story).

The setup issues in the pilot below (the import typo, CSS and sprite missing from `exports`, the out-of-date Web Component path) also apply.

## Smaller: the reference snippets

Many design systems accept that story code isn't ready to paste; Polaris and Codex point people elsewhere for code they can use. So these are ways the reference could be sharper, not defects.

3. **103 snippets use names they never define.** 48 different names are used and never defined. The most common are `defaultOptions` (23 stories), `createMockClientConfig` (18), `createMockServerConfig` (17), `FIXED_DATE` (15) and `renderTurquoiseSite` (8). They live in the story file, outside the snippet, so pasting the snippet throws a `ReferenceError`.
4. **Two story helpers aren't published.** Web Component stories are written as `WebComponentStory(`<pv-...>`)` and many Vue stories as `VueComponentStory({...})`. Neither is exported from the package, so every one of those snippets needs a helper the consumer has to guess at. `src/rebuild-helpers.js` has the plainest guess.
5. **13 Web Component snippets use self-closing custom tags** such as `<pv-checkbox ... />`. HTML has no self-closing custom elements, so pasted into a page the browser nests everything after the tag inside it. They render correctly in Storybook only because they pass through Vue's template compiler. Affected stories include pv-action-bar and pv-checkbox.
6. **One snippet has invalid inline CSS.** The multi-select button footer story uses `padding: 8px 12px; 1px solid #e5e7eb`. The second declaration has no property, so the browser drops it.
7. **Some snippets don't produce the story you see.** PvRange's Default story shows the slider at 50, but its snippet starts at 0. PvExpandableContent's stories render empty text from their args. PvTextArea and PvInput show an "Upper Label" that their snippets don't include. PvTooltip's story shows a trigger button that the snippet doesn't create.

## How others handle this

Other design systems have hit the same problem with "Show code". GitLab has an open issue saying the snippet is misleading, and Wikimedia's Codex moved its docs off Storybook partly for this reason. The fixes they use:
- keep wrappers in decorators so they never appear in the snippet;
- set `parameters.docs.source.code` explicitly when the generated snippet isn't self-contained;
- build the stories against the published package in CI, so a snippet that needs an unexported helper fails the build.

Sources are in the project research notes, `how-orgs-use-storybook.md`.

A cheap check would cover findings 3 to 5: render every story from its own "Show code" in CI, as this repo does, and fail when a snippet throws. No source I found describes this exact check; it's my suggestion.

## Caveats

- The Inter web font and the company-logo and image hosts are blocked in the environment where the rebuild ran. Heights within 8px are ignored, and logo `<img>` tags are removed before comparing.
- "Different markup" covers both real differences (item 7) and smaller ones: AG Grid and AG Charts rendering differences, animation frames captured at different moments (now normalised for AskTQ Buddy), and text cut off by the 6,000-character snapshot limit. I haven't sorted all 112 by hand.
- 202 live stories couldn't be captured because the Netlify site started refusing repeated loads. Retry with `reference/live-snapshot-all.json` entries marked `fail`.

## Pilot: 10 hand-built stories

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
