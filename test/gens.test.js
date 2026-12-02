import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { GENS, genOf, idsOfGen } from '../www/js/game/gens.js'
import { charMatches, isIgnored } from '../www/js/game/rules.js'
import { LANGUAGES } from '../www/js/core/i18n.js'

const www = new URL('../www/', import.meta.url)
const json = (file) => JSON.parse(readFileSync(new URL(`data/${file}`, www), 'utf8'))
const pokemon = json('pokemon.json')
const species = json('species.json')
const { games, entries } = json('species-descriptions.json')
const i18n = json('i18n.json')

test('generations are contiguous and cover exactly the Pokémon data', () => {
  assert.equal(GENS[0].start, 1)
  for (let i = 1; i < GENS.length; i++) assert.equal(GENS[i].start, GENS[i - 1].end + 1)
  const ids = Object.keys(pokemon)
    .map(Number)
    .sort((a, b) => a - b)
  assert.equal(ids.length, GENS.at(-1).end)
  assert.equal(ids.at(-1), GENS.at(-1).end)
})

test('genOf / idsOfGen', () => {
  assert.equal(genOf(151), 1)
  assert.equal(genOf(494), 5)
  assert.equal(genOf(906), 9)
  assert.equal(genOf(9999), 0)
  assert.equal(idsOfGen(1).length, 151)
  assert.deepEqual(idsOfGen(9).slice(0, 2), [906, 907])
})

test('every Pokémon has playable names, translated types, a species entry, and artwork', () => {
  assert.deepEqual(Object.keys(species), Object.keys(pokemon))
  const keys = [...'abcdefghijklmnopqrstuvwxyz']
  for (const [id, p] of Object.entries(pokemon)) {
    for (const lang of LANGUAGES) {
      assert.ok(p.name[lang], `${id} ${lang}`)
      for (const char of p.name[lang].toLowerCase()) {
        assert.ok(isIgnored(char) || keys.some((key) => charMatches(char, key)), `${id} ${lang}: ${char}`)
      }
      assert.ok(species[id].category[lang], `${id} category ${lang}`)
      for (const type of p.types) assert.ok(i18n.Guess.types[type]?.[lang], `${id} type ${type} ${lang}`)
    }
    assert.ok(Number.isFinite(species[id].height) && species[id].height > 0, `${id} height`)
    assert.ok(Number.isFinite(species[id].weight) && species[id].weight > 0, `${id} weight`)
    const img = ['webp', 'png'].some((ext) => existsSync(new URL(`assets/pokemon/${id}.${ext}`, www)))
    assert.ok(img, `artwork for ${id}`)
  }
})

test('every species has a first-game entry and localized game attribution', () => {
  assert.deepEqual(Object.keys(entries), Object.keys(pokemon))
  for (const [id, { game, text }] of Object.entries(entries)) {
    assert.ok(text.en?.trim(), `${id} English fallback`)
    assert.ok(text.de?.trim(), `${id} German description`)
    assert.notEqual(text.de, text.en, `${id} German description repeats the English text`)
    for (const lang of LANGUAGES) assert.ok(games[game]?.[lang]?.trim(), `${game} title in ${lang}`)
    for (const [lang, value] of Object.entries(text)) {
      assert.ok(LANGUAGES.includes(lang) && value.trim(), `${id} ${lang}`)
    }
  }
  for (const [id, game] of [
    [1, 'red'],
    [152, 'gold'],
    [650, 'x'],
    [803, 'ultra-sun'],
    [808, 'lets-go-pikachu'],
    [899, 'legends-arceus'],
    [906, 'scarlet']
  ]) {
    assert.equal(entries[id].game, game)
  }
  assert.equal(entries[1].text.fr, undefined)
  assert.ok(entries[772].text.it)
})

test('Italian strings cover the UI and every generation has a localized title', () => {
  function checkTranslations(dictionary, path = []) {
    if ('en' in dictionary) {
      assert.ok(dictionary.it, path.join('.'))
      return
    }
    for (const [key, value] of Object.entries(dictionary)) checkTranslations(value, [...path, key])
  }
  checkTranslations(i18n)
  for (const { id } of GENS) {
    for (const lang of LANGUAGES) assert.ok(i18n.Generations[id]?.[lang], `generation ${id} ${lang}`)
  }
})

test('game modes only use known generations', () => {
  const ids = new Set(GENS.map((g) => g.id))
  for (const mode of json('gameModes.json')) {
    assert.ok(i18n.GameModes[mode.title], mode.title)
    for (const gen of mode.gameOptions.activeGens) assert.ok(ids.has(gen))
  }
})
