import { atDensity, LUCK, LUCK_REFUSAL } from '@ff2/shared'
import { SOUND } from './audio'
import { CHARACTER_CYCLE, HAND_POINT } from './character'
import { EFFECT, type WorkArc } from './effects'
import { ACTION_ICONS, ACTION } from './interaction'

/** Good luck powder between friends (#359): a visiting friend throws it on a plant, which then gives a star at least. */

/** The powder itself, on the bubble and in the toasts; the clover is what it brings, on the disc and its panel. */
export const LUCK_ICON = ACTION_ICONS[ACTION.wishLuck]
export const LUCKY_ICON = 'trevo-sorte'

/** The throw (art/characters `jogar-pozinho`): the powder leaves both hands at `impactMs`. */
export const LUCK_THROW = {
  cycle: CHARACTER_CYCLE.wishLuck,
  ms: 1_300,
  impactMs: 660,
  /** Shines in the joined hands during the wish, until it is thrown. */
  inHands: EFFECT.luckInHands,
  arc: {
    art: EFFECT.luckPinch,
    from: HAND_POINT,
    count: 16,
    everyMs: 10,
    flightMs: 200,
    lift: atDensity(5),
    scatter: atDensity(8),
    over: atDensity(17),
  } satisfies WorkArc,
  effect: EFFECT.luckDust,
  sound: SOUND.windChime,
} as const

export const LUCK_TEXT = {
  panelTitle: 'Pozinho de boa sorte',
  yourHere: 'Você jogou aqui',
  everyoneHere: 'Plantas com sorte',
  footer: {
    /** What it is for, and when the counts start over. */
    rule: 'Saem com 1 estrela ou mais\nRecomeça à meia-noite',
    hereFull: 'Você já deu sorte aqui hoje.\nVolte amanhã!',
    farmFull: 'Esta fazenda já ganhou\ntoda a sorte de hoje',
  },
} as const

/** Why not, told to the friend. */
export const LUCK_REFUSAL_TEXT: Readonly<Record<string, string>> = {
  [LUCK_REFUSAL.nothingGrows]: 'Não tem nada crescendo aí',
  [LUCK_REFUSAL.ripe]: 'Essa planta já está pronta',
  [LUCK_REFUSAL.alreadyLucky]: 'Essa planta já tem sorte',
  [LUCK_REFUSAL.friendLimit]: `Você já jogou ${LUCK.perFriendFarmDay} aqui hoje`,
  [LUCK_REFUSAL.farmLimit]: 'Esta fazenda já ganhou a sorte de hoje',
}
/** Any other refusal (out of reach). */
export const LUCK_REFUSAL_FALLBACK = 'Chegue mais perto'

/** The glint of a lucky plant comes up once the powder has fallen. */
export const LUCK_GLINT = { afterMs: 900, fadeMs: 500 } as const
