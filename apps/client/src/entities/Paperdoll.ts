import type { Facing } from '@ff2/shared'
import Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import { BAKED_CHARACTER_PREFIX, CHARACTER_CYCLE, WALK_CYCLE_TIME_SCALE } from '../constants/character'
import { bodyKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo, type SheetLook } from './characterLook'
import { addSheetAnimations, type AsepriteSheet, type SheetPoint } from './asepriteSheet'
import { sheetForCycles, type SheetArea } from './sheetCycles'
import { CharacterSheets } from './characterSheets'

const PLAY_ONCE = 0
/** Phaser numbers an animation's frames from 1; the art numbers them from 0. */
const FIRST_ANIMATION_FRAME_INDEX = 1
/** Cycles other than the walk play at the pace they were drawn for. */
const DRAWN_TIME_SCALE = 1
const WHOLE_SOURCE_FRAME = '__BASE'
/** Phaser's built-in empty texture: what the sprite shows until its look is loaded. */
const EMPTY_TEXTURE = '__DEFAULT'
/** The source frame stamped when a look is baked: the part of each layer sheet the doll's cycles take. */
const BAKE_SOURCE_FRAME = 'paperdoll-cycles'
/** Separates a scoped bake's cycles from its layers in the baked texture key. */
const SCOPE_SEPARATOR = '@'

/** A point of the frame on show, in world px, and whether it is in front of the body. */
export interface DollPoint {
  x: number
  y: number
  front: boolean
}

/** How a doll is drawn and kept. */
export interface DollOptions {
  /** Draws the body from other sheets of it (`-retrato`: the character screen's bigger farmer). */
  bodySheetSuffix?: string
  /**
   * Frees the baked look when the last doll wearing it is destroyed (figures that come and go with a map, like the
   * village's NPCs); the player's own doll keeps its look for the next map.
   */
  releases?: boolean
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
/** How many releasing dolls wear each baked look: the last one to let go frees its texture. */
const wearers = new Map<string, number>()
/**
 * Looks bake one after another: a look's layer sheets are tens of MB of video memory each, and a scene that dresses
 * many figures at once (the village's NPCs) held them all together and crashed an iPhone's tab (Lucas 2026-12-12).
 */
let bakeQueue: Promise<unknown> = Promise.resolve()
let looksWaiting = 0

/** Looks asked for and not baked yet (scripted checks wait for a map's figures to be dressed). */
export const dollsDressing = (): number => looksWaiting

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
  /** The cycle last asked for (its tag may wait for the look to load). */
  private cycle: CharacterCycle | undefined
  private look: BakedLook | undefined
  private wanted: SheetLook | undefined
  /** Ready when the look last asked for is on the sprite. */
  ready: Promise<void> = Promise.resolve()
  /** The baked look this doll counts as wearing (releasing dolls only). */
  private worn: string | undefined

  /**
   * `cycles` limits the doll to those cycles (the entry screens only stand idle): only their part of each sheet is
   * baked, so a look changes fast there; the farm's dolls take every cycle.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
    private readonly cycles?: readonly CharacterCycle[],
    private readonly options: DollOptions = {},
  ) {
    this.sprite = scene.add.sprite(0, 0, EMPTY_TEXTURE).setVisible(false)
    if (options.releases) this.sprite.once(Phaser.GameObjects.Events.DESTROY, () => this.letGo())
    this.setLook(look)
  }

  /** Dresses the doll (character creation too): the new look is loaded and baked once, and the cycle keeps playing. */
  setLook(worn: CharacterLook): void {
    const look: SheetLook = { ...worn, body: `${worn.body}${this.options.bodySheetSuffix ?? ''}` }
    this.wanted = look
    const now = bakedLook(this.scene, look, this.cycles)
    if (now) {
      this.apply(now)
      this.ready = Promise.resolve()
      return
    }
    this.ready = loadLook(this.scene, look, this.cycles).then((loaded) => {
      if (this.wanted === look && this.sprite.active) this.apply(loaded)
      // Gone (or dressed again) while its look waited its turn: nobody may wear it.
      else if (this.options.releases) freeIfUnworn(this.scene, loaded.textureKey)
    })
  }

  /** Plays a cycle facing a direction; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.cycle = cycle
    this.playTag(cycleTag(cycle, facing))
    // The walk runs at the pace where its feet hold the ground; every other cycle plays as drawn.
    this.sprite.anims.timeScale = cycle === CHARACTER_CYCLE.walk ? WALK_CYCLE_TIME_SCALE : DRAWN_TIME_SCALE
  }

  /** Plays a cycle once from its first frame (a work action), even if it is the one playing. */
  playOnce(cycle: CharacterCycle, facing: Facing): void {
    const tag = cycleTag(cycle, facing)
    this.cycle = cycle
    this.playing = tag
    this.sprite.anims.timeScale = DRAWN_TIME_SCALE
    if (this.sprite.anims.exists(tag)) this.sprite.play({ key: tag, repeat: PLAY_ONCE }, false)
  }

  /** The walk cycle's frame on show (from 0), or undefined when the doll is not walking. */
  walkFrame(): number | undefined {
    const anims = this.sprite.anims
    if (this.cycle !== CHARACTER_CYCLE.walk || anims.currentAnim?.key !== this.playing || !anims.currentFrame)
      return undefined
    return anims.currentFrame.index - FIRST_ANIMATION_FRAME_INDEX
  }

  /** Holds the frame on show this long, then plays on (a blow's hit pause). */
  hold(scene: Phaser.Scene, ms: number): void {
    const anims = this.sprite.anims
    if (!anims.isPlaying) return
    anims.pause()
    scene.time.delayedCall(ms, () => {
      if (this.sprite.active && anims.isPaused) anims.resume()
    })
  }

  /**
   * Lets the looping cycle on show end its round, then plays `cycle` (a gesture settles into rest instead of
   * snapping out of it mid-move).
   */
  playAfterLoop(cycle: CharacterCycle, facing: Facing): void {
    const tag = cycleTag(cycle, facing)
    if (tag === this.playing) return
    this.playing = tag
    if (!this.sprite.anims.exists(tag)) return
    if (this.sprite.anims.isPlaying) this.sprite.playAfterRepeat(tag)
    else this.sprite.play(tag)
  }

  /** Plays a cycle once, then goes back to `then` (looping). */
  playOnceThen(cycle: CharacterCycle, then: CharacterCycle, facing: Facing): void {
    this.playOnce(cycle, facing)
    this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.play(then, facing))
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
    if (this.options.releases && this.worn !== textureKey) {
      this.letGo()
      this.worn = textureKey
      wearers.set(textureKey, (wearers.get(textureKey) ?? 0) + 1)
    }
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

  /** Stops wearing the baked look; the last wearer frees its texture. */
  private letGo(): void {
    const key = this.worn
    if (key === undefined) return
    this.worn = undefined
    const left = (wearers.get(key) ?? 1) - 1
    if (left > 0) {
      wearers.set(key, left)
      return
    }
    wearers.delete(key)
    freeIfUnworn(this.scene, key)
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
  look: SheetLook,
  cycles: readonly CharacterCycle[] | undefined,
): { info: CharacterLayersInfo; keys: string[]; textureKey: string } {
  const info = scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
  if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
  const keys = layerKeys(look, info)
  const scope = cycles ? `${SCOPE_SEPARATOR}${cycles.join('+')}` : ''
  return { info, keys, textureKey: `${BAKED_CHARACTER_PREFIX}${keys.join('+')}${scope}` }
}

/** Frees a baked look no doll wears. */
function freeIfUnworn(scene: Phaser.Scene, key: string): void {
  if (wearers.has(key)) return
  baked.delete(key)
  if (scene.sys.textures.exists(key)) scene.sys.textures.remove(key)
}

/** The look already baked, or undefined. */
function bakedLook(
  scene: Phaser.Scene,
  look: SheetLook,
  cycles: readonly CharacterCycle[] | undefined,
): BakedLook | undefined {
  const { textureKey } = lookInfo(scene, look, cycles)
  return scene.textures.exists(textureKey) ? baked.get(textureKey) : undefined
}

/** Loads, bakes and drops a look's sheets after the looks asked for before it (bakeQueue). */
function loadLook(
  scene: Phaser.Scene,
  look: SheetLook,
  cycles: readonly CharacterCycle[] | undefined,
): Promise<BakedLook> {
  looksWaiting++
  const turn = bakeQueue.then(() => bakeLook(scene, look, cycles)).finally(() => looksWaiting--)
  bakeQueue = turn.catch(() => undefined)
  return turn
}

/** Loads the look's sheets, bakes the part its cycles take into one texture and drops them before the next look. */
async function bakeLook(
  scene: Phaser.Scene,
  look: SheetLook,
  cycles: readonly CharacterCycle[] | undefined,
): Promise<BakedLook> {
  const already = bakedLook(scene, look, cycles)
  if (already) return already
  const { info, keys, textureKey } = lookInfo(scene, look, cycles)
  await CharacterSheets.of(scene).load(scene, keys)
  const whole = scene.cache.json.get(bodyKey(look)) as AsepriteSheet | undefined
  if (!whole) throw new Error(`no sheet "${bodyKey(look)}": run pnpm art:export`)
  const { sheet, area } = sheetForCycles(whole, cycles)
  bake(scene, textureKey, keys, sheet, area)
  const result = { textureKey, sheet, info, points: pointsByFrame(sheet) }
  baked.set(textureKey, result)
  // The layers are in the baked texture now; drop them after the frame that drew it, before the next look loads.
  await new Promise<void>((resolve) =>
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      dropSheets(scene, keys)
      resolve()
    }),
  )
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

/**
 * Stamps the part `area` of the layer sheets, bottom first, into one texture and gives it the sheet's frames (already
 * placed in that part).
 */
function bake(
  scene: Phaser.Scene,
  textureKey: string,
  layerKeys: readonly string[],
  sheet: AsepriteSheet,
  area: SheetArea,
): void {
  const texture = scene.textures.addDynamicTexture(textureKey, sheet.meta.size.w, sheet.meta.size.h)
  if (!texture) throw new Error(`cannot make texture "${textureKey}"`)
  for (const key of layerKeys) {
    texture.stamp(key, sourceFrame(scene, key, area), 0, 0, { originX: 0, originY: 0 })
  }
  texture.render()
  for (const [name, { frame }] of Object.entries(sheet.frames)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h)
}

/** The frame of a layer sheet that covers `area`: the whole sheet, or a frame cut to that rectangle. */
function sourceFrame(scene: Phaser.Scene, key: string, area: SheetArea): string {
  const source = scene.textures.get(key)
  const whole = source.get(WHOLE_SOURCE_FRAME)
  if (area.x === 0 && area.y === 0 && area.w === whole.width && area.h === whole.height) return WHOLE_SOURCE_FRAME
  const name = `${BAKE_SOURCE_FRAME}:${area.x}:${area.y}:${area.w}:${area.h}`
  if (!source.has(name)) source.add(name, whole.sourceIndex, area.x, area.y, area.w, area.h)
  return name
}

/** Frees a look's layer sheets (texture and atlas JSON, so a later look loads them again cleanly). */
function dropSheets(scene: Phaser.Scene, keys: readonly string[]): void {
  for (const key of keys) {
    if (scene.textures.exists(key)) scene.textures.remove(key)
    if (scene.cache.json.exists(key)) scene.cache.json.remove(key)
  }
}
