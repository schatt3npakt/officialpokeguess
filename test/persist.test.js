import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PLAYER_KEYS,
  SCHEMA_KEY,
  SCHEMA_VERSION,
  emptyPlayer,
  hasUserName,
  loadPlayer,
  loadSettings,
  migrate,
  savePlayer,
  saveSetting
} from '../www/js/core/persist.js'

class FakeStorage {
  constructor(data = {}) {
    this.data = { ...data }
  }
  getItem(k) {
    return k in this.data ? this.data[k] : null
  }
  setItem(k, v) {
    this.data[k] = String(v)
  }
}

/** What the previous Vue version leaves in localStorage. */
const legacy = () =>
  new FakeStorage({
    themeColor: '#6c5ce7',
    userName: 'Ash',
    language: 'en',
    gameBoyModeIsActive: 'false',
    showUserNameBelowClock: 'false',
    dayTime: 'false',
    isAutoDayTime: 'false',
    pokemonCaught: JSON.stringify([{ gen: 1, id: 25, isPerfect: true, timeStamp: 1650000000000 }]),
    pokemonCaughtId: '[25]',
    pokemonMet: '[25,4]',
    catchingStreak: '[1]',
    legendaryPokemonCaught: '[]',
    mythicalPokemonCaught: '[]',
    badgeProgress: '[]'
  })

test('reads legacy settings', () => {
  const s = loadSettings(legacy(), { prefersDark: true })
  assert.deepEqual(s, {
    language: 'en',
    themeColor: '#6c5ce7',
    favoritePokemonId: null,
    userName: 'Ash',
    showNameBelowClock: false,
    gameBoyMode: false,
    isDay: false,
    audioEnabled: false,
    tutorialComplete: null
  })
})

test('light-mode systems start in day mode', () => {
  assert.equal(loadSettings(legacy(), { prefersDark: false }).isDay, true)
})

test('defaults for a new player', () => {
  const storage = new FakeStorage()
  const s = loadSettings(storage, { prefersDark: true })
  assert.equal(s.language, 'de')
  assert.equal(s.themeColor, '#00b894')
  assert.equal(s.favoritePokemonId, null)
  assert.equal(s.showNameBelowClock, true)
  assert.equal(s.isDay, false)
  assert.equal(s.tutorialComplete, null)
  assert.equal(hasUserName(storage), false)
  assert.deepEqual(loadPlayer(storage), emptyPlayer())
})

test('settings are written in the legacy formats', () => {
  const storage = new FakeStorage()
  saveSetting(storage, 'showNameBelowClock', false)
  saveSetting(storage, 'gameBoyMode', true)
  saveSetting(storage, 'isDay', true)
  saveSetting(storage, 'themeColor', '#0984e3')
  assert.equal(storage.data.showUserNameBelowClock, 'false')
  assert.equal(storage.data.gameBoyModeIsActive, 'true')
  assert.equal(storage.data.dayTime, 'true')
  assert.equal(storage.data.themeColor, '#0984e3')
  assert.throws(() => saveSetting(storage, 'nope', 1))
})

test('stores the favorite Pokémon as an ID and accepts a cleared preference', () => {
  const storage = new FakeStorage()
  saveSetting(storage, 'favoritePokemonId', 25)
  assert.equal(loadSettings(storage).favoritePokemonId, 25)
  saveSetting(storage, 'favoritePokemonId', null)
  assert.equal(loadSettings(storage).favoritePokemonId, null)
  storage.setItem('pg.favoritePokemonId', '-2')
  assert.equal(loadSettings(storage).favoritePokemonId, null)
})

test('player data round-trips and only changed keys are written', () => {
  const storage = legacy()
  const player = loadPlayer(storage)
  assert.deepEqual(Object.keys(player.catches.records), ['25'])
  assert.equal(player.catches.records[25].isPerfect, true)

  const next = { ...player, pokemonMet: [...player.pokemonMet, 7] }
  const writes = []
  const spy = {
    getItem: (k) => storage.getItem(k),
    setItem: (k, v) => {
      writes.push(k)
      storage.setItem(k, v)
    }
  }
  savePlayer(spy, next, player)
  assert.deepEqual(writes, ['pokemonMet'])
  assert.deepEqual(loadPlayer(storage).pokemonMet, [25, 4, 7])
})

test('corrupt player entries fall back to empty arrays', () => {
  const storage = new FakeStorage({ pokemonMet: '{oops', catchingStreak: '"x"' })
  const player = loadPlayer(storage)
  assert.deepEqual(player.pokemonMet, [])
  assert.deepEqual(player.catchingStreak, [])
  assert.deepEqual(Object.keys(player).sort(), [...PLAYER_KEYS, 'catches'].sort())
})

test('migrates duplicate catches and keeps lifetime totals and historical perfection', () => {
  const storage = legacy()
  storage.setItem(SCHEMA_KEY, '1')
  storage.setItem('pokemonCaughtId', '[25,25,4]')
  storage.setItem(
    'pokemonCaught',
    JSON.stringify([
      { id: 25, isPerfect: false, timeStamp: 20 },
      { id: 25, isPerfect: true, timeStamp: 10 }
    ])
  )
  assert.equal(migrate(storage), SCHEMA_VERSION)
  assert.equal(storage.data[SCHEMA_KEY], String(SCHEMA_VERSION))
  assert.deepEqual(loadPlayer(storage).catches, {
    total: 2,
    perfect: 1,
    lastCaughtId: 25,
    records: {
      25: { timeStamp: 20, isPerfect: true },
      4: { timeStamp: null, isPerfect: false }
    }
  })
  assert.equal(JSON.parse(storage.data.pokemonCaught).length, 2)
  assert.equal(storage.data.pokemonCaughtId, '[25,25,4]')
  const saved = { ...storage.data }
  assert.equal(migrate(storage), SCHEMA_VERSION)
  assert.deepEqual(storage.data, saved)
  assert.equal(storage.data.pokemonMet, '[25,4]')
})

test('reset clears current catch data and the legacy backup', () => {
  const storage = legacy()
  migrate(storage)
  savePlayer(storage, emptyPlayer(), loadPlayer(storage))
  assert.deepEqual(loadPlayer(storage), emptyPlayer())
  assert.equal(storage.data.pokemonCaught, '[]')
  assert.equal(storage.data.pokemonCaughtId, '[]')
  assert.equal(storage.data.userName, 'Ash')
})

test('keeps the legacy save readable if migration cannot write the new catch data', () => {
  const storage = legacy()
  const snapshot = { ...storage.data }
  const blocked = {
    getItem: (key) => storage.getItem(key),
    setItem(key, value) {
      if (key === 'pg.catches') throw new Error('full')
      storage.setItem(key, value)
    }
  }
  assert.equal(migrate(blocked), 0)
  assert.deepEqual(storage.data, snapshot)
  assert.equal(loadPlayer(blocked).catches.total, 1)
})

test('keeps separate tutorial states for unseen, started, and completed', () => {
  const storage = legacy()
  assert.equal(loadSettings(storage).tutorialComplete, null)
  saveSetting(storage, 'tutorialComplete', false)
  assert.equal(loadSettings(storage).tutorialComplete, false)
  saveSetting(storage, 'tutorialComplete', true)
  assert.equal(loadSettings(storage).tutorialComplete, true)
})

test('storage failures do not throw', () => {
  const broken = {
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('full')
    }
  }
  assert.doesNotThrow(() => loadSettings(broken))
  assert.doesNotThrow(() => saveSetting(broken, 'language', 'en'))
  assert.deepEqual(loadPlayer(broken), emptyPlayer())
})
