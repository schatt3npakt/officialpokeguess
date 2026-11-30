import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'
import { normalizeSearch, t } from '../core/i18n.js'
import { store } from '../core/state.js'
import { getName } from '../game/pokedex-data.js'

class PgFavoritePicker extends BaseElement {
  static template = html`
    <p class="label" id="favorite-label" data-i18n="Options.favoritePokemon"></p>
    <p class="empty" data-i18n="Options.favoriteEmpty" hidden></p>
    <div class="controls" hidden>
      <details>
        <summary aria-labelledby="favorite-label favorite-value"><span id="favorite-value"></span></summary>
        <div class="dropdown">
          <input type="search" autocomplete="off" data-i18n-placeholder="Options.favoriteSearch" />
          <ul class="results"></ul>
          <p class="no-results" data-i18n="Options.favoriteNoResults" role="status" hidden></p>
        </div>
      </details>
      <button type="button" class="clear" data-i18n="Options.favoriteClear" hidden></button>
    </div>
  `

  static styles = [
    css`
      :host {
        display: block;
        color: var(--theme-color);
      }

      .label {
        margin: 0 0 5px;
        width: fit-content;
        transform-origin: left center;

        @media (hover: hover) and (prefers-reduced-motion: no-preference) {
          transition: transform 0.25s ease;
        }
      }

      @media (hover: hover) and (prefers-reduced-motion: no-preference) {
        :host(:hover) .label {
          transform: scale(1.05);
        }
      }

      .controls {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 8px;
        align-items: start;
      }

      summary,
      input,
      button {
        min-height: 44px;
        padding: 10px 12px;
        color: inherit;
        background: var(--contrast-color);
        border: 1px solid var(--theme-color);
        border-radius: 10px;

        &:focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 2px;
        }
      }

      summary,
      button {
        cursor: pointer;
        overflow-wrap: anywhere;
      }

      .dropdown {
        margin-top: 8px;
        padding: 8px;
        border: 1px solid var(--theme-color);
        border-radius: 10px;
      }

      input {
        width: 100%;

        &::placeholder {
          color: inherit;
          opacity: 0.75;
        }
      }

      .results {
        list-style: none;
        padding: 3px;
        margin: 6px 0 0;
        max-height: min(35dvh, 220px);
        overflow: auto;
      }

      .results:empty {
        display: none;
      }

      .results button {
        border-color: transparent;
        width: 100%;
        text-align: left;

        &:hover,
        &[aria-pressed='true'] {
          border-color: var(--theme-color);
        }
      }

      .empty,
      .no-results {
        margin: 6px 0 0;
      }
    `
  ]

  #pokemon = []

  connected() {
    const details = this.$('details')
    const search = this.$('input')
    this.listen(details, 'toggle', () => {
      if (details.open) this.#renderResults()
      else search.value = ''
    })
    this.listen(details, 'keydown', (event) => {
      if (event.key !== 'Escape' || !details.open) return
      event.preventDefault()
      event.stopPropagation()
      this.#closePicker()
    })
    this.listen(search, 'input', () => this.#renderResults())
    this.listen(this.$('.results'), 'click', (event) => {
      const button = event.target.closest('button[data-id]')
      if (!button) return
      this.#closePicker()
      store.update('settings', { favoritePokemonId: Number(button.dataset.id) })
    })
    this.listen(this.$('.clear'), 'click', () => {
      this.#closePicker()
      store.update('settings', { favoritePokemonId: null })
    })
    this.watch(
      (s) => s.ui.optionsOpen,
      (open) => {
        if (!open) details.open = false
      }
    )
    this.watch(
      (s) => [s.player.catches.records, s.settings.language, s.settings.favoritePokemonId],
      ([records, language, favorite]) => {
        this.#pokemon = Object.keys(records)
          .map((id) => ({ id: Number(id), name: getName(id, language) }))
          .filter(({ name }) => name)
        this.$('.controls').hidden = this.#pokemon.length === 0
        this.$('.empty').hidden = this.#pokemon.length > 0
        this.$('.clear').hidden = favorite === null
        this.$('#favorite-value').textContent =
          getName(favorite, language) || t('Options.favoriteChoose', language)
        if (details.open) this.#renderResults()
      }
    )
  }

  translate() {
    super.translate()
    this.$('input').setAttribute('aria-label', t('Options.favoriteSearch'))
  }

  #closePicker() {
    this.$('details').open = false
    this.$('summary').focus({ preventScroll: true })
  }

  #renderResults() {
    const query = normalizeSearch(this.$('input').value)
    const favorite = store.state.settings.favoritePokemonId
    const results = document.createDocumentFragment()
    for (const { id, name } of this.#pokemon) {
      if (!normalizeSearch(name).includes(query)) continue
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.id = id
      button.textContent = name
      button.setAttribute('aria-pressed', String(id === favorite))
      item.append(button)
      results.append(item)
    }
    this.$('.no-results').hidden = results.childElementCount > 0
    this.$('.results').replaceChildren(results)
  }
}

define('pg-favorite-picker', PgFavoritePicker)
