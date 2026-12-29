import { SOUND } from '../constants/audio'
import { VaneTurn, WHISTLE } from './Saci'
import { swaySpeedOf, vaneFrame, weatherKindOf } from '../world/weatherLook'
import { type PlayerDoc, type SkyReading, type DecorationId, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DECOR_TIMING as T, DECOR_AUDIO, WIND_DRIVEN, audibleShare, ipeFrame } from '../constants/decorationMotion'
import { drawingFrame, GATE_LOOKS, type Beat } from '../constants/gateDecorations'
import { LAMPS_LIT_FROM, PIECE_LIGHTS } from '../constants/lighting'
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
function drawnStrip(id: string, beats: readonly Beat[]): Strip {
  let duration = 0
  const frames = beats.map(({ drawing, ms }) => ({ name: drawingFrame(id, drawing), until: (duration += ms) }))
  return { frames, duration }
}
export class DecorationMotion {
  readonly id: DecorationId
  private readonly strip: Strip
  /** What plays while the lamps are lit, where that is another drawing. */
  private readonly litStrip: Strip | undefined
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
    const look = GATE_LOOKS[this.id]
    this.strip = look ? drawnStrip(this.id, look.day) : strip(image.texture, this.id)
    this.litStrip = look?.night && drawnStrip(this.id, look.night)
    this.elapsed = Math.random() * this.strip.duration
    if (this.id === 'galo-cata-vento' && !indoors) audio.load([WHISTLE, SOUND.windChime, SOUND.stepEarth])
    const sound = DECOR_AUDIO[this.id]
    if (sound) audio.load([sound])
    this.resetWind()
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
    const lit = shining >= LAMPS_LIT_FROM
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
    const lamps = PIECE_LIGHTS[id]
    if (!lamps || this.indoors) return
    // WorldLighting clips each pool by its own radius, which can extend beyond the sprite.
    const shine =
      !hidden && image.visible && shining > 0 && (id !== 'arvore-de-natal' || image.frame.name.endsWith(' 1'))
    if (shine)
      this.darken ??= id === 'fogueira' ? this.lighting.carryBonfire(image) : this.lighting.carryLights(image, lamps)
    else if (this.darken) {
      this.darken()
      this.darken = undefined
    }
  }
}
