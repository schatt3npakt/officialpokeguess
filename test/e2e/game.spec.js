import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const { entries: pokedexEntries } = JSON.parse(
  readFileSync(new URL('../../www/data/species-descriptions.json', import.meta.url), 'utf8')
)

const bulbasaur = { gen: 1, id: 1, isPerfect: false, timeStamp: Date.UTC(2026, 0, 1, 10) }
const charmander = { gen: 1, id: 4, isPerfect: false, timeStamp: Date.UTC(2026, 0, 1, 11) }

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // The default picker uses the first available Pokémon when random returns zero.
    Math.random = () => 0
  })
})

test('shows the tutorial after first-run setup and remembers dismissal', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await page.goto('./')
  const options = page.locator('pg-options-dialog').getByRole('dialog')
  const tutorial = page.getByRole('dialog', { name: 'So spielst du' })
  await expect(options).toBeVisible()
  await expect(tutorial).toBeHidden()
  await options.getByRole('textbox', { name: 'Dein Name' }).fill('Ash')
  await options.getByRole('button', { name: 'Speichern' }).click()
  await expect(options).toBeHidden()
  await expect(tutorial.getByRole('listitem')).toHaveCount(4)
  await expect(page.locator('pg-guess-view .skip')).toBeDisabled()
  await page.screenshot({ path: testInfo.outputPath('tutorial.png'), animations: 'disabled' })
  await tutorial.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByRole('button', { name: 'Überspringen', exact: true })).toBeEnabled()

  await page.reload()
  await expect(page.locator('pg-clock').getByText('Ash', { exact: true })).toBeVisible()
  await expect(options).toBeHidden()
  await expect(tutorial).toBeHidden()
  await expect(page.locator('pg-notice').getByRole('button', { name: 'Schließen' })).toBeVisible()
})

test('resumes an unfinished first-run tutorial after reload with a blank name', async ({ page }) => {
  await page.goto('./')
  const options = page.locator('pg-options-dialog').getByRole('dialog')
  const tutorial = page.getByRole('dialog', { name: 'So spielst du' })
  await options.getByRole('button', { name: 'Speichern' }).click()
  await expect(tutorial).toBeVisible()

  await page.reload()
  await expect(tutorial).toBeVisible()
  await expect(options).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(tutorial).toBeHidden()
  await expect(page.getByRole('button', { name: 'Überspringen', exact: true })).toBeEnabled()

  await page.reload()
  await expect(page.locator('pg-notice').getByRole('button', { name: 'Schließen' })).toBeVisible()
  await expect(options).toBeHidden()
  await expect(tutorial).toBeHidden()
})

test('replays the tutorial from Options and restores focus to its button', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  await page.locator('pg-menu pg-layer-trigger').getByRole('button').click()
  await page.getByRole('link', { name: 'Options' }).click()
  const options = page.locator('pg-options-dialog').getByRole('dialog')
  const replay = options.getByRole('button', { name: 'Show tutorial' })
  await replay.click()
  const tutorial = page.getByRole('dialog', { name: 'How to play' })
  await expect(tutorial.getByRole('listitem')).toHaveCount(4)
  await tutorial.getByRole('button', { name: 'Done' }).click()
  await expect(tutorial).toBeHidden()
  await expect(replay).toBeFocused()
})

test('cancels or confirms progress deletion and restores trigger focus', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await seedPlayer(page, [bulbasaur])
  await seedFavorite(page, 1)
  await page.goto('./#/player')
  await dismissNotice(page)
  const profile = page.locator('pg-player-view')
  const reset = profile.getByRole('button', { name: 'Reset progress', exact: true })
  const dialog = profile.getByRole('dialog', { name: 'Reset progress' })
  const caught = profile.locator('[data-stat="caught"]')
  const silhouette = page.locator('.favorite-silhouette')

  await expect(caught).toHaveText('1')
  await expect(silhouette).toBeVisible()
  await reset.click()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('reset-progress.png'), animations: 'disabled' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(reset).toBeFocused()
  await expect(caught).toHaveText('1')
  await expect(silhouette).toBeVisible()

  await reset.click()
  await page.keyboard.press('Escape')
  await expect(reset).toBeFocused()
  await expect(caught).toHaveText('1')
  await expect.poll(async () => (await readPlayerEntries(page, 'pg.catches')).total).toBe(1)

  await reset.click()
  await dialog.getByRole('button', { name: 'Delete progress' }).click()
  await expect(reset).toBeFocused()
  await expect(caught).toHaveText('0')
  await page.reload()
  await dismissNotice(page)
  await expect(profile.locator('[data-stat="seen"]')).toHaveText('0')
  await expect(profile.locator('[data-stat="streak"]')).toHaveText('0')
  await expect(caught).toHaveText('0')
  expect(await readPlayerEntries(page, 'pokemonCaught')).toEqual([])
  await expect(silhouette).toBeHidden()
  expect(await page.evaluate(() => globalThis.localStorage.getItem('pg.favoritePokemonId'))).toBe('')
  await page.goto('./#/pokedex')
  await expect(page.locator('pg-pokedex-view .detail .name')).toHaveText('???')
  await expect(page.locator('pg-clock').getByText('Ash', { exact: true })).toBeVisible()
})

test('searches localized catches, saves a favorite, and clears it from Options', async ({
  page
}, testInfo) => {
  await seedPlayer(page, [bulbasaur, charmander])
  await openGame(page)
  const silhouette = page.locator('.favorite-silhouette')
  const options = await openPlayerOptions(page)
  await options.getByRole('button', { name: 'Français' }).click()
  const picker = options.locator('pg-favorite-picker')
  const summary = picker.locator('summary')
  const search = picker.getByRole('searchbox', { name: 'Rechercher parmi tes captures' })
  const charmanderChoice = picker.getByRole('button', { name: 'Salamèche', exact: true })

  await expect(summary).toHaveText('Choisir un Pokémon')
  if (testInfo.project.use.hasTouch) await summary.tap()
  else await summary.click()
  await expect(picker.getByRole('button', { name: 'Bulbizarre', exact: true })).toBeVisible()
  await expect(charmanderChoice).toBeVisible()
  await search.fill('pikachu')
  await expect(picker.getByRole('status')).toHaveText('Aucune capture ne correspond à ta recherche.')
  await search.press('Escape')
  await expect(options).toBeVisible()
  await expect(summary).toBeFocused()
  await summary.press('Enter')
  await search.fill('sAlAmEcHe')
  await expect(charmanderChoice).toBeVisible()
  await expect(picker.getByRole('button', { name: 'Bulbizarre', exact: true })).toBeHidden()
  await page.screenshot({ path: testInfo.outputPath('favorite-picker.png'), animations: 'disabled' })
  if (testInfo.project.use.hasTouch) await charmanderChoice.tap()
  else await charmanderChoice.click()
  await expect(summary).toHaveText('Salamèche')
  await expect(picker.locator('details')).not.toHaveAttribute('open', '')
  await expect(summary).toBeFocused()
  await options.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(options).toBeHidden()
  await expect(silhouette).toHaveCSS('mask-image', /\/assets\/pokemon\/4\.webp/)

  await page.reload()
  await page.locator('pg-notice').getByRole('button', { name: 'Conclure' }).click()
  await expect(silhouette).toBeVisible()
  await expect(silhouette).toHaveCSS('mask-image', /\/assets\/pokemon\/4\.webp/)
  await openPlayerOptions(page)
  await expect(summary).toHaveText('Salamèche')
  await picker.getByRole('button', { name: 'Retirer le favori' }).click()
  await expect(summary).toHaveText('Choisir un Pokémon')
  await expect(silhouette).toBeHidden()
  await page.reload()
  await expect(silhouette).toBeHidden()
})

test('clears a stale favorite at startup and shows the caught-only empty state', async ({ page }) => {
  await seedPlayer(page)
  await seedFavorite(page, 25)
  await openGame(page)
  await expect(page.locator('.favorite-silhouette')).toBeHidden()
  const options = await openPlayerOptions(page)
  const picker = options.locator('pg-favorite-picker')
  await expect(picker.getByText('Catch a Pokémon to choose a favorite.')).toBeVisible()
  await expect(picker.locator('summary')).toBeHidden()
  expect(await page.evaluate(() => globalThis.localStorage.getItem('pg.favoritePokemonId'))).toBe('')
})

test('renders the favorite silhouette behind the game in day, night, and Game Boy themes', async ({
  page
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await seedPlayer(page, [charmander])
  await seedFavorite(page, 4)
  await openGame(page)
  const silhouette = page.locator('.favorite-silhouette')
  await expect(silhouette).toBeVisible()
  await expect(silhouette).toHaveCSS('mask-image', /\/assets\/pokemon\/4\.webp/)
  await expect(silhouette).toHaveCSS('mask-mode', 'alpha')
  await expect(silhouette).toHaveCSS('opacity', '0.25')
  await expect(silhouette).toHaveCSS('pointer-events', 'none')
  const box = await silhouette.boundingBox()
  const { width, height } = page.viewportSize()
  if (height >= width) {
    expect(box.width).toBeCloseTo(width * 0.8, 0)
    expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0)
    expect(box.y + box.height / 2).toBeCloseTo(height / 2, 0)
  } else {
    expect(box.width).toBeCloseTo(width * 0.3, 0)
    expect(box.x).toBeCloseTo(-box.width * 0.1, 0)
    expect(box.y + box.height).toBeCloseTo(height + box.height * 0.1, 0)
  }
  await page.evaluate(async () => {
    const image = new globalThis.Image()
    image.src = './assets/pokemon/4.webp'
    await image.decode()
  })
  await expect(silhouette).toHaveCSS('background-color', 'rgb(0, 184, 148)')
  await capture('day')

  await page.getByRole('button', { name: 'Day / Night' }).click()
  await expect(page.locator('pg-app .app')).toHaveCSS('background-color', 'rgb(45, 52, 54)')
  await capture('night')

  const options = await openPlayerOptions(page)
  await options.getByRole('button', { name: /Activate retro mode/ }).click()
  await options.getByRole('button', { name: 'Save' }).click()
  await expect(options).toBeHidden()
  await expect(key(page, 'b')).toBeEnabled()
  await expect(silhouette).toHaveCSS('background-color', 'rgb(8, 24, 32)')
  await capture('game-boy')

  await key(page, 'z').click()
  await expect(key(page, 'z')).toBeDisabled()

  async function capture(theme) {
    await page.screenshot({ path: testInfo.outputPath(`favorite-${theme}.png`), animations: 'disabled' })
  }
})

test('scales Options labels while keeping their input and toggle hit targets stationary', async ({
  page
}, testInfo) => {
  test.skip(Boolean(testInfo.project.use.hasTouch), 'Hover is a pointer-only interaction')
  await seedPlayer(page, [charmander])
  await openGame(page)
  const options = await openPlayerOptions(page)
  const input = options.getByRole('textbox', { name: 'Your name' })
  const nameLabel = options.getByText('Your name', { exact: true })
  const toggle = options.getByRole('button', { name: /Show your name below the clock/ })
  await input.hover()
  await expect(input).toHaveCSS('transform', 'none')
  await expect(nameLabel).toHaveCSS('transform', 'matrix(1.05, 0, 0, 1.05, 0, 0)')
  await toggle.hover()
  await expect(toggle).toHaveCSS('transform', 'none')
  await expect(toggle.locator('.label')).toHaveCSS('transform', 'matrix(1.05, 0, 0, 1.05, 0, 0)')
  await input.focus()
  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
})

test('opens keyboard menus, keeps Tab inside the layer, and restores trigger focus', async ({ page }) => {
  await seedPlayer(page)
  await page.goto('./')
  await expect(page.locator('pg-notice').getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expectArtwork(page.locator('pg-poke-image img'))

  const menu = page.getByRole('button', { name: 'Main menu' })
  const firstLink = page.getByRole('link', { name: 'Game', exact: true })
  const optionsLink = page.getByRole('link', { name: 'Options', exact: true })
  await menu.press('Enter')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Tab')
  await expect(firstLink).toBeFocused()
  await page.keyboard.press('b')
  await expect(page.getByRole('status')).toHaveText('')
  await page.keyboard.press('Shift+Tab')
  await expect(menu).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(optionsLink).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeFocused()
  await expect(firstLink).toHaveCount(0)
  await expect(key(page, 'b')).toBeEnabled()

  await page.keyboard.press('Space')
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await optionsLink.press('Enter')
  const options = page.locator('pg-options-dialog').getByRole('dialog')
  await expect(options).toBeVisible()
  const name = options.getByRole('textbox', { name: 'Your name' })
  await name.press('b')
  await expect(name).toHaveValue(/^(bAsh|Ashb)$/)
  await page.keyboard.press('Escape')
  await expect(options).toBeHidden()
  await expect(menu).toBeFocused()
  await expect(key(page, 'b')).toBeEnabled()
})

test('closes game options and support with Escape and applies pending options', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  const gameOptions = page.getByRole('button', { name: 'Game options' })
  const support = page.getByRole('button', { name: 'Support and credits' })
  await gameOptions.press('Space')
  await page.keyboard.press('Tab')
  const generation = page.getByRole('button', { name: /Generation 1 · Kanto/ })
  await expect(generation).toBeFocused()
  await page.keyboard.press('Space')
  await expect(generation).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await expect(gameOptions).toHaveAttribute('aria-expanded', 'false')
  await expect(gameOptions).toBeFocused()
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('Nr. 152')

  await support.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'bitheart imprint' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(support).toHaveAttribute('aria-expanded', 'false')
  await expect(support).toBeFocused()
})

test('loads a different Pokémon after changing any game menu image setting', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  const options = page.locator('pg-game-options')
  const trigger = options.getByRole('button', { name: 'Game options' })
  const number = page.locator('pg-tiles .index-hint')
  for (const option of ['revealCaught', 'showPokeImage', 'showPartOfImage', 'showPokemonOnFlee']) {
    const previous = await number.textContent()
    await trigger.click()
    await options.locator(`[data-option="${option}"]`).getByRole('button').click()
    await expect(number).toHaveText(previous)
    await page.keyboard.press('Escape')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(number).not.toHaveText(previous)
    await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeEnabled()
  }

  const previous = await number.textContent()
  await trigger.click()
  const crop = options.locator('[data-option="showPartOfImage"]').getByRole('button')
  await crop.click()
  await crop.click()
  await page.keyboard.press('Escape')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(number).toHaveText(previous)
  expect(await readPlayerEntries(page, 'pokemonMet')).toEqual([])
})

test('closes mobile Pokédex search from the input and restores its opener', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seedPlayer(page, [charmander])
  await openGame(page)
  await page.goto('./#/pokedex')
  const searchTrigger = page.getByRole('button', { name: 'Pokédex search' })
  const search = page.getByRole('searchbox', { name: 'Search' })
  await searchTrigger.press('Enter')
  await expect(searchTrigger).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(search).toBeFocused()
  await page.keyboard.type('charmander')
  await expect(search).toHaveValue('charmander')
  await page.keyboard.press('Escape')
  await expect(searchTrigger).toHaveAttribute('aria-expanded', 'false')
  await expect(searchTrigger).toBeFocused()
  await expect(search).toHaveCount(0)

  await page.goto('./#/')
  await expect(key(page, 'c')).toBeEnabled()
})

test('keeps the main menu above the Pokédex generation list', async ({ page }, testInfo) => {
  await seedPlayer(page, [bulbasaur])
  await page.goto('./#/pokedex')
  await dismissNotice(page)
  const search = page.getByRole('button', { name: 'Pokédex search' })
  if (await search.isVisible()) await search.click()
  const pokedex = page.locator('pg-pokedex-view')
  const kanto = pokedex.getByRole('button', { name: 'Generation 1 · Kanto' })
  await kanto.click()
  await expect(kanto).toHaveAttribute('aria-expanded', 'true')

  await page.getByRole('button', { name: 'Main menu' }).click()
  const menu = page.locator('pg-menu')
  await expect(menu.locator('pg-layer .inner')).toHaveCSS('opacity', '1')
  const { x, y, width, height } = await kanto.boundingBox()
  const point = { x: x + width / 2, y: y + height / 2 }
  await expect
    .poll(() => menu.evaluate((host, { x, y }) => host.getRootNode().elementFromPoint(x, y) === host, point))
    .toBe(true)
  await page.screenshot({ path: testInfo.outputPath('menu-over-pokedex.png'), animations: 'disabled' })
  await menu.getByRole('link', { name: 'Game', exact: true }).click()
  await expect(page.locator('pg-guess-view')).toBeVisible()
})

test('enters and exits fullscreen and tracks external browser exits', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  const options = await openPlayerOptions(page)
  const enter = options.getByRole('button', { name: 'Enter fullscreen' })
  const exit = options.getByRole('button', { name: 'Exit fullscreen' })

  await enter.press('Enter')
  await expect(exit).toBeVisible()
  expect(
    await page.evaluate(() => globalThis.document.fullscreenElement === globalThis.document.documentElement)
  ).toBe(true)
  await exit.click()
  await expect(enter).toBeVisible()

  await enter.click()
  await expect(exit).toBeVisible()
  await page.evaluate(() => globalThis.document.exitFullscreen())
  await expect(enter).toBeVisible()
  expect(await page.evaluate(() => globalThis.document.fullscreenElement === null)).toBe(true)
})

test('shows a disabled fullscreen control when the browser disallows it', async ({ page }, testInfo) => {
  await page.addInitScript(() =>
    Object.defineProperty(globalThis.document, 'fullscreenEnabled', { value: false })
  )
  await seedPlayer(page)
  await openGame(page)
  const options = await openPlayerOptions(page)
  const enter = options.getByRole('button', { name: 'Enter fullscreen' })
  await expect(enter).toBeDisabled()
  await expect(options.getByRole('status')).toHaveText('Fullscreen is unavailable here.')
  await enter.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('fullscreen-unavailable.png'), animations: 'disabled' })
})

test('shows an error when a fullscreen request fails', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  await page.evaluate(() => {
    globalThis.document.documentElement.requestFullscreen = () =>
      Promise.reject(new Error('Fullscreen denied'))
  })
  const options = await openPlayerOptions(page)
  const enter = options.getByRole('button', { name: 'Enter fullscreen' })
  await enter.click()
  await expect(options.getByRole('status')).toHaveText('The browser could not change fullscreen mode.')
  await expect(enter).toBeEnabled()
})

test('overwrites a legacy Pokédex record on recatch and keeps its lifetime stats', async ({ page }) => {
  const now = new Date('2026-02-02T12:34:00Z')
  await page.clock.setFixedTime(now)
  await seedPlayer(page, [
    { ...bulbasaur, isPerfect: true },
    { ...bulbasaur, timeStamp: charmander.timeStamp },
    charmander
  ])
  await openGame(page)
  const options = page.locator('pg-game-options')
  const trigger = options.locator('pg-layer-trigger').getByRole('button')
  await trigger.click()
  await options.locator('[data-option="excludeGuessedPokemon"]').getByRole('button').click()
  await trigger.click()
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('Nr. 001')
  await expect(key(page, 'b')).toBeEnabled()
  for (const letter of 'xbulasr') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Bulbasaur was caught! Well done!')

  await page.goto('./#/player')
  const profile = page.locator('pg-player-view')
  await expect(profile.locator('[data-stat="caught"]')).toHaveText('4')
  await expect(profile.locator('[data-stat="perfect"]')).toHaveText('1')
  await expect(profile.locator('[data-stat="last"]')).toHaveText('Bulbasaur')

  await page.goto('./#/pokedex')
  await page.reload()
  await dismissNotice(page)
  const pokedex = page.locator('pg-pokedex-view')
  await expect(pokedex.locator('.detail .time')).toHaveText('02.02.2026, 12:34')
  await expect(pokedex.locator('.entry[data-id="1"]')).toHaveClass(/\bperfect\b/)
  const saved = await readPlayerEntries(page, 'pg.catches')
  expect(Object.keys(saved.records)).toEqual(['1', '4'])
  expect(saved.records[1]).toEqual({ timeStamp: now.valueOf(), isPerfect: true })
})

test('catches a Pokémon with letter guesses and records the catch', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  await page.getByRole('group', { name: 'Keyboard' }).getByRole('button', { name: /^b$/i }).click()
  for (const letter of 'ulasr') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Bulbasaur was perfectly caught! Wow!')
  await expect(page.locator('pg-poke-image .visual')).toHaveClass(/reveal/)
  await expect(page.locator('pg-poke-image img')).toHaveCSS('filter', 'none')

  await page.goto('./#/player')
  const profile = page.locator('pg-player-view')
  await expect(profile.getByRole('row', { name: /Last caught Pokémon: Bulbasaur/ })).toBeAttached()
  await expect(profile.getByRole('row', { name: /^Pokémon caught: 1$/ })).toBeAttached()
})

test('shimmers only for a newly earned badge and restores earned progress without replay', async ({
  page
}, testInfo) => {
  await pauseClock(page)
  await seedPlayer(
    page,
    Array.from({ length: 6 }, (_, i) => ({ ...bulbasaur, id: i + 1 }))
  )
  await openGame(page)
  const awards = page.locator('pg-badges[awards-only] .badges')
  const collection = page.locator('pg-badges:not([awards-only])')
  const badge = collection.locator('[data-badge-id="0"]')
  await expect(awards).toBeHidden()
  await page.goto('./#/player')
  await expect(page.locator('pg-player-view')).toBeVisible()
  await expect(collection).toHaveCount(0)
  await page.getByRole('button', { name: 'Main menu' }).click()
  await page.getByRole('link', { name: 'Badges', exact: true }).click()
  await expect(page).toHaveURL(/#\/badges$/)
  await expect(collection.getByRole('heading', { name: 'Badges', level: 1 })).toBeVisible()
  await expect(badge.locator('.progress')).toHaveText('2/3')
  await page.goto('./#/')
  await expect(key(page, 's')).toBeEnabled()
  for (const letter of 'squirtle') await page.keyboard.press(letter)
  await expect(awards.locator('[data-badge-id]')).toHaveCount(1)
  await expect(awards.getByText('Kanto starters')).toBeVisible()
  const emblem = awards.locator('.shimmer')
  await expect
    .poll(() => emblem.evaluate((element) => globalThis.getComputedStyle(element, '::after').animationName))
    .toBe('badge-shimmer')
  await page.screenshot({ path: testInfo.outputPath('badge-award.png') })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect
    .poll(() => emblem.evaluate((element) => globalThis.getComputedStyle(element, '::after').animationName))
    .toBe('none')
  await expect(awards.getByText('Kanto starters')).toBeVisible()
  await page.reload()
  await dismissNotice(page)
  await expect(awards).toBeHidden()
  await page.goto('./#/badges')
  await expect(badge.locator('.progress')).toHaveText('Earned')
  await expect(badge.locator('.shimmer')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('badge-collection.png') })
})

test('filters the badge collection by generation and localizes the selected filter', async ({
  page
}, testInfo) => {
  await seedPlayer(
    page,
    [152, 155, 158, 906].map((id) => ({ ...bulbasaur, id }))
  )
  await page.goto('./#/badges')
  await dismissNotice(page)
  const collection = page.locator('pg-badges:not([awards-only])')
  const filter = collection.getByRole('combobox')
  const groups = collection.locator('[data-generation]:visible')
  await expect(filter).toHaveAccessibleName('Generation')
  await expect(filter.locator('option')).toHaveCount(10)
  await expect(filter.locator('option:checked')).toHaveText('All generations')
  await expect(groups).toHaveCount(9)

  await filter.selectOption('2')
  await expect(groups).toHaveCount(1)
  await expect(filter.locator('option:checked')).toHaveText('Generation 2 · Johto')
  await expect(groups).toHaveAttribute('data-generation', '2')
  await expect(groups.getByText('Johto starters')).toBeVisible()
  await expect(groups.getByText('Earned', { exact: true })).toBeVisible()
  await expect(collection.getByText('Paldea starters')).toBeHidden()
  await page.screenshot({ path: testInfo.outputPath('badges-generation-filter.png') })

  await filter.selectOption('9')
  await expect(groups).toHaveAttribute('data-generation', '9')
  await expect(groups.locator('li').filter({ hasText: 'Paldea starters' })).toContainText('1/3')

  const options = await openPlayerOptions(page)
  await options.getByRole('button', { name: 'Italiano' }).click()
  await options.getByRole('button', { name: 'Salva' }).click()
  await expect(filter).toHaveAccessibleName('Generazione')
  await expect(filter).toHaveValue('9')
  await expect(filter.locator('option:checked')).toHaveText('Generazione 9 · Paldea')
  await expect(groups.getByText('Pokémon iniziali di Paldea')).toBeVisible()

  await filter.selectOption('')
  await expect(filter.locator('option:checked')).toHaveText('Tutte le generazioni')
  await expect(groups).toHaveCount(9)
})

test('a cosmetic Rattata artwork pilot keeps its species identity in selection and migrated saves', async ({
  page
}) => {
  const rattata = { ...bulbasaur, id: 19 }
  const now = new Date('2026-02-23T12:34:00Z')
  await page.clock.setFixedTime(now)
  await seedPlayer(page, [
    { ...rattata, isPerfect: true },
    { ...rattata, timeStamp: charmander.timeStamp }
  ])
  await openGame(page)

  // Exercise the alternate-art path with the bundled icon as a fixture for one encounter.
  await page.route(
    '**/assets/pokemon/19.webp',
    (route) =>
      route.fulfill({
        path: 'www/assets/pokemon/icons/19.webp',
        contentType: 'image/webp',
        headers: { 'cache-control': 'no-store' }
      }),
    { times: 1 }
  )
  await page.evaluate(() => (Math.random = () => 18.5 / 151))
  await setRoundOptions(page, { activeGens: [1], excludeGuessedPokemon: false }, 'quick')
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('Nr. 019')
  const artwork = page.locator('pg-poke-image img')
  await expectArtwork(artwork)
  await expect.poll(() => artwork.evaluate((img) => img.naturalWidth)).toBe(56)
  for (const letter of 'xrta') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Rattata was caught! Well done!')
  await page.reload()
  await dismissNotice(page)
  const saved = await readPlayerEntries(page, 'pg.catches')
  expect(saved).toEqual({
    records: { 19: { timeStamp: now.valueOf(), isPerfect: true } },
    total: 3,
    perfect: 1,
    lastCaughtId: 19
  })

  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  await expect(pokedex.locator('.detail .number')).toHaveText('#001')
  const trigger = pokedex.getByRole('button', { name: 'Pokédex search' })
  if (await trigger.isVisible()) await trigger.click()
  await pokedex.getByRole('searchbox').fill('rattata')
  await pokedex.getByRole('button', { name: 'Search', exact: true }).click()
  await pokedex.getByRole('button', { name: /#019 Rattata/ }).click()
  await expect(pokedex.locator('.detail .name')).toHaveText('Rattata')
  await expect.poll(() => pokedex.locator('.pokeimage').evaluate((img) => img.naturalWidth)).toBe(500)
})

test('records a flee and clears the catch streak', async ({ page }) => {
  await seedPlayer(page, [charmander])
  await openGame(page)
  for (const letter of 'cdefgh') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('It fled...')
  await expect(page.locator('pg-poke-image .visual')).toHaveClass(/\bflee\b/)
  await expect(page.locator('pg-poke-image img')).toHaveCSS('opacity', '0')

  await page.goto('./#/player')
  const profile = page.locator('pg-player-view')
  await expect(profile.getByRole('row', { name: /Catching streak: 0/ })).toBeAttached()
  await expect(profile.getByRole('row', { name: /Pokémon seen: 2/ })).toBeAttached()
})

test('filters the Pokédex and opens the caught Pokémon detail', async ({ page }) => {
  await seedPlayer(page, [bulbasaur, charmander])
  await openGame(page)
  await selectCharmander(page)
  const detail = page.locator('pg-pokedex-view .detail')
  await expect(detail.getByText('#004')).toBeVisible()
  await expect(detail.getByText('Fire', { exact: true })).toBeVisible()
  await expect(detail.getByText('Last caught:', { exact: true })).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Species entry' })).toBeVisible()
  await expect(detail.locator('.category')).toHaveText('Lizard Pokémon')
  await expect(detail.locator('.description')).toHaveText(pokedexEntries[4].text.en)
  await expect(detail.locator('.source-game dd')).toHaveText('Pokémon Red')
})

test('uses the game silhouette tint for uncaught Pokédex artwork and thumbnails', async ({ page }) => {
  await seedPlayer(page, [charmander])
  await openGame(page)
  const tint = await page.locator('pg-poke-image .visual').evaluate(getSilhouetteTint)
  expect(tint).toBe('rgb(0, 184, 148)')

  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  await expect(pokedex.locator('.pokeimage')).toHaveCSS('opacity', '0')
  expect(await pokedex.locator('.artwork').evaluate(getSilhouetteTint)).toBe(tint)

  const search = pokedex.getByRole('button', { name: 'Pokédex search' })
  if (await search.isVisible()) await search.click()
  await pokedex.getByRole('button', { name: 'Generation 1 · Kanto' }).click()
  await expect(pokedex.locator('.entry[data-id="1"] .thumb')).toHaveCSS('opacity', '0')
  expect(await pokedex.locator('.entry[data-id="1"] .thumbnail').evaluate(getSilhouetteTint)).toBe(tint)
  await expect(pokedex.locator('.entry[data-id="4"] .thumb')).toHaveCSS('opacity', '1')
  await pokedex.locator('.entry[data-id="4"]').click()
  await expect(pokedex.locator('.pokeimage')).toHaveCSS('opacity', '1')

  function getSilhouetteTint(element) {
    return globalThis.getComputedStyle(element, '::before').backgroundColor
  }
})

test('loads Pokédex descriptions on demand and keeps them in sync with catch status and language', async ({
  page
}) => {
  let requests = 0
  await page.route('**/data/species-descriptions.json', async (route) => {
    requests++
    await route.continue()
  })
  await seedPlayer(page, [bulbasaur])
  await openGame(page)
  expect(requests).toBe(0)
  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  const description = pokedex.locator('.description')
  const source = pokedex.locator('.source-game')
  await expect(description).toHaveText(pokedexEntries[1].text.en)
  await expect(source.locator('dd')).toHaveText('Pokémon Red')

  const options = await openPlayerOptions(page)
  await options.getByRole('button', { name: 'Deutsch' }).click()
  await expect(description).toHaveText(pokedexEntries[1].text.de)
  await expect(description).toHaveAttribute('lang', 'de')
  await expect(source.locator('dd')).toHaveText('Pokémon Rot')
  await options.getByRole('button', { name: 'Français' }).click()
  await expect(description).toHaveText(pokedexEntries[1].text.en)
  await expect(description).toHaveAttribute('lang', 'en')
  await expect(source.locator('dd')).toHaveText('Pokémon Rouge')
  await options.getByRole('button', { name: 'Enregistrer' }).click()
  expect(requests).toBe(1)

  const search = pokedex.locator('.search-bubble').getByRole('button')
  if (await search.isVisible()) await search.click()
  const generation = pokedex.getByRole('button', { name: 'Génération 1 · Kanto' })
  await generation.click()
  await pokedex.locator('.entry[data-id="2"]').click()
  await expect(pokedex.locator('.detail .name')).toHaveText('???')
  await expect(description).toBeHidden()
  await expect(description).toBeEmpty()
  await expect(source).toBeHidden()
})

test('shows caught Pokédex descriptions after an offline reload', async ({ context, page }) => {
  await seedPlayer(page, [bulbasaur])
  await page.goto('./?sw#/pokedex')
  await page.waitForFunction(() => globalThis.navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  await dismissNotice(page)
  await expect(page.locator('pg-pokedex-view .description')).toHaveText(pokedexEntries[1].text.en)
  await expect(page.locator('pg-pokedex-view .source-game dd')).toHaveText('Pokémon Red')
})

test('uses Italian names in rounds, Pokédex search, and species entries', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-02-23T12:34:00Z'))
  await seedPlayer(
    page,
    Array.from({ length: 50 }, (_, i) => ({ ...bulbasaur, gen: 7, id: i + 722 }))
  )
  await openGame(page)
  const gameOptions = page.locator('pg-game-options')
  const gameTrigger = gameOptions.locator('pg-layer-trigger').getByRole('button')
  await gameTrigger.click()
  await expect(gameOptions.getByText('Generation 5 · Unova', { exact: true })).toBeVisible()
  await gameTrigger.click()

  const options = await openPlayerOptions(page)
  await options.getByRole('button', { name: 'Italiano' }).click()
  await expect(options.getByRole('textbox', { name: 'Il tuo nome' })).toBeVisible()
  await options.getByRole('button', { name: 'Salva' }).click()
  await expect(options).toBeHidden()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')

  await gameTrigger.click()
  await expect(gameOptions.getByText('Generazione 5 · Unima', { exact: true })).toBeVisible()
  await gameTrigger.click()
  await setRoundOptions(page, { activeGens: [7] }, 'quick')
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('N. 772')
  const keyboard = page.getByRole('group', { name: 'Tastiera' })
  await expect(keyboard.locator('.row').first()).toHaveText('qwertyuiop')
  await expect(keyboard.getByRole('button', { name: /^t$/i })).toBeEnabled()
  for (const letter of 'tipozer') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Tipo Zero è stato catturato senza errori! Fantastico!')

  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  await expect(pokedex.locator('.detail .name')).toHaveText('???')
  await expect(pokedex.getByRole('heading', { name: 'Scheda della specie' })).toBeHidden()
  await expect(pokedex.locator('.detail .category')).toBeEmpty()
  await expect(pokedex.locator('.detail .description')).toBeEmpty()
  const trigger = pokedex.getByRole('button', { name: 'Ricerca Pokédex' })
  const mobileLayout = await trigger.isVisible()
  if (mobileLayout) await trigger.click()
  await pokedex.getByRole('searchbox', { name: 'Cerca' }).fill('tipo zero')
  await pokedex.getByRole('button', { name: 'Cerca', exact: true }).click()
  await pokedex.getByRole('button', { name: /#772 Tipo Zero/ }).click()
  await expect(pokedex.locator('.detail .name')).toHaveText('Tipo Zero')
  await expect(pokedex.getByRole('heading', { name: 'Scheda della specie' })).toBeVisible()
  await expect(pokedex.locator('.detail .category')).toHaveText('Pokémon Multigene')
  await expect(pokedex.locator('.detail .height')).toHaveText('1,9 m')
  await expect(pokedex.locator('.detail .weight')).toHaveText('120,5 kg')
  await expect(pokedex.locator('.detail .time')).toHaveText('23/02/2026, 12:34')
  const description = pokedex.locator('.detail .description')
  await expect(description).toHaveText(pokedexEntries[772].text.it)
  await expect(description).toHaveAttribute('lang', 'it')
  await expect(pokedex.locator('.source-game dd')).toHaveText('Pokémon Sole')
  expect(await description.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
    await description.evaluate((element) => element.clientWidth)
  )
  if (mobileLayout) await expect(pokedex.locator('.search-layer .inner')).toHaveCSS('opacity', '0')
  await expectArtwork(pokedex.locator('.pokeimage'))
  await page.screenshot({ path: testInfo.outputPath('pokedex-it.png'), animations: 'disabled' })

  await page.reload()
  await expect(page.locator('pg-notice').getByRole('button', { name: 'Chiudi' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'it')
})

test('animates Pokédex accordion opening without shifting the columns', async ({ page }) => {
  await seedPlayer(page, [charmander])
  await openGame(page)
  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  const artwork = pokedex.locator('.pokeimage')
  await expectArtwork(artwork)
  const trigger = pokedex.getByRole('button', { name: 'Pokédex search' })
  const mobileLayout = await trigger.isVisible()
  if (mobileLayout) await trigger.click()

  await pokedex.evaluate((element) => {
    const style = globalThis.document.createElement('style')
    style.textContent = '.list-inner::-webkit-scrollbar { width: 16px; }'
    element.shadowRoot.append(style)
  })
  const list = pokedex.locator('.list-inner')
  const generation = pokedex.locator('pg-collapsible[data-gen="1"]')
  const header = generation.getByRole('button', { name: 'Generation 1 · Kanto' })
  const panel = generation.locator('.content')
  const originalImage = await artwork.boundingBox()
  const originalListWidth = await list.evaluate((element) => element.clientWidth)
  expect(await list.evaluate((element) => element.offsetWidth - element.clientWidth)).toBeGreaterThanOrEqual(
    16
  )

  await panel.evaluate((element) => {
    element.addEventListener('transitionrun', (event) => {
      if (event.propertyName === 'grid-template-rows') element.dataset.animating = 'true'
    })
  })
  await header.click()
  await expect(panel).toHaveAttribute('data-animating', 'true')
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  if (mobileLayout) {
    const entries = generation.locator('.entries')
    expect(
      await entries.evaluate((element) => {
        element.scrollTop = 90
        return element.scrollTop
      })
    ).toBeGreaterThan(0)
  } else {
    await expect(header).toHaveCSS('position', 'sticky')
    const y = (await list.boundingBox()).y
    await list.evaluate((element) => (element.scrollTop = 220))
    expect((await header.boundingBox()).y).toBeCloseTo(y, 0)
  }
  expect(await list.evaluate((element) => element.clientWidth)).toBe(originalListWidth)
  expect(await artwork.boundingBox()).toEqual(originalImage)

  await header.click()
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(() => panel.evaluate((element) => element.offsetHeight)).toBe(0)
  await panel.evaluate((element) => delete element.dataset.animating)
  await pokedex.getByRole('searchbox', { name: 'Search' }).fill('charmander')
  await pokedex.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(panel).toHaveAttribute('data-animating', 'true')
  await expect(generation.getByRole('button', { name: /#004 Charmander/ })).toBeVisible()
  expect(await list.evaluate((element) => element.clientWidth)).toBe(originalListWidth)
  expect(await artwork.boundingBox()).toEqual(originalImage)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(panel).toHaveCSS('transition-property', 'none')
  await pokedex.getByRole('button', { name: 'Clear search' }).click()
  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect(pokedex.getByRole('searchbox', { name: 'Search' })).toBeFocused()
})

test('waits for the current image decode after round changes and navigation', async ({ page }) => {
  await page.addInitScript(() => {
    const prototype = globalThis.HTMLImageElement.prototype
    const decode = prototype.decode
    globalThis.artworkDecodes = []
    prototype.decode = async function () {
      const { promise, resolve } = Promise.withResolvers()
      const request = { resolve, decoded: false }
      globalThis.artworkDecodes.push(request)
      await decode.call(this)
      request.decoded = true
      await promise
    }
  })
  await seedPlayer(page)
  await page.goto('./')
  await dismissNotice(page)
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  const tile = page.locator('pg-tiles .letter').first()
  const loadingCover = page.locator('pg-guess-view .loading-layer')
  await expect.poll(() => loadingCover.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() })
  await expect(skip).toBeDisabled()
  await expect(tile).toBeDisabled()
  await expect(key(page, 'b')).toBeDisabled()
  await page.keyboard.press('b')
  await page.evaluate(async () => {
    const { game } = await import(new URL('./js/game/round.js', globalThis.location.href))
    game.guess('b')
    game.hint(0)
    game.skip()
  })
  await expect(tile).toHaveAttribute('aria-label', '?')
  await expect(page.locator('pg-guess-view .resetting')).toHaveCount(0)

  await waitForDecode(0)
  await setRoundOptions(page, { activeGens: [2] }, 'quick')
  await waitForDecode(1)
  await releaseDecode(0)
  await expect(skip).toBeDisabled()
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('Nr. 152')
  await releaseDecode(1)
  await expect(skip).toBeEnabled()
  await expect(loadingCover).toBeHidden()

  await page.goto('./#/player')
  await expect(page.locator('pg-player-view')).toBeVisible()
  await page.goto('./#/')
  await waitForDecode(2)
  await expect(skip).toBeDisabled()
  await releaseDecode(2)
  await expect(skip).toBeEnabled()

  async function waitForDecode(index) {
    await expect.poll(() => page.evaluate((i) => globalThis.artworkDecodes[i]?.decoded, index)).toBe(true)
  }

  async function releaseDecode(index) {
    await page.evaluate((i) => globalThis.artworkDecodes[i].resolve(), index)
  }
})

test('uses a fallback for failed artwork and plays without waiting in image-off mode', async ({ page }) => {
  const artworkRequested = Promise.withResolvers()
  const releaseArtwork = Promise.withResolvers()
  await page.route('**/assets/pokemon/1.webp', async (route) => {
    artworkRequested.resolve()
    await releaseArtwork.promise
    await route.abort()
  })
  await seedPlayer(page)
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' })
    await dismissNotice(page)
    await artworkRequested.promise
    await expect(key(page, 'b')).toBeDisabled()
    await setRoundOptions(page, { showPokeImage: false })
    await expect(page.locator('pg-poke-image')).toHaveAttribute('concealed', '')
    await key(page, 'b').click()
    await expect(page.locator('pg-tiles .letter').first()).toHaveAttribute('aria-label', 'b')
    await setRoundOptions(page, { showPokeImage: true })
    await expect(key(page, 'u')).toBeDisabled()
  } finally {
    releaseArtwork.resolve()
  }
  await expect(page.getByText('Image unavailable')).toBeVisible()
  await expect(page.locator('pg-poke-image .visual')).toBeHidden()
  await expect(key(page, 'u')).toBeEnabled()
})

test('starts Timer Mode after the reset and decode, pauses off-route, and expires once', async ({ page }) => {
  const artworkRequested = Promise.withResolvers()
  const releaseArtwork = Promise.withResolvers()
  await page.route('**/assets/pokemon/152.webp', async (route) => {
    artworkRequested.resolve()
    await releaseArtwork.promise
    await route.continue()
  })
  await pauseClock(page)
  await seedPlayer(page, [charmander])
  await openGame(page)
  const seconds = page.locator('pg-tiles .seconds')
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  const streak = page.locator('pg-guess-view .streak-count')
  const resetCover = page.locator('pg-guess-view .reset-layer')
  const loadingCover = page.locator('pg-guess-view .loading-layer')

  try {
    await setRoundOptions(page, { activeGens: [2], timerMode: true, showPokemonOnFlee: true }, 'animated')
    await resetCover.evaluate((element) => {
      const curtain = element.getAnimations()[0]
      curtain.pause()
      curtain.currentTime = 1000
    })
    await expect.poll(() => resetCover.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() })
    await page.clock.runFor(1000)
    await artworkRequested.promise
    await page.clock.runFor(8000)
    await expect(seconds).toHaveText('20')
    await expect(skip).toBeDisabled()
    await expect(resetCover).toBeHidden()
    await expect.poll(() => loadingCover.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() })
  } finally {
    releaseArtwork.resolve()
  }
  await expect(skip).toBeEnabled()
  await expect(loadingCover).toBeHidden()
  await expect(seconds).toHaveText('20')
  await page.clock.runFor(3750)
  await expect(seconds).toHaveText('17')
  await page.goto('./#/player')
  await expect(page.locator('pg-player-view')).toBeVisible()
  await page.clock.runFor(30000)
  await page.goto('./#/')
  await expect(skip).toBeEnabled()
  await expect(seconds).toHaveText('17')
  await page.clock.runFor(249)
  await expect(seconds).toHaveText('17')
  await page.clock.runFor(1)
  await expect(seconds).toHaveText('16')
  await expect(streak).toHaveText('1')
  await page.clock.runFor(16000)
  await expect(seconds).toHaveText('00')
  await expect(page.getByRole('status')).toHaveText('Chikorita fled...')
  await expect(streak).toHaveText('0')
  await expect(skip).toBeDisabled()
  await page.clock.runFor(5500)
  await expect(seconds).toHaveText('20')
  await expect(skip).toBeEnabled()
  await expect.poll(() => readPlayerEntries(page, 'pokemonMet')).toEqual([4, 152])
})

test('keeps Skip neutral and stops timed rounds on catch, flee, and mode changes', async ({ page }) => {
  await pauseClock(page)
  await seedPlayer(page, [charmander])
  await openGame(page)
  const seconds = page.locator('pg-tiles .seconds')
  const skip = page.getByRole('button', { name: 'Skip', exact: true })
  const streak = page.locator('pg-guess-view .streak-count')

  await page.goto('./#/gamemodes')
  await page.getByRole('button', { name: /Timer Mode/ }).click()
  await expect(skip).toBeDisabled()
  await page.clock.runFor(1000)
  await expectArtwork(page.locator('pg-poke-image img'))
  await page.clock.runFor(1499)
  await expect(skip).toBeDisabled()
  await expect(seconds).toHaveText('20')
  await page.clock.runFor(1)
  await expect(skip).toBeEnabled()

  await page.clock.runFor(19000)
  await skip.click()
  await expect(streak).toHaveText('1')
  await page.clock.runFor(2500)
  await expect(skip).toBeEnabled()
  await expect(seconds).toHaveText('20')
  await expect.poll(() => readPlayerEntries(page, 'pokemonMet')).toEqual([4])

  await page.clock.runFor(19000)
  for (const letter of 'bulasr') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Bulbasaur was perfectly caught! Wow!')
  await page.clock.runFor(1500)
  await expect(streak).toHaveText('2')
  await expect(seconds).toHaveText('01')

  await setRoundOptions(page, { infiniteGuesses: false }, 'quick')
  await expect(key(page, 'x')).toBeEnabled()
  await page.clock.runFor(19000)
  await page.keyboard.press('x')
  await expect(page.getByRole('status')).toHaveText('Ivysaur fled...')
  await page.clock.runFor(1001)
  await expect(streak).toHaveText('0')
  await expect.poll(() => readPlayerEntries(page, 'pokemonMet')).toEqual([4, 1, 2])

  await page.goto('./#/gamemodes')
  await page.getByRole('button', { name: /Casual/ }).click()
  await expect(skip).toBeDisabled()
  await page.clock.runFor(23000)
  await expect(skip).toBeEnabled()
  await expect(page.locator('pg-tiles .counter-hint')).toBeHidden()
  await expect.poll(() => readPlayerEntries(page, 'pokemonMet')).toEqual([4, 1, 2])
})

test('leaves Timer Mode idle with no available Pokémon', async ({ page }) => {
  await pauseClock(page)
  await seedPlayer(
    page,
    Array.from({ length: 151 }, (_, i) => ({ ...bulbasaur, id: i + 1 }))
  )
  await page.goto('./')
  await dismissNotice(page)
  await setRoundOptions(page, { activeGens: [1], timerMode: true }, 'quick')
  await expect(page.locator('.nopokemon')).toBeVisible()
  await expect(page.locator('pg-tiles .counter-hint')).toBeHidden()
  await page.clock.runFor(45000)
  await expect(page.locator('.nopokemon')).toBeVisible()
  await expect(page.locator('.reset-layer')).toBeHidden()
  await expect.poll(async () => (await readPlayerEntries(page, 'pokemonMet')).length).toBe(151)
})

test('blocks hinted letters and reveals the full image when a cropped Pokémon flees', async ({ page }) => {
  await pauseClock(page)
  await seedPlayer(page)
  await openGame(page)
  await setRoundOptions(page, { showPartOfImage: true, showPokemonOnFlee: true })
  const artwork = page.locator('pg-poke-image .visual')
  const tiles = page.locator('pg-tiles .letter')
  await expect(artwork).toHaveClass(/obscure0/)
  await expect(artwork).toHaveCSS('clip-path', /inset\(50%/)
  await tiles.nth(2).click()
  await expect(key(page, 'l')).toBeDisabled()
  await page.keyboard.press('l')
  await expect(page.getByRole('status')).toHaveText('')
  await tiles.nth(1).click()
  await expect(key(page, 'u')).toBeEnabled()
  await key(page, 'u').click()
  await expect(tiles.nth(7)).toHaveAttribute('aria-label', 'u')

  for (const letter of 'cdefgh') await page.keyboard.press(letter)
  await expect(artwork).toHaveClass(/flee-reveal/)
  await expect(artwork).toHaveCSS('clip-path', 'none')
  await expect(artwork.locator('img')).toHaveCSS('opacity', '1')
  await page.clock.runFor(5500)
  await expect(artwork).toHaveClass(/obscure0/)
  await expect(key(page, 'b')).toBeEnabled()
})

test('updates the Skip translation in place', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  const skip = page.locator('pg-guess-view .skip')
  await expect(skip).toHaveText('Skip')
  await page.locator('pg-menu pg-layer-trigger').getByRole('button').click()
  await page.getByRole('link', { name: 'Options' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Français' }).click()
  await expect(skip).toHaveText('Passer')
})

test('shows original art when enabled for an already caught Pokémon', async ({ page }) => {
  await seedPlayer(page, [bulbasaur])
  await openGame(page)
  await setRoundOptions(page, { excludeGuessedPokemon: false, revealCaught: true }, 'quick')
  await expect(page.locator('pg-tiles .index-hint')).toHaveText('Nr. 001')
  const artwork = page.locator('pg-poke-image img')
  await expectArtwork(artwork)
  await expect(artwork).toHaveCSS('opacity', '1')
  await expect
    .poll(() =>
      artwork.evaluate((img) => globalThis.getComputedStyle(img.parentElement, '::before').maskImage)
    )
    .toBe('none')
})

test('fits the artwork and controls in both orientations and applies theme outlines', async ({
  page
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await seedPlayer(page)
  await openGame(page)
  const artwork = page.locator('pg-poke-image img')
  const hints = page.locator('pg-tiles .hint-hint')
  const tiles = page.locator('pg-tiles .letters')
  const keyboard = page.locator('pg-keyboard .keyboard')
  const { width, height } = page.viewportSize()
  await checkLayout()
  await expectTint('rgb(0, 184, 148)')
  await page.screenshot({ path: testInfo.outputPath('day.png'), animations: 'disabled' })
  await expect(hints).toHaveCSS('text-shadow', /^rgb\(255, 255, 255\)/)
  await expect(key(page, 'b')).toHaveCSS('box-shadow', /^rgb\(255, 255, 255\)/)
  await page.setViewportSize({ width: Math.max(width, height), height: 390 })
  await checkLayout()

  await page.evaluate(async () => {
    const { store } = await import(new URL('./js/core/state.js', globalThis.location.href))
    store.update('settings', { isDay: false })
  })
  await expect(hints).toHaveCSS('text-shadow', /^rgb\(45, 52, 54\)/)
  await expect(key(page, 'b')).toHaveCSS('box-shadow', /^rgb\(45, 52, 54\)/)
  await expectTint('rgb(0, 184, 148)')
  await page.screenshot({ path: testInfo.outputPath('night.png'), animations: 'disabled' })

  await page.evaluate(async () => {
    const { store } = await import(new URL('./js/core/state.js', globalThis.location.href))
    store.update('settings', { gameBoyMode: true })
  })
  await expect(hints).toHaveCSS('text-shadow', /^rgb\(137, 192, 112\)/)
  await expect(key(page, 'b')).toHaveCSS('box-shadow', /^rgb\(137, 192, 112\)/)
  await expectTint('rgb(8, 24, 32)')
  await page.screenshot({ path: testInfo.outputPath('game-boy.png'), animations: 'disabled' })

  async function expectTint(color) {
    await expect(artwork).toHaveCSS('opacity', '0')
    await expect
      .poll(() =>
        artwork.evaluate((img) => {
          const mask = globalThis.getComputedStyle(img.parentElement, '::before')
          return [mask.backgroundColor, mask.maskImage]
        })
      )
      .toEqual([color, expect.stringMatching(/\/assets\/pokemon\/1\.webp/)])
  }

  async function checkLayout() {
    const viewport = page.viewportSize()
    const [image, controls, keys, hint] = await Promise.all(
      [artwork, tiles, keyboard, hints].map((locator) => locator.boundingBox())
    )
    for (const box of [image, controls, keys, hint]) {
      expect(box).not.toBeNull()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
    }
    expect(image.y + image.height <= controls.y || image.x + image.width <= controls.x).toBe(true)
    expect(controls.y + controls.height).toBeLessThanOrEqual(keys.y)
  }
})

test('captures the main screens', { tag: '@screenshots' }, async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await seedPlayer(page, [charmander])
  await openGame(page)
  await capture('guess')

  await page.locator('pg-menu pg-layer-trigger').getByRole('button').click()
  await page.getByRole('link', { name: 'Options' }).click()
  const options = page.getByRole('dialog', { name: 'Hi, Ash!' })
  await expect(options.getByRole('button', { name: 'Save' })).toBeVisible()
  await capture('options')
  await options.getByRole('button', { name: 'Save' }).click()
  await expect(options).toBeHidden()

  await selectCharmander(page)
  await expectArtwork(page.locator('pg-pokedex-view .pokeimage'))
  await capture('pokedex')

  async function capture(screen) {
    await page.screenshot({ path: testInfo.outputPath(`${screen}.png`), animations: 'disabled' })
  }
})

async function seedPlayer(page, catches = []) {
  const caughtIds = catches.map(({ id }) => id)
  await page.addInitScript(
    (data) => {
      const storage = globalThis.localStorage
      if (storage.getItem('userName') !== null) return
      for (const [key, value] of Object.entries(data)) storage.setItem(key, value)
    },
    {
      language: 'en',
      userName: 'Ash',
      pokemonCaught: JSON.stringify(catches),
      pokemonCaughtId: JSON.stringify(caughtIds),
      pokemonMet: JSON.stringify(caughtIds),
      catchingStreak: JSON.stringify(catches.map(() => 1))
    }
  )
}

async function seedFavorite(page, id) {
  await page.addInitScript((favorite) => {
    const storage = globalThis.localStorage
    if (storage.getItem('pg.favoritePokemonId') === null) storage.setItem('pg.favoritePokemonId', favorite)
  }, String(id))
}

async function openPlayerOptions(page) {
  await page.locator('pg-menu pg-layer-trigger').getByRole('button').click()
  await page.locator('pg-menu a.options').click()
  return page.locator('pg-options-dialog').getByRole('dialog')
}

async function openGame(page) {
  await page.goto('./')
  await dismissNotice(page)
  await expectArtwork(page.locator('pg-poke-image img'))
}

async function dismissNotice(page) {
  await page.locator('pg-notice').getByRole('button', { name: 'Close' }).click()
}

function key(page, letter) {
  return page
    .getByRole('group', { name: 'Keyboard' })
    .getByRole('button', { name: new RegExp(`^${letter}$`, 'i') })
}

async function pauseClock(page) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'))
}

async function setRoundOptions(page, options, reset) {
  await page.evaluate(
    async ({ options, reset }) => {
      const base = globalThis.location.href
      const { store } = await import(new URL('./js/core/state.js', base))
      const { game } = await import(new URL('./js/game/round.js', base))
      store.update('options', options)
      if (reset === 'quick') game.quickReset()
      if (reset === 'animated') game.reset(false)
    },
    { options, reset }
  )
}

async function readPlayerEntries(page, key) {
  return page.evaluate((name) => JSON.parse(globalThis.localStorage.getItem(name)), key)
}

async function selectCharmander(page) {
  await page.goto('./#/pokedex')
  const pokedex = page.locator('pg-pokedex-view')
  await expect(pokedex.locator('.detail .number')).toHaveText('#001')
  const searchTrigger = pokedex.locator('.search-bubble').getByRole('button')
  const mobileLayout = await searchTrigger.isVisible()
  if (mobileLayout) await searchTrigger.click()

  await pokedex.getByRole('searchbox').fill('charmander')
  await pokedex.getByRole('button', { name: 'Search', exact: true }).click()
  const result = pokedex.getByRole('button', { name: /#004 Charmander/ })
  await expect(pokedex.locator('.entry[data-id="1"]')).toBeHidden()
  await result.click()
  await expect(pokedex.locator('.detail .name')).toHaveText('Charmander')
  if (mobileLayout) await expect(pokedex.locator('.search-layer .inner')).toHaveCSS('opacity', '0')
}

async function expectArtwork(artwork) {
  await expect(artwork).toBeVisible()
  await expect.poll(() => artwork.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true)
}
