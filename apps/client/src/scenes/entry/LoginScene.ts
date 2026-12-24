import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { ENTRY_MUSIC, SOUND } from '../../constants/audio'
import { GameAudio } from '../../audio/GameAudio'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { nextEntryStep } from '../../account/entryRoute'
import { DEV_LOGIN_ENABLED } from '../../constants/account'
import { ENTRY_DEPTH, ENTRY_TEXT, HUD_FONT_KEY, LAYOUT, TIMING } from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { AccountError, type Session } from '../../account/AccountGateway'
import { entrySplash } from '../../ui/entrySplash'
import { Toast } from '../../ui/kit/Toast'
import { PictureButton } from '../../ui/PictureButton'
import { goToStep, relayoutOnResize } from './entryScreen'

/**
 * Sign in: one wood button for Google (the only way in), and a paper one for the development bypass. The title's
 * opening picture stays behind them, so signing in reads as the same screen.
 */
export class LoginScene extends Phaser.Scene {
  private notice!: Toast
  private noticeBottom = 0
  private buttons: PictureButton[] = []

  constructor() {
    super(SCENE_KEY.login)
  }

  create(): void {
    const audio = new GameAudio(this)
    audio.load([SOUND.tap])
    playButtonSounds(this, audio)
    audio.playAcrossScenes(ENTRY_MUSIC)
    const [picture] = entrySplash(this, ENTRY_DEPTH.backdrop)
    const centreX = this.scale.width / 2
    const google = new PictureButton(this, centreX, 0, ENTRY_SCENE.button, ENTRY_TEXT.googleSignIn, HUD_FONT_KEY, () =>
      this.signIn(() => accountGateway().signInWithGoogle()),
    )
    let y = DEV_LOGIN_ENABLED ? this.scale.height - LAYOUT.loginButtonsFromBottom : this.aloneY(picture!, google.height)
    google.container.y = y
    this.buttons = [google]
    if (DEV_LOGIN_ENABLED) {
      y += google.height / 2 + LAYOUT.buttonGap
      const dev = new PictureButton(
        this,
        centreX,
        y,
        ENTRY_SCENE.paperButton,
        ENTRY_TEXT.devSignIn,
        LABEL_FONT_KEY,
        () => this.signIn(() => accountGateway().signInDev()),
      )
      dev.container.y += Math.round(dev.height / 2)
      this.buttons.push(dev)
    }
    for (const button of this.buttons) button.container.setDepth(ENTRY_DEPTH.widgets).setAlpha(0)
    this.tweens.add({ targets: this.buttons.map((button) => button.container), alpha: 1, duration: TIMING.fadeMs })
    this.noticeBottom = google.container.y - google.height / 2 - LAYOUT.loginNoticeGap
    this.notice = new Toast(this, 0, ENTRY_DEPTH.widgets)
    relayoutOnResize(this, () => ({}))
  }

  /** Where the only button goes: near the bottom, or just over the phone picture's flowers and hay, never half on them. */
  private aloneY(picture: Phaser.GameObjects.Image, buttonHeight: number): number {
    const nearBottom = this.scale.height - LAYOUT.loginButtonAloneFromBottom
    if (picture.texture.key !== ENTRY_SCENE.sunrise) return nearBottom
    const propsTop = picture.y + LAYOUT.loginPropsTop * picture.scaleY
    return Math.round(Math.min(nearBottom, propsTop - LAYOUT.buttonGap - buttonHeight / 2))
  }

  private async signIn(attempt: () => Promise<Session | null>): Promise<void> {
    this.setBusy(true)
    this.tell(ENTRY_TEXT.signingIn)
    try {
      // A server sign-in leaves the page for Google's and comes back to the title: nothing more to do here.
      const session = await attempt()
      if (!session) return
      const profile = await accountGateway().getProfile()
      goToStep(this, nextEntryStep(session, profile), profile)
    } catch (error) {
      const offline = error instanceof AccountError && error.code === 'rede'
      this.tell(offline ? ENTRY_TEXT.offlineSignIn : ENTRY_TEXT.signInFailed)
      this.setBusy(false)
    }
  }

  /** On the game's notice paper, just over the button. */
  private tell(message: string): void {
    this.notice.holdAbove(this.noticeBottom, message)
  }

  private setBusy(busy: boolean): void {
    for (const button of this.buttons) button.setEnabled(!busy)
  }
}
