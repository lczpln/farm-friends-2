import { SOUND } from '../constants/audio'
import { VaneTurn, WHISTLE } from './Saci'
import { swaySpeedOf, vaneFrame, weatherKindOf } from '../world/weatherLook'
import {
  VISIBLE_RAIN_MM,
  type PlayerDoc,
  type SkyReading,
  type DecorationId,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { DECOR_TIMING as T, DECOR_AUDIO, WIND_DRIVEN, audibleShare, ipeFrame } from '../constants/decorationMotion'
import { GATE_LOOKS, GATE_POSTS_APART, gateFrame, type Beat, type GateLook } from '../constants/gateDecorations'
import { LAMPS_LIT_FROM, PIECE_LIGHTS, type PieceLight } from '../constants/lighting'
import { PIECE_LOOPS } from '../constants/motion'
import type { GameAudio, LevelLoop } from '../audio/GameAudio'
import type { WorldLighting } from '../world/WorldLighting'

interface Frame {
  name: string
  until: number
}
interface Strip {
  frames: Frame[]
  duration: number
}
/** Read the atelier strip once, retaining the pauses before a bird lands or an ox flicks its tail. */
function strip(texture: Phaser.Textures.Texture, id: string): Strip {
  const frames: Frame[] = []
  let duration = 0
  for (let n = 0; ; n++) {
    const name = 'pilha_movimento-' + id + ' ' + n
    if (!texture.has(name)) break
    duration += (texture.get(name).customData as { duration: number }).duration
    frames.push({ name, until: duration })
  }
  return { frames, duration }
}
/** What the gate wears is drawn whole at each step, so its frames are those of its piece (GATE_LOOKS). */
function drawnStrip({ piece, onRight }: MapPiece, beats: readonly Beat[]): Strip {
  let duration = 0
  const frames = beats.map(({ drawing, ms }) => ({ name: gateFrame(piece, drawing, onRight), until: (duration += ms) }))
  return { frames, duration }
}
/** What stands on the right post of the gate lights up over there. */
function lightsOf({ piece, onRight }: MapPiece): readonly PieceLight[] | undefined {
  const lights = PIECE_LIGHTS[piece]
  if (!onRight || !GATE_LOOKS[piece as DecorationId]?.onPost) return lights
  const { x, y } = GATE_POSTS_APART
  return lights?.map((light) => ({ ...light, x: light.x + x, y: light.y + y }))
}
export class DecorationMotion {
  readonly id: DecorationId
  private strip: Strip
  /** What plays while the lamps are lit, where that is another drawing. */
  private litStrip: Strip | undefined
  private readonly look: GateLook | undefined
  /** The side of the gate the strips are of. */
  private onRight: boolean | undefined
  private elapsed: number
  /** Rider and seat follow the same exported frame, even after a pause off screen. */
  sway = 0
  private lastMinute = -1
  private windWait = 0
  private radio?: LevelLoop
  private darken?: () => void
  private gain = 0
  private vane?: VaneTurn
  constructor(
    readonly piece: MapPiece,
    readonly image: Phaser.GameObjects.Image,
    private readonly lighting: WorldLighting,
    private readonly audio: GameAudio,
    /** Stands in a room (#282): no wind, and the room lights it instead of the yard's lamps. */
    readonly indoors = false,
  ) {
    this.id = piece.piece as DecorationId
    this.look = GATE_LOOKS[this.id]
    this.strip = strip(image.texture, this.id)
    this.takeSide()
    this.elapsed = Math.random() * this.strip.duration
    if (this.id === 'galo-cata-vento' && !indoors) audio.load([WHISTLE, SOUND.windChime, SOUND.stepEarth])
    const sound = DECOR_AUDIO[this.id]
    if (sound) audio.load([sound])
    this.resetWind()
  }
  /** Tied to the other side of the gate, some are other drawings, with their lights over there. */
  private takeSide() {
    const { look, piece } = this
    this.onRight = piece.onRight
    if (!look) return
    this.strip = drawnStrip(piece, look.day)
    this.litStrip = look.night && drawnStrip(piece, look.night)
    this.putOut()
  }
  private putOut() {
    this.darken?.()
    this.darken = undefined
  }
  private resetWind() {
    this.windWait = T.chimeMin + Math.random() * T.chimeRange
  }
  sound() {
    const sound = DECOR_AUDIO[this.id]
    if (sound && this.id !== 'radio-de-pilha' && this.gain) this.audio.play(sound, 0, this.gain)
  }
  tuneRadio(on: boolean) {
    if (!on || !this.gain) this.stopRadio()
    else {
      this.radio ??= this.audio.levelLoop(DECOR_AUDIO['radio-de-pilha']!)
      this.radio?.setLevel(this.gain)
    }
  }
  private stopRadio() {
    this.radio?.stop()
    this.radio = undefined
  }
  inspectVane(observer: PlayerDoc, onCap: () => void) {
    this.vane ??= new VaneTurn(this.image, this.audio, observer, onCap)
    this.vane.inspect()
  }
  endTale() {
    this.vane?.destroy()
    this.vane = undefined
  }
  dispose() {
    this.endTale()
    this.stopRadio()
    this.darken?.()
  }
  update(
    delta: number,
    now: number,
    view: Phaser.Geom.Rectangle,
    listener: Vec2,
    wind: number,
    riding: boolean,
    /** Its map is not the one on screen. */
    hidden: boolean,
    sky?: SkyReading,
  ) {
    const { id, image, piece } = this
    const { minute, lamps: shining } = this.lighting.hour
    if (piece.onRight !== this.onRight) this.takeSide()
    const isWet = !!sky && sky.rainMm >= VISIBLE_RAIN_MM
    const lit = shining >= LAMPS_LIT_FROM && (isWet || !this.look?.nightNeedsRain)
    const distance = Math.hypot(listener.x - piece.position.x, listener.y - piece.position.y)
    this.gain = hidden ? 0 : audibleShare(distance)
    if (id === 'galo-de-barro' && this.lastMinute >= 0 && this.lastMinute < T.dawnMinute && minute >= T.dawnMinute)
      this.sound()
    this.lastMinute = minute
    if (id === 'sino-de-vento' && this.gain && wind >= T.windKmh && (this.windWait -= delta) <= 0) {
      this.sound()
      this.resetWind()
    }
    const visible =
      !hidden &&
      image.visible &&
      image.x + image.width >= view.left &&
      image.x - image.width <= view.right &&
      image.y + image.height >= view.top &&
      image.y - image.height <= view.bottom
    if (this.vane && (hidden || !image.visible)) this.endTale()
    let frame: string = id
    // A piece with a wind sway of its own (PIECE_LOOPS) plays it by itself.
    if (visible && !PIECE_LOOPS[id]) {
      if (id === 'ipe-amarelo') frame = ipeFrame(now)
      const animate =
        ((id !== 'arvore-de-natal' && id !== 'lanterna-de-papel') || lit) &&
        (id !== 'mobile-de-garrafas' || !lit) &&
        (id !== 'cadeira-de-balanco' || riding)
      if (id === 'galo-cata-vento') {
        const direction = sky && wind > 0 ? vaneFrame(sky) : 0
        if (this.vane || (sky && wind > 0)) {
          const index = this.vane?.update(delta, direction, this.gain) ?? direction
          frame = this.strip.frames[index]?.name ?? id
        }
      } else if (animate && this.strip.duration) {
        const { frames, duration } = (lit && this.litStrip) || this.strip
        const pace = WIND_DRIVEN.has(id) ? swaySpeedOf(wind, !!sky && weatherKindOf(sky) === 'tempestade') : 1
        this.elapsed = (this.elapsed + delta * pace) % duration
        const index = frames.findIndex((f) => f.until > this.elapsed)
        frame = frames[index]?.name ?? id
        if (riding) this.sway = Math.sin((Math.PI * 2 * index) / frames.length)
      }
      if (image.frame.name !== frame) image.setFrame(frame)
    }
    const lamps = lightsOf(piece)
    if (!lamps || this.indoors) return
    // WorldLighting clips each pool by its own radius, which can extend beyond the sprite.
    const shine = !hidden && image.visible && shining > 0 && this.isAlight(image.frame.name)
    if (shine)
      this.darken ??= id === 'fogueira' ? this.lighting.carryBonfire(image) : this.lighting.carryLights(image, lamps)
    else this.putOut()
  }
  /** Some go dark for a moment by night: the Christmas tree's lamps, the carranca's eyes. */
  private isAlight(frame: string): boolean {
    if (this.id === 'arvore-de-natal') return frame.endsWith(' 1')
    return !this.look?.nightNeedsRain || frame !== gateFrame(this.id, '', this.onRight)
  }
}
