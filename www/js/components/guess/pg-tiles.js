import { BaseElement, define } from '../../core/base-element.js'
import { css, html } from '../../core/css.js'
import { canPlayRound, store } from '../../core/state.js'
import { play, playCry } from '../../core/audio.js'
import { t } from '../../core/i18n.js'
import { formatNumber } from '../../game/pokedex-data.js'
import { hintsLeft, isIgnored } from '../../game/rules.js'
import { game } from '../../game/round.js'

/**
 * The hidden name as letter tiles (click = hint) plus the info around it:
 * generation, number, types, rarity, hints left, timer and the "Play Cry" button.
 */
class PgTiles extends BaseElement {
  static template = html`
    <div class="name-container">
      <div class="metadata">
        <div class="type-hint"></div>
        <div class="rarity-hint"></div>
        <div class="counter-hint"><span>00</span><span>:</span><span class="seconds"></span></div>
      </div>
      <div class="letters"></div>
      <div class="metadata">
        <div class="index-hint"></div>
        <div class="gen-hint"></div>
        <div class="hint-hint"><span data-i18n="Guess.hints"></span> <span class="number"></span></div>
        <button type="button" class="cry-hint" data-i18n="Guess.playCry"></button>
      </div>
    </div>
  `

  static styles = [
    css`
      :host {
        display: block;
        width: min(100%, 76rem);
        padding-inline: 12px;
      }

      .name-container {
        color: var(--theme-color);
        display: grid;
        gap: 8px;
        text-align: center;
      }

      .metadata,
      .letters {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
      }

      .metadata {
        gap: 4px 16px;
        font-size: clamp(12px, 2vw, 20px);
        text-shadow:
          1px 0 var(--contrast-color),
          -1px 0 var(--contrast-color),
          0 1px var(--contrast-color),
          0 -1px var(--contrast-color);
      }

      .letters {
        gap: clamp(5px, 1.2vw, 15px);
        font-size: clamp(17px, 5vw, 44px);
        line-height: 1.1;

        @media (orientation: landscape) and (max-height: 500px) {
          gap: 5px;
          font-size: clamp(16px, 4dvh, 24px);
        }
      }

      .letter {
        position: relative;
        min-width: 1.1em;
        padding: 0 0.1em 5px;
        border: 0;
        background: none;
        color: inherit;
        text-align: center;
        text-transform: uppercase;
        overflow: hidden;
        transition: transform 0.25s ease;

        &:not(.ignore)::before {
          content: '';
          background-color: var(--theme-color);
          position: absolute;
          inset: auto 0 0;
          height: 100%;
          border-radius: 5px;
        }

        &.reveal::before {
          animation: bounce 1s forwards;
        }

        &:enabled {
          cursor: pointer;

          &::after {
            color: var(--contrast-color);
            content: '?';
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, 100%);
            transition: transform 0.25s ease;
          }

          &:hover,
          &:focus-visible {
            transform: scale(1.1);

            &::after {
              transform: translate(-50%, -50%);
            }
          }
        }
      }

      .hint-hint .number.last {
        animation: danger-fade 0.25s ease-in-out infinite;
      }

      .cry-hint {
        background-color: var(--theme-color);
        color: var(--contrast-color);
        border: none;
        border-radius: 10px;
        padding: 3px 8px;
        font-size: 0.8em;
        cursor: pointer;
      }

      .counter-hint {
        font-variant-numeric: tabular-nums;

        &.short {
          color: #c22e28;
        }
      }

      .type-hint,
      .rarity-hint {
        text-transform: uppercase;

        &:empty {
          display: none;
        }
      }

      .type-hint span:not(:last-child)::after {
        content: '/';
        margin: 0 3px;
      }

      @keyframes bounce {
        0% {
          height: 100%;
        }
        15% {
          height: calc(100% + 10px);
        }
        100% {
          height: 5px;
        }
      }

      @keyframes danger-fade {
        50% {
          opacity: 0.5;
        }
      }
    `
  ]

  #tiles = null

  connected() {
    const letters = this.$('.letters')

    this.listen(letters, 'click', (event) => {
      const tile = event.target.closest('button.letter:enabled')
      if (tile) game.hint(Number(tile.dataset.index))
    })
    this.listen(letters, 'mouseover', (event) => {
      const tile = event.target.closest('button.letter:enabled')
      if (tile && !tile.contains(event.relatedTarget)) play('rollover')
    })
    this.listen(this.$('.cry-hint'), 'click', () => playCry(store.state.round?.pokeId))
    this.listen(this.$('.cry-hint'), 'mouseenter', () => play('rollover'))

    this.watch(
      (s) => [s.round, canPlayRound(s) && s.options.hintsAllowed],
      ([round, canHint]) => this.#renderRound(round, canHint)
    )
    this.watch(
      (s) => ({
        round: s.round,
        language: s.settings.language,
        playable: canPlayRound(s),
        audio: s.settings.audioEnabled,
        hintsAllowed: s.options.hintsAllowed,
        showGenHint: s.options.showGenHint,
        showIndexHint: s.options.showIndexHint,
        showTypeHint: s.options.showTypeHint,
        showPokemonCry: s.options.showPokemonCry,
        timerMode: s.options.timerMode
      }),
      (s) => this.#renderInfo(s)
    )
    this.watch(
      (s) => s.game.counter,
      (counter) => {
        this.$('.seconds').textContent = String(counter).padStart(2, '0')
        this.$('.counter-hint').classList.toggle('short', counter <= 10)
      }
    )
  }

  #renderRound(round, canHint) {
    const letters = this.$('.letters')
    if (!round) {
      letters.replaceChildren()
      this.#tiles = null
      return
    }
    if (round.tiles !== this.#tiles) {
      this.#tiles = round.tiles
      const fragment = document.createDocumentFragment()
      round.tiles.forEach((char, i) => {
        const ignored = isIgnored(char)
        const tile = document.createElement(ignored ? 'span' : 'button')
        tile.className = ignored ? 'letter ignore' : 'letter'
        tile.dataset.index = i
        tile.textContent = char
        if (!ignored) tile.type = 'button'
        fragment.append(tile)
      })
      letters.replaceChildren(fragment)
    }
    const hintsAvailable = canHint && hintsLeft(round) > 0
    round.revealed.forEach((revealed, i) => {
      const tile = letters.children[i]
      tile.classList.toggle('reveal', revealed)
      if (tile.localName === 'button') {
        tile.disabled = !hintsAvailable || revealed
        tile.setAttribute('aria-label', revealed ? tile.textContent : '?')
      }
    })
  }

  #renderInfo(s) {
    const round = s.round
    const left = round ? hintsLeft(round) : 0

    const gen = this.$('.gen-hint')
    gen.hidden = !s.showGenHint || !round
    gen.textContent = round ? `Gen ${round.gen}` : ''

    const index = this.$('.index-hint')
    index.hidden = !s.showIndexHint || !round
    index.textContent = round ? `${t('Guess.indexPrefix')} ${formatNumber(round.pokeId)}` : ''

    const types = this.$('.type-hint')
    types.hidden = !s.showTypeHint || !round
    types.replaceChildren(
      ...(round?.types ?? []).map((type) => {
        const span = document.createElement('span')
        span.textContent = t(`Guess.types.${type}`)
        return span
      })
    )

    const hint = this.$('.hint-hint')
    hint.hidden = !s.hintsAllowed
    const number = this.$('.number')
    number.textContent = String(left)
    number.classList.toggle('last', left === 1)

    this.$('.cry-hint').hidden = !(s.audio && s.showPokemonCry)
    this.$('.cry-hint').disabled = !s.playable
    this.$('.counter-hint').hidden = !s.timerMode

    const rarity = this.$('.rarity-hint')
    rarity.textContent = round?.special ? t(`Guess.${round.special}`) : ''
  }
}

define('pg-tiles', PgTiles)
