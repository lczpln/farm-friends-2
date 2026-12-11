import {
  NPC_LINES,
  VILLAGE_MSG,
  VILLAGE_NPCS,
  isVillageNpcId,
  type CharacterBody,
  type NpcSaidReply,
  type NpcTalkRequest,
  type VillageNpcId,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { SOUND, VILLAGE_NPC_VOICE } from '../constants/audio'
import { LAYOUT, NEPHEW_WORD } from '../constants/entry'
import { UI_DEPTH } from '../constants/ui'
import { NPC_CLOSED_NOTE, NPC_TALK_DEPTH_OVER_UI } from '../constants/village'
import { DialogBox } from '../ui/DialogBox'
import type { Toast } from '../ui/kit/Toast'

type Play = (id: string, semitones?: number) => void

/**
 * Talking to the village's people: the room picks what they say (or that they sleep), the speech box at the bottom
 * types it out in their voice. One talk at a time; a tap on the box moves on and closes it.
 */
export class NpcTalk {
  private box: DialogBox | undefined
  private speaker: VillageNpcId | undefined
  /** The last box shown, kept after it closes: the tap that closed it still reaches the scene after the box. */
  private lastBox: DialogBox | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly toast: Toast,
    private readonly play: Play,
    /** The player's body: Tio Cedinho calls them sobrinho or sobrinha. */
    private readonly body: () => CharacterBody,
  ) {
    room.onMessage(VILLAGE_MSG.said, (reply: NpcSaidReply) => this.onSaid(reply))
  }

  /** Who is talking now, if anyone. */
  get speaking(): VillageNpcId | undefined {
    return this.speaker
  }

  get isOpen(): boolean {
    return this.box !== undefined
  }

  /** Whether a tapped object belongs to the speech box (open, or the one the tap just closed). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.lastBox?.owns(gameObject) ?? false
  }

  /** Asks the room to talk to an NPC (the farmer is beside them). */
  ask(npc: VillageNpcId): void {
    if (this.box) return
    this.room.send(VILLAGE_MSG.talk, { npc } satisfies NpcTalkRequest)
  }

  /** A closed door or a sleeping NPC answers, never nothing (docs/design/village.md section 3): when they open. */
  asleep(): void {
    this.toast.show(NPC_CLOSED_NOTE)
    this.play(SOUND.tap)
  }

  private onSaid(reply: NpcSaidReply): void {
    if (!isVillageNpcId(reply.npc) || !this.scene.scene.isActive()) return
    if (reply.line === 'asleep') {
      this.asleep()
      return
    }
    if (reply.line === 'far') {
      this.play(SOUND.denied)
      return
    }
    const line = NPC_LINES[reply.npc][reply.line]
    if (line === undefined || this.box) return
    this.show(reply.npc, line.replace('{sobrinho}', NEPHEW_WORD[this.body()]))
  }

  private show(npc: VillageNpcId, line: string): void {
    const voice = VILLAGE_NPC_VOICE[npc]
    const box = new DialogBox(
      this.scene,
      this.scene.scale.width / 2,
      this.scene.scale.height - LAYOUT.dialogFromBottom,
      VILLAGE_NPCS[npc].name,
      (semitones) => this.play(voice.id, semitones + voice.semitones),
    )
    // Fixed on the screen; each child too, since the input tests a child's own scroll factor.
    box.container.setScrollFactor(0).setDepth(UI_DEPTH + NPC_TALK_DEPTH_OVER_UI)
    for (const child of box.container.list) (child as Phaser.GameObjects.Image).setScrollFactor(0)
    this.box = box
    this.lastBox = box
    this.speaker = npc
    box.say([line], () => {
      box.container.destroy()
      this.box = undefined
      this.speaker = undefined
    })
  }
}
