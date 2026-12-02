import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'
import { store } from '../core/state.js'
import { pokemonImage } from '../core/paths.js'
import { routeFor } from '../core/router.js'
import './pg-notice.js'
import './pg-update-hint.js'
import './pg-options-dialog.js'
import './pg-tutorial.js'
import './pg-clock.js'
import './pg-menu.js'
import './pg-toggle.js'
import './pg-badges.js'

/** Application shell: global overlays, clock, router outlet, menu and day/night toggle. */
class PgApp extends BaseElement {
  static template = html`
    <div class="app">
      <div class="favorite-silhouette" aria-hidden="true" hidden></div>
      <pg-notice></pg-notice>
      <pg-update-hint hidden></pg-update-hint>
      <pg-options-dialog></pg-options-dialog>
      <pg-tutorial></pg-tutorial>
      <pg-clock></pg-clock>
      <pg-badges awards-only></pg-badges>
      <main class="outlet"></main>
      <pg-menu></pg-menu>
      <pg-toggle class="daytime" type="daytime"></pg-toggle>
    </div>
  `

  static styles = [
    css`
      :host {
        display: block;
      }

      .app {
        background-color: var(--contrast-color);
        display: flex;
        flex-direction: column;
        padding: 0 0 50px 0;
        height: 100vh;
        height: 100dvh;
        width: 100vw;
        transition: background-color 0.25s ease;
        box-shadow: var(--gb-shadow);
        overflow: hidden;
        position: relative;
        isolation: isolate;
      }

      .favorite-silhouette {
        display: none;

        @supports (mask-image: none) {
          display: block;
          position: absolute;
          z-index: -1;
          bottom: 0;
          left: 0;
          width: 30vw;
          aspect-ratio: 1;
          transform: translate(-10%, 10%);
          background-color: var(--theme-color);
          mask-mode: alpha;
          mask-repeat: no-repeat;
          mask-size: contain;
          mask-position: center;
          opacity: 0.25;
          pointer-events: none;

          @media (orientation: portrait) {
            top: 50%;
            bottom: auto;
            left: 50%;
            width: 80vw;
            transform: translate(-50%, -50%);
          }
        }
      }

      .outlet {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }

      .outlet > * {
        flex: 1;
        min-height: 0;
      }

      .daytime {
        position: fixed;
        top: 15px;
        left: 15px;
      }
    `
  ]

  #routeToken = 0

  connected() {
    const daytime = this.$('.daytime')
    const silhouette = this.$('.favorite-silhouette')
    this.watch(
      (s) => s.settings.favoritePokemonId,
      (id) => {
        silhouette.hidden = id === null
        if (id === null) silhouette.style.removeProperty('mask-image')
        else silhouette.style.maskImage = `url("${pokemonImage(id)}")`
      }
    )
    this.listen(daytime, 'click', () => {
      store.update('settings', (s) => ({ ...s, isDay: !s.isDay }))
    })
    this.watch(
      (s) => s.settings.isDay,
      (isDay) => {
        daytime.on = isDay
      }
    )
    this.watch(
      (s) => s.ui.route,
      (route) => this.#show(route)
    )
  }

  async #show(path) {
    const token = ++this.#routeToken
    const route = routeFor(path)
    await route.load()
    if (token !== this.#routeToken) return // a newer navigation won
    const outlet = this.$('.outlet')
    if (outlet.firstElementChild?.localName === route.tag) return
    outlet.replaceChildren(document.createElement(route.tag))
  }
}

define('pg-app', PgApp)
