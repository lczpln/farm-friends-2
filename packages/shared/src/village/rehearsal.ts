import { brazilDayFrom, DAY_START_HOUR } from '../time/brazilTime'
import { CAUSO_MEMORY } from '../causoMemories'
import type { GameMap } from '../maps/GameMap'
import { vec2, type Vec2 } from '../iso/vector'
import { meetsCausoRequirements } from '../player/causo'
import type { PlayerDoc } from '../player/PlayerDoc'

export const DANCE = {
  reach: 0.55,
  radius: 1.5,
  note: 'coreto:bilhete',
  heard: 'coreto:ensaio',
  lines: [
    'Tinha um moço que vinha ensaiar de laço xadrez.',
    'Numa noite de lua cheia, a música parou no meio.',
    'A gente achou as botinas dele no coreto...',
    'e o danado nunca mais veio buscar.',
    'Pisa nas pegadas à esquerda da escada do coreto. Vai que ele ainda tá por lá...',
  ],
} as const

const SIGHTING = 'coreto:lua:'

/** Only the first visible pass matters. werewolfSeen is a nightly reservation, including unrendered runs. */
export function firstWolfNight(doc: PlayerDoc): number | undefined {
  const marker = doc.story.seen.find((id) => id.startsWith(SIGHTING))
  return marker === undefined ? undefined : Number(marker.slice(SIGHTING.length))
}

export function rememberWolf(doc: PlayerDoc, night: number): boolean {
  if (doc.story.seen.includes(DANCE.note) || firstWolfNight(doc) !== undefined) return false
  doc.story.seen.push(SIGHTING + night)
  return true
}

/** The night is dated by its evening, even for an encounter after midnight. */
export function invitationReady(doc: PlayerDoc, now: number): boolean {
  const night = firstWolfNight(doc)
  return night !== undefined && brazilDayFrom(DAY_START_HOUR, now) > night && !doc.story.seen.includes(DANCE.note)
}

export function danceSpot(map: GameMap) {
  const stand = map.pieces.find((p) => p.piece === 'coreto_ruina' || p.piece === 'coreto_restaurado')
  if (!stand) return
  const { x, y } = stand.position
  return vec2(Math.floor(x) - 1.5, Math.floor(y) + 2.5)
}

/** A clear tile beside the farm gate, off the main path. */
export function rehearsalSpot(entrance: Vec2): Vec2 {
  return vec2(entrance.x - 1.5, entrance.y + 0.5)
}

/** The farm room checks ownership and area before using the farmer's last accepted position. */
export function readInvitation(doc: PlayerDoc, farmer: Vec2, entrance: Vec2, now: number): boolean {
  if (!invitationReady(doc, now) || doc.energy.sleep) return false
  const spot = rehearsalSpot(entrance)
  if (Math.hypot(spot.x - farmer.x, spot.y - farmer.y) > DANCE.reach) return false
  doc.story.seen.push(DANCE.note)
  return true
}

/** Only a normal, in-person conversation calls this. Keep the uncle's next ordinary line for later. */
export function tellRehearsal(doc: PlayerDoc): boolean {
  if (!meetsCausoRequirements(doc, { seen: [DANCE.note] }) || doc.story.seen.includes(DANCE.heard)) return false
  doc.story.seen.push(DANCE.heard)
  return true
}

export function danceUnlocked(doc: PlayerDoc): boolean {
  return !doc.story.seen.includes(CAUSO_MEMORY.lobo) && meetsCausoRequirements(doc, { seen: [DANCE.note, DANCE.heard] })
}
