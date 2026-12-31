import type Phaser from 'phaser'
import type { CountLimit } from '../../constants/countDisc'
import { OnFirstOpen } from '../window/OnFirstOpen'
import { CountDisc, type DiscFace } from './CountDisc'
import { CountPanel, type CountPanelAnchor, type CountSheet } from './CountPanel'

export interface CountTagLook {
  face: DiscFace
  limits: readonly CountLimit[]
  /** The panel's own picture and title. */
  iconId: string
  title: string
}

export interface CountTagParts {
  /** Where the panel's upper left corner goes. */
  panelAt: () => Pick<CountPanelAnchor, 'left' | 'top'>
  play: (id: string) => void
  /** Closes what else is open; false when no panel may open now. */
  beforeOpen: () => boolean
}

/** A count of the day on the HUD: the disc with its number, and the panel a tap on it opens. */
export class CountTag {
  private readonly disc: CountDisc
  private readonly panel: OnFirstOpen<CountPanel>
  private sheet: CountSheet | undefined
  private shown = false

  constructor(scene: Phaser.Scene, look: CountTagLook, parts: CountTagParts) {
    this.disc = new CountDisc(scene, look.face, look.limits, () => {
      if (this.panel.isOpen || parts.beforeOpen()) this.panel.get().toggle()
    })
    this.panel = new OnFirstOpen(() => {
      const panel = new CountPanel(
        scene,
        look,
        () => ({ iconX: this.disc.iconX, ...parts.panelAt() }),
        parts.play,
        (open) => this.disc.setRaised(open),
      )
      if (this.sheet) panel.set(this.sheet)
      return panel
    })
  }

  get isVisible(): boolean {
    return this.shown
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.disc.owns(gameObject)
  }

  /** What the disc says and its panel's lines; null hides both. Answers whether it came or went. */
  set(count: { says: number | CountLimit; sheet: CountSheet } | null): boolean {
    this.sheet = count?.sheet
    if (this.sheet) this.panel.made?.set(this.sheet)
    else this.panel.made?.close()
    this.disc.set(count && count.says)
    const changed = this.shown !== !!count
    this.shown = !!count
    return changed
  }

  /** A try past the limit jolts the disc. */
  refuse(): void {
    this.disc.refuse()
  }

  setTopLeft(left: number, top: number): void {
    this.disc.setTopLeft(left, top)
  }

  /** Whether another disc stands right after it. */
  setNeighbour(present: boolean): void {
    this.disc.setNeighbour(present)
  }
}
