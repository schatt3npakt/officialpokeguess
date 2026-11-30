import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'

export const LAYER_TRANSITION_MS = 800
const openLayers = new Set()

function tabStops(root, stops = []) {
  const children =
    root instanceof HTMLSlotElement
      ? root.assignedElements({ flatten: true })
      : (root.shadowRoot ?? root).children
  for (const child of children) {
    if (child.hidden || child.inert) continue
    if (
      child instanceof HTMLElement &&
      child.tabIndex >= 0 &&
      !child.matches(':disabled') &&
      child.getClientRects().length > 0 &&
      getComputedStyle(child).visibility === 'visible'
    ) {
      stops.push(child)
    }
    tabStops(child, stops)
  }
  return stops
}

/**
 * Full-screen panel with the sliding colour curtain.
 * Set the `open` property; closing plays the reverse curtain for LAYER_TRANSITION_MS.
 * Set `trigger` for a keyboard-dismissable panel that restores focus to its opener.
 * Attributes: direction (rtl|ltr|ttb|btt), mobile-only (always visible inline on desktop).
 */
class PgLayer extends BaseElement {
  static template = html`
    <div class="layer" part="layer">
      <div class="inner" part="inner" tabindex="-1"><slot></slot></div>
      <div class="overlay"></div>
    </div>
  `

  static styles = [
    css`
      :host {
        display: contents;
      }

      .inner {
        position: fixed;
        inset: 0;
        height: 100vh;
        width: 100vw;
        background-color: var(--contrast-color);
        z-index: var(--layer-z, 2);
        overflow: auto;
        padding: var(--layer-padding, 40px 20px);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0s linear 0.25s;
        box-shadow: var(--gb-shadow);
      }

      .open .inner {
        opacity: 1;
        pointer-events: auto;
      }

      .closing .inner {
        opacity: 0;
        pointer-events: none;
      }

      .overlay {
        background-color: var(--theme-color);
        position: fixed;
        inset: 0;
        transform: translateY(-100vh);
        z-index: var(--layer-overlay-z, 6);
        pointer-events: none;
      }

      .open.rtl .overlay,
      .closing.ltr .overlay {
        animation: slide-rtl 0.75s ease;
      }
      .open.ltr .overlay,
      .closing.rtl .overlay {
        animation: slide-ltr 0.75s ease;
      }
      .open.ttb .overlay,
      .closing.btt .overlay {
        animation: slide-ttb 0.75s ease;
      }
      .open.btt .overlay,
      .closing.ttb .overlay {
        animation: slide-btt 0.75s ease;
      }

      :host([mobile-only]) .inner {
        box-shadow: none;
      }

      @media (min-width: 720px) {
        :host([mobile-only]) .inner {
          position: relative;
          inset: auto;
          opacity: 1;
          height: auto;
          width: auto;
          padding: 0;
          pointer-events: auto;
          z-index: auto;
          overflow: visible;
          background: none;
        }

        :host([mobile-only]) .overlay {
          display: none;
        }
      }

      @keyframes slide-rtl {
        0%,
        15% {
          transform: translateX(100vw);
        }
        85%,
        100% {
          transform: translateX(-100vw);
        }
      }

      @keyframes slide-ltr {
        0%,
        15% {
          transform: translateX(-100vw);
        }
        85%,
        100% {
          transform: translateX(100vw);
        }
      }

      @keyframes slide-ttb {
        0%,
        15% {
          transform: translateY(-100vh);
        }
        85%,
        100% {
          transform: translateY(100vh);
        }
      }

      @keyframes slide-btt {
        0%,
        15% {
          transform: translateY(100vh);
        }
        85%,
        100% {
          transform: translateY(-100vh);
        }
      }
    `
  ]

  #open = false
  #closeTimer = null
  #desktop = null

  connected() {
    this.$('.layer').classList.add(this.getAttribute('direction') || 'rtl')
    if (this.hasAttribute('mobile-only')) {
      this.#desktop = matchMedia('(min-width: 720px)')
      this.listen(this.#desktop, 'change', () => {
        if (this.#desktop.matches && this.#open) this.trigger?.click()
        this.#syncInert()
      })
    }
    this.#syncInert()
    this.listen(document, 'keydown', (event) => this.#onKeydown(event), { capture: true })
    if (this.#open && this.trigger) openLayers.add(this)
  }

  disconnected() {
    clearTimeout(this.#closeTimer)
    openLayers.delete(this)
  }

  get open() {
    return this.#open
  }

  set open(value) {
    value = Boolean(value)
    if (value === this.#open) return
    this.#open = value
    const layer = this.$('.layer')
    clearTimeout(this.#closeTimer)
    layer.classList.toggle('open', value)
    layer.classList.toggle('closing', !value)
    this.#syncInert()
    if (this.trigger) {
      if (value) {
        openLayers.add(this)
        this.$('.inner').focus({ preventScroll: true })
      } else {
        openLayers.delete(this)
        if (!this.#desktop?.matches) this.trigger.focus({ preventScroll: true })
        else if (!this.matches(':focus-within')) this.$('.inner').focus({ preventScroll: true })
      }
    }
    if (!value) {
      this.#closeTimer = setTimeout(() => layer.classList.remove('closing'), LAYER_TRANSITION_MS)
    }
  }

  #syncInert() {
    this.inert = !this.#open && !this.#desktop?.matches
    if (this.inert) this.setAttribute('aria-hidden', 'true')
    else this.removeAttribute('aria-hidden')
  }

  #onKeydown(event) {
    if (event.key !== 'Escape' && event.key !== 'Tab') return
    if (event.defaultPrevented || event.isComposing || [...openLayers].at(-1) !== this) return
    const path = event.composedPath()
    if (path.some((target) => target instanceof HTMLDialogElement && target.open)) return
    event.preventDefault()
    if (event.key === 'Escape') {
      if (!event.repeat) this.trigger.click()
      return
    }

    const stops = [this.trigger, ...tabStops(this.$('.inner'))]
    const current = path.includes(this.trigger) ? this.trigger : path[0]
    const index = stops.indexOf(current)
    const next =
      index < 0
        ? event.shiftKey
          ? stops.at(-1)
          : (stops[1] ?? stops[0])
        : stops[(index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]
    next.focus()
  }
}

define('pg-layer', PgLayer)
