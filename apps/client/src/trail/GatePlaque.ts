import type { TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import { HUD_FONT_INFO_KEY, HUD_FONT_KEY, NAME_FONT_KEY } from '../constants/entry'
import { GATE_PLAQUE_SCENE } from '../constants/entryArt'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { FRIENDS_ICON } from '../constants/friends'
import { GATE_CLOSED, GATE_SPRIG_ICONS, GATE_TAG } from '../constants/trail'
import { FEEL } from '../constants/ui'
import { ensureRingedDisc } from '../ui/headPortrait'
import { addIcon } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import { prefersReducedMotion } from '../ui/kit/feel'
import { centreCapitalsOn, centreInkOn } from '../ui/textInk'
import { gatePlaqueLayout, pointPlate, type GatePlaqueLayout } from './gatePlaqueLayout'
import { shortFarmName, shortName } from './gateTagName'
import { GATE_BADGE, type GateBadge } from './TrailGateWatch'

const upperCase = (text: string): string => text.toLocaleUpperCase('pt-BR')

/**
 * The look of one gate's wooden plaque (#639): a container whose origin is its tail's tip. The farm's plank with its
 * medallion and biome sprig stay put; the owner's plate slides under the plank to stay over the mailbox (`pointAt`).
 * `GateTag` shows, moves and stacks it.
 */
export class GatePlaque {
  readonly body: Phaser.GameObjects.Container
  private readonly layout: GatePlaqueLayout
  private readonly plate: Phaser.GameObjects.Container
  private readonly tail: Phaser.GameObjects.Graphics
  /** What the medallion wears until a friend's head replaces it. */
  private readonly badge: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible
  private readonly pulses: Phaser.GameObjects.GameObject[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    gate: TrailGate,
    private readonly sign: GateBadge,
  ) {
    const farm = scene.add.bitmapText(0, 0, HUD_FONT_KEY, upperCase(shortFarmName(gate.farm)))
    const owner = scene.add.bitmapText(0, 0, NAME_FONT_KEY, upperCase(shortName(gate.owner)))
    const sprig = addIcon(scene, 0, 0, GATE_SPRIG_ICONS[gate.biome])
    this.layout = gatePlaqueLayout(farm.width, owner.width, sprig.width)
    const { plank, medallion } = this.layout
    sprig.setPosition(plank.left + plank.width - GATE_TAG.sprig.in, plank.top - GATE_TAG.sprig.up)
    centreCapitalsOn(farm, HUD_FONT_INFO_KEY, 0, plank.top + plank.height / 2 + GATE_TAG.farmNameDropPx)

    this.tail = this.drawTail()
    this.plate = this.buildPlate(owner)
    this.badge = this.buildBadge(sprig)
    const online = gate.online && sign === GATE_BADGE.friend ? this.onlineDot() : []
    this.body = scene.add.container(0, 0, [
      ...(this.badge === sprig ? [] : [sprig]),
      ...this.planks(
        GATE_PLAQUE_SCENE.farm,
        GATE_TAG.plankCorner,
        plank.left,
        plank.top,
        plank.width,
        plank.height,
      ).map((part) => this.wood(part)),
      farm,
      this.plate,
      this.wood(scene.add.image(medallion.x, medallion.y, GATE_PLAQUE_SCENE.medallion)),
      this.disc(),
      this.badge,
      ...online,
    ])
  }

  get extent(): GatePlaqueLayout['extent'] {
    return this.layout.extent
  }

  /** The mailbox is `dx` px right of the plaque's origin: the plate and its tail go to it as far as they can. */
  pointAt(dx: number): void {
    const { plate, tail } = pointPlate(this.layout, dx)
    this.plate.x = plate
    this.tail.x = tail
  }

  /** The owner's painted head takes the medallion. */
  wearHead(key: string): void {
    const { x, y } = this.layout.medallion
    const head = this.scene.add.image(x, y, key).setAlpha(0)
    this.body.addAt(head, this.body.getIndex(this.badge) + 1)
    this.scene.tweens.add({
      targets: head,
      alpha: 1,
      duration: FEEL.popMs,
      onComplete: () => this.badge.setVisible(false),
    })
    this.pulses.push(head)
  }

  destroy(): void {
    for (const pulse of this.pulses) this.scene.tweens.killTweensOf(pulse)
    this.body.destroy()
  }

  /** A closed gate's plank and medallion go grey; the plate stays light, so the owner's name reads (critic r1). */
  private wood(image: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
    return this.sign === GATE_BADGE.closed ? image.setTint(GATE_CLOSED.wood) : image
  }

  /** A plank cut to size from its picture, in the container's space. */
  private planks(key: string, corner: number, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image[] {
    const cut = new CutPaper(this.scene, key, corner, 0).place(x, y, w, h)
    return cut.parts.map((part) => part.setScrollFactor(1))
  }

  /** The owner's light plate: its tail, its wood, the name, and the two clips that hold it to the plank. */
  private buildPlate(owner: Phaser.GameObjects.BitmapText): Phaser.GameObjects.Container {
    const { top, width, height } = this.layout.plate
    centreInkOn(owner, 0, top + height / 2)
    const { inset, width: w, height: h, light, dark } = GATE_TAG.clip
    const rim = GATE_TAG.rimPx / 2
    const clips = this.scene.add.graphics()
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - inset) - w / 2
      const y = top + GATE_TAG.plateLap / 2 - h / 2
      clips.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillRect(x - rim, y - rim, w + rim * 2, h + rim * 2)
      clips.fillStyle(dark).fillRect(x, y, w, h)
      clips.fillStyle(light).fillRect(x, y, w / 2, h - rim)
    }
    const wood = this.planks(GATE_PLAQUE_SCENE.owner, GATE_TAG.plateCorner, -width / 2, top, width, height)
    return this.scene.add.container(0, 0, [this.tail, ...wood, owner, clips])
  }

  /** The plate's tail: a small downward point in its outline, its tip at the plaque's origin. */
  private drawTail(): Phaser.GameObjects.Graphics {
    const { tailHalf: half, tailHeight: h, rimPx: rim } = GATE_TAG
    return this.scene.add
      .graphics()
      .fillStyle(BUBBLE_PAPER_COLOURS.outline)
      .fillTriangle(-half - rim, -h - rim, half + rim, -h - rim, 0, 0)
      .fillStyle(GATE_TAG.tailColour)
      .fillTriangle(-half, -h - rim, half, -h - rim, 0, -rim)
  }

  private disc(): Phaser.GameObjects.Image {
    const { x, y, radius } = this.layout.medallion
    const { key, line, colours } = GATE_TAG.medallionDisc
    ensureRingedDisc(this.scene, key, radius - GATE_TAG.medallionRing, line, colours)
    return this.wood(this.scene.add.image(x, y, key))
  }

  /**
   * Who the gate belongs to at a glance: a padlock once closed, the head's stand-in for a friend, a letter while the
   * owner has not answered the request, a "?" for a stranger. A neighbour nobody may add now wears the farm's own sprig,
   * moved in from the plank's corner: a farm of these parts, never a house, which is the home pin's (critic).
   */
  private buildBadge(sprig: Phaser.GameObjects.Image): Phaser.GameObjects.Image | Phaser.GameObjects.Graphics {
    const { x, y } = this.layout.medallion
    if (this.sign === GATE_BADGE.closed) return addIcon(this.scene, x, y, GATE_CLOSED.icon)
    if (this.sign === GATE_BADGE.friend) return addIcon(this.scene, x, y, GATE_TAG.fallbackIcon)
    if (this.sign === GATE_BADGE.waiting) return addIcon(this.scene, x, y, FRIENDS_ICON.request)
    if (this.sign === GATE_BADGE.neighbour) return sprig.setPosition(x, y)
    const { cell, rows } = GATE_TAG.unknown
    const left = -Math.round((rows[0].length * cell) / 2)
    const top = -Math.round((rows.length * cell) / 2)
    const glyph = this.scene.add.graphics({ x, y }).fillStyle(BUBBLE_PAPER_COLOURS.outline)
    rows.forEach((row, v) =>
      [...row].forEach((dot, u) => dot === 'x' && glyph.fillRect(left + u * cell, top + v * cell, cell, cell)),
    )
    return glyph
  }

  /** A friend playing now: a green dot ringed dark and cream; only a thin green ring breathes out of it. */
  private onlineDot(): Phaser.GameObjects.Graphics[] {
    const { onlineRadius: r, rimPx: rim, onlineOffset: offset, onlineColour } = GATE_TAG
    const x = this.layout.medallion.x - offset
    const y = this.layout.medallion.y + offset
    const dot = this.scene.add.graphics({ x, y })
    dot.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(0, 0, r)
    dot.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(0, 0, r - rim)
    dot.fillStyle(onlineColour).fillCircle(0, 0, r - rim * 2)
    if (prefersReducedMotion()) return [dot]
    const ring = this.scene.add.graphics({ x, y })
    ring.lineStyle(rim, onlineColour).strokeCircle(0, 0, r - rim / 2)
    this.scene.tweens.add({
      targets: ring,
      scale: { from: 1, to: GATE_TAG.onlinePulseTo },
      alpha: { from: 1, to: 0 },
      duration: GATE_TAG.onlinePulseMs,
      ease: 'Sine.easeOut',
      repeat: -1,
    })
    this.pulses.push(ring)
    return [ring, dot]
  }
}
