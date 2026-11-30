/**
 * Round controller: the only place that combines rules, state, sounds and timing.
 * Components call its methods; they never mutate game state themselves.
 */
import { canPlayRound, store, TIMER_SECONDS } from '../core/state.js'
import { play, playCry } from '../core/audio.js'
import { getName, getTypes, specialOf } from './pokedex-data.js'
import {
  applyGuess,
  applyHint,
  createRound,
  finishRound,
  isLost,
  isWon,
  pickPokemon,
  randomInt
} from './rules.js'
import { recordCatch, recordFlee } from './player.js'
import { newlyEarnedBadges } from './badges.js'

class RoundController {
  #timers = new Set()
  #countdown = null
  #deadline = null
  #remaining = TIMER_SECONDS * 1000
  #view = null
  #feedbackSeq = 0

  get #options() {
    return store.state.options
  }

  #later(fn, ms) {
    const id = setTimeout(() => {
      this.#timers.delete(id)
      fn()
    }, ms)
    this.#timers.add(id)
  }

  #feedback(kind, extra = {}) {
    store.update('game', { feedback: { kind, ...extra, seq: ++this.#feedbackSeq } })
  }

  #newRound(avoidCurrent = false) {
    const { options, player, settings, round, game } = store.state
    const pick = pickPokemon({
      activeGens: options.activeGens,
      excludeCaught: options.excludeGuessedPokemon,
      caughtIds: Object.keys(player.catches.records).map(Number),
      avoidId: avoidCurrent ? round?.pokeId : undefined
    })
    const next = pick
      ? createRound(
          {
            id: pick.id,
            name: getName(pick.id, settings.language),
            types: getTypes(pick.id),
            special: specialOf(pick.id),
            alreadyCaught: pick.alreadyCaught
          },
          options
        )
      : null

    this.#remaining = TIMER_SECONDS * 1000
    store.update('game', {
      counter: TIMER_SECONDS,
      noPokemon: !pick,
      celebrate: false,
      badgeAwards: [],
      feedback: null,
      imageReadyId: next?.pokeId === round?.pokeId ? game.imageReadyId : null
    })
    store.update('round', () => next)
  }

  attach() {
    this.#view = new AbortController()
    if (!store.state.round && !store.state.game.noPokemon && !store.state.game.resetting) this.#newRound()
    const { signal } = this.#view
    store.subscribe((s) => s.options.timerMode && canPlayRound(s), this.#syncCountdown, { signal })
    document.addEventListener('visibilitychange', this.#syncCountdown, { signal })
  }

  detach() {
    this.#view.abort()
    this.#view = null
    this.#pauseCountdown()
    // The next guess view decodes its own image before play resumes.
    store.update('game', { imageReadyId: null, badgeAwards: [] })
  }

  imageReady(id) {
    if (this.#view && store.state.round?.pokeId === id) store.update('game', { imageReadyId: id })
  }

  guess(key) {
    const round = this.#inputRound()
    if (!round) return

    const { round: next, result } = applyGuess(round, key, this.#options)
    if (result === 'ignored') return
    if (result === 'duplicate') {
      play('guessWrong')
      this.#feedback('duplicate')
      return
    }

    store.update('round', () => next)
    if (result === 'hit') {
      play('guess')
      this.#feedback('right', { n: randomInt(0, 2) })
    } else {
      play('guessWrong')
      this.#feedback('wrong', { n: randomInt(0, 2) })
    }
    this.#settle(next)
  }

  hint(index) {
    const round = this.#inputRound()
    if (!round) return
    const next = applyHint(round, index, this.#options)
    if (!next) return
    play('guess')
    store.update('round', () => next)
    this.#settle(next)
  }

  skip() {
    if (!this.#inputRound()) return
    // Skip selects another Pokémon without recording an encounter.
    play('flee')
    this.reset(false)
  }

  #inputRound() {
    if (!this.#view || document.hidden || !canPlayRound(store.state)) return null
    if (this.#deadline !== null && performance.now() >= this.#deadline) {
      this.#tick()
      return null
    }
    return store.state.round
  }

  #settle(round) {
    if (isWon(round)) this.#win(round)
    else if (isLost(round)) this.#flee(round)
  }

  #win(round) {
    const done = finishRound(round)
    store.update('round', () => done)
    this.#feedback(done.wrong === 0 ? 'perfect' : 'win', { id: done.pokeId })
    const previous = store.state.player
    const player = recordCatch(previous, {
      id: done.pokeId,
      special: done.special,
      perfect: done.wrong === 0
    })
    store.update('player', () => player)
    store.update('game', { badgeAwards: newlyEarnedBadges(previous.catches.records, player.catches.records) })
    this.#later(() => playCry(done.pokeId), 500)
    this.#later(() => {
      play('reset')
      store.update('game', { celebrate: true })
      this.reset()
    }, 4200)
  }

  #flee(round) {
    const done = finishRound(round, this.#options)
    store.update('round', () => done)
    if (done.phase === 'fled') {
      this.#feedback('fail')
      this.#later(() => playCry(done.pokeId), 500)
    } else {
      this.#feedback('failReveal', { id: done.pokeId })
    }
    store.update('player', (p) => recordFlee(p, { id: done.pokeId }))
    this.#later(() => {
      play('reset')
      this.reset()
    }, 1000)
  }

  /** Animated reset to a new Pokémon. The optional delay leaves the settled round visible. */
  reset(initialDelay = true) {
    this.#clearTransitions()

    const run = () => {
      play('maximize')
      store.update('game', { resetting: true })
      this.#later(() => {
        this.#newRound()
        this.#later(() => play('minimize'), 500)
        this.#later(() => store.update('game', { resetting: false }), 1500)
      }, 1000)
    }

    if (initialDelay) this.#later(run, 2000)
    else run()
  }

  /** Immediate reset without animation, e.g. after changing generations in the options. */
  quickReset({ avoidCurrent = false } = {}) {
    this.#clearTransitions()
    store.update('game', { resetting: true })
    this.#newRound(avoidCurrent)
    store.update('game', { resetting: false })
  }

  #clearTransitions() {
    for (const id of this.#timers) clearTimeout(id)
    this.#timers.clear()
  }

  #syncCountdown = () => {
    if (document.hidden || !this.#options.timerMode || !canPlayRound(store.state)) {
      this.#pauseCountdown()
    } else if (this.#deadline === null) {
      this.#deadline = performance.now() + this.#remaining
      this.#tick()
    }
  }

  #tick = () => {
    const remaining = Math.max(0, this.#deadline - performance.now())
    const counter = Math.ceil(remaining / 1000)
    store.update('game', { counter })
    if (counter === 0) this.#flee(store.state.round)
    else this.#countdown = setTimeout(this.#tick, Math.ceil(remaining - (counter - 1) * 1000))
  }

  #pauseCountdown() {
    if (this.#deadline === null) return
    this.#remaining = Math.max(0, this.#deadline - performance.now())
    clearTimeout(this.#countdown)
    this.#countdown = null
    this.#deadline = null
  }
}

export const game = new RoundController()
