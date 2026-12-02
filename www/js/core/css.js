/**
 * css`` tagged template -> constructable CSSStyleSheet (shared between all instances
 * of a component via adoptedStyleSheets).
 */
export function css(strings, ...values) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(String.raw(strings, ...values))
  return sheet
}

/** Identity tag so editors highlight HTML templates. */
export function html(strings, ...values) {
  return String.raw(strings, ...values)
}

/** Styles every shadow root starts with. */
export const baseStyles = css`
  :host {
    box-sizing: border-box;
  }

  :host([hidden]) {
    display: none !important;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
    font-family: inherit;
    font-weight: 600;
    outline: none;
  }

  button,
  input {
    font: inherit;
    font-weight: 600;
  }

  [hidden] {
    display: none !important;
  }

  dialog::backdrop {
    background-color: var(--theme-color);
    opacity: 0.5;
  }

  ::selection {
    background: var(--theme-color);
    color: var(--contrast-color);
  }
`

export const modalStyles = css`
  dialog {
    width: min(28rem, calc(100% - 2rem));
    max-height: calc(100% - 2rem);
    padding: clamp(1rem, 5vw, 1.5rem);
    border: 2px solid var(--theme-color);
    border-radius: 1rem;
    background: var(--contrast-color);
    color: var(--theme-color);
    box-shadow: 0 10px 32px rgb(0 0 0 / 0.25);
  }

  dialog h2 {
    font-size: 1.35rem;
    font-weight: 900;
    margin: 0;
  }

  dialog button {
    border: 1px solid var(--theme-color);
    border-radius: 0.65rem;
    background: var(--theme-color);
    color: var(--contrast-color);
    padding: 0.6rem 1rem;
    cursor: pointer;
  }

  dialog button:focus-visible {
    outline: 2px solid var(--theme-color);
    outline-offset: 3px;
  }
`
