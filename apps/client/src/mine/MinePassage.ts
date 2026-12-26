import { PASSAGE_ROCK, vec2, type MapPiece, type MinePassageView, type Vec2, type WildSpot } from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { MINE_PASSAGE_TARGET, MINE_STAIR_TARGET } from '../constants/interaction'
import { PIECE_LIGHTS } from '../constants/lighting'
import {
  MINE_PASSAGE_FRAME,
  MINE_PASSAGE_PIECE_ID,
  MINE_STAIR_FRAME,
  MINE_TEXT,
  PASSAGE_BAR,
  PASSAGE_BREAK_FEEL,
} from '../constants/mine'
import type { WorkEffects } from '../farm/WorkEffects'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'
import type { WorldLighting } from '../world/WorldLighting'
import { PassageBar } from './PassageBar'

/** What else follows the passage rock: its taps, and the work on it stopping once it breaks. */
export interface MinePassageHooks {
  /** The rock or the stair takes taps under this target. */
  standing: (piece: MapPiece, image: Phaser.GameObjects.Image, target: string) => void
  /** The piece takes no more taps (it broke, or a new day drew another). */
  gone: (pieceId: number) => void
  /** The rock just broke on screen: the farmer stops swinging at it. */
  opened: () => void
}

/** What the passage needs from the mine scene. */
export interface MinePassageParts {
  scene: Phaser.Scene
  shadows: GroundShadows
  lighting: WorldLighting
  effects: WorkEffects
  audio: GameAudio
  toast: Toast
  hooks: MinePassageHooks
}

/**
 * The floor's passage rock on screen (#183), from the room's state: the cracked boulder with the cold light leaking
 * from its crack, everyone's blows on a blue bar framed in slate over it, and, once broken, the open stair in its place. A break
 * seen on screen plays the `quebrar` beat in code (strain, flash, chips and dust, the pieces sinking into the hole, the
 * camera shaking) and the stair pops up (`aparecer`), with the breaking sound and "A passagem abriu!" for everyone on
 * the floor. Arriving at a floor whose stair is already open simply shows the stair.
 */
export class MinePassage {
  private image: Phaser.GameObjects.Image | undefined
  private bar: PassageBar | undefined
  private lights: object[] = []
  /** What the screen shows: the spot (null: none on this floor) and whether the stair is open. */
  private spot: WildSpot | null = null
  private open = false
  /** The blow that breaks it is on its way: nobody strikes it again. */
  private isGiving = false
  /** The blows everyone gave it today. */
  private hits = 0
  /** Someone is hitting the rock now (the room's hitters). */
  private beingHit = false
  /** Scene time until which the crowd's names stay quiet after the break (its show plays first). */
  private quietUntil = 0

  constructor(private readonly parts: MinePassageParts) {}

  /**
   * The room's passage now (each frame): a new spot is laid, a break is played, the bar follows the blows. With another
   * player's last blow still on its way (`isBlowComing`) the rock breaks as it lands.
   */
  update(view: MinePassageView | undefined, isBlowComing = false): void {
    if (!view?.here) {
      this.clear()
      return
    }
    this.hits = view.hits
    if (!this.spot || this.spot.position.x !== view.x || this.spot.position.y !== view.y) {
      this.lay(view)
      return
    }
    this.isGiving = view.open && !this.open && isBlowComing
    if (this.isGiving) return
    if (view.open && !this.open) this.breakOpen()
    else if (!view.open && this.open) this.lay(view)
    this.beingHit = !this.open && view.hitters > 0
    if (!this.open) this.bar?.set(view.hits, view.hitters)
  }

  /** The rock's foot (tiles) while someone hits it, else null: the crowd round it keeps its names quiet. */
  get hitAt(): Readonly<Vec2> | null {
    const quiet = this.beingHit || this.parts.scene.time.now < this.quietUntil
    return quiet && this.spot ? this.spot.position : null
  }

  /** The rock to swing at (null when the floor has none, or the stair is open). */
  get rockSpot(): WildSpot | null {
    return this.open || this.isGiving ? null : this.spot
  }

  /** The open stair's spot (null while the rock stands). */
  get stairSpot(): WildSpot | null {
    return this.open ? this.spot : null
  }

  get rockImage(): Phaser.GameObjects.Image | undefined {
    return this.open ? undefined : this.image
  }

  /** The blows it still takes, whoever gives them. */
  get hitsLeft(): number {
    return Math.max(0, PASSAGE_ROCK.hits - this.hits)
  }

  /** Lays the rock, or the stair if it is already open, with no show (arriving, or the 05:00 draw). */
  private lay(view: MinePassageView): void {
    this.clear()
    const position = vec2(view.x, view.y)
    this.spot = {
      id: MINE_PASSAGE_PIECE_ID,
      frame: MINE_PASSAGE_FRAME,
      position,
      u: Math.floor(view.x),
      v: Math.floor(view.y),
    }
    this.open = view.open
    this.place(view.open ? MINE_STAIR_FRAME : MINE_PASSAGE_FRAME)
    if (view.open) return
    const top = this.image!.y - this.image!.displayHeight * this.image!.originY
    this.bar = new PassageBar(this.parts.scene, { x: this.image!.x, y: top - PASSAGE_BAR.overRock })
    this.bar.set(view.hits, view.hitters)
  }

  /** Puts the frame's piece on the spot with its shadow, its lights and its taps. */
  private place(frame: string): Phaser.GameObjects.Image {
    const { scene, shadows, lighting, hooks } = this.parts
    const spot = this.spot!
    const piece: MapPiece = { id: MINE_PASSAGE_PIECE_ID, piece: frame, position: spot.position, footprint: [] }
    const image = addPieceImage(scene, piece)
    this.image = image
    const atlas = scene.textures.get(PIECES_ATLAS_KEY)
    shadows.replace(piece.id, shadowStampOf(atlas, frame, piece, image.x, image.y))
    this.lights = (PIECE_LIGHTS[frame] ?? []).map((light) =>
      lighting.addLight(image.x + light.x, image.y + light.y, light.kind),
    )
    hooks.standing(piece, image, frame === MINE_STAIR_FRAME ? MINE_STAIR_TARGET : MINE_PASSAGE_TARGET)
    return image
  }

  /** Takes the piece, its shadow, lights, bar and taps away. */
  private clear(): void {
    const { shadows, lighting, hooks } = this.parts
    if (this.spot) {
      hooks.gone(MINE_PASSAGE_PIECE_ID)
      shadows.replace(MINE_PASSAGE_PIECE_ID, null)
    }
    for (const light of this.lights) lighting.removeLight(light)
    this.lights = []
    this.image?.destroy()
    this.image = undefined
    this.bar?.destroy()
    this.bar = undefined
    this.spot = null
    this.open = false
    this.isGiving = false
  }

  /**
   * The rock breaks on screen: it strains, flashes, shatters into chips and dust while the camera shakes, its pieces
   * sink into the hole, and the stair pops up in its place. Everyone on the floor hears it and reads the toast.
   */
  private breakOpen(): void {
    const { scene, lighting, hooks, audio, toast } = this.parts
    const feel = PASSAGE_BREAK_FEEL
    const rock = this.image!
    const spot = this.spot!
    this.open = true
    this.quietUntil = scene.time.now + feel.namesBackAfterMs
    hooks.gone(MINE_PASSAGE_PIECE_ID)
    hooks.opened()
    this.bar?.hide()
    for (const light of this.lights) lighting.removeLight(light)
    this.lights = []
    const restX = rock.x
    scene.tweens.killTweensOf(rock)
    // The strain: a quick shake in whole pixels.
    feel.strainSteps.forEach((dx, i) => scene.time.delayedCall(i * feel.strainStepMs, () => rock.setX(restX + dx)))
    scene.time.delayedCall(feel.strainMs, () => {
      rock.setX(restX)
      rock.setTintMode(Phaser.TintModes.FILL).setTint(feel.flashColour)
      scene.time.delayedCall(feel.flashMs, () => rock.setTintMode(Phaser.TintModes.MULTIPLY).clearTint())
      audio.play(SOUND.rockBreaks)
      const camera = scene.cameras.main
      camera.shake(feel.cameraShakeMs, feel.cameraShakePx / Math.max(1, camera.width), true)
      this.throwRound(spot.position, feel.chips, feel.stoneChips)
      this.throwRound(spot.position, feel.puffs, feel.dust)
      scene.tweens.add({
        targets: rock,
        y: rock.y + feel.fallPx,
        scale: feel.fallScale,
        alpha: 0,
        duration: feel.fallMs,
        ease: 'Quad.easeIn',
        onComplete: () => rock.destroy(),
      })
      scene.time.delayedCall(feel.stairAfterMs, () => this.stairAppears())
      toast.show(MINE_TEXT.passageOpened)
    })
  }

  /** The open stair pops up from its foot with an overshoot, in a ring of dust (`aparecer`). */
  private stairAppears(): void {
    if (!this.open || !this.spot) return
    const feel = PASSAGE_BREAK_FEEL
    this.parts.shadows.replace(MINE_PASSAGE_PIECE_ID, null)
    const stair = this.place(MINE_STAIR_FRAME)
    stair.setScale(feel.stairFromScale)
    this.parts.scene.tweens.add({ targets: stair, scale: 1, duration: feel.stairMs, ease: feel.stairEase })
    this.throwRound(this.spot.position, feel.puffs, feel.dust)
  }

  /** Plays an effect `count` times round a foot (tiles), evenly about it. */
  private throwRound(at: Vec2, count: number, effect: typeof PASSAGE_BREAK_FEEL.dust): void {
    const reach = PASSAGE_BREAK_FEEL.spreadTiles
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * (i + 0.5)) / count
      this.parts.effects.playAtPoint(effect, at.x + Math.cos(angle) * reach, at.y + Math.sin(angle) * reach)
    }
  }
}
