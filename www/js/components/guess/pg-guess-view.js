import { BaseElement, define } from '../../core/base-element.js'
import { css, html } from '../../core/css.js'
import { play } from '../../core/audio.js'
import { canPlayRound, isArtworkLoading, store } from '../../core/state.js'
import { asset } from '../../core/paths.js'
import { t } from '../../core/i18n.js'
import { getName } from '../../game/pokedex-data.js'
import { game } from '../../game/round.js'
import { icons } from '../icons.js'
import './pg-poke-image.js'
import './pg-lives.js'
import './pg-tiles.js'
import './pg-keyboard.js'
import './pg-game-options.js'
import './pg-support.js'

/** The guessing game screen. */
class PgGuessView extends BaseElement {
  static template = html`
    <div class="wrapper">
      <div class="nopokemon" hidden>
        <p data-i18n="Guess.noPokemon"></p>
        <p data-i18n="Guess.checkGameOptions"></p>
      </div>

      <div class="content">
        <div class="skip-controls">
          <button type="button" class="skip" data-i18n="Guess.skip" disabled></button>
          <div class="streak">
            <span data-i18n="PlayerData.pokemonStreak"></span>
            <span class="streak-count"></span>
          </div>
        </div>

        <div class="artwork">
          <pg-poke-image></pg-poke-image>
          <div class="pokeball-overlay" aria-hidden="true">
            <span class="top">${icons.ballTop}</span>
            <span class="bottom">${icons.ballBottom}</span>
          </div>
        </div>

        <pg-lives></pg-lives>
        <pg-tiles></pg-tiles>
        <pg-keyboard></pg-keyboard>

        <div class="feedback" role="status" aria-live="polite"></div>
      </div>

      <div class="loading-layer" aria-hidden="true"></div>
      <div class="reset-layer" aria-hidden="true"></div>
    </div>

    <pg-game-options></pg-game-options>
    <pg-support></pg-support>
  `

  static styles = [
    css`
      :host {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
      }

      .wrapper {
        flex: 1;
        min-height: 0;
        overflow: hidden auto;
      }

      .content {
        min-height: 100%;
        display: grid;
        grid-template: 'artwork' 1fr 'tiles' auto 'keyboard' auto / minmax(0, 1fr);
        justify-items: center;
        gap: clamp(8px, 2dvh, 20px);
        padding: clamp(10px, 5dvh, 60px) 0 4px;

        @media (orientation: landscape) and (max-height: 500px) {
          grid-template: 'artwork tiles' auto 'artwork keyboard' auto / minmax(0, 1fr) minmax(0, 3fr);
          align-content: center;
          padding-inline: 12px;
        }
      }

      .artwork {
        grid-area: artwork;
        position: relative;
        width: min(100%, clamp(100px, 24dvh, 230px));
        aspect-ratio: 1;
        align-self: start;

        @media (orientation: landscape) and (max-height: 500px) {
          width: min(100%, 42dvh);
          align-self: center;
        }
      }

      pg-tiles {
        grid-area: tiles;
      }

      pg-keyboard {
        grid-area: keyboard;
      }

      .nopokemon {
        max-width: 480px;
        margin: auto;
        padding: 20px;
        color: var(--theme-color);
        text-align: center;
        font-size: 24px;
      }

      .skip-controls {
        position: fixed;
        top: 55px;
        left: 15px;
        z-index: 1;
        max-width: 40vw;
        color: var(--theme-color);
        font-size: 11px;

        @media (min-width: 720px) {
          top: 75px;
          font-size: 14px;
        }
      }

      .skip {
        border: none;
        background-color: var(--theme-color);
        color: var(--contrast-color);
        padding: 5px 8px;
        border-radius: 50px;
        cursor: pointer;
        transition: transform 0.25s ease-out;

        &:not(:disabled):hover {
          transform: scale(1.05);
        }

        &:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
      }

      .streak {
        margin-top: 4px;
      }

      .loading-layer,
      .reset-layer {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 2;
        place-items: center;
        overflow: hidden;

        &::after {
          content: '';
        }
      }

      .loading .loading-layer {
        display: grid;
        background-color: var(--contrast-color);

        &::after {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          border: 6px solid var(--theme-color);
          border-inline-color: transparent;
          animation: dual-ring 1.2s linear infinite;
        }
      }

      .resetting .reset-layer {
        animation: fade-left 2s ease-in-out forwards;
        display: grid;
        background-color: var(--theme-color);

        &::after {
          animation: pokefade 2s ease-in-out infinite;
          background-color: var(--contrast-color);
          mask: var(--loader) center / 100% 100% no-repeat;
          height: 100px;
          width: 100px;
        }
      }

      .pokeball-overlay {
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;

        .top,
        .bottom {
          opacity: 0;
          position: absolute;
          top: 0;
          left: 50%;
          width: 100%;
          transition:
            transform 0.25s ease 0.25s,
            opacity 0.25s ease;
        }

        .bottom {
          transform: translateX(-50%) translateY(10%);
        }

        .top {
          transform: translateX(-50%) translateY(-10%);
        }

        &.revealed {
          .top,
          .bottom {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }

        svg {
          display: block;
          width: 100%;
          height: auto;
          fill: var(--theme-color);
        }
      }

      .feedback {
        position: fixed;
        bottom: 15px;
        font-size: 15px;
        left: 50%;
        color: var(--theme-color);
        z-index: 2;
        transform: translateX(-50%) translateY(100px);
        text-align: center;
        padding: 10px 0;
        width: 100vw;
        pointer-events: none;

        &.show {
          animation: fade-in-from-bottom 2.5s ease-in-out forwards;
        }

        @media (min-width: 720px) {
          font-size: 22px;
        }
      }

      @keyframes dual-ring {
        to {
          transform: rotate(360deg);
        }
      }

      @keyframes fade-in-from-bottom {
        0%,
        100% {
          transform: translateX(-50%) translateY(100px);
        }
        15%,
        85% {
          transform: translateX(-50%) translateY(0);
        }
      }

      @keyframes pokefade {
        0% {
          transform: translateX(100vw);
        }
        15%,
        85% {
          transform: translateX(0);
        }
        100% {
          transform: translateX(-100vw) rotate(360deg);
        }
      }

      @keyframes fade-left {
        0% {
          transform: translateX(-100vw);
        }
        15%,
        85% {
          transform: translateX(0);
        }
        100% {
          transform: translateX(100vw);
        }
      }
    `
  ]

  connected() {
    const wrapper = this.$('.wrapper')
    wrapper.style.setProperty('--loader', `url("${asset('img/icons/pokeloader-white.svg')}")`)

    const skip = this.$('.skip')
    this.listen(skip, 'click', () => game.skip())
    this.listen(skip, 'mouseenter', () => play('rollover'))

    this.watch(canPlayRound, (ready) => (skip.disabled = !ready))
    this.watch(isArtworkLoading, (loading) => wrapper.classList.toggle('loading', loading))
    this.watch(
      (s) => s.player.catchingStreak.length,
      (streak) => (this.$('.streak-count').textContent = String(streak))
    )

    this.watch(
      (s) => s.game.noPokemon,
      (none) => {
        this.$('.nopokemon').hidden = !none
        this.$('.content').hidden = none
      }
    )
    this.watch(
      (s) => s.game.resetting,
      (on) => wrapper.classList.toggle('resetting', on)
    )
    this.watch(
      (s) => s.game.celebrate,
      (on) => this.$('.pokeball-overlay').classList.toggle('revealed', on)
    )
    this.watch(
      (s) => [s.game.feedback, s.settings.language],
      ([feedback], prev) => {
        const el = this.$('.feedback')
        el.textContent = feedbackText(feedback)
        // Restart the slide-in animation for every new message (not on language change).
        if (feedback && feedback !== prev?.[0]) {
          el.classList.remove('show')
          void el.offsetWidth
          el.classList.add('show')
        } else if (!feedback) {
          el.classList.remove('show')
        }
      }
    )

    game.attach()
  }

  disconnected() {
    game.detach()
  }
}

function feedbackText(feedback) {
  if (!feedback) return ''
  const base = 'Guess.feedbackOptions'
  switch (feedback.kind) {
    case 'right':
    case 'wrong':
      return t(`${base}.${feedback.kind}.${feedback.n}`)
    case 'win':
    case 'perfect':
    case 'failReveal':
      return getName(feedback.id, store.state.settings.language) + t(`${base}.${feedback.kind}`)
    default:
      return t(`${base}.${feedback.kind}`)
  }
}

define('pg-guess-view', PgGuessView)
