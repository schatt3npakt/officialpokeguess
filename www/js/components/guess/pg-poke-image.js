import { BaseElement, define } from '../../core/base-element.js'
import { css, html } from '../../core/css.js'
import { pokemonImage } from '../../core/paths.js'
import { game } from '../../game/round.js'

const outline = (px, color = 'var(--theme-color)') =>
  `drop-shadow(${px}px 0 0 ${color}) drop-shadow(-${px}px 0 0 ${color}) drop-shadow(0 ${px}px 0 ${color}) drop-shadow(0 -${px}px 0 ${color})`

/** The Pokémon silhouette, reveal animations, and artwork fallback. */
class PgPokeImage extends BaseElement {
  static template = html`
    <div class="visual" hidden><img alt="" decoding="async" /></div>
    <p class="fallback" data-i18n="Guess.artworkUnavailable" hidden></p>
  `

  static styles = [
    css`
      :host {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
      }

      :host([concealed]) {
        visibility: hidden;
      }

      .visual {
        position: relative;
        width: 100%;
        height: 100%;
        transition: clip-path 0.25s ease-out;
        mix-blend-mode: var(--img-blend);
      }

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        filter: brightness(0) ${outline(1)};

        @media (min-width: 720px) {
          filter: brightness(0) ${outline(2)};
        }
      }

      .fallback {
        color: var(--theme-color);
        margin: 0;
        text-align: center;
      }

      .obscure0 {
        clip-path: inset(50% -10px -10px -10px);
      }
      .obscure1 {
        clip-path: inset(-10px -10px 50% -10px);
      }
      .obscure2 {
        clip-path: inset(-10px 50% -10px -10px);
      }
      .obscure3 {
        clip-path: inset(-10px -10px -10px 50%);
      }

      .night.mythical:not(.show, .reveal, .flee, .flee-reveal) {
        --glow: palegoldenrod;
      }

      .night.legendary:not(.show, .reveal, .flee, .flee-reveal) {
        --glow: silver;
      }

      .night:is(.mythical, .legendary):not(.show, .reveal, .flee, .flee-reveal) {
        animation: glow 5s infinite ease-in-out;
      }

      .show img {
        filter: ${outline(2)};
      }

      .reveal {
        animation:
          reveal-bounce 2s ease forwards,
          minify-pokemon 0.5s ease 3.75s forwards;
        clip-path: inset(-10px -10px -10px -10px);
      }

      .reveal:not(.show) img {
        animation: reveal-brightness 2s ease forwards;
      }

      .flee,
      .flee-reveal {
        animation: pokemon-flee 2s ease forwards;
      }

      .flee-reveal {
        transition: none;
      }

      .flee-reveal:not(.show) img {
        filter: none;
      }

      @supports (mask-image: none) {
        .visual::before {
          position: absolute;
          inset: 0;
          content: '';
          background: var(--theme-color);
          mask: var(--round-artwork) center / contain no-repeat;
        }

        .visual:not(.show, .reveal, .flee-reveal) img {
          opacity: 0;
        }

        .visual:is(.show, .flee-reveal)::before {
          display: none;
        }

        .reveal:not(.show) img {
          filter: none;
          animation: reveal-color 2s ease both;
        }

        .reveal:not(.show)::before {
          animation: reveal-color 2s ease reverse both;
        }
      }

      @keyframes reveal-bounce {
        0%,
        100% {
          transform: scale(1);
        }
        15% {
          transform: scale(0.9);
        }
        85% {
          transform: scale(1.1);
        }
      }

      @keyframes reveal-brightness {
        0%,
        15% {
          filter: brightness(0);
        }
        85%,
        100% {
          filter: brightness(1);
        }
      }

      @keyframes reveal-color {
        0%,
        15% {
          opacity: 0;
        }
        85%,
        100% {
          opacity: 1;
        }
      }

      @keyframes minify-pokemon {
        0% {
          transform: scale(1);
        }
        50% {
          transform: scale(1.1);
        }
        90% {
          opacity: 1;
          transform: scale(0.2);
        }
        100% {
          opacity: 0;
          transform: scale(0.2);
        }
      }

      @keyframes pokemon-flee {
        0% {
          transform: scale(1);
        }
        50% {
          opacity: 1;
          transform: translateX(-20%) scale(0.9);
        }
        100% {
          opacity: 0;
          transform: translateX(100%) scale(1);
        }
      }

      @keyframes glow {
        0%,
        100% {
          filter: drop-shadow(0 0 2px var(--glow));
        }
        50% {
          filter: drop-shadow(0 0 10px var(--glow));
        }
      }
    `
  ]

  #request = 0

  connected() {
    const visual = this.$('.visual')
    const img = this.$('img')
    const fallback = this.$('.fallback')
    const signal = this.signal

    this.watch(
      (s) => s.round?.pokeId,
      async (id) => {
        const request = ++this.#request
        visual.hidden = true
        visual.style.removeProperty('--round-artwork')
        fallback.hidden = true
        if (!id) {
          img.removeAttribute('src')
          return
        }

        const source = pokemonImage(id)
        img.src = source
        let decoded = true
        try {
          await img.decode()
        } catch {
          decoded = false
        }
        if (signal.aborted || request !== this.#request) return
        if (decoded) visual.style.setProperty('--round-artwork', `url("${source}")`)
        visual.hidden = !decoded
        fallback.hidden = decoded
        game.imageReady(id)
      }
    )

    this.watch(
      ({ round, options, settings }) => ({
        phase: round?.phase,
        special: round?.special,
        alreadyCaught: round?.alreadyCaught,
        imagePart: round?.imagePart,
        showPokeImage: options.showPokeImage,
        showPartOfImage: options.showPartOfImage,
        revealCaught: options.revealCaught,
        isDay: settings.isDay
      }),
      (s) => {
        const c = visual.classList
        const revealed = s.phase === 'won' || s.phase === 'fled-reveal'
        this.toggleAttribute('concealed', !s.showPokeImage && !revealed)
        for (let i = 0; i < 4; i++)
          c.toggle(`obscure${i}`, s.showPartOfImage && s.imagePart === i && !revealed)
        c.toggle('legendary', s.special === 'legendary')
        c.toggle('mythical', s.special === 'mythical')
        c.toggle('night', !s.isDay)
        c.toggle('show', Boolean(s.alreadyCaught && s.revealCaught))
        c.toggle('reveal', s.phase === 'won')
        c.toggle('flee', s.phase === 'fled')
        c.toggle('flee-reveal', s.phase === 'fled-reveal')
      }
    )
  }
}

define('pg-poke-image', PgPokeImage)
