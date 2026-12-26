import { vaneFrame } from '../world/weatherLook'
import { type SkyReading, brazilMonth, type DecorationId, type MapPiece, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DECOR_TIMING as T, DECOR_AUDIO, audibleShare, seasonFrame } from '../constants/decorationMotion'
import { PIECE_LIGHTS } from '../constants/lighting'
import type { GameAudio, LevelLoop } from '../audio/GameAudio'
import type { WorldLighting } from '../world/WorldLighting'

interface Frame {
  name: string
  until: number
}
/** Read the atelier strip once, retaining the pauses before a bird lands or an ox flicks its tail. */
function strip(texture: Phaser.Textures.Texture, id: string) {
  const prefix = id === 'canteiro-de-margaridas' ? 'pilha_vento-' : 'pilha_movimento-'
  const frames: Frame[] = []
  let duration = 0
  for (let n = 0; ; n++) {
    const name = prefix + id + ' ' + n
    if (!texture.has(name)) break
    duration += (texture.get(name).customData as { duration: number }).duration
    frames.push({ name, until: duration })
  }
  return { frames, duration }
}
export class DecorationMotion {
  readonly id: DecorationId
  private readonly strip
  private elapsed: number
  /** Rider and seat follow the same exported frame, even after a pause off screen. */
  sway = 0
  private lastMinute = -1
  private windWait = 0
  private radio?: LevelLoop
  private darken?: () => void
  private gain = 0
  constructor(
    readonly piece: MapPiece,
    readonly image: Phaser.GameObjects.Image,
    private readonly lighting: WorldLighting,
    private readonly audio: GameAudio,
    /** Stands in a room (#282): no wind, and the room lights it instead of the yard's lamps. */
    readonly indoors = false,
  ) {
    this.id = piece.piece as DecorationId
    this.strip = strip(image.texture, this.id)
    this.elapsed = Math.random() * this.strip.duration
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
  dispose() {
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
    const { minute, lights } = this.lighting.hour
    const night = lights >= T.night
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
    let frame: string = id
    if (visible) {
      if (id === 'ipe-amarelo') frame = seasonFrame(brazilMonth(now))
      const animate =
        ((id !== 'arvore-de-natal' && id !== 'lanterna-de-papel') || night) &&
        (id !== 'mobile-de-garrafas' || !night) &&
        (id !== 'cadeira-de-balanco' || riding)
      if (id === 'galo-cata-vento') {
        if (sky && wind > 0) frame = this.strip.frames[vaneFrame(sky)]?.name ?? id
      } else if (animate && this.strip.duration) {
        this.elapsed = (this.elapsed + delta) % this.strip.duration
        const index = this.strip.frames.findIndex((f) => f.until > this.elapsed)
        frame = this.strip.frames[index]?.name ?? id
        if (riding) this.sway = Math.sin((Math.PI * 2 * index) / this.strip.frames.length)
      }
      if (image.frame.name !== frame) image.setFrame(frame)
    }
    const lamps = PIECE_LIGHTS[id]
    if (!lamps || this.indoors) return
    // WorldLighting clips each pool by its own radius, which can extend beyond the sprite.
    const shine =
      !hidden && image.visible && lights > 0 && (id !== 'arvore-de-natal' || image.frame.name.endsWith(' 1'))
    if (shine)
      this.darken ??=
        id === 'fogueira' ? this.lighting.carryPieceLights(image) : this.lighting.carryLights(image, lamps)
    else if (this.darken) {
      this.darken()
      this.darken = undefined
    }
  }
}
