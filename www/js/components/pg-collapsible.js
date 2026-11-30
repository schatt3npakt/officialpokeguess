import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'

/**
 * Collapsible section with a heading button.
 * Attributes: heading, open, show-on-desktop (stays collapsible on wide screens;
 * otherwise it is always expanded there).
 */
class PgCollapsible extends BaseElement {
  static observedAttributes = ['heading', 'open']

  static template = html`
    <button class="button" type="button" aria-controls="panel" aria-expanded="false"></button>
    <div id="panel" class="content">
      <div class="clip">
        <div class="entries"><slot></slot></div>
      </div>
    </div>
  `

  static styles = [
    css`
      :host {
        display: block;
        margin: 20px 0;
      }

      .button {
        all: unset;
        box-sizing: border-box;
        display: block;
        text-align: left;
        border-bottom: 2px solid var(--theme-color);
        font-size: 22px;
        cursor: pointer;
        color: var(--theme-color);
        width: 100%;
        position: relative;
        padding-right: 24px;

        &:focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 2px;
        }

        &::after,
        &::before {
          content: '';
          display: block;
          width: 15px;
          height: 3px;
          background-color: var(--theme-color);
          position: absolute;
          top: 50%;
          right: 0;
        }

        &::after {
          transform: rotate(90deg);
          transition: transform 0.5s ease-in-out;
        }
      }

      :host([open]) .button::after {
        transform: rotate(0);
      }

      .content {
        margin-top: 20px;
        max-height: 0;
        overflow: auto;
        transition: max-height 0.5s ease-in-out;
      }

      :host([open]) .content {
        max-height: 400px;
      }

      :host([show-on-desktop]) .content {
        display: grid;
        grid-template-rows: 0fr;
        margin-top: 0;
        max-height: none;
        overflow: visible;
        transition: grid-template-rows 0.3s ease;
      }

      :host([show-on-desktop][open]) .content {
        grid-template-rows: 1fr;
      }

      :host([show-on-desktop]) .clip {
        min-height: 0;
        overflow: hidden;
      }

      :host([show-on-desktop]) .entries {
        padding-top: 12px;

        @media (width < 720px) {
          max-height: min(400px, 50dvh);
          overflow: auto;
          scrollbar-gutter: stable;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .button::after,
        .content,
        :host([show-on-desktop]) .content {
          transition: none;
        }
      }

      @media (min-width: 720px) {
        :host([open]) .content {
          max-height: none;
        }

        :host(:not([show-on-desktop])) {
          .button {
            border: none;
            font-size: 24px;
            margin-bottom: 15px;
            cursor: default;

            &::after,
            &::before {
              display: none;
            }
          }

          .content {
            max-height: none;
          }
        }

        :host([show-on-desktop][open]) .button {
          background-color: var(--contrast-color);
          position: sticky;
          top: 0;
          z-index: 4;
        }
      }
    `
  ]

  connected() {
    this.listen(this.$('.button'), 'click', () => {
      this.toggleAttribute('open')
      this.dispatchEvent(new Event('toggle'))
    })
    this.render()
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render()
  }

  render() {
    const open = this.hasAttribute('open')
    this.$('.button').textContent = this.getAttribute('heading') ?? ''
    this.$('.button').setAttribute('aria-expanded', String(open))
    if (this.hasAttribute('show-on-desktop')) this.$('.content').inert = !open
  }
}

define('pg-collapsible', PgCollapsible)
