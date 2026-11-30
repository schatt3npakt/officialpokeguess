import { BaseElement, define } from '../../core/base-element.js'
import { css, html, modalStyles } from '../../core/css.js'
import { store } from '../../core/state.js'
import { t } from '../../core/i18n.js'
import { emptyPlayer } from '../../core/persist.js'
import { getName } from '../../game/pokedex-data.js'
import { stats } from '../../game/player.js'
import { game } from '../../game/round.js'
import '../pg-collapsible.js'

const ROWS = [
  ['lastCaughtPokemon', 'last'],
  ['pokemonSeen', 'seen'],
  ['pokemonCaught', 'caught'],
  ['pokemonPerfectlyCaught', 'perfect'],
  ['legendaryPokemonCaught', 'legendary'],
  ['mythicalPokemonCaught', 'mythical'],
  ['pokemonStreak', 'streak']
]

/** Collector profile: statistics and resetting the saved progress. */
class PgPlayerView extends BaseElement {
  static template = html`
    <div class="player-data">
      <div class="inner">
        <pg-collapsible class="stats">
          <table>
            ${ROWS.map(([label, key]) => `<tr><td data-i18n="PlayerData.${label}"></td><td data-stat="${key}"></td></tr>`).join('')}
          </table>
        </pg-collapsible>
      </div>

      <button type="button" class="button reset" data-i18n="PlayerData.resetData"></button>

      <dialog aria-labelledby="reset-title" aria-describedby="reset-description">
        <h2 id="reset-title" data-i18n="PlayerData.resetData"></h2>
        <p id="reset-description" data-i18n="PlayerData.resetDataQuestion"></p>
        <form method="dialog">
          <button class="cancel" value="cancel" data-i18n="PlayerData.cancelReset" autofocus></button>
          <button class="confirm" value="delete" data-i18n="PlayerData.deleteProgress"></button>
        </form>
      </dialog>
    </div>
  `

  static styles = [
    modalStyles,
    css`
      :host {
        display: block;
        overflow: auto;
      }

      .player-data {
        padding: 20px;
      }

      .inner {
        max-width: 400px;
        margin: auto;
      }

      table {
        border-collapse: collapse;
        color: var(--theme-color);
        width: 100%;
      }

      td {
        font-size: 18px;
        padding: 10px;

        &:last-child {
          text-align: center;
        }
      }

      .button {
        display: block;
        cursor: pointer;
        background-color: var(--theme-color);
        border: none;
        border-radius: 15px;
        color: var(--contrast-color);
        font-size: 18px;
        padding: 15px;
        width: 100%;
        max-width: 480px;
        margin: 20px auto 0 auto;
      }

      form {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        justify-content: flex-end;
        margin-top: 1.5rem;
      }

      .cancel {
        background: transparent;
        color: var(--theme-color);
      }

      .confirm {
        background: #a1262d;
        border-color: #a1262d;
        color: white;
      }
    `
  ]

  connected() {
    const trigger = this.$('.reset')
    const dialog = this.$('dialog')
    this.listen(trigger, 'click', () => dialog.showModal())
    this.listen(dialog, 'close', () => trigger.focus())
    this.listen(this.$('form'), 'submit', (event) => {
      if (event.submitter?.value !== 'delete') return
      store.update('player', () => emptyPlayer())
      game.quickReset()
    })
    this.watch(
      (s) => [s.player, s.settings.language],
      ([player]) => this.#render(player)
    )
  }

  translate() {
    super.translate()
    this.$('.stats').setAttribute('heading', t('PlayerData.collectorStatistic'))
  }

  #render(player) {
    const s = stats(player)
    const values = {
      ...s,
      last: s.lastCaughtId
        ? getName(s.lastCaughtId, store.state.settings.language)
        : t('PlayerData.noPokemonCaught')
    }
    for (const cell of this.$$('[data-stat]')) cell.textContent = values[cell.dataset.stat]
  }
}

define('pg-player-view', PgPlayerView)
