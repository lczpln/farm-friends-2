import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nextEntryStep } from '../../account/entryRoute'
import type { PlayerProfile } from '../../account/AccountGateway'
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

  constructor() {
    super(SCENE_KEY.title)
  }

  init(): void {
    this.leaving = false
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
    const prompt = addText(this, this.scale.width / 2, this.promptY(), HUD_FONT_KEY, ENTRY_TEXT.tapToStart, 0.5, 0.5)
    prompt.setDepth(ENTRY_DEPTH.widgets)
    this.time.addEvent({
      delay: TIMING.promptBlinkMs,
      loop: true,
      callback: () => prompt.setVisible(!prompt.visible),
    })
    this.input.once(Phaser.Input.Events.POINTER_UP, () => void this.continueToGame())
    this.input.keyboard?.once(Phaser.Input.Keyboard.Events.ANY_KEY_UP, () => void this.continueToGame())
    relayoutOnResize(this, () => ({}))
  }

  /** Asks the account backend what the player still lacks and goes there. */
  async continueToGame(): Promise<void> {
    if (this.leaving) return
    this.leaving = true
    const gateway = accountGateway()
    const session = await gateway.getSession().catch(() => null)
    const profile: PlayerProfile | null = session ? await gateway.getProfile().catch(() => null) : null
    goToStep(this, ENTRY_SKIPPED ? 'farm' : nextEntryStep(session, profile), profile)
  }

  private promptY(): number {
    return this.scale.height - LAYOUT.titlePromptFromBottom
  }
}
