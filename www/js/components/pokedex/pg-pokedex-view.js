import { BaseElement, define } from '../../core/base-element.js'
import { css, html } from '../../core/css.js'
import { store } from '../../core/state.js'
import { LANGUAGES, normalizeSearch, t } from '../../core/i18n.js'
import { pokemonImage } from '../../core/paths.js'
import { GENS, idsOfGen } from '../../game/gens.js'
import {
  formatDate,
  formatNumber,
  getName,
  getSpecies,
  getTypes,
  loadSpeciesDescriptions
} from '../../game/pokedex-data.js'
import { icons } from '../icons.js'
import { silhouetteStyles } from '../pokemon-silhouette.js'
import { TYPE_COLORS, createEntry, entryStyles } from './entry.js'
import '../pg-collapsible.js'
import '../pg-layer.js'
import '../pg-layer-trigger.js'
import '../pg-toggle.js'

const MIN_QUERY = 3

/** Pokédex: detail panel plus a searchable list grouped by generation. */
class PgPokedexView extends BaseElement {
  static template = html`
    <div class="pokedex">
      <div class="detail">
        <div class="artwork">
          <img class="pokeimage" alt="" decoding="async" width="300" height="300" />
        </div>
        <div class="first-row">
          <div class="info">
            <p class="number"></p>
            <p class="name"></p>
            <p class="caught-at" hidden>
              <br /><span data-i18n="Pokedex.lastCaught"></span><br /><span class="time"></span>
            </p>
          </div>
          <div class="types"></div>
        </div>
        <section class="species-entry" aria-labelledby="species-title" hidden>
          <h2 id="species-title" data-i18n="Pokedex.speciesEntry"></h2>
          <dl>
            <div>
              <dt data-i18n="Pokedex.category"></dt>
              <dd class="category"></dd>
            </div>
            <div>
              <dt data-i18n="Pokedex.height"></dt>
              <dd class="height"></dd>
            </div>
            <div>
              <dt data-i18n="Pokedex.weight"></dt>
              <dd class="weight"></dd>
            </div>
            <div class="source-game" hidden>
              <dt data-i18n="Pokedex.sourceGame"></dt>
              <dd></dd>
            </div>
          </dl>
          <p class="description" hidden></p>
        </section>
      </div>

      <pg-layer-trigger class="search-bubble" data-i18n-label="Pokedex.searchToggle"
        >${icons.magnifier}</pg-layer-trigger
      >

      <pg-layer class="search-layer" direction="ltr" mobile-only>
        <div class="list">
          <div class="controls">
            <pg-toggle class="find-uncaught" data-i18n-label="Pokedex.findUncaught"></pg-toggle>
            <form class="searchbar-container" role="search">
              <input
                class="searchbar"
                type="search"
                enterkeyhint="search"
                data-i18n-placeholder="Pokedex.placeholder"
                data-i18n-aria-label="Pokedex.search"
              />
              <button type="button" class="reset-button" data-i18n-aria-label="Pokedex.resetSearch" hidden>
                ×
              </button>
              <button type="submit" class="search-button" data-i18n="Pokedex.search"></button>
            </form>
          </div>
          <div class="list-inner">
            ${GENS.map((g) => `<pg-collapsible show-on-desktop data-gen="${g.id}"></pg-collapsible>`).join('')}
          </div>
        </div>
      </pg-layer>
    </div>
  `

  static styles = [
    silhouetteStyles,
    entryStyles,
    css`
      :host {
        display: block;
        overflow: auto;
        scrollbar-gutter: stable;
      }

      .pokedex {
        padding: 20px;

        @media (min-width: 720px) {
          display: grid;
          grid-template-columns: minmax(0, 4fr) minmax(0, 3fr);
        }
      }

      .search-bubble {
        left: 15px;
        right: auto;

        @media (min-width: 720px) {
          display: none;
        }
      }

      .detail {
        color: var(--theme-color);
        margin-top: 5px;
        min-height: 300px;
        padding: 20px;

        @media (min-width: 720px) {
          padding: 0 40px;
        }

        p {
          margin: 0;
        }
      }

      .first-row {
        display: flex;
        justify-content: space-between;
        align-content: flex-start;
        margin-bottom: 10px;
      }

      .types {
        text-align: right;
        filter: var(--gb-filter);

        span {
          font-size: 14px;
          color: var(--contrast-color);
          display: inline-block;
          padding: 2px 5px;
          border-radius: 5px;
          margin-bottom: 5px;
        }
      }

      .species-entry {
        border-top: 1px solid var(--theme-color);
        padding-block: 12px;
        margin-top: 16px;

        h2 {
          font-size: 1rem;
          margin: 0 0 8px;
        }

        dl {
          margin: 0;
        }

        dl > div {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
          gap: 12px;
          padding-block: 4px;
        }

        dd {
          margin: 0;
          overflow-wrap: anywhere;
        }

        .description {
          margin-block: 12px 0;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }
      }

      .artwork {
        margin: auto;
        max-width: 150px;
        width: 100%;
        mix-blend-mode: var(--img-blend);

        @media (min-width: 720px) {
          max-width: 300px;
          padding: 10px;

          &::before {
            inset: 10px;
          }
        }
      }

      .pokeimage {
        display: block;
        width: 100%;
        height: auto;
        object-fit: contain;
        filter: brightness(0) drop-shadow(1px 0 0 var(--theme-color)) drop-shadow(-1px 0 0 var(--theme-color))
          drop-shadow(0 1px 0 var(--theme-color)) drop-shadow(0 -1px 0 var(--theme-color));

        .caught & {
          filter: brightness(1) drop-shadow(1px 0 0 var(--theme-color))
            drop-shadow(-1px 0 0 var(--theme-color)) drop-shadow(0 1px 0 var(--theme-color))
            drop-shadow(0 -1px 0 var(--theme-color));
        }
      }

      .find-uncaught {
        margin-bottom: 10px;
      }

      .searchbar-container {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        margin: 0;

        :focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 3px;
        }
      }

      .searchbar {
        grid-area: 1 / 1;
        font-size: 14px;
        border: 2px solid var(--theme-color);
        border-radius: 10px 0 0 10px;
        background-color: transparent;
        color: var(--theme-color);
        height: 50px;
        width: 100%;
        min-width: 0;
        padding: 0 40px 0 15px;
        appearance: none;

        &::placeholder {
          color: var(--theme-color);
          opacity: 1;
        }

        &::-webkit-search-cancel-button {
          display: none;
        }
      }

      .search-button {
        grid-area: 1 / 2;
        font-size: 14px;
        background-color: var(--theme-color);
        border-radius: 0 10px 10px 0;
        color: var(--contrast-color);
        padding: 0 15px;
        cursor: pointer;
        border: 2px solid var(--theme-color);
      }

      .reset-button {
        grid-area: 1 / 1;
        place-self: center end;
        z-index: 1;
        margin-inline-end: 8px;
        background-color: transparent;
        border: none;
        color: var(--theme-color);
        font-size: 25px;
        cursor: pointer;
      }

      @media (width < 720px) {
        .search-layer::part(inner) {
          scrollbar-gutter: stable;
        }
      }

      .list-inner {
        /* Keep sticky generation headers beneath the app's overlays. */
        isolation: isolate;
        color: var(--theme-color);
        width: 100%;
        padding-right: 5px;
        max-height: calc(100vh - 200px);
        overflow: auto;
        scrollbar-gutter: stable;

        @media (min-width: 720px) {
          margin-top: 20px;
          max-height: calc(100vh - 280px);
        }
      }
    `
  ]

  #activeId = 1
  #query = ''
  #findUncaught = false
  #records = {}
  #descriptions = {}
  #closeSearchTimer = null

  connected() {
    const layer = this.$('pg-layer')
    const trigger = this.$('.search-bubble')
    const input = this.$('.searchbar')
    const clear = this.$('.reset-button')
    const toggle = this.$('.find-uncaught')
    layer.trigger = trigger

    this.listen(trigger, 'click', () => this.#setLayerOpen(!layer.open))

    this.listen(this.$('form'), 'submit', (event) => {
      event.preventDefault()
      this.#search(input.value)
    })
    this.listen(input, 'change', () => this.#search(input.value))
    this.listen(input, 'input', () => (clear.hidden = input.value.length === 0))
    this.listen(clear, 'click', () => {
      input.value = ''
      clear.hidden = true
      this.#search('')
      input.focus()
    })
    this.listen(toggle, 'click', () => {
      this.#findUncaught = !this.#findUncaught
      toggle.on = this.#findUncaught
      this.#search(input.value)
    })

    this.listen(this.$('.list-inner'), 'click', (event) => {
      const entry = event.target.closest('.entry')
      if (!entry) return
      this.#select(Number(entry.dataset.id))
      if (layer.open) {
        clearTimeout(this.#closeSearchTimer)
        this.#closeSearchTimer = this.later(() => this.#setLayerOpen(false), 500)
      }
    })

    this.watch(
      (s) => [s.player.catches.records, s.settings.language],
      ([records, lang]) => {
        this.#records = records
        this.#renderList(lang)
        this.#renderDetail()
      }
    )
    const signal = this.signal
    loadSpeciesDescriptions().then((descriptions) => {
      if (signal.aborted) return
      this.#descriptions = descriptions
      this.#renderDetail()
    })
  }

  #setLayerOpen(open) {
    clearTimeout(this.#closeSearchTimer)
    this.$('pg-layer').open = open
    this.$('.search-bubble').toggleAttribute('active', open)
  }

  translate() {
    super.translate()
    for (const section of this.$$('pg-collapsible[data-gen]')) {
      section.setAttribute('heading', t(`Generations.${section.dataset.gen}`))
    }
  }

  #renderList(lang) {
    for (const section of this.$$('pg-collapsible[data-gen]')) {
      const fragment = document.createDocumentFragment()
      for (const id of idsOfGen(Number(section.dataset.gen))) {
        const entry = createEntry(id, this.#records[id], lang)
        entry.dataset.title = normalizeSearch(getName(id, lang))
        entry.classList.toggle('active', id === this.#activeId)
        fragment.append(entry)
      }
      section.replaceChildren(fragment)
    }
    this.#applyFilter()
  }

  #search(query) {
    this.#query = normalizeSearch(query)
    this.#applyFilter(true)
    this.$('.list-inner').scrollTop = 0
  }

  /** Filters the in-memory list; short queries show everything collapsed (as before). */
  #applyFilter(fromSearch = false) {
    const active = this.#query.length >= MIN_QUERY
    for (const section of this.$$('pg-collapsible[data-gen]')) {
      let visible = 0
      for (const entry of section.children) {
        const show =
          !active ||
          (entry.dataset.title.includes(this.#query) &&
            (this.#findUncaught || entry.classList.contains('caught')))
        entry.hidden = !show
        if (show) visible++
      }
      section.hidden = active && visible === 0
      if (fromSearch) section.toggleAttribute('open', active && visible > 0)
    }
  }

  #select(id) {
    this.#activeId = id
    for (const entry of this.$$('.entry')) entry.classList.toggle('active', Number(entry.dataset.id) === id)
    this.#renderDetail()
  }

  #renderDetail() {
    const id = this.#activeId
    const lang = store.state.settings.language
    const caught = this.#records[id]
    this.$('.detail').classList.toggle('caught', Boolean(caught))
    const artwork = this.$('.artwork')
    const image = pokemonImage(id)
    artwork.classList.toggle('silhouette', !caught)
    artwork.style.setProperty('--pokemon-artwork', `url("${image}")`)
    this.$('.pokeimage').src = image
    this.$('.number').textContent = `#${formatNumber(id)}`
    this.$('.name').textContent = caught ? getName(id, lang) : '???'
    const timestamp = caught?.timeStamp
    this.$('.caught-at').hidden = timestamp == null
    this.$('.time').textContent = timestamp == null ? '' : formatDate(timestamp, lang)
    this.#renderSpecies(caught ? getSpecies(id) : null, lang)
    const entry = caught ? this.#descriptions?.entries?.[id] : null
    const textLanguage = entry?.text[lang] ? lang : 'en'
    const description = this.$('.description')
    description.textContent = entry?.text[textLanguage] ?? ''
    description.hidden = !description.textContent
    description.lang = description.hidden ? '' : textLanguage
    const source = this.$('.source-game')
    source.hidden = description.hidden
    source.querySelector('dd').textContent = entry ? this.#descriptions.games[entry.game][lang] : ''
    this.$('.types').replaceChildren(
      ...(caught ? getTypes(id) : []).map((type) => {
        const span = document.createElement('span')
        span.textContent = t(`Guess.types.${type}`, lang)
        span.style.backgroundColor = `var(--type-color-${TYPE_COLORS[type] ?? 'normal'})`
        const wrap = document.createElement('div')
        wrap.append(span)
        return wrap
      })
    )
  }

  #renderSpecies(species, lang) {
    this.$('.species-entry').hidden = !species
    const locale = LANGUAGES.includes(lang) ? lang : 'en'
    const unit = (value, unit) => value.toLocaleString(locale, { style: 'unit', unit })
    this.$('.category').textContent = species ? (species.category[locale] ?? species.category.en) : ''
    this.$('.height').textContent = species ? unit(species.height, 'meter') : ''
    this.$('.weight').textContent = species ? unit(species.weight, 'kilogram') : ''
  }
}

define('pg-pokedex-view', PgPokedexView)
