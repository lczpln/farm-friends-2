import { atDensity, HOUSE_PIECE } from '@ff2/shared'
import type { ViewStretch } from '../view/PixelCamera'

export const DOOR_SHAKE_ART_PX = 1
export const DOOR_SHAKE_MS = 60
export const KNOCK_INSIDE_DB = -6
/** The two toc events and end of the six-frame bater clip. */
export const KNOCK_STEP_MS = 270
/** Stand just below the knob on the raised doorstep, in atlas pixels. */
export const KNOCK_STEP_LEFT = 25
export const KNOCK_STEP_UP = 7
export const KNOCK_FIRST_MS = KNOCK_STEP_MS + 80 + 110
export const KNOCK_SECOND_MS = KNOCK_FIRST_MS + 90 + 110
export const KNOCK_END_MS = KNOCK_SECOND_MS + 90 + 120
export const DOOR_OPEN_MS = 150
export const INTERIOR_FADE_OUT_MS = 250
export const INTERIOR_FADE_IN_MS = 250

/** What a room draws over the dark round it, from its boards up. People, and what they walk round, stand at `people` + y. */
export const ROOM_LAYER = {
  boards: 2,
  shadow: 2.4,
  againstWall: 2.5,
  sill: 3,
  walkTarget: 8,
  footShadow: 9,
  people: 10,
} as const

/** How a room's pieces stand (by atlas frame); one not named here is its boards, its walls or lies on the floor. */
export interface RoomLook {
  /** The sill of its own door. */
  sill?: string
  /** What hangs on a wall, and how high over its place on the floor. */
  hung?: Readonly<Record<string, number>>
  /** People pass before and behind these. */
  freeStanding?: ReadonlySet<string>
  againstWall?: ReadonlySet<string>
  castsShadow?: ReadonlySet<string>
}

export const HOUSE_LOOK: RoomLook = {
  sill: 'quarto-soleira',
  hung: { janela: atDensity(17) },
  freeStanding: new Set<string>(['mesinha', 'banquinho']),
  /** The kitchen's furniture: nobody ever walks behind it. */
  againstWall: new Set<string>(['cozinha-armario', HOUSE_PIECE.stove, 'cozinha-pia']),
  /** The walls' and the sink's shadows would fall outside the room. */
  castsShadow: new Set<string>(['esteira', 'mesinha', 'banquinho', 'cozinha-armario', HOUSE_PIECE.stove]),
}

export const COOP_LOOK: RoomLook = { sill: 'galinheiro-soleira' }
export const BARN_LOOK: RoomLook = { sill: 'galinheiro-soleira_celeiro' }
/** Its door is an opening in the glass. */
export const GREENHOUSE_LOOK: RoomLook = {}

/**
 * The farmhouse seen grown for the first time, from inside: the view opens on the new part (tiles), where the dust of the
 * work still hangs, and goes back to the farmer after `lookMs`. A phone's view on the farmer would leave it out.
 */
export const HOUSE_GROWN = {
  middle: { x: 8, y: 3 },
  lookMs: 1_500,
  dust: [
    { x: 7, y: 1.5 },
    { x: 9, y: 2.5 },
    { x: 7, y: 4 },
    { x: 9, y: 5 },
  ],
} as const

/** Where the view rests in Wilso's clinic, seen whole (art px). */
export const CLINIC_VIEW: ViewStretch = { left: 0, right: 0, y: 60 }
