import { NPCS, type NpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import type { SpeechPlay } from '../audio/dialogVoice'
import { NPC_VOICES } from '../constants/npcs'
import type { DialogBox } from '../ui/DialogBox'
import { openSpeechBox } from '../ui/speechBox'

/** An NPC's speech box: their name, their voice and their head, the same wherever they speak. */
export function openNpcBox(scene: Phaser.Scene, npc: NpcId, play: SpeechPlay, bottom: number): DialogBox {
  const box = openSpeechBox(scene, NPCS[npc].name, NPC_VOICES[npc], play, bottom, true)
  box.showSpeaker(npc)
  return box
}
