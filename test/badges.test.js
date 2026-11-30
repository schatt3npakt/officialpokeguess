import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { badgeProgress, newlyEarnedBadges } from '../www/js/game/badges.js'
import { importLegacyCatches } from '../www/js/game/player.js'

const www = new URL('../www/', import.meta.url)
const catalog = JSON.parse(readFileSync(new URL('data/badges.json', www), 'utf8'))
const i18n = JSON.parse(readFileSync(new URL('data/i18n.json', www), 'utf8'))

test('every configured badge has artwork and a translated name', () => {
  for (const badge of badgeProgress({}, catalog)) {
    assert.ok(existsSync(new URL(`assets/${badge.image}`, www)))
    assert.ok(existsSync(new URL(`assets/${badge.hiddenImage}`, www)))
    assert.ok(badge.pokemon.length > 0)
    for (const lang of ['en', 'de', 'fr', 'it']) assert.ok(i18n.Badges.names[badge.id][lang])
  }
})

test('badge progress derives from distinct catches, including migrated saves', () => {
  const { records } = importLegacyCatches([{ id: 1 }, { id: 1 }, { id: 4 }], [])
  assert.equal(badgeProgress(records, catalog)[0].caught, 2)
  assert.equal(badgeProgress(records, catalog)[0].earned, false)
  const after = { ...records, 7: {} }
  assert.deepEqual(
    newlyEarnedBadges(records, after, catalog).map(({ id }) => id),
    [0]
  )
  assert.deepEqual(newlyEarnedBadges(after, { ...after, 7: { timeStamp: 200 } }, catalog), [])
})
