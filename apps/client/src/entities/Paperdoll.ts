import type { Facing } from '@ff2/shared'
import type Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import { cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'

const MS_PER_SECOND = 1000
const LOOP_FOREVER = -1

/** The part of an Aseprite sheet (hash format) the animations need. */
interface AsepriteSheet {
  frames: Record<string, { duration: number }>
  meta: { frameTags: { name: string; from: number; to: number }[] }
}

/**
 * Gives a sprite its sheet's tags as its own animations (the tag names repeat across the layers' sheets). Built
 * here rather than with Phaser's createFromAseprite, which expects frames named by their number; atelier names
 * them `<tag> <n>`, so the frames are taken in the sheet's order.
 */
function addSheetAnimations(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, key: string): void {
  const sheet = scene.cache.json.get(key) as AsepriteSheet | undefined
  if (!sheet) throw new Error(`no sheet "${key}": run pnpm art:export`)
  const names = Object.keys(sheet.frames)
  for (const tag of sheet.meta.frameTags) {
    const frames = names.slice(tag.from, tag.to + 1)
    const frameMs = sheet.frames[frames[0]!]!.duration
    sprite.anims.create({
      key: tag.name,
      frames: frames.map((frame) => ({ key, frame })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: LOOP_FOREVER,
    })
  }
}

/**
 * A character drawn as atelier's paperdoll: one sprite per layer (bare body, then clothes), all on the same frame
 * so the clothes move with the body. The container sits on the foot; y-sorting sets its depth.
 */
export class Paperdoll {
  readonly container: Phaser.GameObjects.Container
  private sprites: Phaser.GameObjects.Sprite[] = []
  private playing = ''

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
  ) {
    this.container = scene.add.container(0, 0)
    this.setLook(look)
  }

  /** Dresses the doll again (character creation): the layers are rebuilt and the current cycle keeps playing. */
  setLook(look: CharacterLook): void {
    const info = this.scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
    if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
    const [frameWidth, frameHeight] = info.frameArt
    const [footX, footY] = info.pivot
    const keys = layerKeys(look, info)
    for (const sprite of this.sprites) sprite.destroy()
    this.sprites = keys.map((key) => {
      const sprite = this.scene.add.sprite(0, 0, key).setOrigin(footX / frameWidth, footY / frameHeight)
      addSheetAnimations(this.scene, sprite, key)
      return sprite
    })
    this.container.add(this.sprites)
    const playing = this.playing
    this.playing = ''
    if (playing) this.playTag(playing)
  }

  /** Plays a cycle facing a direction on every layer, from the same frame; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.playTag(cycleTag(cycle, facing))
  }

  private playTag(tag: string): void {
    if (tag === this.playing) return
    this.playing = tag
    for (const sprite of this.sprites) sprite.play(tag)
  }
}
