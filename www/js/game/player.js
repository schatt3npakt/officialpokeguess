/** Current Pokédex records and lifetime totals for catches. */
export function emptyCatches() {
  return { records: {}, total: 0, perfect: 0, lastCaughtId: null }
}

export function importLegacyCatches(history, ids) {
  const catches = emptyCatches()
  for (const id of ids) {
    if (Number.isSafeInteger(id) && id > 0) catches.records[id] = { timeStamp: null, isPerfect: false }
  }
  for (const entry of history) {
    if (!Number.isSafeInteger(entry?.id) || entry.id <= 0) continue
    const { id, isPerfect, timeStamp } = entry
    const earlier = catches.records[id]
    const timestamp = Number.isFinite(timeStamp) ? timeStamp : null
    catches.records[id] = {
      timeStamp: earlier?.timeStamp == null ? timestamp : Math.max(earlier.timeStamp, timestamp ?? -Infinity),
      isPerfect: Boolean(earlier?.isPerfect || isPerfect)
    }
    catches.total++
    catches.perfect += Number(Boolean(isPerfect))
    catches.lastCaughtId = id
  }
  return catches
}

export function recordCatch(player, { id, special, perfect, now = Date.now() }) {
  const { records, total, perfect: perfectTotal } = player.catches
  const next = {
    ...player,
    catches: {
      records: {
        ...records,
        [id]: { timeStamp: now, isPerfect: Boolean(records[id]?.isPerfect || perfect) }
      },
      total: total + 1,
      perfect: perfectTotal + Number(Boolean(perfect)),
      lastCaughtId: id
    },
    catchingStreak: [...player.catchingStreak, 1],
    pokemonMet: [...player.pokemonMet, id]
  }
  if (special === 'legendary') next.legendaryPokemonCaught = [...player.legendaryPokemonCaught, 1]
  if (special === 'mythical') next.mythicalPokemonCaught = [...player.mythicalPokemonCaught, 1]
  return next
}

export function recordFlee(player, { id }) {
  return {
    ...player,
    catchingStreak: [],
    pokemonMet: [...player.pokemonMet, id]
  }
}

export function stats(player) {
  return {
    lastCaughtId: player.catches.lastCaughtId,
    seen: player.pokemonMet.length,
    caught: player.catches.total,
    perfect: player.catches.perfect,
    legendary: player.legendaryPokemonCaught.length,
    mythical: player.mythicalPokemonCaught.length,
    streak: player.catchingStreak.length
  }
}
