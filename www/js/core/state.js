import { Store } from './store.js'
import { emptyPlayer } from './persist.js'
import { DEFAULT_OPTIONS } from '../game/options.js'

export const TIMER_SECONDS = 20

/**
 * The single application store. Slices:
 * - settings: persisted user preferences (theme, language, name, audio, day/night)
 * - ui:       transient UI state (which layers are open, current route, update hint)
 * - player:   persisted progress and current Pokédex records
 * - options:  game options for the current session
 * - round:    the current guessing round (null until the first Pokémon is picked)
 * - game:     round presentation state (reset curtain, celebration, timer, feedback text)
 */
export const store = new Store({
  settings: {
    language: 'de',
    themeColor: '#00b894',
    favoritePokemonId: null,
    userName: '',
    showNameBelowClock: true,
    gameBoyMode: false,
    isDay: false,
    audioEnabled: false,
    tutorialComplete: null
  },
  ui: {
    route: '/',
    menuOpen: false,
    gameOptionsOpen: false,
    supportOpen: false,
    optionsOpen: false,
    firstRunSetup: false,
    tutorialOpen: false,
    noticeOpen: true,
    updateAvailable: false
  },
  player: emptyPlayer(),
  options: { ...DEFAULT_OPTIONS },
  round: null,
  game: {
    noPokemon: false,
    resetting: false,
    celebrate: false,
    counter: TIMER_SECONDS,
    imageReadyId: null,
    badgeAwards: [],
    feedback: null
  }
})

/** True while any overlay that should swallow game keyboard input is open. */
export const anyLayerOpen = ({ ui }) =>
  ui.menuOpen || ui.gameOptionsOpen || ui.supportOpen || ui.optionsOpen || ui.noticeOpen || ui.tutorialOpen

// A failed download also releases the gate once the fallback is displayed.
export const isArtworkLoading = ({ round, options, game }) =>
  Boolean(round && options.showPokeImage && round.pokeId !== game.imageReadyId)

export const canPlayRound = (state) =>
  state.ui.route === '/' &&
  state.round?.phase === 'playing' &&
  !state.game.resetting &&
  !anyLayerOpen(state) &&
  !isArtworkLoading(state)
