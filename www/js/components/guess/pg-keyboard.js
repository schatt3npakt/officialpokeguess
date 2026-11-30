import { BaseElement, define } from '../../core/base-element.js'
import { css, html } from '../../core/css.js'
import { canPlayRound, store } from '../../core/state.js'
import { play } from '../../core/audio.js'
import { game } from '../../game/round.js'
import { allMatchesRevealed, letterIndexes } from '../../game/rules.js'

export const KEYBOARDS = Object.freeze({
  alphabetical: ['abcdefghij', 'klmnopqrs', 'tuvwxyz'],
  qwertz: ['qwertzuiop', 'asdfghjkl', 'yxcvbnm'],
  qwerty: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
})

export const layoutFor = (alphabetical, language) =>
  alphabetical ? 'alphabetical' : language === 'en' || language === 'it' ? 'qwerty' : 'qwertz'

/** On-screen keyboard; also handles the physical keyboard while the guess view is shown. */
class PgKeyboard extends BaseElement {
  static template = html`<div class="keyboard" role="group" data-i18n-aria-label="Guess.keyboard"></div>`

  static styles = [
    css`
      :host {
        display: block;
        width: 100%;
      }

      .row {
        display: flex;
        justify-content: center;
        flex-flow: row wrap;
        gap: 10px;
        margin-bottom: 10px;

        @media (orientation: landscape) and (max-height: 500px) {
          gap: 8px;
        }
      }

      .key {
        text-transform: uppercase;
        cursor: pointer;
        text-align: center;
        background: var(--theme-color);
        border-radius: 5px;
        font-size: 10px;
        color: var(--contrast-color);
        border: none;
        box-shadow: 0 0 0 1px var(--contrast-color);
        padding: 0;
        width: 22px;
        height: 28px;
        transition:
          opacity 0.25s ease,
          transform 0.25s ease;
        transform: scale(1);

        @media (min-width: 450px) {
          font-size: 16px;
          width: 30px;
          height: 30px;
        }

        @media (min-width: 720px) {
          font-size: 20px;
          width: 40px;
          height: 40px;
        }

        @media (orientation: landscape) and (max-height: 500px) {
          height: 26px;
          width: 26px;
          font-size: 14px;
        }

        &:not(:disabled):hover {
          transform: scale(1.1);
        }

        &:focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 2px;
        }

        &:disabled {
          cursor: not-allowed;
          transform: scale(0.9);
          opacity: 0.5;
        }

        &.false {
          filter: grayscale(1);
        }
      }
    `
  ]

  #keys = new Map()

  connected() {
    const keyboard = this.$('.keyboard')
    this.listen(keyboard, 'click', (event) => {
      const key = event.target.closest('.key')
      if (key && !key.disabled) game.guess(key.dataset.key)
    })
    this.listen(keyboard, 'mouseover', (event) => {
      const key = event.target.closest('.key')
      if (key && !key.contains(event.relatedTarget)) play('rollover')
    })
    this.listen(document, 'keydown', (event) => this.#onKeydown(event))

    this.watch(
      (s) => layoutFor(s.options.useAlphabeticalKeyboard, s.settings.language),
      (layout) => {
        this.#build(layout)
        this.#update()
      }
    )
    this.watch(
      (s) => [s.round, canPlayRound(s)],
      () => this.#update()
    )
  }

  #build(layout) {
    this.#keys.clear()
    const rows = KEYBOARDS[layout].map((letters) => {
      const row = document.createElement('div')
      row.className = 'row'
      for (const letter of letters) {
        const key = document.createElement('button')
        key.type = 'button'
        key.className = 'key'
        key.dataset.key = letter
        key.textContent = letter
        this.#keys.set(letter, key)
        row.append(key)
      }
      return row
    })
    this.$('.keyboard').replaceChildren(...rows)
  }

  #update() {
    const round = store.state.round
    const playing = canPlayRound(store.state)
    for (const [letter, key] of this.#keys) {
      const hits = round ? letterIndexes(round.tiles, letter) : []
      const guessed = round?.guessed.includes(letter) ?? false
      key.disabled = !playing || guessed || allMatchesRevealed(round, hits)
      key.classList.toggle('false', guessed && hits.length === 0)
    }
  }

  #onKeydown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    if (event.defaultPrevented || event.isComposing) return
    const target = event.composedPath()[0]
    if (
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable)
    )
      return
    const letter = event.key?.toLowerCase()
    const key = this.#keys.get(letter)
    if (!key || key.disabled) return
    event.preventDefault()
    game.guess(letter)
  }
}

define('pg-keyboard', PgKeyboard)
