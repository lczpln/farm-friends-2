import { npcSpawn, tileToWorld, vec2, type GameMap, type Vec2, type VillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { HUD_FONT_KEY } from '../constants/entry'
import { NPC_HOME_PIECE, HANGING_PLAQUE, CLOSED_PLAQUE_NAIL, NIGHT_ZZZ } from '../constants/village'
import { depthOfFoot } from '../world/depth'
import { plaqueTexture } from './HangingPlaque'

const SLEEP_LETTER = 'Z'

/** Sort at the door's foot so the building is behind and passers-by can stand in front. */
export function hangClosedPlaque(scene: Phaser.Scene, door: Vec2, nail: Vec2) {
  const at = tileToWorld(door.x, door.y, vec2())
  return scene.add
    .image(Math.round(at.x + nail.x), Math.round(at.y + nail.y), plaqueTexture(scene, 'closed'))
    .setOrigin(0.5, 0)
    .setDepth(depthOfFoot(at.y))
    .setVisible(false)
}

/**
 * The village at night, at its doors (critic 2026-12-11: a toast far from the venda did not read as "it sleeps"): a
 * "Fechado" plank hangs on each villager's door while they are in, and a tap there sends "z z z" floating up from it.
 * Tia Lurdinha's hangs on the venda, though she sleeps at home.
 */
export class ClosedHomes {
  private readonly plaques = new Map<VillageNpcId, Phaser.GameObjects.Image>()
  private readonly doors = new Map<VillageNpcId, { x: number; y: number }>()

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
  ) {
    for (const npc of new Set(Object.values(NPC_HOME_PIECE))) {
      const shop = map.spawns.get(npcSpawn(npc, 'loja'))
      const door = shop ?? map.spawns.get(npcSpawn(npc, 'casa'))
      const nail = CLOSED_PLAQUE_NAIL[npc]
      if (!door || !nail) continue
      const plaque = hangClosedPlaque(scene, door, nail)
      this.plaques.set(npc, plaque)
      // Nobody sleeps in a shop: it only closes.
      if (!shop) this.doors.set(npc, { x: plaque.x, y: plaque.y + HANGING_PLAQUE.drop })
    }
  }

  /** Hangs the plank on the doors of those who are in. */
  update(isOutside: (npc: VillageNpcId) => boolean): void {
    for (const [npc, plaque] of this.plaques) plaque.setVisible(!isOutside(npc))
  }

  /** "z z z" floating up from a villager's door, over its "Fechado" plank: light letters with an outline, so they read on the night. */
  snore(npc: VillageNpcId): void {
    const door = this.doors.get(npc)
    if (!door) return
    for (let i = 0; i < NIGHT_ZZZ.letters; i++) {
      const letter = this.scene.add
        .bitmapText(Math.round(door.x + i * NIGHT_ZZZ.drift), Math.round(door.y), HUD_FONT_KEY, SLEEP_LETTER)
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.names + 2)
        .setScale(NIGHT_ZZZ.startScale)
        .setAlpha(0)
      this.scene.tweens.add({
        targets: letter,
        delay: i * NIGHT_ZZZ.staggerMs,
        y: letter.y - NIGHT_ZZZ.rise,
        scale: 1,
        alpha: { from: 1, to: 0, ease: 'Cubic.easeIn' },
        duration: NIGHT_ZZZ.riseMs,
        ease: 'Sine.easeOut',
        onComplete: () => letter.destroy(),
      })
    }
  }
}
