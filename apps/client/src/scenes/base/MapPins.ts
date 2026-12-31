import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../../audio/GameAudio'
import { SOUND } from '../../constants/audio'
import type { PlacePin } from '../../trail/PlacePin'
import type { EdgePin, FreeBand } from '../../ui/EdgePin'
import { FarmerPin } from '../../ui/FarmerPin'
import type { WorldWalker } from '../../world/WorldWalker'

/** A pin of a place that stands still (`trail/HomePin`, `village/ForestPin`...). */
type PlacePinClass = new (
  scene: Phaser.Scene,
  foot: Vec2,
  others: readonly (EdgePin | undefined)[],
  freeBand: FreeBand,
  onTap: () => void,
) => PlacePin

export interface MapPinsParts {
  scene: Phaser.Scene
  walker: WorldWalker
  audio: GameAudio
  /** The player's own farmer, in world px. */
  farmer: Phaser.GameObjects.Sprite
  band: FreeBand
}

/**
 * The paper pins on the screen's edge: the farmer's on every map, then the places the map adds, each making room for
 * those before it.
 */
export class MapPins {
  readonly farmer: FarmerPin
  private readonly shown: EdgePin[]

  constructor(private readonly parts: MapPinsParts) {
    const { scene, farmer, band, audio, walker } = parts
    this.farmer = new FarmerPin(scene, farmer, band, () => {
      audio.play(SOUND.tap)
      walker.recentre()
    })
    this.shown = [this.farmer]
  }

  get all(): readonly EdgePin[] {
    return this.shown
  }

  /** A place's pin; a tap on it shows the place, or the way `show` says. */
  add(Pin: PlacePinClass, foot: Vec2, show = () => this.parts.walker.lookAt(foot.x, foot.y)): PlacePin {
    const { scene, band, audio } = this.parts
    const pin = new Pin(scene, foot, [...this.shown], band, () => {
      audio.play(SOUND.tap)
      show()
    })
    this.shown.push(pin)
    return pin
  }

  owns(object: Phaser.GameObjects.GameObject): boolean {
    return this.shown.some((pin) => pin.owns(object))
  }

  update(time: number, isHidden: boolean): void {
    for (const pin of this.shown) pin.update(time, isHidden)
  }
}
