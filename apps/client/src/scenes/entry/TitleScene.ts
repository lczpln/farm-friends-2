import { cacheEnabled, downloadGame, missingStartupFiles } from '../gameDownload'
import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { ENTRY_MUSIC, SOUND } from '../../constants/audio'
import { GameAudio } from '../../audio/GameAudio'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { nextEntryStep } from '../../account/entryRoute'
import { AccountError, type PlayerProfile } from '../../account/AccountGateway'
import { enterAsDevPlayer } from '../../account/devEntry'
import { DEV_LOGIN_ENABLED } from '../../constants/account'
import { CONNECTION_NOTICE, ENTRY_DEPTH, ENTRY_TEXT, HUD_FONT_KEY, LAYOUT, TIMING } from '../../constants/entry'
import { ConnectionNotice } from '../../ui/ConnectionNotice'
import { ATELIER_PACK_JSON_KEY } from '../../constants/assets'
import { entrySplash, safeInset } from '../../ui/entrySplash'
import { SCENE_KEY } from '../../constants/scenes'
import { addText, retext } from '../../ui/entryText'
import { LoadingScreen } from '../../ui/LoadingScreen'
import { prepareGameAssets, queueGameAssets } from '../gameAssets'
import { ENTRY_SKIPPED, goToStep, relayoutOnResize } from './entryScreen'

const INITIAL_SHARE = 0.1

/**
 * The first screen: the farm under the logo while the game loads behind a straw loading bar, a hen walking after the
 * straw and pecking at it, then "Toque para começar" (the bar and the hen fade away). A tap sends the player
 * to whatever they still lack (login, character, farm) or into the farm.
 */
export class TitleScene extends Phaser.Scene {
  private loading: LoadingScreen | undefined
  private leaving = false
  private prompt: Phaser.GameObjects.BitmapText | undefined
  private blink: Phaser.Time.TimerEvent | undefined
  private notice: ConnectionNotice | undefined
  private retry: Phaser.Time.TimerEvent | undefined

  constructor() {
    super(SCENE_KEY.title)
  }

  init(): void {
    this.loading = undefined
    this.leaving = false
    this.prompt = undefined
    this.blink = undefined
    this.notice = undefined
    this.retry = undefined
  }

  preload(): void {
    entrySplash(this, ENTRY_DEPTH.backdrop)
    // Keep HTML over the canvas until Phaser has actually painted the same composition.
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => document.getElementById('splash')?.remove())
    const loading = new LoadingScreen(this, {
      centreX: this.scale.width / 2,
      centreY: this.promptY(),
      depth: ENTRY_DEPTH.characters,
    })
    this.loading = loading
    // Before the atelier pack is read, the loader counts only the few files queued so far, so its progress would leap
    // ahead and then fall back once the pack adds its files: the bar starts with the pack.
    let packQueued = false
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress: number) => {
      if (packQueued) loading.reach(cacheEnabled ? progress * INITIAL_SHARE : progress)
    })
    queueGameAssets(this.load, () => (packQueued = true))
  }

  create(): void {
    if (missingStartupFiles(this.load.totalFailed > 0 || !this.cache.json.exists(ATELIER_PACK_JSON_KEY))) return
    prepareGameAssets(this)
    if (!cacheEnabled) return this.readyToPlay()
    const x = this.scale.width / 2
    const y = this.loading!.barFoot().y
    const status = addText(this, x, y, HUD_FONT_KEY, '').setDepth(ENTRY_DEPTH.widgets).setScale(this.textScale())
    void downloadGame((share) => {
      this.loading?.reach(INITIAL_SHARE + share * (1 - INITIAL_SHARE))
      const text = share === 1 ? '' : `Baixando arquivos ${Math.floor(share * 100)}%`
      if (status.text !== text) retext(status, text, x, y)
    }).then(() => {
      status.destroy()
      this.readyToPlay()
    })
  }

  private readyToPlay(): void {
    if (ENTRY_SKIPPED) {
      this.leaveLoader(() => undefined)
      void this.continueToGame()
      return
    }
    const audio = new GameAudio(this)
    audio.load([SOUND.tap])
    playButtonSounds(this, audio)
    audio.playAcrossScenes(ENTRY_MUSIC)
    this.leaveLoader(() => this.showPrompt())
    this.waitForTap()
    relayoutOnResize(this, () => ({}))
  }

  /** "Toque para começar", blinking where the bar was; not over the paper of a try already under way. */
  private showPrompt(): void {
    if (this.leaving || this.notice) return
    this.prompt = addText(this, this.scale.width / 2, this.promptY(), HUD_FONT_KEY, ENTRY_TEXT.tapToStart, 0.5, 0.5)
    this.prompt.setDepth(ENTRY_DEPTH.widgets).setCenterAlign().setScale(this.textScale())
    const prompt = this.prompt
    this.blink = this.time.addEvent({
      delay: TIMING.promptBlinkMs,
      loop: true,
      callback: () => prompt.setVisible(!prompt.visible),
    })
  }

  /** The loader leaves over the steady backdrop (no fade-in here, the picture has been on screen since the load began). */
  private leaveLoader(then: () => void): void {
    const loading = this.loading
    this.loading = undefined
    if (loading) loading.finish(then)
    else then()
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
    this.notice ??= new ConnectionNotice(this, this.scale.width / 2, this.scale.height * 0.48, ENTRY_DEPTH.widgets)
    this.notice.showOffline(again)
    this.input.removeAllListeners(Phaser.Input.Events.POINTER_UP)
    this.input.keyboard?.removeAllListeners(Phaser.Input.Keyboard.Events.ANY_KEY_UP)
    this.waitForTap()
    this.retry = this.time.delayedCall(CONNECTION_NOTICE.retryEveryMs, () => void this.continueToGame())
  }

  /** Narrow high-DPI windows sometimes use a half-size game canvas in CSS pixels. */
  private textScale(): number {
    return Math.min(1.5, Math.max(1, 0.8 / this.scale.zoom))
  }

  private promptY(): number {
    const { height } = this.scale
    return height - Math.max(height * 0.065, safeInset(this, 'bottom') + LAYOUT.titlePromptFromBottom * 0.6)
  }
}
