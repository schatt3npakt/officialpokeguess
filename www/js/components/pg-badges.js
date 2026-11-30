import { BaseElement, define } from '../core/base-element.js'
import { css, html } from '../core/css.js'
import { asset } from '../core/paths.js'
import { t } from '../core/i18n.js'
import { badgeProgress } from '../game/badges.js'

class PgBadges extends BaseElement {
  static template = html`
    <section aria-labelledby="badge-title">
      <h1 id="badge-title"></h1>
      <ul></ul>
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

      :host(:not([awards-only])) section {
        max-width: 640px;
        margin-inline: auto;
      }

      h1 {
        font-size: 1.5rem;
        margin: 0 0 16px;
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

      :host([awards-only]) section {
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

      :host([awards-only]) ul {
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
    const awardsOnly = this.hasAttribute('awards-only')
    const section = this.$('section')
    const announcement = this.$('.announcement')
    if (awardsOnly) {
      section.setAttribute('aria-hidden', 'true')
      announcement.hidden = false
    }
    this.watch(
      (s) => [awardsOnly ? s.game.badgeAwards : s.player.catches.records, s.settings.language],
      ([data, language], previous) => {
        const badges = awardsOnly ? data : badgeProgress(data)
        const title = t(awardsOnly ? 'Badges.awarded' : 'Badges.title', language)
        const items = badges.map((badge) =>
          this.#renderBadge(badge, language, awardsOnly, data !== previous?.[0])
        )
        section.hidden = items.length === 0
        this.$('h1').textContent = title
        this.$('ul').replaceChildren(...items)
        if (awardsOnly)
          announcement.textContent = items.length
            ? `${title}. ${items.map((item) => item.textContent).join(', ')}`
            : ''
      }
    )
  }

  #renderBadge(badge, language, awardsOnly, animate) {
    const item = document.createElement('li')
    item.dataset.badgeId = badge.id
    const image = asset(badge.earned ? badge.image : badge.hiddenImage)
    const emblem = document.createElement('span')
    emblem.className = 'emblem'
    if (awardsOnly && animate) {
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
    if (!awardsOnly) {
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
