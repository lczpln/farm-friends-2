import Phaser from 'phaser'
import { sameTheftArea } from './theftRules'
import { FARM_MSG, THEFT, type FarmerView, type FarmRoomView, type Vec2 } from '@ff2/shared'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { ICONS_KEY } from '../constants/entry'
import { BUBBLE_RADIUS, BUBBLE_RISKY } from '../constants/interaction'
import { THEFT_BAR, THEFT_ICON } from '../constants/theft'
import { iconFrame } from '../ui/icons'
import type { FarmTheftsParts } from './FarmThefts'

type Mark = { paper: Phaser.GameObjects.Image; face: Phaser.GameObjects.Image }
type View = FarmRoomView & { farmers?: Map<string, FarmerView> }
const REPATH_MS = 220
export const THEFT_FACE_HEIGHT = 104

/** Per visitor, independent of the plot bar. The room keeps the mark through movement and reconnection. */
export class TheftChase {
  private readonly marks = new Map<string, Mark>()
  private target?: string
  private next = 0
  private destination?: Vec2
  constructor(private readonly parts: FarmTheftsParts) {}
  private create(): Mark {
    const { scene, owner } = this.parts
    const paper = scene.add.image(0, 0, BUBBLE_PAPER_KEY).setScrollFactor(0).setDepth(DEPTH.bubbles).setVisible(owner)
    const face = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, THEFT_ICON))
      .setScrollFactor(0)
      .setDepth(DEPTH.bubbles + 1)
    if (owner)
      paper.setInteractive(
        new Phaser.Geom.Circle(BUBBLE_RADIUS, BUBBLE_RADIUS, BUBBLE_RADIUS),
        Phaser.Geom.Circle.Contains,
      )
    return { paper, face }
  }
  owns(obj: Phaser.GameObjects.GameObject) {
    for (const mark of this.marks.values()) if (mark.paper === obj) return true
    return false
  }
  tap(over: readonly Phaser.GameObjects.GameObject[]) {
    for (const [id, mark] of this.marks)
      if (over.includes(mark.paper)) {
        if ((this.parts.room.state as View).thieves?.get(id)) {
          this.cancel()
          this.target = id
          this.next = 0
        }
        return true
      }
    return false
  }
  cancel(id = this.target) {
    if (!this.target || this.target !== id) return
    this.target = undefined
    this.destination = undefined
    this.parts.stop()
  }
  update(shown: ReadonlyMap<string, { ceiling: number }>) {
    const { scene, room, owner } = this.parts
    const state = room.state as View
    const area = this.parts.area()
    const sameArea = (id: string) => sameTheftArea(area, state.farmers?.get(id)?.area)
    for (const [id, mark] of this.marks) {
      if (sameArea(id) && state.thieves?.has(id) && this.parts.footOf(id)) continue
      this.cancel(id)
      mark.paper.destroy()
      mark.face.destroy()
      this.marks.delete(id)
    }
    if (!state.thieves) return
    const { width, height } = scene.scale
    const placed: Mark[] = []
    for (const [id, enabled] of state.thieves) {
      if (!sameArea(id)) continue
      const foot = this.parts.footOf(id)
      if (!foot) continue
      const mark = this.marks.get(id) ?? this.create()
      this.marks.set(id, mark)
      const point = this.parts.toScreen(foot)
      const x = owner ? Phaser.Math.Clamp(point.x, 26, width - 26) : point.x
      let y = point.y - THEFT_FACE_HEIGHT
      const theft = shown.get(id)
      if (theft) {
        const top = point.y - (foot.y - theft.ceiling) * scene.cameras.main.zoom
        y = Math.min(y, top - BUBBLE_RADIUS - THEFT_BAR.gap)
      }
      if (owner) {
        y = Phaser.Math.Clamp(y, 120, height - 112)
        for (const other of placed)
          if (Math.abs(other.paper.x - x) < 46 && Math.abs(other.paper.y - y) < 46)
            y = other.paper.y + (y < height / 2 ? 48 : -48)
        placed.push(mark)
      }
      const opacity = enabled ? 1 : 0.52
      mark.paper
        .setPosition(Math.round(x), Math.round(y))
        .setAlpha(opacity)
        .setTint(this.target === id ? 0xffdb82 : BUBBLE_RISKY.paperTint)
      mark.face.setPosition(mark.paper.x, mark.paper.y).setAlpha(opacity)
    }
    const id = this.target
    if (!id) return
    const target = state.farmers?.get(id)
    if (!target || !sameArea(id) || !state.thieves.get(id) || this.parts.blocked()) return this.cancel()
    const now = scene.time.now
    if (now < this.next) return
    this.next = now + REPATH_MS
    const at = this.parts.position()
    if (Math.hypot(target.x - at.x, target.y - at.y) <= THEFT.catchTiles && this.parts.clear(at, target)) {
      room.send(FARM_MSG.catchThief, { sessionId: id })
      return
    }
    if (
      this.destination &&
      this.parts.walking() &&
      Math.hypot(target.x - this.destination.x, target.y - this.destination.y) < 0.35
    )
      return
    this.destination = { x: target.x, y: target.y }
    if (!this.parts.walk(target.x, target.y)) this.cancel()
  }
  destroy() {
    for (const mark of this.marks.values()) {
      mark.paper.destroy()
      mark.face.destroy()
    }
    this.marks.clear()
  }
}
