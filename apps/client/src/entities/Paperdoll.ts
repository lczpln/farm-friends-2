import type { Facing } from '@ff2/shared'
import type Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import { BAKED_CHARACTER_PREFIX } from '../constants/character'
import { bodyKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'

const MS_PER_SECOND = 1000
const LOOP_FOREVER = -1
const WHOLE_SOURCE_FRAME = '__BASE'

/** The part of an Aseprite sheet (hash format) the game needs. */
interface AsepriteSheet {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; duration: number }>
  meta: { size: { w: number; h: number }; frameTags: { name: string; from: number; to: number }[] }
}

/**
 * A character drawn as atelier's paperdoll: the bare body and the clothes worn, by their layer. Every layer sheet
 * has the same frames at the same places, so the look is baked once into one texture (each sheet stamped over the
 * one below): one sprite and one texture per character, whatever it wears.
 */
export class Paperdoll {
  readonly sprite: Phaser.GameObjects.Sprite
  private playing = ''

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
  ) {
    this.sprite = scene.add.sprite(0, 0, bakeLook(scene, look).textureKey)
    this.setLook(look)
  }

  /** Dresses the doll again (character creation): the new look is baked (once per look) and the cycle keeps playing. */
  setLook(look: CharacterLook): void {
    const { textureKey, sheet, info } = bakeLook(this.scene, look)
    const [frameWidth, frameHeight] = info.frameArt
    const [footX, footY] = info.pivot
    this.sprite.setTexture(textureKey).setOrigin(footX / frameWidth, footY / frameHeight)
    addSheetAnimations(this.sprite, textureKey, sheet)
    const playing = this.playing
    this.playing = ''
    if (playing) this.playTag(playing)
  }

  /** Plays a cycle facing a direction; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.playTag(cycleTag(cycle, facing))
  }

  private playTag(tag: string): void {
    if (tag === this.playing) return
    this.playing = tag
    this.sprite.play(tag)
  }
}

/** The look's texture (baked the first time a look is worn), with the sheet and layer info it was baked from. */
function bakeLook(
  scene: Phaser.Scene,
  look: CharacterLook,
): { textureKey: string; sheet: AsepriteSheet; info: CharacterLayersInfo } {
  const info = scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
  if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
  const sheet = scene.cache.json.get(bodyKey(look)) as AsepriteSheet | undefined
  if (!sheet) throw new Error(`no sheet "${bodyKey(look)}": run pnpm art:export`)
  const keys = layerKeys(look, info)
  const textureKey = `${BAKED_CHARACTER_PREFIX}${keys.join('+')}`
  if (!scene.textures.exists(textureKey)) bake(scene, textureKey, keys, sheet)
  return { textureKey, sheet, info }
}

/** Stamps the layer sheets bottom first into one texture and gives it the sheets' frames. */
function bake(scene: Phaser.Scene, textureKey: string, layerKeys: readonly string[], sheet: AsepriteSheet): void {
  const texture = scene.textures.addDynamicTexture(textureKey, sheet.meta.size.w, sheet.meta.size.h)
  if (!texture) throw new Error(`cannot make texture "${textureKey}"`)
  for (const key of layerKeys) texture.stamp(key, WHOLE_SOURCE_FRAME, 0, 0, { originX: 0, originY: 0 })
  texture.render()
  for (const [name, { frame }] of Object.entries(sheet.frames)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h)
}

/**
 * Gives the sprite the sheet's tags as animations. Built here rather than with Phaser's createFromAseprite, which
 * expects frames named by their number; atelier names them `<tag> <n>`, so the frames are taken in the sheet's order.
 */
function addSheetAnimations(sprite: Phaser.GameObjects.Sprite, textureKey: string, sheet: AsepriteSheet): void {
  const names = Object.keys(sheet.frames)
  for (const tag of sheet.meta.frameTags) {
    // A new look replaces the tag's frames: the sprite keeps one animation per tag name.
    sprite.anims.remove(tag.name)
    const frames = names.slice(tag.from, tag.to + 1)
    const frameMs = sheet.frames[frames[0]!]!.duration
    sprite.anims.create({
      key: tag.name,
      frames: frames.map((frame) => ({ key: textureKey, frame })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: LOOP_FOREVER,
    })
  }
}
