import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nextEntryStep } from '../../account/entryRoute'
import { AccountError, type PlayerProfile } from '../../account/AccountGateway'
import { enterAsDevPlayer } from '../../account/devEntry'
import { DEV_LOGIN_ENABLED } from '../../constants/account'
import {
  CONNECTION_NOTICE,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  HUD_FONT_KEY,
  LAYOUT,
  LOADING_HEN,
  TIMING,
} from '../../constants/entry'
import { ConnectionNotice } from '../../ui/ConnectionNotice'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { addText } from '../../ui/entryText'
import { LoadingBar } from '../../ui/LoadingBar'
import { LoadingHen } from '../../ui/LoadingHen'
import { prepareGameAssets, queueGameAssets } from '../gameAssets'
import { ENTRY_SKIPPED, addBackdrop, addLogo, fadeIn, goToStep, relayoutOnResize } from './entryScreen'

/**
 * The first screen: the farm under the logo while the game loads behind a straw loading bar, a hen walking after the
 * straw and pecking at it, then "Toque para começar" (the hen keeps pecking at the bar's end). A tap sends the player
 * to whatever they still lack (login, character, farm) or into the farm.
 */
export class TitleScene extends Phaser.Scene {
  private bar: LoadingBar | undefined
  private hen: LoadingHen | undefined
  private leaving = false
  private prompt: Phaser.GameObjects.BitmapText | undefined
  private blink: Phaser.Time.TimerEvent | undefined
  private notice: ConnectionNotice | undefined
  private retry: Phaser.Time.TimerEvent | undefined

  constructor() {
    super(SCENE_KEY.title)
  }

  init(): void {
    this.hen = undefined
    this.leaving = false
    this.prompt = undefined
    this.blink = undefined
    this.notice = undefined
    this.retry = undefined
  }

  preload(): void {
    addBackdrop(this, ENTRY_SCENE.titleBackdrop)
    addLogo(this)
    this.bar = new LoadingBar(this, this.scale.width / 2, this.promptY())
    this.bar.set(0)
    const bar = this.bar
    this.hen = new LoadingHen(this, {
      startX: bar.innerLeft(),
      footY: bar.top() + LOADING_HEN.footIntoBarPx,
      edgeX: () => bar.fillEdgeX(),
    })
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress: number) => this.bar?.set(progress))
    queueGameAssets(this.load)
  }

  create(): void {
    prepareGameAssets(this)
    if (this.bar) {
      // the bar goes; she walks on to where its end was and pecks there
      const endX = this.bar.innerRight()
      this.hen?.follow({ startX: endX, footY: this.bar.top() + LOADING_HEN.footIntoBarPx, edgeX: () => endX })
    }
    this.bar?.destroy()
    this.bar = undefined
    if (ENTRY_SKIPPED) {
      void this.continueToGame()
      return
    }
    fadeIn(this)
    this.prompt = addText(this, this.scale.width / 2, this.promptY(), HUD_FONT_KEY, ENTRY_TEXT.tapToStart, 0.5, 0.5)
    this.prompt.setDepth(ENTRY_DEPTH.widgets).setCenterAlign()
    const prompt = this.prompt
    this.blink = this.time.addEvent({
      delay: TIMING.promptBlinkMs,
      loop: true,
      callback: () => prompt.setVisible(!prompt.visible),
    })
    this.waitForTap()
    relayoutOnResize(this, () => ({}))
  }

  private waitForTap(): void {
    this.input.once(Phaser.Input.Events.POINTER_UP, () => void this.continueToGame())
    this.input.keyboard?.once(Phaser.Input.Keyboard.Events.ANY_KEY_UP, () => void this.continueToGame())
  }

  /**
   * Asks the server what the player still lacks and goes there. The game is online only: without the server it says
   * so on paper and tries again by itself every few seconds, or at once on a tap.
   */
  async continueToGame(): Promise<void> {
    if (this.leaving) return
    this.leaving = true
    this.retry?.remove()
    this.notice?.showConnecting()
    const startedAt = this.time.now
    try {
      const gateway = accountGateway()
      if (ENTRY_SKIPPED && DEV_LOGIN_ENABLED) await enterAsDevPlayer(gateway)
      const session = await gateway.getSession()
      const profile: PlayerProfile | null = session ? await gateway.getProfile() : null
      goToStep(this, nextEntryStep(session, profile), profile)
    } catch (error) {
      if (!(error instanceof AccountError) || error.code !== 'rede') throw error
      const shownFor = this.notice ? CONNECTION_NOTICE.minConnectingMs : 0
      this.time.delayedCall(Math.max(0, startedAt + shownFor - this.time.now), () => {
        this.leaving = false
        this.showOffline()
      })
    }
  }

  private showOffline(): void {
    this.blink?.remove()
    this.prompt?.setVisible(false)
    const again = this.notice !== undefined
    this.notice ??= new ConnectionNotice(this, this.scale.width / 2, this.promptY(), ENTRY_DEPTH.widgets)
    this.notice.showOffline(again)
    this.input.removeAllListeners(Phaser.Input.Events.POINTER_UP)
    this.input.keyboard?.removeAllListeners(Phaser.Input.Keyboard.Events.ANY_KEY_UP)
    this.waitForTap()
    this.retry = this.time.delayedCall(CONNECTION_NOTICE.retryEveryMs, () => void this.continueToGame())
  }

  private promptY(): number {
    return this.scale.height - LAYOUT.titlePromptFromBottom
  }
}
