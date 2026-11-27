# Pokémon Guess roadmap

Milestones are ordered by dependency. Each item keeps its original priority. Check off an item when its acceptance criteria pass.

## 1. Development and browser test baseline

- [x] **Backlog** · **Update Node.js.** Pin the current LTS release for local development, document the requirement in `README.md`, and verify that a clean `npm ci`, `npm test`, `npm run lint`, and `npm run sw` succeed on that version.
- [x] **Backlog** · **Add end-to-end tests and screenshots.** Use the existing static dev server with deterministic rounds and seeded saves. Start with first launch, a catch, a flee, and Pokédex search and detail. Capture the guess screen, options, and Pokédex at 390 × 844 (mobile), 768 × 1024 (tablet), and 1440 × 900 (desktop). Add loading, timed rounds, reset cancellation and confirmation, tutorial, and favorite Pokémon cases as those features land.

## 2. Round readiness, Timer Mode, and feedback

- [ ] **Must** · **Wait for the Pokémon image before accepting input.** Use `pg-poke-image` to signal when the current image is decoded and enforce readiness in `round.js` for guesses, hints, and Skip. Verify slow and cached loads, rapid round changes, and revisiting the guess screen. A missing image should show a fallback and release the gate. Image-off rounds should be playable immediately.
- [ ] **Should** · **Fix Timer Mode.** Start the full 20 seconds when the round accepts input, after both the image and any reset animation are ready. Pause while the guess view is inactive, resume with the remaining time, and make expiration settle the round exactly once. Cover win, flee, Skip, mode switches, and the empty Pokémon pool with deterministic timer tests.
- [ ] **Backlog** · **Reject already revealed letters.** Use the same rule for the on-screen keyboard, physical keyboard, and controller. A letter stays available if a hint revealed only one of its occurrences. Verify accents and repeated letters.
- [ ] **Backlog** · **Show the whole Pokémon on flee reveal.** Clear the partial-image crop for the reveal animation, then restore normal partial-image behavior for the next round. Verify this with both partial-image and flee reveal enabled.
- [ ] **Backlog** · **Fix Pokémon image positioning and overlay contrast.** Check the artwork in portrait and landscape, and add an outline in the app's secondary colour to the keyboard and hint text. Verify legibility in day, night, and Game Boy themes. The 768 × 1024 baseline capture shows the hint count clipped at the right edge.
- [ ] **Backlog** · **Translate Skip.** Move the button label into the existing `Guess` translations and verify it updates in place when the language changes.
- [ ] **Backlog** · **Show the catch streak below Skip.** Read `player.catchingStreak`, which already increments on catches and resets on a flee. Define how Skip and timeout affect it alongside the Timer Mode fix, then test both paths.

## 3. Player data and first-run tutorial

- [ ] **Must** · **Confirm deletion in a dialog.** Replace the inline reset prompt in `pg-player-view` with a modal offering explicit Cancel and Delete actions. Verify that Cancel and Escape preserve saved data, that Delete clears progress after reload, and that focus returns to the reset button.
- [ ] **Must** · **Overwrite caught Pokémon data on recatch.** Keep one current Pokédex record per species and update its latest catch details on a recatch. Treat lifetime totals and the existing ever-perfect marker as historical data. Verify that legacy saves with duplicate IDs load correctly and that a non-perfect recatch updates the timestamp while preserving the marker.
- [ ] **Must** · **Add a tutorial.** Once the round controls are stable, show a short, dismissible tutorial after first-run setup and make it replayable from Options. Cover silhouette guessing, wrong guesses, hints, and how a round ends. Persist first-run completion and verify that dismissing it leaves the player ready to play.

## 4. Favorite Pokémon and app appearance

- [ ] **Should** · **Set a Pokémon on the start page.** Use a caught Pokémon as a persistent home-screen favorite. Verify that it survives reload, that it can be cleared, and that deleting player data clears an invalid selection.
- [ ] **Should** · **Show the favorite Pokémon in the app background.** Add a searchable dropdown in Options using caught Pokémon and their localized names. Render the selected silhouette at 50% opacity in the bottom-left corner, offset by 25% of its width and height. Check the no-catches state, touch use, and legibility across themes and viewports.
- [ ] **Should** · **Try tinting the silhouette with the app's main colour.** Prototype a mask using the artwork's alpha channel and `--theme-color`. Compare it with a plain silhouette in day, night, and Game Boy modes before choosing the treatment.
- [ ] **Backlog** · **Apply hover scaling only to labels.** Keep the relevant inputs stationary and preserve their focus and hit targets.

## 5. Pokédex and localization

- [ ] **Backlog** · **Eliminate the Pokédex scrollbar layout shift.** Reserve space on the scroll container that causes the jump. Verify that the artwork and columns stay in place when filters and accordion state change with classic scrollbars enabled.
- [ ] **Backlog** · **Animate generation accordions opening.** Update the Pokédex use of `pg-collapsible` for both manual and search-driven expansion. Verify desktop sticky headings, mobile scrolling, and reduced motion.
- [ ] **Backlog** · **Add Pokédex entries for every caught Pokémon.** Extend the existing detail view with localized species entries from a documented source. Check coverage for all supported caught species and keep entry content hidden for uncaught Pokémon.
- [ ] **Backlog** · **Show Pokémon generation names in the name options layer.** Confirm the intended layer and whether the label should be a generation number or a localized name. Use `gens.js` as the source of generation IDs and test the labels when switching languages.
- [ ] **Backlog** · **Add Italian.** Extend the language picker, UI translations, Pokémon names, and locale formatting. Verify that the translated names work in rounds and search, and add Italian to the existing data completeness test.

## 6. Input and fullscreen

- [ ] **Could** · **Open and close menus with the keyboard.** Make menu triggers focusable and operable with Enter and Space. Escape should close the active layer and restore focus to its trigger. Verify that guessing shortcuts stay inactive while a menu or search field has focus.
- [ ] **Backlog** · **Add fullscreen to Options.** Provide enter and exit actions and sync the control when the browser exits fullscreen. Verify how the control appears when fullscreen is unavailable.
- [ ] **Could** · **Add gamepad support.** Build on the keyboard focus and shared actions for menus and the on-screen guessing controls. Test navigation, selection, back, and disconnect with a controller.

## 7. Optional gameplay additions

- [ ] **Could** · **Add badge shimmer.** Identify the badge display and award signal, then add a brief effect when a badge is earned. Verify that reloading a save does not replay it and that it respects reduced motion.
- [ ] **Could** · **Add Poké Ball and berry items.** Decide how items are obtained and stored. Use Poké Balls for attempts and berries to reveal a random hidden letter through the round controller. Test consumption and the case where no eligible letters remain.
- [ ] **Could** · **Prototype Tamagotchi-style interactions for the selected Pokémon.** Build on the saved favorite from milestone 4. Define one care interaction and test how the state behaves across reloads and favorite changes before expanding it.
- [ ] **Backlog** · **Evaluate shiny and Alolan variants.** Decide whether shinies are alternate artwork and whether Alolan forms use distinct answers or Pokédex records. Inventory the artwork and data, then test one variant against selection, catch history, and existing saves before expanding it.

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