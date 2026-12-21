import { baitOf, cropOfSeed, rodOf, spotOf, type LevelUnlock } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../../constants/effects'
import { ICONS_KEY } from '../../constants/entry'
import { NOTICE_SCENE } from '../../constants/entryArt'
import { MYSTERY_COLOUR } from '../../constants/shop'
import { THEFT_ICON } from '../../constants/theft'
import { LEVEL_UP } from '../../constants/levelUp'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addStripAnimation } from '../../entities/asepriteSheet'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'

/**
 * Where an unlock goes when the show ends: into the Bolsa (a seed), the energy bar (more room in it) or the garden
 * gate's sign (a bigger garden, #140). A place stays where it opened.
 */
export type UnlockHome = 'bag' | 'energy' | 'garden' | 'place'

/** What one unlock shows: its icon, its short name, and where it goes. */
export function unlockLook(unlock: LevelUnlock): { iconId: string; name: string; home: UnlockHome } {
  if (unlock.kind === 'theft') return { iconId: THEFT_ICON, name: 'Roubo em visitas liberado', home: 'place' }
  if (unlock.kind === 'energy') {
    return { iconId: LEVEL_UP.energyIcon, name: LEVEL_UP.energyLabel(unlock.amount), home: 'energy' }
  }
  if (unlock.kind === 'plot') return { iconId: LEVEL_UP.plotIcon, name: LEVEL_UP.plotLabel, home: 'garden' }
  if (unlock.kind === 'rod') {
    return { iconId: `ferramenta-vara-${unlock.rodId}`, name: rodOf(unlock.rodId).name, home: 'bag' }
  }
  if (unlock.kind === 'bait') {
    const id = unlock.baitId
    return { iconId: id.startsWith('isca-') ? id : `isca-${id}`, name: baitOf(id).name, home: 'bag' }
  }
  if (unlock.kind === 'decoration') {
    return { iconId: unlock.pieceIds.at(-1)!, name: LEVEL_UP.decorationLabel, home: 'place' }
  }
  if (unlock.kind === 'spot') {
    // A familiar catch until the float icon lands (#406).
    const iconId = unlock.spotId === 'corredeira' ? 'peixe-cascudo' : 'peixe-tilapia'
    return { iconId, name: spotOf(unlock.spotId).name, home: 'place' }
  }
  return { iconId: unlock.seedId, name: cropOfSeed(unlock.seedId)?.name ?? unlock.seedId, home: 'bag' }
}

/** Only items sold in shops get a mystery reveal. Locations, energy and land stay legible throughout. */
export function shopUnlock({ kind }: LevelUnlock): boolean {
  return kind === 'seed' || kind === 'rod' || kind === 'bait' || kind === 'decoration'
}

/**
 * One thing a new Nível opened, as the level-up shows it: its icon at twice its size with its name in ink on a small
 * parchment tag under it (the toasts' paper, cut to size). Placed by the icon's middle; the name keeps its glyphs on
 * whole pixels.
 */
export class UnlockBadge {
  readonly container: Phaser.GameObjects.Container
  private readonly icon: Phaser.GameObjects.Image
  private lock?: Phaser.GameObjects.Image
  private readonly rim: Phaser.GameObjects.Image[] = []
  private readonly stars: Phaser.GameObjects.Image[] = []
  private readonly name: Phaser.GameObjects.BitmapText
  private placeEffect?: Phaser.GameObjects.Sprite
  private sawdust = false
  private readonly tag: CutPaper
  home: UnlockHome = 'bag'

  constructor(private readonly scene: Phaser.Scene) {
    this.icon = scene.add.image(0, 0, ICONS_KEY).setScale(LEVEL_UP.unlockIconScale)
    this.name = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '')
    this.tag = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, 0)
    this.container = scene.add
      .container(0, 0, [...this.tag.parts, this.icon, this.name])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LEVEL_UP.layer.unlock)
      .setVisible(false)
  }

  show(unlock: LevelUnlock, reducedMotion = false): void {
    const look = unlockLook(unlock)
    this.home = look.home
    this.sawdust = unlock.kind === 'decoration'
    const frame = iconFrame(this.scene, look.iconId)
    this.icon.setFrame(frame)
    this.name.setText(look.name)
    const { tagPaddingX: padX, tagPaddingY: padY } = LEVEL_UP
    const width = this.name.width + padX * 2
    const height = this.name.height + padY * 2
    const left = -Math.round(width / 2)
    const top = Math.round(this.icon.displayHeight / 2) + LEVEL_UP.labelGap
    const hidden = !reducedMotion && shopUnlock(unlock)
    this.tag.place(left, top, width, height).setAlpha(hidden ? 0 : 1)
    this.name.setPosition(left + padX, top + padY).setAlpha(hidden ? 0 : 1)
    if (hidden) {
      this.showSilhouette(frame)
      if (!this.lock) {
        this.lock = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, 'cadeado'))
        this.container.add(this.lock)
      }
      this.lock.setPosition(0, 0).setAngle(0).setScale(LEVEL_UP.reveal.lockScale).setAlpha(1).setVisible(true)
    }
    this.container.setScale(1).setAlpha(1).setVisible(true)
  }

  /** A one-pixel gold edge separates the dark silhouette from soil and shadows. Reuse the same four copies. */
  private showSilhouette(frame: number): void {
    const size = LEVEL_UP.unlockIconScale
    if (!this.rim.length) {
      for (const [dx, dy] of [
        [-size, 0],
        [size, 0],
        [0, -size],
        [0, size],
      ] as const) {
        const edge = this.scene.add
          .image(dx, dy, ICONS_KEY)
          .setScale(size)
          .setTintMode(Phaser.TintModes.FILL)
          .setTint(LEVEL_UP.reveal.rim)
        this.container.addAt(edge, 0)
        this.rim.push(edge)
      }
    }
    for (const edge of this.rim) edge.setFrame(frame).setVisible(true)
    this.icon.setTintMode(Phaser.TintModes.FILL).setTint(MYSTERY_COLOUR)
  }

  private uncover(): void {
    this.lock?.setVisible(false)
    for (const edge of this.rim) edge.setVisible(false)
    this.icon.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
  }

  /** The lock leaves inside the icon's bounds. The final name already reserved its full width in show(). */
  release(delay: number, chime: () => void, revealed?: () => void): void {
    if (!this.lock?.visible) return revealed?.()
    const { lift, liftMs, tagMs } = LEVEL_UP.reveal
    this.scene.tweens.add({
      targets: this.lock,
      delay,
      y: -lift,
      angle: 25,
      scale: 0.45,
      alpha: 0,
      duration: liftMs,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.uncover()
        this.scene.tweens.add({
          targets: [this.name, ...this.tag.parts],
          alpha: 1,
          duration: tagMs,
          onComplete: revealed,
        })
        this.glitter()
        chime()
      },
    })
  }

  /** Local coordinates keep the gold burst inside the same row even when a large gain shrinks the stack. */
  private glitter(): void {
    const { sparkScale, sparkMs } = LEVEL_UP.reveal
    const radius = LEVEL_UP.unlockIconHalf
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI * (1 + i / 4)
      const x = Math.round(radius * Math.cos(angle))
      const y = Math.round(radius * Math.sin(angle))
      if (!this.stars[i]) {
        const star = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, LEVEL_UP.feetSparkIcon))
        this.stars.push(star)
        this.container.add(star)
      }
      const star = this.stars[i]!
      star
        .setPosition(Math.round(x / 2), Math.round(y / 2))
        .setScale(sparkScale)
        .setVisible(true)
      this.scene.tweens.add({
        targets: star,
        x,
        y,
        scale: 0,
        duration: sparkMs,
        ease: 'Quad.easeOut',
        onComplete: () => star.setVisible(false),
      })
    }
  }

  /** Returning this badge to the pool must not leave a hidden tag or a pending sound. */
  finishReveal(): void {
    if (!this.lock) return
    this.scene.tweens.killTweensOf([this.lock, this.name, ...this.tag.parts, ...this.stars])
    this.uncover()
    for (const star of this.stars) star.setVisible(false)
    this.tag.setAlpha(1)
    this.name.setAlpha(1)
  }

  /** Across the badge as shown: the wider of the icon and its name's tag (the row lays badges out by it). */
  get width(): number {
    return Math.max(this.icon.displayWidth, this.name.width + LEVEL_UP.tagPaddingX * 2)
  }

  /** From the icon centre down to the bottom of the parchment. */
  get belowCentre(): number {
    return this.name.y + this.name.height + LEVEL_UP.tagPaddingY
  }

  /** The name and its tag go first when the badge flies home: only the icon lands. */
  dropName(ms: number): void {
    this.scene.tweens.add({ targets: [this.name, ...this.tag.parts], alpha: 0, duration: ms })
  }

  fadeInPlace(): void {
    const { key, origin } = this.sawdust ? EFFECT.chips : EFFECT.fishRing
    if (addStripAnimation(this.scene, key)) {
      if (!this.placeEffect) {
        this.placeEffect = this.scene.add.sprite(0, LEVEL_UP.rippleY, key)
        this.container.addAt(this.placeEffect, 0)
      }
      this.placeEffect
        .setVisible(true)
        .setY(this.sawdust ? 0 : LEVEL_UP.rippleY)
        .setOrigin(...origin)
        .setScale(this.sawdust ? LEVEL_UP.sawdustScale : LEVEL_UP.rippleScale)
        .play({ key, timeScale: this.sawdust ? 1 : LEVEL_UP.rippleSpeed, repeat: 0 })
    }
    this.scene.tweens.add({
      targets: this.container,
      delay: LEVEL_UP.placeHoldMs,
      duration: LEVEL_UP.placeFadeMs,
      alpha: 0,
      onComplete: () => this.hide(),
    })
  }

  hide(): void {
    this.finishReveal()
    this.placeEffect?.stop().setVisible(false)
    this.scene.tweens.killTweensOf([this.container, this.name, ...this.tag.parts])
    this.container.setVisible(false)
  }
}
