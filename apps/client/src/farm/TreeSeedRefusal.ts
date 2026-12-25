import { FARM_REFUSAL, TREE_PLANT_SPACING, vec2, type FarmRefusal, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { ACTION, ACTION_ICONS } from '../constants/interaction'
import { DEPTH } from '../constants/depth'
import { FEEL } from '../constants/ui'
import { TREE_SEED_REFUSED, WILD_TEXT } from '../constants/wilds'
import type { GameAudio } from '../audio/GameAudio'
import type { Cell } from '../interaction/SoilPainter'
import { TOAST_PRESENTED, type Toast } from '../ui/kit/Toast'
import { drawTileShape } from './drawTileRange'

/** Why a cell takes no tree seed though it may be free grass: a tree side by side, or a way it would close. */
export function isTreeRoomRefusal(refusal: FarmRefusal): boolean {
  return refusal === FARM_REFUSAL.noRoomForTree || refusal === FARM_REFUSAL.closesTheWay
}

/**
 * A tree seed refused on the farm (#150) or the Morro (#320). While the notice says why, the tapped cell stays red, so
 * "aqui" is seen on the ground (critic), and for lack of room a dashed cross shows the clear ground a seed needs (the
 * cells nearer than TREE_PLANT_SPACING steps). Another notice, or a seed that finds its place, takes both away.
 */
export class TreeSeedRefusal {
  private readonly lines: Phaser.GameObjects.Graphics

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly toast: Toast,
    private readonly audio: GameAudio,
    depth: number = DEPTH.groundMarkers,
  ) {
    this.lines = scene.add.graphics().setDepth(depth).setVisible(false)
    scene.events.on(TOAST_PRESENTED, () => this.fade())
  }

  show(refusal: FarmRefusal, cell?: Cell): void {
    const isCrowded = refusal === FARM_REFUSAL.noRoomForTree
    this.audio.play(SOUND.denied)
    this.toast.show(isCrowded ? WILD_TEXT.treeNeedsRoom : WILD_TEXT.treeClosesWay, ACTION_ICONS[ACTION.plantTree])
    if (cell) this.draw(cell, isCrowded)
  }

  /** The next seed found its place: the notice no longer holds. */
  clear(): void {
    if (!this.lines.visible) return
    this.fade()
    this.toast.hide()
  }

  private draw({ u, v }: Cell, withCross: boolean): void {
    const g = this.lines
    const { width, colour, fillAlpha } = TREE_SEED_REFUSED
    this.scene.tweens.killTweensOf(g)
    g.clear().lineStyle(width, colour, 1).fillStyle(colour, fillAlpha)
    drawTileShape(g, [vec2(u, v), vec2(u + 1, v), vec2(u + 1, v + 1), vec2(u, v + 1)], true)
    if (withCross) drawTileShape(g, crossRound({ u, v }))
    g.setVisible(true).setAlpha(1)
    this.fade(FEEL.toastMs)
  }

  private fade(delay = 0): void {
    const g = this.lines
    if (!g.visible) return
    this.scene.tweens.killTweensOf(g)
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      delay,
      duration: FEEL.toastFadeMs,
      onComplete: () => g.setVisible(false),
    })
  }
}

/** The corners (tiles) of the cell and the cells side by side with it, as one cross. */
function crossRound({ u, v }: Cell): Vec2[] {
  const reach = TREE_PLANT_SPACING - 1
  const [u0, u1, v0, v1] = [u - reach, u + 1 + reach, v - reach, v + 1 + reach]
  return [
    vec2(u, v0),
    vec2(u + 1, v0),
    vec2(u + 1, v),
    vec2(u1, v),
    vec2(u1, v + 1),
    vec2(u + 1, v + 1),
    vec2(u + 1, v1),
    vec2(u, v1),
    vec2(u, v + 1),
    vec2(u0, v + 1),
    vec2(u0, v),
    vec2(u, v),
  ]
}
