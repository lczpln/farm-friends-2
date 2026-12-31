import {
  ANA_TIPS,
  DANCE,
  DOG_STORY,
  FORGE_LINES,
  FOUNTAIN_LINES,
  PANDORA,
  NPC_LINES,
  VILLAGE_MSG,
  isVillageNpcId,
  type NpcSaidReply,
  type NpcTalkRequest,
  type VillageNpcId,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { SpeechPlay } from '../audio/dialogVoice'
import { SOUND } from '../constants/audio'
import { WALL_ECHO } from '../constants/mine'
import { DURATION_ICON } from '../ui/duration'
import { addIcon } from '../ui/icons'
import { NPC_CLOSED_NOTE, NPC_TOO_FAR_LINE } from '../constants/village'
import type { NpcSpeech } from '../npcs/NpcSpeech'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { Toast } from '../ui/kit/Toast'
import { ANA_SHOP } from '../constants/anaShop'

/** Talking to the village's people: the room picks what they say (or that they sleep), and the map's speech says it. */
export class NpcTalk {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly toast: Toast,
    private readonly play: SpeechPlay,
    private readonly speech: NpcSpeech,
    private readonly firstCan: (doc: NonNullable<NpcSaidReply['doc']>) => void,
    /** Apply the reply at once. Its return value runs when the last page closes. */
    private readonly rehearsal: (doc: NonNullable<NpcSaidReply['doc']>) => () => void,
  ) {
    onRoomMessage<NpcSaidReply>(room, VILLAGE_MSG.said, (reply) => this.onSaid(reply))
  }

  get isOpen(): boolean {
    return this.speech.isOpen
  }

  /** Asks the room to talk to an NPC (the farmer is beside them). */
  ask(request: NpcTalkRequest): void {
    if (this.isOpen) return
    sendIfOpen(this.room, VILLAGE_MSG.talk, request)
  }

  /** A closed door or a sleeping NPC answers, never nothing (docs/design/village.md section 3): when they open. */
  asleep(): void {
    this.toast.show(NPC_CLOSED_NOTE, DURATION_ICON)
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
    if (reply.npc === 'cida' && reply.cidaMemory && !this.isOpen) {
      this.say('cida', FORGE_LINES[reply.cidaMemory])
      return
    }
    if (reply.npc === 'ana' && reply.pandoraEnding) {
      this.say('ana', PANDORA.ending)
      return
    }
    const line = (reply.tip ? ANA_TIPS : NPC_LINES[reply.npc])[reply.line]
    if (line === undefined || this.isOpen) return
    this.say(reply.npc, line)
  }

  /**
   * An NPC says a line, unless somebody is talking. `onDone` runs once the player closes it (Tio Cedinho sets off to the
   * farm after taking a job, #273).
   */
  say(npc: VillageNpcId, words: string | readonly string[], onDone?: () => void): void {
    if (this.isOpen) return
    if (npc === 'ana') this.play(SOUND.anaGreeting)
    const box = this.speech.say({ npc, words, onDone })
    if (!box) return
    if (npc === 'cida' && words === FORGE_LINES.ending) {
      const stamp = addIcon(this.scene, 0, WALL_ECHO.stampY - box.height / 2, WALL_ECHO.handprints)
      box.container.add(stamp.setScrollFactor(0).setTint(WALL_ECHO.paperTint).setAlpha(WALL_ECHO.paperAlpha))
    }
  }
}
