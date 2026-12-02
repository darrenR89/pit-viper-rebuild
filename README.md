# Pit Viper rebuild

This repo rebuilds every story in the [Pit Viper Storybook](https://pit-viper-storybook.netlify.app/), all 900 of them. It uses only two things: the published npm package (`@turquoisehealth/pit-viper@2.274.0`) and the setup steps Pit Viper documents publicly. It then compares each rebuilt story with the live one, element by element.

**Live site:** https://pit-viper-rebuild.vercel.app/ opens with the documentation audit. The rebuilt Storybook (all 900 stories under "Rebuild/") is at [/storybook.html](https://pit-viper-rebuild.vercel.app/storybook.html), and the side-by-side viewer at [/compare.html](https://pit-viper-rebuild.vercel.app/compare.html). The audit source is in `site/`.

The goal is to find where the package, the docs and the Storybook disagree, as a consumer would experience them. The results are in [docs/FINDINGS.md](docs/FINDINGS.md).

## What was followed

Only public instructions:

- The package `README.md`: install, load `pit-viper-v3.css` in the head, and inline `sprite-v2.svg` in the body.
- The Storybook **Introduction** page: the import lines for Vue and Web Components.
- The args of each live story, read from the live Storybook.

The private Notion dev guide linked from both was not available, so it was not used.

## Run it

```bash
npm install
npm run storybook          # http://localhost:6006
npm run build-storybook
npm run compare            # the 10-story pilot: out/report.json and screenshots

# Full rebuild
npm run generate           # writes src/stories/ from reference/live-stories-all.json
npm run build-storybook
npm run snapshot           # renders every story: out/rebuild-snapshot.json
npm run compare-all        # out/report-all.md and out/report-all.json
npm run axe-all            # axe-core WCAG 2.1 A/AA on every rebuilt story: out/axe-all.json
```

`generate` copies each live story's "Show code" source into a story file and imports every component from the npm package. If a snippet throws because it uses something it doesn't define, the story falls back to the component with its args. The reason is recorded in `parameters.rebuild.fallback`.

`compare` needs Playwright with Chromium installed. It is not a dependency here, so run `npx playwright install chromium` once if you don't have it.

`npm run compare` loads each rebuilt story and records two things:
- the markup, with Vue's scoped `data-v-*` hashes and random ids normalised;
- the computed colour, background, font size and weight, line height, padding, border, radius, height and gap of every element.

It checks both against `reference/live-storybook.json`, which holds the same measurements taken from the live Storybook on 30 Nov 2026.

`node scripts/check-docs-instructions.mjs` checks that the documented import and file paths resolve.

## Layout

| Path | What it is |
| --- | --- |
| `.storybook/` | Storybook 10 (Vue 3 + Vite), configured as the README describes |
| `src/stories/` | The generated stories, one file per live title. Each story notes the live id it copies |
| `src/rebuild-helpers.js` | Stand-ins for `WebComponentStory` and `VueComponentStory`, which the package doesn't export |
| `scripts/generate-stories.mjs`, `snapshot-rebuild.mjs`, `compare-all.mjs`, `axe-all.mjs` | The full-rebuild pipeline, plus an axe pass over the same stories |
| `reference/` | The live Storybook measurements and story args used for comparison |
| `scripts/compare.mjs` | Renders the rebuild and diffs it against `reference/` |
| `scripts/check-docs-instructions.mjs` | Tries the documented import and asset paths |
| `docs/FINDINGS.md` | What differed, and what's worth raising |
| `scripts/build-cover.mjs`, `build-wc.mjs`, `cover.mjs` | Build the audit page (Vue and Web Component versions) and add Vercel Web Analytics (anonymous page views) to each page |
