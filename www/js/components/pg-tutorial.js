import { BaseElement, define } from '../core/base-element.js'
import { css, html, modalStyles } from '../core/css.js'
import { store } from '../core/state.js'
import { unlockAudio } from '../core/audio.js'

class PgTutorial extends BaseElement {
  static template = html`
    <dialog aria-labelledby="tutorial-title">
      <h2 id="tutorial-title" data-i18n="Tutorial.title"></h2>
      <ul>
        <li data-i18n="Tutorial.guess"></li>
        <li data-i18n="Tutorial.attempts"></li>
        <li data-i18n="Tutorial.hints"></li>
        <li data-i18n="Tutorial.finish"></li>
      </ul>
      <form method="dialog">
        <button data-i18n="Tutorial.done" autofocus></button>
      </form>
    </dialog>
  `

  static styles = [
    modalStyles,
    css`
      ul {
        padding-inline-start: 1.25rem;
        line-height: 1.45;
      }

      li + li {
        margin-top: 0.6rem;
      }

      form {
        display: flex;
        justify-content: flex-end;
      }
    `
  ]

  connected() {
    const dialog = this.$('dialog')
    this.listen(dialog, 'close', () => {
      unlockAudio()
      store.update('settings', { tutorialComplete: true })
      store.update('ui', { tutorialOpen: false })
    })
    this.watch(
      (s) => s.ui.tutorialOpen,
      (open) => {
        if (open) dialog.showModal()
      }
    )
  }
}

define('pg-tutorial', PgTutorial)
