import Phaser from 'phaser'
import { AMBIENT_TEXTURE, FIREFLIES } from '../constants/ambient'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { JAR_CREATURE } from '../constants/porchJar'
import { UI_DEPTH } from '../constants/ui'
import { fireflyGlow } from '../world/ambientShapes'
import { paintFireflyTextures } from '../world/fireflyTextures'
import { restingWing, type Spot } from './jarFlight'

/** How a resting one is seen: how strong a firefly's light is at this hour, and whether glass is in front of it. */
export interface RestLook {
  light: number
  behindGlass: boolean
}

const STEADY: RestLook = { light: 1, behindGlass: false }

/**
 * One butterfly (by day) or firefly (by night) of the porch jar (#206), wherever it shows: at rest on the porch, on the
 * wing round the farmer, by the Nível ring or beside a harvest's XP. Its owner says where it is each frame.
 */
export class JarCreature {
  /** The butterfly, or the firefly's heart. */
  private readonly body: Phaser.GameObjects.Image
  private readonly halo: Phaser.GameObjects.Image | undefined
  private at: Spot = { x: 0, y: 0 }

  constructor(
    scene: Phaser.Scene,
    readonly night: boolean,
    /** 0..1: sets its beats and blinks apart from the others'. */
    private readonly phase = 0,
  ) {
    if (night) {
      paintFireflyTextures(scene)
      const light = (texture: string, colour: number) =>
        scene.add.image(0, 0, texture).setBlendMode(Phaser.BlendModes.ADD).setTint(colour)
      this.halo = light(AMBIENT_TEXTURE.fireflyHalo, FIREFLIES.haloColour)
      this.body = light(AMBIENT_TEXTURE.firefly, JAR_CREATURE.heartColour)
    } else {
      // Never lit as a piece: it must look the same over the ground and on the HUD, for it flies from one to the other.
      this.body = scene.add.image(0, 0, PIECES_ATLAS_KEY, JAR_CREATURE.resting[0]).setLighting(false)
    }
  }

  /** Over the ground: a butterfly sorts among what stands there; a firefly is a light the night never dims. */
  overGround(depth: number): this {
    return this.layer(this.night ? LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP : depth, 1)
  }

  /** On the screen, over UI_DEPTH. */
  onScreen(layer: number): this {
    return this.layer(UI_DEPTH + layer, 0)
  }

  /** Where it is now, on a whole pixel. */
  get spot(): Spot {
    return this.at
  }

  moveTo(x: number, y: number, scale = 1): this {
    this.at = { x: Math.round(x), y: Math.round(y) }
    for (const part of this.parts) part.setPosition(this.at.x, this.at.y).setScale(scale)
    return this
  }

  setVisible(visible: boolean): this {
    for (const part of this.parts) part.setVisible(visible)
    return this
  }

  /** Quite still: wings open, or a steady light. */
  still(light: number): void {
    if (this.night) this.shine(light, STEADY)
    else this.showWing(JAR_CREATURE.resting, 0)
  }

  /** At rest: its wings close and open once in a while, or its light comes and goes. */
  rest(now: number, look: RestLook): void {
    const { restMs, restBeat, glow } = JAR_CREATURE
    if (!this.night) return this.showWing(JAR_CREATURE.resting, restingWing(now, this.phase, restMs, restBeat))
    const blinkMs = glow.blinkMs + this.phase * glow.blinkSpread
    const lit = fireflyGlow(now, this.phase, blinkMs, glow.litShare, glow.fadeMs)
    this.shine(Phaser.Math.Linear(glow.dimmest, 1, lit), look)
  }

  /** Stirring where it is: wings beating, a pixel off its perch with each beat, or all its light. */
  stir(now: number, look: RestLook = STEADY): void {
    if (this.night) return this.shine(1, look)
    const wing = this.beatAt(now, JAR_CREATURE.stirBeatMs)
    this.showWing(JAR_CREATURE.resting, wing)
    this.body.setY(this.at.y - (wing % 2))
  }

  /** On the wing. */
  fly(now: number): void {
    if (this.night) this.shine(1, STEADY)
    else this.showWing(JAR_CREATURE.flying, this.beatAt(now, JAR_CREATURE.beatMs))
  }

  destroy(): void {
    for (const part of this.parts) part.destroy()
  }

  private get parts(): readonly Phaser.GameObjects.Image[] {
    return this.halo ? [this.halo, this.body] : [this.body]
  }

  private layer(depth: number, scrollFactor: number): this {
    for (const part of this.parts) {
      part.setScrollFactor(scrollFactor)
      // Setting a depth, even the same one, has Phaser sort the whole scene again.
      if (part.depth !== depth) part.setDepth(depth)
    }
    return this
  }

  /** The wing picture at `now` in a steady beat. */
  private beatAt(now: number, beatMs: number): number {
    const { beat } = JAR_CREATURE
    return beat[Math.floor(now / beatMs + this.phase * beat.length) % beat.length]!
  }

  private showWing(wings: readonly string[], wing: number): void {
    const frame = wings[wing]!
    if (this.body.frame.name !== frame) this.body.setFrame(frame)
  }

  private shine(share: number, { light, behindGlass }: RestLook): void {
    const alpha = share * light
    this.body.setAlpha(alpha)
    this.halo?.setAlpha(alpha * (behindGlass ? JAR_CREATURE.haloInGlass : JAR_CREATURE.halo))
  }
}
