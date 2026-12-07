import type { Facing } from '@ff2/shared'
import Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import { BAKED_CHARACTER_PREFIX } from '../constants/character'
import { bodyKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'
import { CharacterSheets } from './characterSheets'

const MS_PER_SECOND = 1000
const LOOP_FOREVER = -1
const PLAY_ONCE = 0
const WHOLE_SOURCE_FRAME = '__BASE'
/** Phaser's built-in empty texture: what the sprite shows until its look is loaded. */
const EMPTY_TEXTURE = '__DEFAULT'

/** The part of an Aseprite sheet (hash format) the game needs. */
interface AsepriteSheet {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; duration: number }>
  meta: {
    size: { w: number; h: number }
    frameTags: { name: string; from: number; to: number; direction?: string; repeat?: string }[]
    /** Where each held piece's hand and anchors are, per frame (frame counted in the whole sheet, art px of the frame). */
    points?: SheetPoint[]
  }
}
/** A point of a frame (atelier `meta.points`): a held piece's hand or one of its anchors, like `regador.bico`. */
interface SheetPoint {
  frame: number
  name: string
  x: number
  y: number
  front: boolean
}
/** A point of the frame on show, in world px, and whether it is in front of the body. */
export interface DollPoint {
  x: number
  y: number
  front: boolean
}

/** A look baked into one texture, with the sheet its frames and tags come from. */
interface BakedLook {
  textureKey: string
  sheet: AsepriteSheet
  info: CharacterLayersInfo
  /** The sheet's points by frame name, then by point name. */
  points: Map<string, Map<string, SheetPoint>>
}
/** Looks baked so far, by baked texture key (their layer sheets are dropped once baked). */
const baked = new Map<string, BakedLook>()

/**
 * A character drawn as atelier's paperdoll: the bare body and the clothes worn, by their layer. Every layer sheet
 * has the same frames at the same places, so the look is baked once into one texture (each sheet stamped over the
 * one below): one sprite and one texture per character, whatever it wears. A look's sheets are loaded when it is
 * first worn and dropped once baked (the sheets hold every cycle in eight directions: a few MB of video memory each);
 * until then the sprite shows nothing.
 */
export class Paperdoll {
  readonly sprite: Phaser.GameObjects.Sprite
  private playing = ''
  private look: BakedLook | undefined
  private wanted: CharacterLook | undefined
  /** Ready when the look last asked for is on the sprite. */
  ready: Promise<void> = Promise.resolve()

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
  ) {
    this.sprite = scene.add.sprite(0, 0, EMPTY_TEXTURE).setVisible(false)
    this.setLook(look)
  }

  /** Dresses the doll (character creation too): the new look is loaded and baked once, and the cycle keeps playing. */
  setLook(look: CharacterLook): void {
    this.wanted = look
    const now = bakedLook(this.scene, look)
    if (now) {
      this.apply(now)
      this.ready = Promise.resolve()
      return
    }
    this.ready = loadLook(this.scene, look).then((loaded) => {
      if (this.wanted === look && this.sprite.active) this.apply(loaded)
    })
  }

  /** Plays a cycle facing a direction; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.playTag(cycleTag(cycle, facing))
  }

  /** Plays a cycle once from its first frame (a work action), even if it is the one playing. */
  playOnce(cycle: CharacterCycle, facing: Facing): void {
    const tag = cycleTag(cycle, facing)
    this.playing = tag
    if (this.sprite.anims.exists(tag)) this.sprite.play({ key: tag, repeat: PLAY_ONCE }, false)
  }

  /**
   * Where a point of the frame on show is (a held piece's anchor, like `regador.bico`), in world px: effects start
   * there (the can's stream from its spout). Undefined when the frame has no such point.
   */
  pointOf(name: string): DollPoint | undefined {
    const frame = this.sprite.frame.name
    const point = this.look?.points.get(frame)?.get(name)
    if (!point || !this.look) return undefined
    const [footX, footY] = this.look.info.pivot
    return {
      x: this.sprite.x + (point.x - footX) * this.sprite.scaleX,
      y: this.sprite.y + (point.y - footY) * this.sprite.scaleY,
      front: point.front,
    }
  }

  private apply(look: BakedLook): void {
    const { textureKey, sheet, info } = look
    this.look = look
    const [frameWidth, frameHeight] = info.frameArt
    const [footX, footY] = info.pivot
    this.sprite
      .setTexture(textureKey)
      .setOrigin(footX / frameWidth, footY / frameHeight)
      .setVisible(true)
    addSheetAnimations(this.sprite, textureKey, sheet)
    const playing = this.playing
    this.playing = ''
    if (playing) this.playTag(playing)
  }

  private playTag(tag: string): void {
    if (tag === this.playing) return
    this.playing = tag
    if (this.sprite.anims.exists(tag)) this.sprite.play(tag)
  }
}

/** The look's layer table (eager: atelier's camadas.json) and its baked texture key. */
function lookInfo(
  scene: Phaser.Scene,
  look: CharacterLook,
): { info: CharacterLayersInfo; keys: string[]; textureKey: string } {
  const info = scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
  if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
  const keys = layerKeys(look, info)
  return { info, keys, textureKey: `${BAKED_CHARACTER_PREFIX}${keys.join('+')}` }
}

/** The look already baked, or undefined. */
function bakedLook(scene: Phaser.Scene, look: CharacterLook): BakedLook | undefined {
  const { textureKey } = lookInfo(scene, look)
  return scene.textures.exists(textureKey) ? baked.get(textureKey) : undefined
}

/** Loads the look's sheets, bakes them into one texture and drops them. */
async function loadLook(scene: Phaser.Scene, look: CharacterLook): Promise<BakedLook> {
  const { info, keys, textureKey } = lookInfo(scene, look)
  await CharacterSheets.of(scene).load(scene, keys)
  const already = bakedLook(scene, look)
  if (already) return already
  const sheet = scene.cache.json.get(bodyKey(look)) as AsepriteSheet | undefined
  if (!sheet) throw new Error(`no sheet "${bodyKey(look)}": run pnpm art:export`)
  bake(scene, textureKey, keys, sheet)
  const result = { textureKey, sheet, info, points: pointsByFrame(sheet) }
  baked.set(textureKey, result)
  // The layers are in the baked texture now; drop them after the frame that drew it.
  scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => dropSheets(scene, keys))
  return result
}

/** The sheet's points keyed by frame name (the sheet counts frames in its own order) and point name. */
function pointsByFrame(sheet: AsepriteSheet): Map<string, Map<string, SheetPoint>> {
  const names = Object.keys(sheet.frames)
  const byFrame = new Map<string, Map<string, SheetPoint>>()
  for (const point of sheet.meta.points ?? []) {
    const frame = names[point.frame]
    if (frame === undefined) continue
    const points = byFrame.get(frame) ?? new Map<string, SheetPoint>()
    points.set(point.name, point)
    byFrame.set(frame, points)
  }
  return byFrame
}

/** Stamps the layer sheets bottom first into one texture and gives it the sheets' frames. */
function bake(scene: Phaser.Scene, textureKey: string, layerKeys: readonly string[], sheet: AsepriteSheet): void {
  const texture = scene.textures.addDynamicTexture(textureKey, sheet.meta.size.w, sheet.meta.size.h)
  if (!texture) throw new Error(`cannot make texture "${textureKey}"`)
  for (const key of layerKeys) texture.stamp(key, WHOLE_SOURCE_FRAME, 0, 0, { originX: 0, originY: 0 })
  texture.render()
  for (const [name, { frame }] of Object.entries(sheet.frames)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h)
}

/** Frees a look's layer sheets (texture and atlas JSON, so a later look loads them again cleanly). */
function dropSheets(scene: Phaser.Scene, keys: readonly string[]): void {
  for (const key of keys) {
    if (scene.textures.exists(key)) scene.textures.remove(key)
    if (scene.cache.json.exists(key)) scene.cache.json.remove(key)
  }
}

/**
 * Gives the sprite the sheet's tags as animations. Built here rather than with Phaser's createFromAseprite, which
 * expects frames named by their number; atelier names them `<tag> <n>`, so the frames are taken in the sheet's order.
 * Each frame keeps its own duration (work cycles hold the blow longer than the wind-up).
 */
function addSheetAnimations(sprite: Phaser.GameObjects.Sprite, textureKey: string, sheet: AsepriteSheet): void {
  const names = Object.keys(sheet.frames)
  for (const tag of sheet.meta.frameTags) {
    // A new look replaces the tag's frames: the sprite keeps one animation per tag name.
    sprite.anims.remove(tag.name)
    const frames = names.slice(tag.from, tag.to + 1)
    // The shortest frame sets the rate; longer frames add their extra time.
    const frameMs = Math.min(...frames.map((frame) => sheet.frames[frame]!.duration))
    sprite.anims.create({
      key: tag.name,
      frames: frames.map((frame) => ({
        key: textureKey,
        frame,
        duration: sheet.frames[frame]!.duration - frameMs,
      })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: LOOP_FOREVER,
    })
  }
}
