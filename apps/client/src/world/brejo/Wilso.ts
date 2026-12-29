import type { CharacterBody, CharacterLook } from '@ff2/shared'
import type Phaser from 'phaser'
import { VILLAGE_NPC_VOICE } from '../../constants/audio'
import { FARMER_PIN, SPEECH_PORTRAIT_RADIUS } from '../../constants/ui'
import { headAboveFootOfLook, NPC_TALK_OVER_BAG } from '../../constants/village'
import { bakedHead } from '../../ui/headPortrait'
import { openSpeechBox } from '../../ui/speechBox'
import { addSpeechPortrait } from '../../ui/speechPortrait'
import type { GameAudio } from '../../audio/GameAudio'

const address: Record<CharacterBody, string> = { homem: 'menino', mulher: 'menina' }

export const wilso: CharacterLook = {
  body: 'homem',
  wearing: [
    { item: 'botas', variant: 'preto' },
    { item: 'calca', variant: 'preto' },
    { item: 'camisa', variant: 'branca' },
    { item: 'jaleco-wilso' },
    { item: 'cabelo-wilso' },
  ],
}
export const wilsoVoice = { ...VILLAGE_NPC_VOICE.cedinho, semitones: 2 }

// The same portrait cut as Danilo.
export function wilsoHead(scene: Phaser.Scene) {
  return bakedHead(scene, wilso, {
    key: 'dialogo-retrato-wilso',
    radius: Math.round(SPEECH_PORTRAIT_RADIUS / 2),
    focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
    headAboveFoot: headAboveFootOfLook(wilso),
  }).catch(() => undefined)
}

export function consultation(
  scene: Phaser.Scene,
  audio: GameAudio,
  bottom: number,
  portrait: ReturnType<typeof wilsoHead>,
  charge: number,
  river: boolean,
  body: CharacterBody,
  settle: () => void,
  done: () => void,
) {
  const box = openSpeechBox(
    scene,
    'Wilso',
    wilsoVoice,
    (id, pitch) => audio.play(id, pitch),
    bottom - NPC_TALK_OVER_BAG,
    true,
  )
  let face: ReturnType<typeof addSpeechPortrait> | undefined
  box.say(
    [
      `Ô, ${address[body]}! Que susto! Te tirei do ${river ? 'rio' : 'brejo'} por um triz.`,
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
        box.container.destroy()
        done()
      })
      face?.place(box.bounds().width, box.height)
    },
  )
  void portrait.then((key) => {
    if (!key || !box.container.active) return
    face = addSpeechPortrait(scene, key, () => box.advance())
    face.place(box.bounds().width, box.height)
    box.container.add([face.disc, face.head])
  })
  return box
}
