import type Phaser from 'phaser'
import { WIKI_MESSAGE } from '@ff2/shared'
import { HUD_FONT_KEY } from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { WIKI_LOAD_TIMEOUT_MS, WIKI_TEXT, WIKI_URL } from '../../constants/wiki'
import { pictureCanvas, textCanvas } from '../kit/domPictures'

/** What the page's place shows: words while it loads, the page, or a way to try again. */
type WikiPageState = 'loading' | 'ready' | 'failed'

/**
 * The site's wiki in an iframe. It stays unseen until the page says it is drawn (WIKI_MESSAGE.ready): a browser tells
 * nothing about a page that failed to load, so silence is the only sign of it.
 */
export class WikiPage {
  readonly element = document.createElement('div')
  private frame: HTMLIFrameElement | undefined
  private timeout = 0

  constructor(
    scene: Phaser.Scene,
    /** The player asked to leave from inside the page. */
    private readonly onLeave: () => void,
  ) {
    this.element.className = 'wiki-page'
    const wait = document.createElement('p')
    wait.className = 'wiki-wait'
    wait.setAttribute('role', 'status')
    wait.setAttribute('aria-label', WIKI_TEXT.loading)
    wait.append(textCanvas(scene, LABEL_FONT_KEY, WIKI_TEXT.loading))

    const failed = document.createElement('div')
    failed.className = 'wiki-failed'
    failed.setAttribute('role', 'alert')
    failed.setAttribute('aria-label', WIKI_TEXT.failed)
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.setAttribute('aria-label', WIKI_TEXT.retry)
    retry.append(pictureCanvas(scene, ENTRY_SCENE.button), textCanvas(scene, HUD_FONT_KEY, WIKI_TEXT.retry))
    retry.addEventListener('click', () => this.load())
    failed.append(textCanvas(scene, LABEL_FONT_KEY, WIKI_TEXT.failed), retry)

    this.element.append(wait, failed)
    this.show('loading')
    window.addEventListener('message', this.hear)
  }

  /** Asks for the page (again). */
  load(): void {
    this.show('loading')
    this.frame?.remove()
    const frame = document.createElement('iframe')
    frame.title = WIKI_TEXT.title
    frame.src = WIKI_URL
    this.frame = frame
    this.element.append(frame)
    clearTimeout(this.timeout)
    this.timeout = window.setTimeout(() => this.show('failed'), WIKI_LOAD_TIMEOUT_MS)
  }

  destroy(): void {
    clearTimeout(this.timeout)
    window.removeEventListener('message', this.hear)
    this.frame?.remove()
  }

  private readonly hear = (event: MessageEvent): void => {
    if (!this.frame || event.source !== this.frame.contentWindow) return
    if (event.data === WIKI_MESSAGE.close) this.onLeave()
    if (event.data !== WIKI_MESSAGE.ready) return
    clearTimeout(this.timeout)
    this.show('ready')
    // The arrows and the wheel scroll the page at once on a computer.
    this.frame.focus({ preventScroll: true })
  }

  private show(state: WikiPageState): void {
    this.element.dataset.state = state
  }
}
