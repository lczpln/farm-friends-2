import { bedside, CollisionGrid, doctorAt, NPC, NpcBody, NPCS, type GameMap, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { CHARACTER_CYCLE } from '../../constants/character'
import { NpcFigure } from '../../npcs/NpcFigure'
import type { NpcSpeech } from '../../npcs/NpcSpeech'

/** Wilso at his clinic: he stands by the stretcher, goes round it and works on whoever lies there. */
export class Wilso {
  readonly body: NpcBody
  readonly figure: NpcFigure

  constructor(scene: Phaser.Scene, map: GameMap) {
    // His only walk is his round of the stretcher, by a gap narrower than the furniture's cells leave.
    const open = new CollisionGrid(map.widthTiles, map.heightTiles)
    const stance = { x: doctorAt.x, y: doctorAt.y, facing: 'down', moving: false }
    this.body = new NpcBody(stance, open, NPCS[NPC.wilso].walkSpeed, 'down')
    this.body.face(bedside)
    const cycles = [CHARACTER_CYCLE.harvest]
    this.figure = new NpcFigure(scene, NPC.wilso, stance, { cycles, isNamed: true, takesTaps: true })
    this.draw()
  }

  get position(): Readonly<Vec2> {
    return this.body.state
  }

  get sprite(): Phaser.GameObjects.Sprite {
    return this.figure.sprite
  }

  /** His hands are busy with the needles, or done. */
  treat(isTreating: boolean): void {
    this.figure.drawn.work(isTreating ? CHARACTER_CYCLE.harvest : undefined)
  }

  walk(deltaMs: number): void {
    if (this.body.isOnTheWay) this.body.walk(deltaMs)
  }

  draw(): void {
    this.figure.put(this.body.state)
  }
}

/** What he tells whoever wakes up on his stretcher; `settle` as the price is told. */
export function consultation(
  speech: NpcSpeech,
  charge: number,
  river: boolean,
  settle: () => void,
  done: () => void,
): void {
  const words = [
    `Ô, {menino}! Que susto! Te tirei do ${river ? 'rio' : 'brejo'} por um triz.`,
    'Na medicina chinesa, o segredo é o equilíbrio. Cadê o seu, hein?',
    charge
      ? 'A consulta ficou em ' + charge + ' réis.'
      : 'Hoje fica por minha conta. Da próxima vez, fica de olho na maré, viu?',
  ]
  speech.sayInTurn({ npc: NPC.wilso, words, onTyped: settle, onDone: done })
}
