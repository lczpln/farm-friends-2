import { WILSO_LOOK, type CharacterBody } from '@ff2/shared'
import type Phaser from 'phaser'
import { ORDER_VOICE } from '../../constants/audio'
import { FARMER_PIN, SPEECH_PORTRAIT_RADIUS } from '../../constants/ui'
import { headAboveFootOfLook } from '../../constants/village'
import { bakedHead } from '../../ui/headPortrait'
import { openSpeechBox } from '../../ui/speechBox'
import type { DialogBox } from '../../ui/DialogBox'
import type { GameAudio } from '../../audio/GameAudio'
import { npcLine } from '../../village/npcLine'

// The same portrait cut as Danilo.
export function wilsoHead(scene: Phaser.Scene) {
  return bakedHead(scene, WILSO_LOOK, {
    key: 'dialogo-retrato-wilso',
    radius: Math.round(SPEECH_PORTRAIT_RADIUS / 2),
    focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
    headAboveFoot: headAboveFootOfLook(WILSO_LOOK),
  }).catch(() => undefined)
}

/** His speech box, his head on it once that is baked. */
export function wilsoBox(scene: Phaser.Scene, audio: GameAudio, bottom: number, head: ReturnType<typeof wilsoHead>) {
  const box = openSpeechBox(
    scene,
    'Wilso',
    ORDER_VOICE.wilso,
    (id, pitch, gain) => audio.play(id, pitch, gain),
    bottom,
    true,
  )
  box.showHead(head)
  return box
}

export function consultation(
  box: DialogBox,
  charge: number,
  river: boolean,
  body: CharacterBody,
  settle: () => void,
  done: () => void,
) {
  box.say(
    [
      npcLine(`Ô, {menino}! Que susto! Te tirei do ${river ? 'rio' : 'brejo'} por um triz.`, body),
      'Na medicina chinesa, o segredo é o equilíbrio. Cadê o seu, hein?',
    ],
    () => {
      const last = charge
        ? 'A consulta ficou em ' + charge + ' réis.'
        : 'Hoje fica por minha conta. Da próxima vez, fica de olho na maré, viu?'
      box.whileSpeaking((speaking) => {
        if (!speaking) settle()
      })
      box.say([last], () => {
        if (!box.container.active) return
        // A double tap can finish the line and dismiss it within one frame.
        settle()
        done()
      })
    },
  )
}
