/**
 * localStorage adapter.
 *
 * Loads legacy player data and saves current Pokédex records with their lifetime catch totals.
 * Functions take a Storage-like object so they can run against fake storage in tests.
 */
import { emptyCatches, importLegacyCatches } from '../game/player.js'

export const SCHEMA_KEY = 'pg.schema'
export const SCHEMA_VERSION = 2
const CATCHES_KEY = 'pg.catches'
const LEGACY_CATCH_KEYS = ['pokemonCaught', 'pokemonCaughtId']

export const PLAYER_KEYS = Object.freeze([
  'badgeProgress',
  'catchingStreak',
  'legendaryPokemonCaught',
  'mythicalPokemonCaught',
  'pokemonMet'
])

/** settings field -> { key, read(raw), write(value) } */
const bool = (fallback) => ({
  read: (raw) => (raw === null ? fallback : raw === 'true'),
  write: (v) => String(Boolean(v))
})
const string = (fallback) => ({
  read: (raw) => (raw === null || raw === '' ? fallback : raw),
  write: (v) => String(v)
})

export const SETTINGS_FIELDS = Object.freeze({
  language: { key: 'language', ...string('de') },
  themeColor: { key: 'themeColor', ...string('#00b894') },
  favoritePokemonId: {
    key: 'pg.favoritePokemonId',
    read: (raw) => {
      const id = Number(raw)
      return Number.isSafeInteger(id) && id > 0 ? id : null
    },
    write: (id) => String(id ?? '')
  },
  userName: { key: 'userName', read: (raw) => raw ?? '', write: (v) => String(v) },
  showNameBelowClock: { key: 'showUserNameBelowClock', ...bool(true) },
  gameBoyMode: { key: 'gameBoyModeIsActive', ...bool(false) },
  isDay: { key: 'dayTime', ...bool(false) },
  audioEnabled: { key: 'pg.audio', ...bool(false) },
  // Missing identifies an untracked profile; false means setup finished and the guide is pending.
  tutorialComplete: {
    key: 'pg.tutorialComplete',
    read: (raw) => (raw === null ? null : raw === 'true'),
    write: (value) => String(value)
  }
})

function safeGet(storage, key) {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value)
    return true
  } catch {
    // storage full or disabled (private mode) - the game still works for this session
    return false
  }
}

function parseJson(raw) {
  if (raw === null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function loadArray(storage, key) {
  const value = parseJson(safeGet(storage, key))
  return Array.isArray(value) ? value : []
}

function loadCatches(storage) {
  const catches = parseJson(safeGet(storage, CATCHES_KEY))
  if (
    catches?.records &&
    !Array.isArray(catches.records) &&
    typeof catches.records === 'object' &&
    Number.isSafeInteger(catches.total) &&
    Number.isSafeInteger(catches.perfect) &&
    catches.perfect >= 0 &&
    catches.perfect <= catches.total &&
    (catches.lastCaughtId === null || Number.isSafeInteger(catches.lastCaughtId))
  ) {
    return catches
  }
  return importLegacyCatches(...LEGACY_CATCH_KEYS.map((key) => loadArray(storage, key)))
}

function saveCatches(storage, catches) {
  return safeSet(storage, CATCHES_KEY, JSON.stringify(catches))
}

/**
 * @param {Storage} storage
 * @param {{prefersDark?: boolean}} env
 */
export function loadSettings(storage, { prefersDark = false } = {}) {
  const settings = {}
  for (const [field, def] of Object.entries(SETTINGS_FIELDS)) {
    settings[field] = def.read(safeGet(storage, def.key))
  }
  // Previous behaviour: light-mode systems always start in day mode, dark-mode systems
  // restore the last chosen day/night state.
  if (!prefersDark) settings.isDay = true
  return settings
}

export function saveSetting(storage, field, value) {
  const def = SETTINGS_FIELDS[field]
  if (!def) throw new Error(`Unknown setting: ${field}`)
  safeSet(storage, def.key, def.write(value))
}

export function hasUserName(storage) {
  return Boolean(safeGet(storage, SETTINGS_FIELDS.userName.key))
}

export function emptyPlayer() {
  return { ...Object.fromEntries(PLAYER_KEYS.map((k) => [k, []])), catches: emptyCatches() }
}

export function loadPlayer(storage) {
  return {
    ...Object.fromEntries(PLAYER_KEYS.map((k) => [k, loadArray(storage, k)])),
    catches: loadCatches(storage)
  }
}

/** Writes only the player keys whose references changed. */
export function savePlayer(storage, player, prev = {}) {
  if (player.catches !== prev.catches) {
    const saved = saveCatches(storage, player.catches)
    // A confirmed reset clears the legacy backup once the empty catch data has been written.
    if (saved && player.catches.total === 0) {
      for (const key of LEGACY_CATCH_KEYS) {
        if (safeGet(storage, key) !== null) safeSet(storage, key, '[]')
      }
    }
  }
  for (const key of PLAYER_KEYS) {
    if (player[key] !== prev[key]) safeSet(storage, key, JSON.stringify(player[key] ?? []))
  }
}

/** Run once at boot. Future storage format changes go here, keyed by version. */
export function migrate(storage) {
  const current = Number(safeGet(storage, SCHEMA_KEY)) || 0
  if (current >= SCHEMA_VERSION) return current
  if (!saveCatches(storage, loadCatches(storage))) return current
  safeSet(storage, SCHEMA_KEY, String(SCHEMA_VERSION))
  return SCHEMA_VERSION
}
