import Phaser from 'phaser'
import './wikiDrawer.css'
import { SOUND } from '../../constants/audio'
import { BUTTON_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { CARPENTRY_SCENE, HUD_SCENE } from '../../constants/entryArt'
import { WIKI_DRAWER, WIKI_MOTION, WIKI_TEXT } from '../../constants/wiki'
import { keepAwakeBehindPage } from '../../view/awakeBehindPage'
import { iconFrame } from '../icons'
import { pictureCanvas, textCanvas, tiledCanvas } from '../kit/domPictures'
import { prefersReducedMotion } from '../kit/feel'
import { bindSheetDrag } from './sheetDrag'
import { WikiPage } from './WikiPage'

const CLOSE_ICON = 'fechar'
/** While Lucas picks a height: under the HUD, or the whole screen with `?wiki=toda`. */
const HEIGHT = new URLSearchParams(window.location.search).get('wiki') === 'toda' ? 'full' : 'almost'
/**
 * Phaser listens for these on the window too, wherever they happen: left alone, a tap on the drawer's X would also press
 * what the farm has under it (the HUD's clock).
 */
const GAME_INPUT_EVENTS = ['keydown', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel'] as const
const HOME = 'translateY(0)'
const travelled = (px: number) => `translateY(${px}px)`

/** What stands on the page while the drawer is open; closed, nothing of it exists. */
interface OpenDrawer {
  dialog: HTMLDialogElement
  veil: HTMLElement
  sheet: HTMLElement
  wood: HTMLElement
  page: WikiPage
  /** Gives the window's focus and the sound's rules back to the game. */
  sleep(): void
}

/**
 * The wiki inside the game: a wood drawer rises from the bottom with the site's wiki page in it. The X, Esc, the dimmed
 * game beside it or pulling its wood down closes it. It is a modal `<dialog>` over the canvas, so it closes even while
 * the scene's input sleeps (a dropped connection), and its motion never waits for the game's frames.
 */
export class WikiDrawer {
  private parts: OpenDrawer | undefined
  private closing = false

  constructor(
    private readonly scene: Phaser.Scene,
    /** The HUD's lowest point (art px): the drawer stops below it. */
    private readonly hudBottom: () => number,
    private readonly play: (id: string) => void,
  ) {
    const place = () => this.place()
    scene.scale.on(Phaser.Scale.Events.RESIZE, place)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, place)
      this.remove()
    })
  }

  get isOpen(): boolean {
    return this.parts !== undefined && !this.closing
  }

  open(): void {
    if (this.parts) return
    const parts = this.build()
    this.parts = parts
    this.closing = false
    document.body.append(parts.dialog)
    parts.dialog.showModal()
    this.place()
    this.scene.input.keyboard?.resetKeys()
    this.play(SOUND.open)
    // The page's own work waits for the first frame of the rise, so it never holds the drawer back.
    void this.rise(parts).ready.then(() => parts.page.load())
  }

  close(from = 0): void {
    const { parts } = this
    if (!parts || this.closing) return
    this.closing = true
    this.play(SOUND.close)
    void this.fall(parts, from).finished.then(() => this.remove())
  }

  private build(): OpenDrawer {
    const dialog = document.createElement('dialog')
    dialog.className = 'wiki-drawer'
    dialog.dataset.height = HEIGHT
    dialog.setAttribute('aria-label', WIKI_TEXT.title)
    // Esc asks first ("cancel"): the drawer goes down instead of vanishing. A browser may close it by itself anyway.
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      this.close()
    })
    dialog.addEventListener('close', () => this.remove())
    for (const type of GAME_INPUT_EVENTS) dialog.addEventListener(type, (event) => event.stopPropagation())

    const veil = document.createElement('div')
    veil.className = 'wiki-veil'
    veil.addEventListener('click', () => this.close())

    const sheet = document.createElement('div')
    sheet.className = 'wiki-sheet'
    sheet.tabIndex = -1
    sheet.autofocus = true
    const wood = document.createElement('div')
    wood.className = 'wiki-wood'
    const page = new WikiPage(this.scene, () => this.close())
    sheet.append(wood, this.lip(sheet, veil), page.element)
    dialog.append(veil, sheet)
    return { dialog, veil, sheet, wood, page, sleep: keepAwakeBehindPage(this.scene.game) }
  }

  /** The wood over the page: the wiki's name, a grip to pull it down by and the X. */
  private lip(sheet: HTMLElement, veil: HTMLElement): HTMLElement {
    const lip = document.createElement('header')
    lip.className = 'wiki-lip'
    const title = document.createElement('h2')
    title.setAttribute('aria-label', WIKI_TEXT.title)
    title.append(textCanvas(this.scene, BUTTON_FONT_KEY, WIKI_TEXT.title))
    const grip = document.createElement('span')
    grip.className = 'wiki-grip'
    const close = document.createElement('button')
    close.type = 'button'
    close.className = 'wiki-close'
    close.setAttribute('aria-label', WIKI_TEXT.close)
    close.append(
      pictureCanvas(this.scene, HUD_SCENE.closeButton),
      pictureCanvas(this.scene, ICONS_KEY, iconFrame(this.scene, CLOSE_ICON)),
    )
    close.addEventListener('click', () => this.close())
    lip.append(title, grip, close)
    bindSheetDrag(lip, {
      height: () => sheet.offsetHeight,
      onMove: (travel) => {
        sheet.style.transform = travelled(travel)
        veil.style.opacity = String(1 - travel / sheet.offsetHeight)
      },
      onEnd: (closes, travel) => {
        sheet.style.transform = ''
        veil.style.opacity = ''
        if (closes) this.close(travel)
        else
          sheet.animate(
            { transform: [travelled(travel), HOME] },
            { duration: WIKI_MOTION.settleMs, easing: 'ease-out' },
          )
      },
    })
    return lip
  }

  /** Sizes the drawer for the screen and lays its wood, one piece, behind the lip and at the page's sides. */
  private place(): void {
    if (!this.parts) return
    const { dialog, sheet, wood } = this.parts
    const { canvas } = this.scene.game
    const art = canvas.clientWidth / this.scene.scale.width
    dialog.style.setProperty('--art', `${art}px`)
    dialog.style.setProperty('--dim', String(WIKI_MOTION.dimAlpha))
    dialog.style.setProperty('--widest', String(WIKI_DRAWER.maxWidth))
    dialog.style.setProperty('--hud', String(this.hudBottom() + WIKI_DRAWER.belowHud))
    const width = Math.ceil(sheet.offsetWidth / art)
    const height = Math.ceil(sheet.offsetHeight / art) + WIKI_DRAWER.under
    wood.replaceChildren(tiledCanvas(this.scene, CARPENTRY_SCENE.frame, width, height, WIKI_DRAWER.wood))
  }

  private rise({ sheet, veil }: OpenDrawer): Animation {
    const { openMs, openEase, fadeMs } = WIKI_MOTION
    if (prefersReducedMotion()) return this.fade([veil, sheet], 0, 1)
    veil.animate({ opacity: [0, 1] }, { duration: fadeMs })
    return sheet.animate({ transform: ['translateY(100%)', HOME] }, { duration: openMs, easing: openEase })
  }

  /** Down from where the finger left it. It stays down (`fill`) until it is taken off the page. */
  private fall({ sheet, veil }: OpenDrawer, from: number): Animation {
    const { closeMs, closeEase } = WIKI_MOTION
    if (prefersReducedMotion()) return this.fade([veil, sheet], 1, 0)
    const timing = { duration: closeMs, easing: closeEase, fill: 'forwards' } as const
    veil.animate({ opacity: [1 - from / sheet.offsetHeight, 0] }, timing)
    return sheet.animate({ transform: [travelled(from), 'translateY(100%)'] }, timing)
  }

  private fade(parts: HTMLElement[], from: number, to: number): Animation {
    const all = parts.map((part) =>
      part.animate({ opacity: [from, to] }, { duration: WIKI_MOTION.fadeMs, fill: 'forwards' }),
    )
    return all.at(-1)!
  }

  private remove(): void {
    const { parts } = this
    if (!parts) return
    this.parts = undefined
    this.closing = false
    parts.page.destroy()
    parts.dialog.remove()
    parts.sleep()
  }
}
