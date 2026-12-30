import { LUCK } from '../constants/luck'
import { REPUTATION_POINTS } from '../constants/reputation'
import { cropGrownMs, FARM_REFUSAL, tileOf, type FarmContext } from '../farming/plots'
import { isRipe } from '../farming/growth'
import { cropById } from '../items/catalogue'
import type { EpochMs, PlayerDoc, PlayerId } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import { countToday, countToward } from './dailyCount'
import type { TheftScene } from '../village/theftLetters'
import { addReputation } from './reputation'
import { theftScenes } from './theft'

/** The good luck powder between friends (#359): the owner's side runs as a farm command, so their client replays it. */

/** Why the powder cannot be thrown there now. */
export const LUCK_REFUSAL = {
  nothingGrows: FARM_REFUSAL.luckNothingGrows,
  ripe: FARM_REFUSAL.luckRipe,
  alreadyLucky: FARM_REFUSAL.luckAlready,
  friendLimit: FARM_REFUSAL.luckFriendLimit,
  farmLimit: FARM_REFUSAL.luckFarmLimit,
} as const
export type LuckRefusal = (typeof LUCK_REFUSAL)[keyof typeof LUCK_REFUSAL]

/** Throws this friend did today on that farm. */
export function luckThrownToday(friend: PlayerDoc, ownerId: PlayerId, now: EpochMs): number {
  const count = friend.luck.thrown[ownerId]
  return count ? countToday(count, now) : 0
}

export interface LuckOutlook {
  left: number
  block: typeof LUCK_REFUSAL.friendLimit | typeof LUCK_REFUSAL.farmLimit | null
}

/** What `friend` may still throw today on a farm whose plants took `received` powders today. */
export function luckOutlook(ownerId: PlayerId, received: number, friend: PlayerDoc, now: EpochMs): LuckOutlook {
  const mine = LUCK.perFriendFarmDay - luckThrownToday(friend, ownerId, now)
  if (mine <= 0) return { left: 0, block: LUCK_REFUSAL.friendLimit }
  const farm = LUCK.perFarmDay - received
  if (farm <= 0) return { left: 0, block: LUCK_REFUSAL.farmLimit }
  return { left: Math.min(mine, farm), block: null }
}

/** Why the plant at (u, v) takes no powder: only one still growing does, once until it is harvested. */
export function plantLuckRefusal(owner: FarmContext, u: number, v: number): LuckRefusal | null {
  const { crop } = tileOf(owner, u, v)
  const sheet = crop && cropById(crop.cropId)
  if (!crop || !sheet) return LUCK_REFUSAL.nothingGrows
  if (isRipe(cropGrownMs(owner, u, v), sheet)) return LUCK_REFUSAL.ripe
  return crop.lucky ? LUCK_REFUSAL.alreadyLucky : null
}

/** Why `friend` may not throw it on the owner's plant now, or null when they may. */
export function checkLuck(owner: FarmContext, friend: PlayerDoc, u: number, v: number): LuckRefusal | null {
  const received = countToday(owner.doc.luck.received, owner.now)
  return plantLuckRefusal(owner, u, v) ?? luckOutlook(owner.doc.id, received, friend, owner.now).block
}

/** The powder lands on the owner's plant; unless they are out on the farm (`ownerAway`), Danilo tells them which friend it was. */
export function blessPlot(
  owner: FarmContext,
  u: number,
  v: number,
  friendName: string,
  ownerAway: boolean,
  sky?: readonly TheftScene[],
): LuckRefusal | null {
  const refusal = plantLuckRefusal(owner, u, v)
  if (refusal) return refusal
  if (countToday(owner.doc.luck.received, owner.now) >= LUCK.perFarmDay) return LUCK_REFUSAL.farmLimit
  tileOf(owner, u, v).crop!.lucky = true
  countToward(owner.doc.luck.received, owner.now)
  if (ownerAway) noteLuck(owner.doc, friendName, theftScenes(owner, sky))
  return null
}

/** One line per friend: another plant adds to its count, and to what Danilo saw. */
function noteLuck(doc: PlayerDoc, name: string, seen: readonly TheftScene[]): void {
  let note = doc.luck.whileAway.find((line) => line.name === name)
  if (!note) doc.luck.whileAway.push((note = { name, qty: 0 }))
  note.qty++
  const scenes = new Set([...(note.scenes ?? []), ...seen])
  if (scenes.size > 0) note.scenes = [...scenes]
}

/** Danilo's note was read: its lines about the powder are gone. */
export function readLuckNote(doc: PlayerDoc): void {
  doc.luck.whileAway = []
}

/** The friend's side: one throw less on that farm today, and the day's first one, wherever it was, is good for their name. */
export function creditLuck(friend: PlayerDoc, ownerId: PlayerId, now: EpochMs): void {
  const { luck } = friend
  const day = brazilDay(now)
  const isFirst = !Object.values(luck.thrown).some((count) => countToday(count, now) > 0)
  for (const [id, count] of Object.entries(luck.thrown)) if (count.day !== day) delete luck.thrown[id]
  countToward((luck.thrown[ownerId] ??= { day, count: 0 }), now)
  if (isFirst) addReputation(friend, REPUTATION_POINTS.luck, now)
}
