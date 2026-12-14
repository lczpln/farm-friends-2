import type { Facing } from '@ff2/shared'
import Phaser from 'phaser'
import type { CharacterCycle, CharacterLook } from '../constants/character'
import { BAKED_CHARACTER_PREFIX } from '../constants/character'
import { bodyKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'
import { CharacterSheets } from './characterSheets'

const MS_PER_SECOND = 1000
const LOOP_FOREVER = -1
const WHOLE_SOURCE_FRAME = '__BASE'
/** Phaser's built-in empty texture: what the sprite shows until its look is loaded. */
const EMPTY_TEXTURE = '__DEFAULT'

/** The part of an Aseprite sheet (hash format) the game needs. */
interface AsepriteSheet {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; duration: number }>
  meta: { size: { w: number; h: number }; frameTags: { name: string; from: number; to: number }[] }
}

/** A baked look texture shared by any dolls wearing it, freed when its last wearer switches looks or is destroyed. */
interface BakedLookEntry {
  textureKey: string
  sheet: AsepriteSheet
  info: CharacterLayersInfo
  refs: number
}

interface BakedLookCache {
  entries: Map<string, BakedLookEntry>
  inFlight: Map<string, Promise<BakedLookEntry>>
}

const caches = new WeakMap<Phaser.Game, BakedLookCache>()

function cacheOf(game: Phaser.Game): BakedLookCache {
  let cache = caches.get(game)
  if (!cache) {
    cache = { entries: new Map(), inFlight: new Map() }
    caches.set(game, cache)
  }
  return cache
}

/**
 * A character drawn as atelier's paperdoll: the bare body and the clothes worn, by their layer. Every layer sheet
 * has the same frames at the same places, so the look is baked once into one texture (each sheet stamped over the
 * one below): one sprite and one texture per character, whatever it wears. Layer sheets are loaded on demand and
 * dropped after baking; baked textures are reference-counted per game and freed when no doll wears them.
 */
export class Paperdoll {
  readonly sprite: Phaser.GameObjects.Sprite
  private playing = ''
  private held: BakedLookEntry | undefined
  private wanted: CharacterLook | undefined
  /** Ready when the look last asked for is on the sprite. */
  ready: Promise<void> = Promise.resolve()

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
  ) {
    this.sprite = scene.add.sprite(0, 0, EMPTY_TEXTURE).setVisible(false)
    this.sprite.once(Phaser.GameObjects.Events.DESTROY, () => this.releaseHeld())
    this.setLook(look)
  }

  /** Dresses the doll (character creation too): loads and bakes the new look, keeping the current cycle playing. */
  setLook(look: CharacterLook): void {
    this.wanted = look
    const { textureKey } = lookInfo(this.scene, look)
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
    this.ready = acquireBakedLook(this.scene, look).then((loaded) => {
      if (this.wanted === look && this.sprite.active) {
        this.apply(loaded)
      } else {
        releaseBaked(this.scene, loaded)
      }
    })
  }

  /** Plays a cycle facing a direction; a no-op when it is already playing. */
  play(cycle: CharacterCycle, facing: Facing): void {
    this.playTag(cycleTag(cycle, facing))
  }

  private apply(entry: BakedLookEntry): void {
    const previous = this.held
    this.held = entry
    const { textureKey, sheet, info } = entry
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
    if (previous && previous !== entry) releaseBaked(this.scene, previous)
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
 * Loads a look's layer sheets, bakes them into one DynamicTexture (deduplicating concurrent bakes of the same look),
 * drops the layer sheets after the frame that renders the bake, and returns a retained entry (`refs` incremented).
 */
async function acquireBakedLook(scene: Phaser.Scene, look: CharacterLook): Promise<BakedLookEntry> {
  const { info, keys, textureKey } = lookInfo(scene, look)
  const cache = cacheOf(scene.game)

  const existing = retainBaked(scene, textureKey)
  if (existing) return existing

  let pending = cache.inFlight.get(textureKey)
  if (!pending) {
    pending = bakeLookOnce(scene, look, info, keys, textureKey, cache).finally(() => {
      if (cache.inFlight.get(textureKey) === pending) cache.inFlight.delete(textureKey)
    })
    cache.inFlight.set(textureKey, pending)
  }

  const entry = await pending
  if (!scene.textures.exists(textureKey)) return acquireBakedLook(scene, look)
  entry.refs++
  return entry
}

async function bakeLookOnce(
  scene: Phaser.Scene,
  look: CharacterLook,
  info: CharacterLayersInfo,
  keys: readonly string[],
  textureKey: string,
  cache: BakedLookCache,
): Promise<BakedLookEntry> {
  const releaseSheets = await CharacterSheets.of(scene).acquire(scene, keys)
  let deferredRelease = false
  try {
    const existing = cache.entries.get(textureKey)
    if (existing && scene.textures.exists(textureKey)) return existing
    const sheet = scene.cache.json.get(bodyKey(look)) as AsepriteSheet | undefined
    if (!sheet) throw new Error(`no sheet "${bodyKey(look)}": run pnpm art:export`)
    bake(scene, textureKey, keys, sheet)
    const entry: BakedLookEntry = { textureKey, sheet, info, refs: 0 }
    cache.entries.set(textureKey, entry)
    // The layers are stamped into the baked texture; release them after the frame that draws it.
    deferredRelease = true
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, releaseSheets)
    return entry
  } finally {
    if (!deferredRelease) releaseSheets()
  }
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
