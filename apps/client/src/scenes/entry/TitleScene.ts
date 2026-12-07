import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nextEntryStep } from '../../account/entryRoute'
import { AccountError, type PlayerProfile } from '../../account/AccountGateway'
import { enterAsDevPlayer } from '../../account/devEntry'
import { DEV_LOGIN_ENABLED } from '../../constants/account'
import { ENTRY_DEPTH, ENTRY_TEXT, HUD_FONT_KEY, LAYOUT, TIMING } from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { addText } from '../../ui/entryText'
import { LoadingBar } from '../../ui/LoadingBar'
import { prepareGameAssets, queueGameAssets } from '../gameAssets'
import { ENTRY_SKIPPED, addBackdrop, addLogo, fadeIn, goToStep, relayoutOnResize } from './entryScreen'

/**
 * The first screen: the farm under the logo while the game loads behind a straw loading bar, then "Toque para
 * começar". A tap sends the player to whatever they still lack (login, character, farm) or into the farm.
 */
export class TitleScene extends Phaser.Scene {
  private bar: LoadingBar | undefined
  private leaving = false
  private prompt: Phaser.GameObjects.BitmapText | undefined
  private blink: Phaser.Time.TimerEvent | undefined

  constructor() {
    super(SCENE_KEY.title)
  }

  init(): void {
    this.leaving = false
    this.prompt = undefined
    this.blink = undefined
  }

  preload(): void {
    addBackdrop(this, ENTRY_SCENE.titleBackdrop)
    addLogo(this)
    this.bar = new LoadingBar(this, this.scale.width / 2, this.promptY())
    this.bar.set(0)
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress: number) => this.bar?.set(progress))
    queueGameAssets(this.load)
  }

  create(): void {
    prepareGameAssets(this)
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
   * so and waits for a tap to try again.
   */
  async continueToGame(): Promise<void> {
    if (this.leaving) return
    this.leaving = true
    try {
      const gateway = accountGateway()
      if (ENTRY_SKIPPED && DEV_LOGIN_ENABLED) await enterAsDevPlayer(gateway)
      const session = await gateway.getSession()
      const profile: PlayerProfile | null = session ? await gateway.getProfile() : null
      goToStep(this, nextEntryStep(session, profile), profile)
    } catch (error) {
      if (!(error instanceof AccountError) || error.code !== 'rede') throw error
      this.leaving = false
      this.showOffline()
    }
  }

  private showOffline(): void {
    if (!this.prompt) {
      this.prompt = addText(this, this.scale.width / 2, this.promptY(), HUD_FONT_KEY, '', 0.5, 0.5)
      this.prompt.setDepth(ENTRY_DEPTH.widgets).setCenterAlign()
    }
    this.blink?.remove()
    this.prompt.setText(ENTRY_TEXT.offline).setVisible(true)
    this.input.removeAllListeners(Phaser.Input.Events.POINTER_UP)
    this.input.keyboard?.removeAllListeners(Phaser.Input.Keyboard.Events.ANY_KEY_UP)
    this.waitForTap()
  }

  private promptY(): number {
    return this.scale.height - LAYOUT.titlePromptFromBottom
  }
}
