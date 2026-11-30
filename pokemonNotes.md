# Pokémon Guess roadmap

The completed milestones are in the [v2.1 release notes](README.md#v21).

## Deferred work

These follow-up tasks have been implemented.

### Add GitHub Pages deployment

- [x] Add a Pages workflow that tests the app, regenerates the service-worker manifest, and publishes `www/` from `main`. See the [repository setup instructions](README.md#github-pages).

### Tint the active Pokémon silhouette

- [x] Use the app colour for the active round’s silhouette in place of the black fill and coloured outline.

1. In [`pg-poke-image.js`](www/js/components/guess/pg-poke-image.js), use the decoded round artwork as a CSS alpha mask filled with `--theme-color`. Reuse the mask pattern from the favorite background. Keep the existing image as the decode source and use its current silhouette if masking is unavailable.
2. Apply the tint when the round displays a silhouette, including a flee without reveal. Share the crop and motion between the tint and image layers so a partially shown Pokémon stays cropped until a full reveal. Use the original artwork for Reveal Caught, wins, and flee reveals. Preserve rare-Pokémon glows and Game Boy rendering.
3. Extend the Playwright artwork tests with screenshots in day, night, and Game Boy modes, including a short landscape viewport. Cover full, cropped, and image-off rounds, Reveal Caught, both flee outcomes, and a win. Check that slow, failed, and superseded loads still control when guesses become available.

### Add Pokédex descriptions for every species

- [x] Show the earliest available official Pokédex entry and its source game for each caught species.

1. Import from the pinned PokéAPI snapshot using release order and a stable tie-break between simultaneous versions. Store one source version per species and use its English entry when a selected translation is unavailable. Kanto uses the international Pokémon Red entries because the snapshot has no text from the initial Japanese editions. [Pinned flavor-text data](https://raw.githubusercontent.com/PokeAPI/pokeapi/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_species_flavor_text.csv)
2. Generate `www/data/species-descriptions.json` with the entries and localized game titles. Load it on demand and bundle it in the service worker for offline use. The detail panel displays the source game and entry text once the species has been caught.
3. Verify that all supported species have text and source attribution. Browser coverage includes early English fallback, localized entries, caught-to-uncaught selection, offline reload, and mobile wrapping.

#### Official game text evaluation

- PokéTools is a reference for comparing official entries across game versions. Its copyright page describes its own use as fair use, and Pokémon Support asks projects to avoid using Pokémon materials. [PokéTools entry search](https://www.poketools.com/pokedex-entries) · [PokéTools copyright](https://www.poketools.com/copyright) · [Pokémon Support](https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials)
- The pinned PokéAPI snapshot has an official entry in English, German, French, and Italian from a common game version for each of the 1,008 playable species. The chosen game can vary by species. Scarlet and Violet each cover 647 of the 1,008 in all four languages. A compact JSON estimate was 567 KB raw or 224 KB gzipped for one entry per species and language plus its source version. [Pinned flavor-text data](https://raw.githubusercontent.com/PokeAPI/pokeapi/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_species_flavor_text.csv) · [Version IDs](https://raw.githubusercontent.com/PokeAPI/pokeapi/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/versions.csv)
- The earliest available version provides English for all 1,008 species, French for 515, and German and Italian for 359 each.

## CHANGELOG

### v.1.0.0

X Refactoring
X version number
X Fanproject hint
X Searchbar Icon Fix
X Pokemon cathing/Fleeing
X Pokemon Typehint
X Flabébé Special Chars fixed
X Show playerdata
X Pokemon time stamp
X Save Pokemon in LocalStorage
X Legendary Pokemon half max wrong guesses
X Streak
X Orden
X Pokedex
X different keyboards
X Badgeprogress on badges
X No pokemon came hint
X Keyboard reset Bug
X get Theme from store
X Add retro mode for pokemon images
X GameBoyMode
X load pokemon on leaving option screen if toggle was changed
X Pokedex Search by Number or ID
