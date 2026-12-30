import { atDensity, LUCK, LUCK_REFUSAL } from '@ff2/shared'
import { SOUND } from './audio'
import { CHARACTER_CYCLE } from './character'
import { EFFECT } from './effects'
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
  sound: SOUND.luckPowder,
  /** The hands' own soft air, heard this long before the powder leaves them. */
  swish: { sound: SOUND.luckSwish, leadMs: 170 },
} as const

/** Danilo's note line for a friend's powder while the owner was away: the name, this, the powder's icon and its plants. */
export const LUCK_NOTE_VERB = 'ajudou'

/** The powder in the air (world px and ms): the first grains rest on the leaves before the last leave the hands. */
export const LUCK_POWDER = {
  count: 48,
  /** So many of the art's frames hold a grain, each another size and gold. */
  kinds: 10,
  leavesOverMs: 380,
  flightMs: 340,
  /** How high the arc goes over the straight way: never past the chin. */
  lift: atDensity(4),
  /** How far the fan opens to each side halfway. */
  fan: atDensity(5),
  /** They rest over this much of the plant, to each side of its middle, which is `plantHeight` over the ground. */
  over: { x: atDensity(7), y: atDensity(4) },
  plantHeight: atDensity(5),
  /** How long a grain lies on the leaves, from the shortest to the longest. */
  lies: [80, 320],
  /** Out of hands held before the body, a grain is in front of it for this share of its way. */
  inFrontShare: 0.3,
  /** The gold twinkles round the plant, from its middle, one after another as the powder lands. */
  twinkles: {
    everyMs: 130,
    places: [
      [atDensity(-6), atDensity(-1)],
      [atDensity(5), atDensity(-4)],
      [atDensity(6), atDensity(2)],
      [atDensity(-1), atDensity(-6)],
    ],
  },
} as const

export const LUCK_TEXT = {
  panelTitle: 'Pozinho de boa sorte',
  yourHere: 'Você jogou aqui',
  everyoneHere: 'Plantas com sorte',
  footer: {
    /** What it is for, and when the counts start over. */
    rule: 'Saem com 1 estrela ou mais\nRecomeça à meia-noite',
    hereFull: 'Você já deu sorte\naqui hoje. Volte amanhã!',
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
