import { CAUSOS, advanceCauso, nextCausoBeat } from '../causoMemories'
import { VILLAGE_GOALS } from '../constants/donation'
import { seededRandom } from '../fishing/rhythm'
import { visitorNight } from '../time/visitorNight'
import type { Vec2 } from '../iso/vector'
import { MAP_ID } from '../maps/mapIds'
import { meetsCausoRequirements, type CausoWorld } from '../player/causo'
import type { PlayerDoc } from '../player/PlayerDoc'
import { restoredCount } from './donation'

export const FOUNTAIN = {
  heard: CAUSOS.sino.steps[0],
  clue: CAUSOS.sino.steps[1],
  reflection: CAUSOS.sino.steps[2],
  reach: 3.5,
  chance: 0.2,
  told: CAUSOS.sino.ending,
  requires: { world: { map: MAP_ID.village, hours: [22, 4], raining: false } },
} as const

export const FOUNTAIN_LINES = {
  hint: [
    'Ocê também escutou, né?',
    'Quando eu era menina, minha avó dizia que a vila tinha dois sinos.',
    'Toda vez que eu perguntava do outro,',
    'ela olhava pra fonte e dava risada.',
  ],
  ending: ['Ocê viu alguém acenando?', 'Eu também via, quando era pequena.', 'Engraçado... ela nunca cresceu.'],
} as const

const tower = VILLAGE_GOALS.findIndex((goal) => goal.id === 'torre')
export function towerRestored(donated: number) {
  return tower >= 0 && restoredCount(donated) > tower
}

// A distinct salt from the wolf. The evening date and player id alone determine every visit until 05:00.
export function fountainNight(playerId: string, nowMs: number): number | undefined {
  const night = visitorNight(nowMs)
  if (night === undefined) return
  let seed = 0x53494e4f ^ night
  for (let i = 0; i < playerId.length; i++) seed = Math.imul(seed ^ playerId.charCodeAt(i), 16777619)
  if (seededRandom(seed)() < FOUNTAIN.chance) return night
}

export interface FountainView {
  left: number
  right: number
  top: number
  bottom: number
}

/** The stone bowl needs to fit between the HUD and the bottom buttons. */
export function fountainInView(foot: Vec2, view: FountainView) {
  return foot.x - 42 >= view.left && foot.x + 42 <= view.right && foot.y - 35 >= view.top && foot.y + 14 <= view.bottom
}

export function fountainReply(doc: PlayerDoc, donated: number) {
  if (!towerRestored(donated)) return
  if (advanceCauso(doc, 'sino', FOUNTAIN.clue)) return 'hint'
  if (advanceCauso(doc, 'sino', FOUNTAIN.told)) return 'ending'
}

export function canSeeReflection(doc: PlayerDoc, donated: number, world: CausoWorld) {
  return (
    nextCausoBeat(doc.story.seen, 'sino') === FOUNTAIN.reflection &&
    towerRestored(donated) &&
    meetsCausoRequirements(doc, FOUNTAIN.requires, world)
  )
}
