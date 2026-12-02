# Pokemon Guess

A fan-made Pokémon guessing game (hangman-style), built with standard browser technology:
Custom Elements with Shadow DOM, native ES modules and native CSS. There is **no build step and no
runtime dependency**. Everything the browser loads lives in [`www/`](www/).

## Release notes

### v2.1

- **Rounds.** Guesses, hints, and Skip wait for the round artwork to decode or for its fallback to appear. Rounds with artwork disabled are playable immediately. Timer Mode gives players the full 20 seconds, pauses away from the guess view, and records a timeout once.
- **Guessing and feedback.** Fully revealed letters are blocked, while letters with hidden occurrences are still guessable. A flee reveal shows the full artwork even in partial-image mode. Artwork placement and control contrast work across orientations and themes. Skip is localized, and the catch streak appears below it. Skipping preserves the streak, while fleeing and timing out reset it.
- **Image settings.** Changing any Pokémon image setting starts a new round when you close Game options. The picker selects a different species when one is available.
- **Player progress.** A confirmation dialog protects saved progress and returns focus to the reset button. Recatches update the species’ latest catch while preserving lifetime totals and its perfect-catch marker. Legacy saves migrate automatically. A first-run tutorial is available again from Options.
- **Favorites and appearance.** Choose a caught Pokémon in a searchable Options picker to display its theme-tinted silhouette in the background. The selection persists across reloads and clears when the player removes it or deletes their progress. Hover scaling affects labels while keeping control hit targets stable.
- **Pokédex and languages.** Caught species show a localized category, height, and weight. Generation accordions animate with reduced-motion support and stable scrollbar spacing. The Pokédex and in-game Options show localized region names alongside generation numbers. Italian covers the interface, Pokémon names, search, and catch dates.
- **Keyboard and fullscreen.** Menus support Enter, Space, and Escape, restore focus to the opener, and suspend guessing shortcuts while active. Options can enter and exit fullscreen where available and tracks browser-driven exits.
- **Badges.** The Badges screen in the main menu tracks 47 collections across nine generations and can show one generation at a time. Newly earned badges shimmer once and respect reduced motion. Progress comes from existing catches and is available offline.
- **Variant evaluation.** A test-only Rattata artwork swap verified round selection, catch history, legacy saves, and Pokédex identity. The design uses alternate artwork for shinies and distinct artwork and type hints for Alolan encounters. Both share the species’ localized answer, Pokédex entry, and catch record. The asset audit counted 1,008 species images, 997 icons, and 889 cries. Playable variants need matching artwork.
- **Development.** The Node version is pinned in [`.nvmrc`](.nvmrc). Playwright covers mobile, tablet, and desktop flows and captures the guess screen, Options, and Pokédex.

The [roadmap](pokemonNotes.md#deferred-work) records the follow-up work.

## Deploying

Upload the contents of `www/` to any static web host (a sub-path such as `/games/pokeguess/` also
works). No server-side code, database or node process is needed.

Before every deployment, regenerate the service-worker file list so players get the update:

```sh
npm run sw
```

Commit the regenerated `www/precache-manifest.js` together with your changes.

### GitHub Pages

Set **Settings → Pages → Source** to **GitHub Actions** once. The [Pages workflow](.github/workflows/pages.yml)
runs the unit tests, regenerates the service-worker manifest, and publishes `www/` on pushes to
`main`. You can also run **Deploy to GitHub Pages** from the Actions tab with `main` selected.
[GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Development

Use Node.js 26.13.1 LTS for development tooling. With nvm, run `nvm install` and `nvm use` from
the repository root to select the version in [`.nvmrc`](.nvmrc). Install dependencies with `npm ci`.

| Command          | What it does                                                                      |
| ---------------- | --------------------------------------------------------------------------------- |
| `npm run serve`  | Static dev server on http://localhost:8080 (`-- --base /sub/` to test a sub-path) |
| `npm test`       | Unit tests for game rules, persistence and data (`node --test`, no packages)      |
| `npm run test:e2e` | Playwright browser tests and screenshots across three viewport sizes              |
| `npm run lint`   | ESLint (also forbids bare npm imports in `www/`)                                  |
| `npm run format` | Prettier                                                                          |
| `npm run sw`     | Regenerate `www/precache-manifest.js` (service-worker version and file list)      |
| `npm run images` | Convert new PNG artwork in `www/assets/pokemon/` to WebP                          |

The service worker is skipped on `localhost` so you always see fresh files. Append `?sw` to the URL
to test offline mode and updates locally.

### Browser tests

Run `npx playwright install chromium` once after `npm ci`. `npm run test:e2e` starts the static
server on port 4173 under `/pokeguess/` and checks first launch, catching, fleeing, and Pokédex
search and detail. It also saves PNGs of the guess screen, Options, and Pokédex in `test-results/`
for mobile (390 × 844), tablet (768 × 1024), and desktop (1440 × 900). The PNGs are available for
visual review. To regenerate just those captures, run `npm run test:e2e -- --grep @screenshots`.

## Structure

```bash
www/
  index.html, manifest.webmanifest, service-worker.js, precache-manifest.js (generated)
  css/tokens.css          fonts, colour tokens, document styles
  data/                   Pokémon names and types, species profiles, game modes and i18n (en/de/fr/it)
  assets/                 fonts, icons, sfx, pokemon/{id}.webp, pokemon/icons/{id}.webp, pokemon/sounds/{id}.mp3
  js/
    main.js               boot: restore state, load data, render <pg-app>, register service worker
    core/                 store, persistence, router, i18n, audio, theme, BaseElement
    game/                 pure rules (rules.js, player.js, options.js, gens.js) + round controller (round.js)
    components/           <pg-*> custom elements, one per file
tools/                    dev server, service-worker manifest generator, artwork and Pokédex imports
test/                     node:test suites and Playwright tests (e2e/)
```

How the code fits together:

- **State** lives in one store (`js/core/state.js`) with slices `settings`, `ui`, `player`,
  `options`, `round` and `game`. Components subscribe with `this.watch(selector, cb)` and render from
  that state. They never read game state back out of the DOM.
- **Game rules** (`js/game/rules.js`) are pure functions and unit tested. `js/game/round.js` is the
  only place that combines rules, timers, sounds and persistence.
- **Components** extend `BaseElement` (`js/core/base-element.js`). They render a static template into
  a shadow root once, then update only what changed. Listeners, store subscriptions and timeouts are
  cleaned up automatically. Text is translated through `data-i18n="Namespace.key"` attributes.
- **Theming** is done with CSS custom properties on `:root` (`js/core/theme.js`), which inherit into
  every shadow root.
- **Saved progress** is stored locally. The persistence layer (`js/core/persist.js`) upgrades legacy
  catch lists to one record per species and preserves lifetime totals and perfect-catch markers.
  The original catch lists remain as a migration backup until the player deletes their progress.

### Adding a generation

1. Append it to `GENS` in `www/js/game/gens.js` and add its labels to `Generations` in `www/data/i18n.json`.
2. Add the Pokémon to `www/data/pokemon.json`. Add any legendary/mythical IDs to
   `legendary.json`/`mythical.json`.
3. Put the artwork and icons as PNG into `www/assets/pokemon/` and `www/assets/pokemon/icons/`, then run
   `npm run images`.
4. Add the generation to the game modes in `www/data/gameModes.json` where appropriate.
5. Add a collection with the generation ID to `www/data/badges.json` and translate its badge names in `Badges.names` in `www/data/i18n.json`.
6. Run `python3 tools/import-pokedex.py` to add Italian names, species profiles, and descriptions,
   then run `npm test` and `npm run sw`.

### Pokédex data

The Pokédex profiles use localized species categories from `pokemon_species_names.csv` and the
default form's height and weight from `pokemon.csv`. The importer also reads Italian names from
`pokemon_species_names.csv`. For each species it selects the earliest available official Pokédex
entry by release order in the pinned snapshot. Simultaneous versions are resolved by version ID.
The initial Japanese releases are absent from the flavor-text data, so Kanto entries use Pokémon Red.
When the snapshot lacks German text for the selected game, the importer uses the app's German
translation of that entry from `tools/pokedex-de-translations.json`. The Pokédex displays the
localized source game and falls back to English for other missing translations. The data loads on
demand and ships with the app for offline use.
[PokéAPI CSV snapshot](https://github.com/PokeAPI/pokeapi/tree/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv)
