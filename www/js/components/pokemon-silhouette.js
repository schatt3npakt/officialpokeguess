import { css } from '../core/css.js'

export const silhouetteStyles = css`
  @supports (mask-image: none) {
    .silhouette {
      position: relative;
    }

    .silhouette::before {
      position: absolute;
      inset: 0;
      content: '';
      background: var(--theme-color);
      mask: var(--pokemon-artwork) center / contain no-repeat;
    }

    .silhouette > img {
      opacity: 0;
    }
  }
`
