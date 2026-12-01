# Pit Viper rebuild

This repo rebuilds 10 stories from the [Pit Viper Storybook](https://pit-viper-storybook.netlify.app/). It uses only two things: the published npm package (`@turquoisehealth/pit-viper@2.274.0`) and the setup steps Pit Viper documents publicly. It then compares each rebuilt story with the live one, element by element.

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
npm run compare            # writes out/report.json and one screenshot per story
```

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
| `src/stories/` | The 10 rebuilt stories. Each one notes the live story id it copies |
| `reference/` | The live Storybook measurements and story args used for comparison |
| `scripts/compare.mjs` | Renders the rebuild and diffs it against `reference/` |
| `scripts/check-docs-instructions.mjs` | Tries the documented import and asset paths |
| `docs/FINDINGS.md` | What differed, and what's worth raising |
