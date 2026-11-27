import { expect, test } from '@playwright/test'

const bulbasaur = { gen: 1, id: 1, isPerfect: false, timeStamp: Date.UTC(2026, 0, 1, 10) }
const charmander = { gen: 1, id: 4, isPerfect: false, timeStamp: Date.UTC(2026, 0, 1, 11) }

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // The default picker uses the first available Pokémon when random returns zero.
    Math.random = () => 0
  })
})

test('sets a name on the first launch and restores it on reload', async ({ page }) => {
  await page.goto('./')
  const options = page.locator('pg-options-dialog').getByRole('dialog')
  await expect(options).toBeVisible()
  await options.getByRole('textbox', { name: 'Dein Name' }).fill('Ash')
  await options.getByRole('button', { name: 'Speichern' }).click()
  await expect(options).toBeHidden()
  await page.locator('pg-notice').getByRole('button', { name: 'Schließen' }).click()
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeVisible()

  await page.reload()
  await expect(page.locator('pg-clock').getByText('Ash', { exact: true })).toBeVisible()
  await expect(options).toBeHidden()
})

test('catches a Pokémon with letter guesses and records the catch', async ({ page }) => {
  await seedPlayer(page)
  await openGame(page)
  await page.getByRole('group', { name: 'Keyboard' }).getByRole('button', { name: /^b$/i }).click()
  for (const letter of 'ulasr') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('Bulbasaur was perfectly caught! Wow!')

  await page.goto('./#/player')
  const profile = page.locator('pg-player-view')
  await expect(profile.getByRole('row', { name: /Last caught Pokémon: Bulbasaur/ })).toBeAttached()
  await expect(profile.getByRole('row', { name: /^Pokémon caught: 1$/ })).toBeAttached()
})

test('records a flee and clears the catch streak', async ({ page }) => {
  await seedPlayer(page, [charmander])
  await openGame(page)
  for (const letter of 'cdefgh') await page.keyboard.press(letter)
  await expect(page.getByRole('status')).toHaveText('It fled...')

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

async function openGame(page) {
  await page.goto('./')
  await page.locator('pg-notice').getByRole('button', { name: 'Close' }).click()
  await expectArtwork(page.locator('pg-poke-image img'))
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
