import { cacheEnabled, downloadGame, missingStartupFiles } from '../gameDownload'
import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nextEntryStep } from '../../account/entryRoute'
import { AccountError, type PlayerProfile } from '../../account/AccountGateway'
import { enterAsDevPlayer } from '../../account/devEntry'
import { DEV_LOGIN_ENABLED } from '../../constants/account'
import { CONNECTION_NOTICE, ENTRY_DEPTH, HUD_FONT_KEY, LAYOUT } from '../../constants/entry'
import { ConnectionNotice } from '../../ui/ConnectionNotice'
import { ATELIER_PACK_JSON_KEY } from '../../constants/assets'
import { AUDIO_MANIFEST_KEY } from '../../constants/audio'
import type { SoundManifest } from '../../audio/soundManifest'
import type { AssetPack } from '../../entities/characterPack'
import { entrySplash } from '../../ui/entrySplash'
import { askAboutAlerts } from '../../push/askAboutAlerts'
import { sendPageSplashBehind } from '../../ui/pageSplash'
import { SCENE_KEY } from '../../constants/scenes'
import { addText, retext } from '../../ui/entryText'
import { LoadingScreen, STARTUP_ASSETS } from '../../ui/LoadingScreen'
import { prepareGameAssets, queueGameAssets, queueGameManifests } from '../gameAssets'
import { ENTRY_SKIPPED, goToStep } from './entryScreen'

const DOWNLOAD_SHARE = STARTUP_ASSETS - 0.1

/** Start the account request in parallel, consuming failures even if the asset load never finishes. */
async function checkAccount() {
  try {
    const gateway = accountGateway()
    if (ENTRY_SKIPPED && DEV_LOGIN_ENABLED) await enterAsDevPlayer(gateway)
    const session = await gateway.getSession()
    const profile: PlayerProfile | null = session ? await gateway.getProfile() : null
    return { session, profile }
  } catch (error) {
    if (error instanceof AccountError && error.code === 'nao-autenticado') return { session: null, profile: null }
    return { error }
  }
}

export class TitleScene extends Phaser.Scene {
  private loading!: LoadingScreen
  private account!: ReturnType<typeof checkAccount>
  private leaving = false
  private notice: ConnectionNotice | undefined
  private retry: Phaser.Time.TimerEvent | undefined

  constructor() {
    super(SCENE_KEY.title)
  }

  init(): void {
    this.account = checkAccount()
    this.leaving = false
    this.notice = undefined
    this.retry = undefined
  }

  preload(): void {
    entrySplash(this, ENTRY_DEPTH.backdrop)
    // Keep HTML over the canvas until Phaser has actually painted the same composition.
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => sendPageSplashBehind())
    this.loading = new LoadingScreen(this, {
      centreX: this.scale.width / 2,
      centreY: this.scale.height - LAYOUT.titlePromptFromBottom,
      depth: ENTRY_DEPTH.characters,
    })
    queueGameManifests(this.load)
  }

  create(): void {
    const pack = this.cache.json.get(ATELIER_PACK_JSON_KEY) as AssetPack | undefined
    const audio = this.cache.json.get(AUDIO_MANIFEST_KEY) as SoundManifest | undefined
    if (this.load.totalFailed > 0 || !pack || !audio) {
      missingStartupFiles(true)
      return
    }
    if (!cacheEnabled) return this.loadPack(pack)
    const x = this.scale.width / 2
    const y = this.loading.barFoot().y
    const status = addText(this, x, y, HUD_FONT_KEY, '').setDepth(ENTRY_DEPTH.widgets).setScale(this.textScale())
    void downloadGame(this.game, pack, audio, (share) => {
      this.loading.reach(share * DOWNLOAD_SHARE)
      const text = share === 1 ? '' : `Baixando arquivos ${Math.floor(share * 100)}%`
      if (status.text !== text) retext(status, text, x, y)
    }).then(() => {
      status.destroy()
      this.loadPack(pack)
    })
  }

  private loadPack(pack: AssetPack): void {
    queueGameAssets(this.load, pack)
    this.loading.follow(this.load, cacheEnabled ? DOWNLOAD_SHARE : 0, STARTUP_ASSETS)
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (missingStartupFiles(this.load.totalFailed > 0)) return
      prepareGameAssets(this)
      this.loading.reach(STARTUP_ASSETS)
      void this.continueToGame()
    })
    this.load.start()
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
    const result = await (this.notice ? checkAccount() : this.account)
    if ('error' in result) {
      const { error } = result
      if (!(error instanceof AccountError) || error.code !== 'rede') throw error
      const shownFor = this.notice ? CONNECTION_NOTICE.minConnectingMs : 0
      this.time.delayedCall(Math.max(0, startedAt + shownFor - this.time.now), () => {
        this.leaving = false
        this.showOffline()
      })
      return
    }
    const step = nextEntryStep(result.session, result.profile)
    if (step === 'farm') await askAboutAlerts(this)
    else this.loading.finish(() => undefined, false)
    goToStep(this, step, result.profile, this.loading.checkpoint())
  }

  private showOffline(): void {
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
}
