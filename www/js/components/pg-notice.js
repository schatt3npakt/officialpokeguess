import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'
import { store } from '../core/state.js'
import { unlockAudio } from '../core/audio.js'

/** Welcome notice shown on every start. Its click doubles as the audio-unlock gesture. */
class PgNotice extends BaseElement {
  static template = html`
    <dialog class="modal" aria-labelledby="notice-text">
      <span id="notice-text" data-i18n="App.optionsNotice"></span>
      <button type="button" data-i18n="App.optionsNoticeAccept" autofocus></button>
    </dialog>
  `

  static styles = [
    css`
      .modal {
        padding: 15px;
        border: 3px solid var(--theme-color);
        border-radius: 15px;
        font-size: 14px;
        color: var(--theme-color);
        background-color: var(--contrast-color);
        width: max-content;
        max-width: min(400px, calc(100vw - 30px));

        @media (min-width: 720px) {
          font-size: 20px;
        }
      }

      .modal::backdrop {
        background: transparent;
      }

      button {
        border: none;
        border-radius: 15px;
        background-color: var(--theme-color);
        color: var(--contrast-color);
        display: block;
        margin: 15px auto 0 auto;
        padding: 10px 20px;
        font-size: 14px;
        cursor: pointer;
        transition: transform 0.25s ease-in-out;
        transform: scale(1);

        @media (min-width: 720px) {
          font-size: 20px;
        }

        &:hover {
          transform: scale(1.1);
        }

        &:focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 3px;
        }
      }
    `
  ]

  connected() {
    const dialog = this.$('dialog')
    const dismiss = () => {
      unlockAudio()
      store.update('ui', { noticeOpen: false })
    }
    this.listen(dialog, 'click', dismiss)
    this.listen(dialog, 'cancel', (event) => {
      event.preventDefault()
      dismiss()
    })
    this.watch(
      (s) => s.ui.noticeOpen,
      (open) => {
        if (open) dialog.showModal()
        else dialog.close()
      }
    )
  }
}

define('pg-notice', PgNotice)
