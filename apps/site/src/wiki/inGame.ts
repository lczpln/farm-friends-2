/**
 * The wiki shown inside the game: its menu opens this page in a drawer, as an iframe. There the page is only its search
 * and its subjects: the header, the links home and the ways into the game would open the site or a second game in it.
 */
import { WIKI_MESSAGE, type WikiMessage } from '@ff2/shared'
import { IN_GAME_CLASS } from './constants'

export const IN_GAME = window.parent !== window

/** The browser's own way to be closed by a phone's Back (Chrome on Android); missing elsewhere. */
type WindowWithCloseWatcher = Window & { CloseWatcher?: new () => { onclose: (() => void) | null } }

// Nothing private is said, and the game may live on another origin in development.
const tell = (message: WikiMessage): void => window.parent.postMessage(message, '*')

/** Dresses the page for the drawer. Esc leaves the wiki unless `closeOwn` had something of the page to close. */
export function bindInGame(closeOwn: () => boolean): void {
  if (!IN_GAME) return
  document.documentElement.classList.add(IN_GAME_CLASS)
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    if (!closeOwn()) tell(WIKI_MESSAGE.close)
  })
  const { CloseWatcher } = window as WindowWithCloseWatcher
  if (CloseWatcher) new CloseWatcher().onclose = () => tell(WIKI_MESSAGE.close)
}

/** The page is drawn: the drawer may show it. */
export function tellReady(): void {
  if (IN_GAME) tell(WIKI_MESSAGE.ready)
}
