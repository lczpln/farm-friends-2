import { npcSpawn, tileToWorld, vec2, VILLAGE_NPC_IDS, type GameMap, type VillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { HUD_FONT_KEY } from '../constants/entry'
import { CLOSED_TAG_ABOVE_DOOR, CLOSED_TAG_TEXT, NIGHT_ZZZ, NPC_TAG } from '../constants/village'
import { PaperTag } from '../ui/PaperTag'

const SLEEP_LETTER = 'Z'

/**
 * The village at night, at its doors (critic 2026-12-11: a toast far from the venda did not read as "it sleeps"): a
 * "Fechado" tag hangs on each villager's door while they are in, and a tap there sends "z z z" floating up from it.
 */
export class ClosedHomes {
  private readonly tags = new Map<VillageNpcId, PaperTag>()
  private readonly doors = new Map<VillageNpcId, { x: number; y: number }>()

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
  ) {
    for (const npc of VILLAGE_NPC_IDS) {
      const door = map.spawns.get(npcSpawn(npc, 'casa'))
      if (!door) continue
      const at = tileToWorld(door.x, door.y, vec2())
      const tag = new PaperTag(scene, CLOSED_TAG_TEXT, DEPTH.names, NPC_TAG.padX, NPC_TAG.padY)
      tag.placeFoot(at.x, at.y - CLOSED_TAG_ABOVE_DOOR)
      this.tags.set(npc, tag)
      this.doors.set(npc, { x: at.x, y: tag.top })
    }
  }

  /** Shows the tag on the doors of those who are in. */
  update(isOutside: (npc: VillageNpcId) => boolean): void {
    for (const [npc, tag] of this.tags) tag.setAlpha(isOutside(npc) ? 0 : 1)
  }

  /** "z z z" floating up from a villager's door, over its "Fechado" tag: light letters with an outline, so they read on the night. */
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
