import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'
import { asset } from '../core/paths.js'
import { t } from '../core/i18n.js'
import { badgeProgress } from '../game/badges.js'
import { GENS } from '../game/gens.js'

class PgBadges extends BaseElement {
  static template = html`
    <section class="badges" aria-labelledby="badge-title">
      <h1 id="badge-title"></h1>
      <label class="filter" hidden>
        <span data-i18n="Badges.generation"></span>
        <select>
          <option value="" data-i18n="Badges.allGenerations"></option>
          ${GENS.map(({ id }) => `<option value="${id}" data-i18n="Generations.${id}"></option>`).join('')}
        </select>
      </label>
      <div class="collections" hidden>
        ${GENS.map(
          ({ id }) => html`
            <section data-generation="${id}">
              <h2 data-i18n="Generations.${id}"></h2>
              <ul></ul>
            </section>
          `
        ).join('')}
      </div>
      <ul class="awards" hidden></ul>
    </section>
    <p class="announcement" aria-live="polite" aria-atomic="true" hidden></p>
  `

  static styles = [
    css`
      :host {
        display: block;
        color: var(--theme-color);
      }

      :host(:not([awards-only])) {
        overflow: auto;
        padding: 20px;
      }

      :host(:not([awards-only])) .badges {
        max-width: 640px;
        margin-inline: auto;
      }

      h1 {
        font-size: 1.5rem;
        margin: 0 0 16px;
      }

      .filter {
        display: grid;
        gap: 6px;
        max-width: 320px;
        margin-bottom: 24px;
      }

      select {
        width: 100%;
        min-width: 0;
        padding: 9px 10px;
        border: 1px solid var(--theme-color);
        border-radius: 8px;
        background-color: var(--contrast-color);
        color: var(--theme-color);
        font: inherit;

        &:focus-visible {
          outline: 2px solid var(--theme-color);
          outline-offset: 3px;
        }
      }

      .collections {
        display: grid;
        gap: 24px;
      }

      h2 {
        font-size: 1rem;
        margin: 0 0 10px;
      }

      .collections.filtered h2 {
        display: none;
      }

      ul {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr));
        gap: 10px;
        list-style: none;
        margin: 0;
        padding: 0;
      }

      li {
        display: flex;
        align-items: center;
        gap: 8px;
        border: 1px solid var(--theme-color);
        border-radius: 12px;
        padding: 8px;
      }

      .emblem {
        flex: none;
        position: relative;
        display: block;
        width: 38px;
        height: 38px;
      }

      img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }

      .name,
      .progress {
        display: block;
        overflow-wrap: anywhere;
      }

      .progress {
        font-size: 0.85rem;
      }

      .announcement {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      :host([awards-only]) .badges {
        position: fixed;
        top: 47%;
        left: 50%;
        transform: translateX(-50%);
        width: min(calc(100% - 110px), 300px);
        z-index: 2;
        pointer-events: none;
        padding: 8px 10px;
        background: var(--contrast-color);
        border: 1px solid var(--theme-color);
        border-radius: 12px;
        box-shadow: 0 4px 14px rgb(0 0 0 / 0.15);

        @media (orientation: landscape) and (max-height: 500px) {
          top: 65px;
        }
      }

      :host([awards-only]) .awards {
        display: block;
      }

      :host([awards-only]) h1 {
        text-align: center;
        font-size: 1rem;
        margin: 0;
      }

      :host([awards-only]) li {
        border: none;
        padding: 2px;
      }

      @media (prefers-reduced-motion: no-preference) {
        .shimmer::after {
          content: '';
          position: absolute;
          inset: 0;
          mask: var(--badge) center / contain no-repeat;
          background: linear-gradient(115deg, transparent 37%, white 50%, transparent 63%) 100% 0 / 280% 100%;
          animation: badge-shimmer 900ms ease-out both;
        }
      }

      @keyframes badge-shimmer {
        to {
          background-position: 0 0;
          opacity: 0;
        }
      }
    `
  ]

  connected() {
    if (this.hasAttribute('awards-only')) this.#connectAwards()
    else this.#connectCollections()
  }

  #connectAwards() {
    const section = this.$('.badges')
    const announcement = this.$('.announcement')
    const list = this.$('.awards')
    section.setAttribute('aria-hidden', 'true')
    announcement.hidden = false
    list.hidden = false
    this.watch(
      (s) => [s.game.badgeAwards, s.settings.language],
      ([badges, language], previous) => {
        const title = t('Badges.awarded', language)
        const items = badges.map((badge) =>
          this.#renderBadge(badge, language, { showProgress: false, animate: badges !== previous?.[0] })
        )
        section.hidden = items.length === 0
        this.$('h1').textContent = title
        list.replaceChildren(...items)
        announcement.textContent = items.length
          ? `${title}. ${items.map((item) => item.textContent).join(', ')}`
          : ''
      }
    )
  }

  #connectCollections() {
    const filter = this.$('select')
    const collections = this.$('.collections')
    const groups = this.$$('[data-generation]')
    this.$('.filter').hidden = false
    collections.hidden = false
    this.listen(filter, 'change', () => {
      collections.classList.toggle('filtered', Boolean(filter.value))
      for (const group of groups)
        group.hidden = Boolean(filter.value && group.dataset.generation !== filter.value)
      this.scrollTop = 0
    })
    this.watch(
      (s) => [s.player.catches.records, s.settings.language],
      ([records, language]) => {
        const badges = badgeProgress(records)
        this.$('h1').textContent = t('Badges.title', language)
        for (const group of groups) {
          const generation = Number(group.dataset.generation)
          const items = badges.filter((badge) => badge.generation === generation)
          group
            .querySelector('ul')
            .replaceChildren(...items.map((badge) => this.#renderBadge(badge, language)))
        }
      }
    )
  }

  #renderBadge(badge, language, { showProgress = true, animate = false } = {}) {
    const item = document.createElement('li')
    item.dataset.badgeId = badge.id
    const image = asset(badge.earned ? badge.image : badge.hiddenImage)
    const emblem = document.createElement('span')
    emblem.className = 'emblem'
    if (animate) {
      emblem.style.setProperty('--badge', `url("${image}")`)
      emblem.classList.add('shimmer')
    }
    const img = document.createElement('img')
    img.src = image
    img.alt = ''
    img.width = 38
    img.height = 38
    emblem.append(img)

    const details = document.createElement('div')
    const name = document.createElement('span')
    name.className = 'name'
    name.textContent = t(`Badges.names.${badge.id}`, language)
    details.append(name)
    if (showProgress) {
      const progress = document.createElement('span')
      progress.className = 'progress'
      progress.textContent = badge.earned
        ? t('Badges.earned', language)
        : `${badge.caught}/${badge.pokemon.length}`
      details.append(progress)
    }
    item.append(emblem, details)
    return item
  }
}

define('pg-badges', PgBadges)
