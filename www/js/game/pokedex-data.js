import { dataUrl } from '../core/paths.js'

/** Highest Pokédex number that has a cry file in assets/pokemon/sounds/. */
export const MAX_CRY_ID = 889

let pokemon = {}
let legendary = {}
let mythical = {}
let species = {}
let descriptionsPromise

async function load(file) {
  const response = await fetch(dataUrl(file))
  if (!response.ok) throw new Error(`Failed to load ${file}: ${response.status}`)
  return response.json()
}

/** Loads the static Pokémon data once (cached by the service worker afterwards). */
export async function loadPokedex() {
  ;[pokemon, legendary, mythical, species] = await Promise.all([
    load('pokemon.json'),
    load('legendary.json'),
    load('mythical.json'),
    load('species.json')
  ])
}

export function loadSpeciesDescriptions() {
  descriptionsPromise ??= load('species-descriptions.json').catch(() => {
    descriptionsPromise = undefined
    return {}
  })
  return descriptionsPromise
}

export const getName = (id, lang) => pokemon[id]?.name[lang] ?? pokemon[id]?.name.en ?? ''
export const getTypes = (id) => pokemon[id]?.types ?? []
export const getSpecies = (id) => species[id]
export const hasCry = (id) => id >= 1 && id <= MAX_CRY_ID

export function specialOf(id) {
  if (legendary[id]) return 'legendary'
  if (mythical[id]) return 'mythical'
  return false
}

export const formatNumber = (id) => String(id).padStart(3, '0')

const italianDate = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})

/** Local catch date and time, with the existing dot-separated format for en/de/fr. */
export function formatDate(timestamp, lang) {
  const d = new Date(timestamp)
  if (lang === 'it' && Number.isFinite(d.getTime())) return italianDate.format(d)
  const pad = (n) => String(n).padStart(2, '0')
  const date =
    lang === 'de'
      ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`
      : `${pad(d.getMonth() + 1)}.${pad(d.getDate())}.${d.getFullYear()}`
  return `${date}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
