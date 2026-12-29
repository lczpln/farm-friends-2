import {
  ANA_TIPS,
  DANCE,
  DOG_STORY,
  FORGE_LINES,
  FOUNTAIN_LINES,
  PANDORA,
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
import type { SpeechPlay } from '../audio/dialogVoice'
import { SOUND, VILLAGE_NPC_VOICE } from '../constants/audio'
import { WALL_ECHO } from '../constants/mine'
import { DURATION_ICON } from '../ui/duration'
import { addIcon } from '../ui/icons'
import { NPC_CLOSED_NOTE, TIO_ON_JOB_NOTE, NPC_TOO_FAR_LINE } from '../constants/village'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { DialogBox } from '../ui/DialogBox'
import { openSpeechBox } from '../ui/speechBox'
import type { Toast } from '../ui/kit/Toast'
import { ANA_SHOP } from '../constants/anaShop'
import { npcLine } from './npcLine'

/**
 * Talking to the village's people: the room picks what they say (or that they sleep), the speech box at the bottom
 * types it out in their voice. One talk at a time; a tap on the box moves on and closes it.
 */
export class NpcTalk {
  private box: DialogBox | undefined
  private speaker: VillageNpcId | undefined
  /** The line the open box says, for scripted checks. */
  private line: string | undefined
  /** The last box shown, kept after it closes: the tap that closed it still reaches the scene after the box. */
  private lastBox: DialogBox | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly toast: Toast,
    private readonly play: SpeechPlay,
    /** The player's body determines how their uncle and cousin address them. */
    private readonly body: () => CharacterBody,
    /** The box's bottom edge on the screen: over the Bolsa's button, so the box never hides it (critic, #194). */
    private readonly boxBottom: () => number,
    private readonly firstCan: (doc: NonNullable<NpcSaidReply['doc']>) => void,
    /** Apply the reply at once. Its return value runs when the last page closes. */
    private readonly rehearsal: (doc: NonNullable<NpcSaidReply['doc']>) => () => void,
  ) {
    onRoomMessage<NpcSaidReply>(room, VILLAGE_MSG.said, (reply) => this.onSaid(reply))
  }

  /** Who is talking now, if anyone. */
  get speaking(): VillageNpcId | undefined {
    return this.speaker
  }

  /** The line the open box says, if any. */
  get saying(): string | undefined {
    return this.line
  }

  get isOpen(): boolean {
    return this.box !== undefined
  }

  /** Whether a tapped object belongs to the speech box (open, or the one the tap just closed). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.lastBox?.owns(gameObject) ?? false
  }

  /** Asks the room to talk to an NPC (the farmer is beside them). */
  ask(request: NpcTalkRequest): void {
    if (this.box) return
    sendIfOpen(this.room, VILLAGE_MSG.talk, request)
  }

  /** A closed door or a sleeping NPC answers, never nothing (docs/design/village.md section 3): when they open. */
  asleep(): void {
    this.toast.show(NPC_CLOSED_NOTE, DURATION_ICON)
    this.play(SOUND.tap)
  }

  /** Tio Cedinho is at work on this player's farm, not in the village. */
  atWork(): void {
    this.toast.show(TIO_ON_JOB_NOTE.text, TIO_ON_JOB_NOTE.icon)
    this.play(SOUND.tap)
  }

  private onSaid(reply: NpcSaidReply): void {
    if (!isVillageNpcId(reply.npc) || !this.scene.scene.isActive()) return
    if (reply.line === 'asleep') {
      this.asleep()
      return
    }
    if (reply.line === 'at-work') {
      this.atWork()
      return
    }
    if (reply.line === 'far') {
      this.play(SOUND.denied)
      this.say(reply.npc, NPC_TOO_FAR_LINE)
      return
    }
    if (reply.primeiraLata && reply.doc) {
      this.firstCan(reply.doc)
      this.say('ana', ANA_SHOP.first)
      return
    }
    if (reply.npc === 'cedinho' && reply.prediction) {
      this.say(reply.npc, reply.prediction)
      return
    }
    if (reply.npc === 'lurdinha' && reply.fountain) {
      this.say(reply.npc, FOUNTAIN_LINES[reply.fountain])
      return
    }
    if (reply.npc === 'cedinho' && reply.dogClue) {
      this.say('cedinho', DOG_STORY.lines)
      return
    }
    if (reply.npc === 'cedinho' && reply.cedinhoRehearsal && reply.doc) {
      this.say(reply.npc, DANCE.lines, this.rehearsal(reply.doc))
      return
    }
    if (reply.npc === 'cida' && reply.cidaMemory && !this.box) {
      this.say('cida', FORGE_LINES[reply.cidaMemory])
      return
    }
    if (reply.npc === 'ana' && reply.pandoraEnding) {
      this.say('ana', PANDORA.ending)
      return
    }
    const line = (reply.tip ? ANA_TIPS : NPC_LINES[reply.npc])[reply.line]
    if (line === undefined || this.box) return
    this.say(reply.npc, line)
  }

  /**
   * An NPC says a line in their speech box (`{sobrinho}` and `{primo}` fit the player); one box at a time. `onDone` runs once the
   * player closes it (Tio Cedinho sets off to the farm after taking a job, #273).
   */
  say(npc: VillageNpcId, template: string | readonly string[], onDone?: () => void): void {
    if (this.box) return
    const lines = (typeof template === 'string' ? [template] : template).map((line) => npcLine(line, this.body()))
    if (npc === 'ana') this.play(SOUND.anaGreeting)
    const box = openSpeechBox(
      this.scene,
      VILLAGE_NPCS[npc].name,
      VILLAGE_NPC_VOICE[npc],
      this.play,
      this.boxBottom(),
      true,
    )
    box.showSpeaker(npc)
    this.box = box
    this.lastBox = box
    this.speaker = npc
    this.line = lines.join(' ')
    box.say(lines, () => {
      box.container.destroy()
      this.box = undefined
      this.speaker = undefined
      this.line = undefined
      onDone?.()
    })
    if (npc === 'cida' && template === FORGE_LINES.ending) {
      const stamp = addIcon(this.scene, 0, WALL_ECHO.stampY - box.height / 2, WALL_ECHO.handprints)
      box.container.add(stamp.setScrollFactor(0).setTint(WALL_ECHO.paperTint).setAlpha(WALL_ECHO.paperAlpha))
    }
  }
}
