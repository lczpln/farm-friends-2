import { atDensity, HORSE_ID, HORSE_REFUSAL, type HorseId, type HorseRefusal } from '@ff2/shared'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import { BUBBLE_ARC_RADIUS } from './interaction'

/** The cycles of a horse's sheet (art/characters/<horse>.json, #888). */
export const HORSE_CYCLE = { idle: 'idle', walk: 'walk', graze: 'pastar', neigh: 'relinchar' } as const
export type HorseCycle = (typeof HORSE_CYCLE)[keyof typeof HORSE_CYCLE]

/** What of a cycle passes in front of the rider (the near ear, the mane) is a cycle of its own, `<cycle>-frente`. */
export const HORSE_FRONT_SUFFIX = '-frente'

/** The point of a horse's frames where who rides it sits, and the point of the rider that goes there. */
export const SADDLE_POINT = 'sela'
export const SEAT_POINT = 'assento'
/** A horse's walk lands its hooves on the frames with this event. */
export const HOOF_EVENT = 'casco'

export interface HorseLook {
  /** Its sheet's key. */
  sheet: string
  /** How the rider moves on it. */
  gait: CharacterCycle
  /** The top of its head over its feet, standing (art px). */
  head: number
}

export const HORSE_LOOK: Readonly<Record<HorseId, HorseLook>> = {
  [HORSE_ID.pony]: { sheet: 'personagem_robson', gait: CHARACTER_CYCLE.trot, head: atDensity(24) },
  [HORSE_ID.colt]: { sheet: 'personagem_cleiton', gait: CHARACTER_CYCLE.gallop, head: atDensity(27) },
  // His gait is so smooth that whoever rides him sits still.
  [HORSE_ID.mangalarga]: { sheet: 'personagem_jurandir', gait: CHARACTER_CYCLE.astride, head: atDensity(30) },
  [HORSE_ID.quarterHorse]: { sheet: 'personagem_wanderlei', gait: CHARACTER_CYCLE.gallop, head: atDensity(30) },
}

/** What a figure that may ride plays, besides standing and walking. */
export const RIDER_CYCLES: readonly CharacterCycle[] = [
  CHARACTER_CYCLE.mount,
  CHARACTER_CYCLE.astride,
  CHARACTER_CYCLE.trot,
  CHARACTER_CYCLE.gallop,
]

/**
 * Getting on: the farmer crouches beside the horse, flies into the saddle in an arc and settles there. Shares of the
 * whole move's time; the poses are the cycle `montar`'s own.
 */
export const HORSE_LEAP = {
  upMs: 520,
  /** Getting off is the same move backwards, a little quicker: what was asked for comes after it. */
  downMs: 400,
  takesOff: 0.3,
  lands: 0.86,
  /** How far over the straight line to the saddle the leap rises (px). */
  arc: atDensity(6),
  /** From this share of the way on, the farmer is drawn over the horse. */
  overAt: 0.45,
} as const

/** A horse under a rider sorts at its foot; the rider goes over it and what passes in front over both. */
export const RIDING_DEPTH_STEP = 0.01

/** The round shadow under a horse, against a farmer's. */
export const HORSE_SHADOW_SCALE = 1.5

/**
 * Riding picks up and slows down in a short stretch (never on foot, where the step answers at once): the shares of the
 * full speed are of the time since it set off, and of the way left.
 */
export const RIDE_PACE = { from: 0.45, gainMs: 260, slowsWithinTiles: 0.9, slowest: 0.4 } as const

/** Where a tap takes a horse, round its foot (world px); a rider on it adds their own height. */
export const HORSE_TAP = { halfWidth: atDensity(13), height: atDensity(23), below: atDensity(3) } as const
export const RIDDEN_TAP = { halfWidth: atDensity(8), height: atDensity(36), below: atDensity(3) } as const

/** A waiting horse shows its name and whose it is to a player this near (tiles), or once tapped. */
export const HORSE_NAME_NEAR_TILES = 5
/** Of several, the one whose name shows keeps it until another is nearer by this much (tiles). */
export const HORSE_NAME_STAYS_TILES = 0.75
/** Whose horse it is, on its name. */
export const HORSE_NAME = (horse: string, owner: string): string => `${horse} de ${owner}`

/** What the client asked the room for shows at once; what the room says of the ride counts again this long after. */
export const RIDE_ANSWER = { waitsMs: 1500, settlesMs: 300 } as const

/** The horse of somebody who got on it stays drawn this long until they are seen getting there. */
export const HORSE_TAKEN_MS = 1000

/** A horse this near its place just stands there: it does not take a step to it (tiles). */
export const HORSE_SETTLES_TILES = 0.15

/** The farmer blows the whistle, the cycle `apitar`: how long it takes and when its two notes sound. */
export const WHISTLE_BLOW = { ms: 830, notesMs: [200, 480] } as const

/** The whistle in the Bolsa: what it does, or why it brings no horse now. */
export const WHISTLE_TEXT = {
  blow: 'Apitar',
  use: ['Chama', 'seu cavalo'],
  notAGift: 'O apito é só seu',
  lock: {
    [HORSE_REFUSAL.noHorsesHere]: ['Cavalo não', 'entra aqui'],
    [HORSE_REFUSAL.noHorse]: ['Você não tem', 'cavalo ainda'],
    [HORSE_REFUSAL.horseInStable]: ['Está com', 'o Guilherme'],
    [HORSE_REFUSAL.alreadyRiding]: ['Ele já está', 'com você'],
  } as Partial<Record<HorseRefusal, readonly string[]>>,
} as const

/** Guilherme's shop. */
export const STABLE_TEXT = {
  tab: 'Cavalos',
  heading: 'Estábulo do Guilherme',
  empty: 'Sem cavalos',
  /** What is done with a horse of one's own: out of the stable, from another map, back into it. */
  take: 'Pegar',
  call: 'Chamar',
  leave: 'Deixar',
  owned: 'Já é seu',
  whistle: 'CHAMA SEU CAVALO',
  speed: (times: number) => `${String(times).replace('.', ',')}x mais rápido`,
  /** Where one of their own is now. */
  inStable: 'Está no estábulo',
  withYou: 'Está com você',
  waits: 'Está esperando',
  hint: {
    [HORSE_ID.pony]: 'Pequeno e veloz',
    [HORSE_ID.colt]: 'Não para quieto',
    [HORSE_ID.mangalarga]: 'Macio de montar',
    [HORSE_ID.quarterHorse]: 'Corre feito vento',
  } satisfies Record<HorseId, string>,
  whistleHint: 'De longe se ouve',
  refused: 'O Guilherme não ouviu direito',
  /** The horseshoe he swaps for carrots, with whoever has a horse of his. */
  horseshoe: {
    use: 'ENFEITA A PORTEIRA',
    stars: (quality: number) => `Só com ${quality} estrelas`,
    swap: 'Trocar',
    needsHorse: 'Compre um cavalo',
    most: (owned: number) => `Você já tem ${owned}`,
    missing: 'Faltam cenouras',
    taken: 'Coloque na porteira',
  },
} as const

/** The swap for a horseshoe: this many of the carrots are seen going to him. */
export const HORSESHOE_SHOW = { carrots: 5 } as const

/** His shop shows a horse's head in its cell and the whole horse, from the side, on the receipt. */
export const STABLE_PICTURE = { tabIcon: 'cavalo', frame: `${HORSE_CYCLE.idle}-right 0` } as const

/** A called horse comes running, for everybody there to see. */
export const RUN_UP = {
  /** It is seen for this much of its way at most (tiles), and gets there within this time however far that is. */
  maxTiles: 24,
  withinMs: 3400,
  /** It starts this far out of the view (px): a whole horse. */
  beyondView: atDensity(30),
  /** How often its way is looked at for where it comes into view (tiles). */
  lookEvery: 0.5,
  /** Whoever comes to the map this long after the call finds it standing there. */
  isNewsMs: 6000,
} as const

/** One that is called away or left with Guilherme runs off: this far (tiles), fading over the last of it. */
export const RUN_OFF = { tiles: 7, fadesOver: 1.6 } as const

/** Bubbles about a horse or its rider open from here over their head, so none covers a face (px). */
export const BUBBLES_OVER_HEAD_PX = BUBBLE_ARC_RADIUS - atDensity(20)
/** A waiting horse has its name over its head, and they open over that. */
export const BUBBLES_OVER_NAME_PX = BUBBLES_OVER_HEAD_PX - atDensity(13)

/** How the farmer goes up to their horse. */
export const HORSE_SIDE = { gap: 0.8, reach: 1.25 } as const

/** What a tap on a horse is about (`interaction/Interactable`). */
export const HORSE_TARGET = 'horse'

/** How a rider goes to do something on foot. */
export const RIDE_UP = {
  /** They get off at least this far from it, so the horse never stands over what they do (tiles). */
  clearTiles: 1.5,
  /** Already this near, they get off where they are. */
  nearTiles: 2.6,
  /** The way there is looked at this often for a place to leave the horse (tiles). */
  lookEvery: 0.25,
} as const

/** A rider gets off this far before ground that only feet may tread (tiles): a fast horse's step in a slow frame. */
export const FEET_ONLY_AHEAD_TILES = 0.25

/** What a waiting horse does with its time: how long it stands between two things, and what it does next. */
export const HORSE_MOODS = {
  standsMs: [3500, 9000] as [number, number],
  /** On grass it mostly grazes, this many times over its cycle. */
  grazes: { chance: 0.75, times: [1, 3] as [number, number] },
  neighs: { chance: 0.12 },
} as const
