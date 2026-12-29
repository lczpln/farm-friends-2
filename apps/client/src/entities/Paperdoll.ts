import type { Facing, Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import {
  BAKED_CHARACTER_PREFIX,
  CHARACTER_CYCLE,
  CYCLE_DRAWING_ORDER,
  WALK_CYCLE_TIME_SCALE,
} from '../constants/character'
import { bodyKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'
import { addSheetAnimations, type AsepriteSheet, type SheetPoint } from './asepriteSheet'
import { BakeQueue } from './BakeQueue'
import { sheetForCycles, type SheetArea } from './sheetCycles'
import { frameHasPixels, isTrimmedSheet, planPackedBake } from './packedBake'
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

/** A baked look texture shared by any dolls wearing it, freed when its last wearer switches looks or is destroyed. */
interface BakedLookEntry {
  textureKey: string
  sheet: AsepriteSheet
  info: CharacterLayersInfo
  /** The sheet's points by frame name, then by point name. */
  points: Map<string, Map<string, SheetPoint>>
  refs: number
}

interface BakedLookCache {
  entries: Map<string, BakedLookEntry>
  queue: BakeQueue<BakedLookEntry>
}

/** A look a doll asks for. */
interface LookRequest {
  scene: Phaser.Scene
  look: CharacterLook
  cycles: readonly CharacterCycle[] | undefined
  /** False once the doll wants another look or is gone. */
  wanted: () => boolean
  /** Takes the look's layer sheets once it is baked: calling `release` frees them. */
  takeSheets: (release: () => void) => void
}

const caches = new WeakMap<Phaser.Game, BakedLookCache>()

function cacheOf(game: Phaser.Game): BakedLookCache {
  let cache = caches.get(game)
  if (!cache) {
    cache = { entries: new Map(), queue: new BakeQueue() }
    caches.set(game, cache)
  }
  return cache
}

/** Looks asked for and not baked yet (scripted checks wait for a map's figures to be dressed). */
export const dollsDressing = (game: Phaser.Game): number => caches.get(game)?.queue.size ?? 0

/**
 * A character drawn as atelier's paperdoll: the bare body and the clothes worn, by their layer. Every layer sheet
 * has the same frames at the same places, so the look is baked once into one texture (each sheet stamped over the
 * one below): one sprite and one texture per character, whatever it wears. Layer sheets are loaded on demand and
 * dropped after baking; baked textures are reference-counted per game and freed when no doll wears them.
 */
export class Paperdoll {
  readonly sprite: Phaser.GameObjects.Sprite
  private playing = ''
  /** The cycle last asked for (its tag may wait for the look to load). */
  private cycle: CharacterCycle | undefined
  private held: BakedLookEntry | undefined
  private wanted: CharacterLook | undefined
  /** Frees the layer sheets a doll that keeps them holds. */
  private releaseSheets: () => void = () => undefined
  /** How far from its foot the doll is drawn (px). */
  private offsetX = 0
  private offsetY = 0
  /** Ready when the look last asked for is on the sprite. */
  ready: Promise<void> = Promise.resolve()

  /**
   * `cycles` limits the doll to those cycles (the entry screens only stand idle): only their part of each sheet is
   * baked, so a look changes fast there; the farm's dolls take every cycle. `keepsSheets` holds a look's layer sheets
   * until the next look has taken its own: a farmer being dressed piece by piece loads only what changed.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
    private cycles?: readonly CharacterCycle[],
    private readonly keepsSheets = false,
  ) {
    this.sprite = scene.add.sprite(0, 0, EMPTY_TEXTURE).setVisible(false)
    this.sprite.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.wanted = undefined
      this.releaseHeld()
      this.releaseSheets()
    })
    this.setLook(look)
  }

  /** Dresses the doll (character creation too): the new look is loaded and baked once, and the cycle keeps playing. `cycles`: what it plays from now on. */
  setLook(look: CharacterLook, cycles = this.cycles): void {
    this.wanted = look
    this.cycles = cycles
    const { textureKey } = lookInfo(this.scene, look, this.cycles)
    if (this.held?.textureKey === textureKey) {
      this.ready = Promise.resolve()
      return
    }
    const existing = retainBaked(this.scene, textureKey)
    if (existing) {
      this.apply(existing)
      this.ready = Promise.resolve()
      return
    }
    const { scene } = this
    const wanted = () => this.wanted === look
    const takeSheets = (release: () => void) => this.takeSheets(release)
    this.ready = acquireBakedLook({ scene, look, cycles, wanted, takeSheets }).then((loaded) => {
      if (!loaded) return
      if (this.wanted === look && this.sprite.active) {
        this.apply(loaded)
      } else {
        releaseBaked(this.scene, loaded)
      }
    })
  }

  /** Plays a cycle facing a direction; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.cycle = cycle
    this.playTag(cycleTag(cycle, facing))
    // The walk runs at the pace where its feet hold the ground; every other cycle plays as drawn.
    this.sprite.anims.timeScale = cycle === CHARACTER_CYCLE.walk ? WALK_CYCLE_TIME_SCALE : DRAWN_TIME_SCALE
  }

  /** Show an art frame without starting the underlying loop. Retry naturally while the outfit loads. */
  pose(cycle: CharacterCycle, facing: Facing, index: number): void {
    const frame = this.sprite.anims.get(cycleTag(cycle, facing))?.frames[index]
    if (!frame) return
    if (this.playing) {
      this.sprite.stop()
      this.playing = ''
      this.cycle = undefined
    }
    if (this.sprite.frame.name !== frame.textureFrame) this.sprite.setFrame(frame.textureFrame)
  }

  /** Shows the drawing a cycle is at after this share (0 to 1) of its time. */
  poseAt(cycle: CharacterCycle, facing: Facing, share: number): void {
    const frames = this.sprite.anims.get(cycleTag(cycle, facing))?.frames ?? []
    let left = share * frames.reduce((sum, { duration }) => sum + duration, 0)
    const index = frames.findIndex(({ duration }) => (left -= duration) < 0)
    this.pose(cycle, facing, index < 0 ? frames.length - 1 : index)
  }

  /** Shows the drawing of a cycle that goes with this step of another one (a rider in step with the horse). */
  poseStep(cycle: CharacterCycle, facing: Facing, step: number): void {
    const count = this.sprite.anims.get(cycleTag(cycle, facing))?.frames.length
    if (count) this.pose(cycle, facing, step % count)
  }

  /** How high over its foot the doll is drawn, up in a saddle (px at its drawn size). */
  get raisedBy(): number {
    return -this.offsetY
  }

  /** Draws the doll this far from its foot (px), up in a saddle: the sprite itself stays on the ground under it. */
  shift(x: number, y: number): void {
    if (x === this.offsetX && y === this.offsetY) return
    this.offsetX = x
    this.offsetY = y
    this.placeOrigin()
  }

  private placeOrigin(): void {
    if (!this.held) return
    const [width, height] = this.held.info.frameArt
    const [footX, footY] = this.held.info.pivot
    this.sprite.setOrigin((footX - this.offsetX) / width, (footY - this.offsetY) / height)
  }

  /** Goes on from the very moment `other`'s cycle is at (two dolls that show one character while its look changes). */
  keepStepWith(other: Paperdoll): void {
    const from = other.sprite.anims
    const to = this.sprite.anims
    const frame = to.currentAnim?.frames[(from.currentFrame?.index ?? 0) - FIRST_ANIMATION_FRAME_INDEX]
    if (!frame) return
    to.setCurrentFrame(frame)
    to.accumulator = from.accumulator
    to.nextTick = from.nextTick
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
   * Steps the cycle on show back from art frame `from` to `to` over `ms` and holds there until the next cycle (a tool
   * that bounces off what it hit, #182). Nothing happens when no cycle plays.
   */
  rewind(scene: Phaser.Scene, from: number, to: number, ms: number): void {
    const anims = this.sprite.anims
    const frames = anims.currentAnim?.frames
    if (!anims.isPlaying || !frames) return
    const animation = anims.currentAnim
    anims.pause()
    const steps = Math.max(1, from - to)
    for (let step = 0; step <= steps; step++) {
      const frame = frames[from - step]
      if (!frame) continue
      scene.time.delayedCall((ms * step) / steps, () => {
        if (this.sprite.active && anims.isPaused && anims.currentAnim === animation) anims.setCurrentFrame(frame)
      })
    }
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
    return this.pointIn(this.sprite.frame.name, name)
  }

  /**
   * Where a point of frame `index` (from 0) of a cycle is as the doll stands now, in world px, whatever frame is on
   * show: a blow's effect goes off by the clock, maybe just before the drawn cycle turns to its frame.
   */
  pointOfCycle(cycle: CharacterCycle, facing: Facing, index: number, name: string): DollPoint | undefined {
    const frame = this.sprite.anims.get(cycleTag(cycle, facing))?.frames[index]
    return frame && this.pointIn(String(frame.textureFrame), name)
  }

  /** Where a point of frame `index` of a cycle is, from the doll's foot (px), however it is drawn now. */
  fromFoot(cycle: CharacterCycle, facing: Facing, index: number, name: string): Vec2 | undefined {
    const frame = this.sprite.anims.get(cycleTag(cycle, facing))?.frames[index]
    const point = frame && this.held?.points.get(String(frame.textureFrame))?.get(name)
    if (!point || !this.held) return undefined
    const [footX, footY] = this.held.info.pivot
    return { x: point.x - footX, y: point.y - footY }
  }

  private pointIn(frame: string, name: string): DollPoint | undefined {
    const point = this.held?.points.get(frame)?.get(name)
    if (!point || !this.held) return undefined
    const [footX, footY] = this.held.info.pivot
    return {
      x: this.sprite.x + (point.x - footX + this.offsetX) * this.sprite.scaleX,
      y: this.sprite.y + (point.y - footY + this.offsetY) * this.sprite.scaleY,
      front: point.front,
    }
  }

  private apply(entry: BakedLookEntry): void {
    const previous = this.held
    this.held = entry
    const { textureKey, sheet } = entry
    this.sprite.setTexture(textureKey).setVisible(true)
    this.placeOrigin()
    addSheetAnimations(this.sprite, textureKey, sheet, drawingOrderOf)
    const playing = this.playing
    this.playing = ''
    if (playing) this.playTag(playing)
    if (previous && previous !== entry) releaseBaked(this.scene, previous)
  }

  private takeSheets(release: () => void): void {
    if (!this.keepsSheets || !this.sprite.active) return release()
    this.releaseSheets()
    this.releaseSheets = release
  }

  private releaseHeld(): void {
    if (!this.held) return
    const previous = this.held
    this.held = undefined
    releaseBaked(this.scene, previous)
  }

  private playTag(tag: string): void {
    if (tag === this.playing) return
    this.playing = tag
    if (this.sprite.anims.exists(tag)) this.sprite.play(tag)
  }
}

/** The order the game shows a tag's drawings in, when it is not the sheet's (CYCLE_DRAWING_ORDER). */
function drawingOrderOf(tag: string): readonly number[] | undefined {
  const [cycle] = tag.split('-')
  return CYCLE_DRAWING_ORDER[cycle as CharacterCycle]
}

interface LookInfo {
  info: CharacterLayersInfo
  /** The look's layer sheets, bottom first. */
  keys: string[]
  textureKey: string
}

/** The look's layer table (eager: atelier's camadas.json) and its baked texture key. */
function lookInfo(scene: Phaser.Scene, look: CharacterLook, cycles: readonly CharacterCycle[] | undefined): LookInfo {
  const info = scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
  if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
  const keys = layerKeys(look, info)
  const scope = cycles ? `${SCOPE_SEPARATOR}${cycles.join('+')}` : ''
  return { info, keys, textureKey: `${BAKED_CHARACTER_PREFIX}${keys.join('+')}${scope}` }
}

/** Retains an already-baked look if its texture still exists. */
function retainBaked(scene: Phaser.Scene, textureKey: string): BakedLookEntry | undefined {
  const cache = cacheOf(scene.game)
  const entry = cache.entries.get(textureKey)
  if (!entry) return undefined
  if (!scene.textures.exists(textureKey)) {
    cache.entries.delete(textureKey)
    return undefined
  }
  entry.refs++
  return entry
}

/** Releases one reference to a baked look, freeing its DynamicTexture when no doll wears it. */
function releaseBaked(scene: Phaser.Scene, entry: BakedLookEntry): void {
  entry.refs--
  if (entry.refs > 0) return
  const cache = cacheOf(scene.game)
  if (cache.entries.get(entry.textureKey) === entry) cache.entries.delete(entry.textureKey)
  if (scene.textures.exists(entry.textureKey)) scene.textures.remove(entry.textureKey)
}

/**
 * Loads a look's layer sheets, bakes the part its cycles take into one DynamicTexture (one look at a time via the
 * game's BakeQueue), gives the sheets up after the frame that renders the bake, before the next look loads, and
 * returns a retained entry; undefined once the look is no longer wanted or its scene has left.
 */
async function acquireBakedLook(request: LookRequest): Promise<BakedLookEntry | undefined> {
  const { scene, look, cycles, wanted } = request
  const info = lookInfo(scene, look, cycles)
  const { textureKey } = info
  const cache = cacheOf(scene.game)

  const existing = retainBaked(scene, textureKey)
  if (existing) return existing

  const entry = await cache.queue.add(textureKey, () => bakeLookOnce(request, info, cache), wanted)
  if (!scene.sys.isActive()) return undefined
  if (!entry || !scene.textures.exists(textureKey)) return wanted() ? acquireBakedLook(request) : undefined
  entry.refs++
  return entry
}

async function bakeLookOnce(
  { scene, look, cycles, takeSheets }: LookRequest,
  { info, keys, textureKey }: LookInfo,
  cache: BakedLookCache,
): Promise<BakedLookEntry | undefined> {
  if (!scene.sys.isActive()) return undefined
  const already = cache.entries.get(textureKey)
  if (already && scene.textures.exists(textureKey)) return already
  let releaseSheets: () => void
  try {
    releaseSheets = await CharacterSheets.of(scene).acquire(scene, keys)
  } catch (error) {
    // The scene left while its sheets loaded: nobody waits for this look any more.
    if (!scene.sys.isActive()) return undefined
    throw error
  }
  let deferredRelease = false
  try {
    if (!scene.sys.isActive()) return undefined
    const existing = cache.entries.get(textureKey)
    if (existing && scene.textures.exists(textureKey)) return existing
    const whole = scene.cache.json.get(bodyKey(look)) as AsepriteSheet | undefined
    if (!whole) throw new Error(`no sheet "${bodyKey(look)}": run pnpm art:export`)
    const { sheet, area } = sheetForCycles(whole, cycles)
    const layerSheets = keys.map((key) => {
      const layer = scene.cache.json.get(key) as AsepriteSheet | undefined
      if (!layer) throw new Error(`no sheet "${key}": run pnpm art:export`)
      return layer
    })
    if (layerSheets.some(isTrimmedSheet)) bakeTrimmed(scene, textureKey, keys, layerSheets, sheet, info.frameArt)
    else bake(scene, textureKey, keys, sheet, area)
    const entry: BakedLookEntry = { textureKey, sheet, info, points: pointsByFrame(sheet), refs: 0 }
    cache.entries.set(textureKey, entry)
    // The layers are stamped into the baked texture; release them after the frame that draws it, before the next look loads.
    deferredRelease = true
    await new Promise<void>((resolve) =>
      scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        takeSheets(releaseSheets)
        resolve()
      }),
    )
    return entry
  } finally {
    if (!deferredRelease) releaseSheets()
  }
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

/**
 * Composes trimmed, packed layer sheets frame by frame into one compact DynamicTexture: each frame gets the union
 * bounding box of its worn layers and calls `setTrim` so the sprite draws at the exact same pivot as an untrimmed sheet.
 */
function bakeTrimmed(
  scene: Phaser.Scene,
  textureKey: string,
  layerKeys: readonly string[],
  layerSheets: readonly AsepriteSheet[],
  sheet: AsepriteSheet,
  frameArt: readonly [number, number],
): void {
  const plan = planPackedBake(sheet, layerSheets, frameArt)
  const texture = scene.textures.addDynamicTexture(textureKey, plan.width, plan.height)
  if (!texture) throw new Error(`cannot make texture "${textureKey}"`)
  for (let i = 0; i < layerKeys.length; i++) {
    const key = layerKeys[i]!
    const layer = layerSheets[i]!
    for (const slot of plan.slots) {
      if (!frameHasPixels(layer.frames[slot.name])) continue
      texture.stamp(key, slot.name, slot.x - slot.trimX, slot.y - slot.trimY, { originX: 0, originY: 0 })
    }
  }
  texture.render()
  for (const slot of plan.slots) {
    const added = texture.add(slot.name, 0, slot.x, slot.y, slot.w, slot.h)
    added?.setTrim(slot.sourceW, slot.sourceH, slot.trimX, slot.trimY, slot.w, slot.h)
  }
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
