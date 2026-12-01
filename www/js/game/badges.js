import { dataUrl } from '../core/paths.js'

let collections = []

export async function loadBadges() {
  const response = await fetch(dataUrl('badges.json'))
  if (!response.ok) throw new Error(`Failed to load badges.json: ${response.status}`)
  collections = await response.json()
}

export function badgeProgress(records, catalog = collections) {
  return catalog.flatMap(({ generation, hiddenImage, badges }) =>
    badges.map((badge) => {
      const caught = badge.pokemon.filter((id) => records[id]).length
      return { ...badge, generation, hiddenImage, caught, earned: caught === badge.pokemon.length }
    })
  )
}

export function newlyEarnedBadges(before, after, catalog = collections) {
  return badgeProgress(after, catalog).filter(
    ({ earned, pokemon }) => earned && pokemon.some((id) => !before[id])
  )
}
