import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { badgeProgress, newlyEarnedBadges } from '../www/js/game/badges.js'
import { GENS, genOf } from '../www/js/game/gens.js'
import { importLegacyCatches } from '../www/js/game/player.js'

const www = new URL('../www/', import.meta.url)
const catalog = JSON.parse(readFileSync(new URL('data/badges.json', www), 'utf8'))
const i18n = JSON.parse(readFileSync(new URL('data/i18n.json', www), 'utf8'))

test('every generation has badges with unique IDs, artwork, and translated names', () => {
  assert.deepEqual(
    catalog.map(({ generation }) => generation),
    GENS.map(({ id }) => id)
  )
  assert.ok(catalog.every(({ badges }) => badges.length > 0))
  const badgeIds = new Set()
  for (const badge of badgeProgress({}, catalog)) {
    assert.equal(badgeIds.has(badge.id), false, `duplicate badge ID ${badge.id}`)
    badgeIds.add(badge.id)
    assert.ok(existsSync(new URL(`assets/${badge.image}`, www)))
    assert.ok(existsSync(new URL(`assets/${badge.hiddenImage}`, www)))
    assert.ok(badge.pokemon.length > 0)
    assert.equal(new Set(badge.pokemon).size, badge.pokemon.length)
    for (const id of badge.pokemon)
      assert.equal(genOf(id), badge.generation, `species ${id} in badge ${badge.id}`)
    for (const lang of ['en', 'de', 'fr', 'it']) assert.ok(i18n.Badges.names[badge.id][lang])
  }
})

test('completing a later-generation collection awards its badge once', () => {
  const before = { 1007: { timeStamp: 100 } }
  const after = { ...before, 1008: { timeStamp: 200 } }
  const awards = newlyEarnedBadges(before, after, catalog)
  assert.equal(awards.length, 1)
  assert.equal(awards[0].generation, 9)
  assert.deepEqual(awards[0].pokemon, [1007, 1008])
  assert.deepEqual(newlyEarnedBadges(after, { ...after, 1008: { timeStamp: 300 } }, catalog), [])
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
