import { energyAt, LOW_ENERGY_SHARE } from '../energy/energy'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { brazilClock, brazilDay } from '../time/brazilTime'
import { nextInTurn } from './nextInTurn'

type NamedLine = readonly [id: string, text: string]

/** What may be going on as a player talks to a villager. */
export type VillagerMoment = 'geada' | 'chuva' | 'energia' | 'cedo' | 'almoco' | 'tarde'

/** Brasília hours, from the first to before the second. */
const MOMENT_HOURS = [
  ['cedo', 5, 8],
  ['almoco', 11, 13],
  ['tarde', 18, 19],
] as const satisfies readonly (readonly [VillagerMoment, number, number])[]

/** What is going on for this player now: rain over the village, frost on their own farm, their energy, the hour. */
export function villagerMoments(
  doc: Pick<PlayerDoc, 'energy'>,
  now: EpochMs,
  sky: { raining: boolean; frost: boolean },
): VillagerMoment[] {
  const { hour } = brazilClock(now)
  const moments: VillagerMoment[] = []
  if (sky.frost) moments.push('geada')
  if (sky.raining) moments.push('chuva')
  if (energyAt(doc.energy, now) < doc.energy.max * LOW_ENERGY_SHARE) moments.push('energia')
  for (const [id, from, until] of MOMENT_HOURS) if (hour >= from && hour < until) moments.push(id)
  return moments
}

interface Script {
  /** Prefixes of this villager's markers in the player's `story.seen`: where the tale is, what was said today. */
  storyMarker: string
  momentMarker: string
  /** Told once, in order. */
  tale: readonly NamedLine[]
  /** Once the tale is told, these take turns. */
  chat: readonly NamedLine[]
  /** Said instead of the next line, each at most once a day. When several fit, the first moment going on wins. */
  moments: Readonly<Partial<Record<VillagerMoment, string>>>
}

/** A villager with a tale, everyday chat and a word for the moment, each player hearing them at their own pace. */
export class Storyteller {
  readonly lines: readonly string[]
  private readonly taleAndChat: readonly NamedLine[]
  private readonly momentIds: readonly VillagerMoment[]

  constructor(private readonly script: Script) {
    this.taleAndChat = [...script.tale, ...script.chat]
    this.momentIds = Object.keys(script.moments) as VillagerMoment[]
    this.lines = [...this.taleAndChat.map(([, text]) => text), ...Object.values(script.moments)]
  }

  /** Index into `lines`. The tale's first line introduces them; only then may a moment take the next line's place. */
  next(seen: string[], now: EpochMs, moments: readonly VillagerMoment[]): number {
    const { storyMarker, momentMarker, tale } = this.script
    const today = `${momentMarker}${brazilDay(now)}:`
    const met = seen.some((id) => id.startsWith(storyMarker))
    const moment = met ? moments.find((id) => this.momentIds.includes(id) && !seen.includes(today + id)) : undefined
    if (!moment) return nextInTurn(seen, storyMarker, this.taleAndChat, tale.length)
    // Yesterday's markers go, so a save never grows with them.
    const kept = seen.filter((id) => !id.startsWith(momentMarker) || id.startsWith(today))
    seen.splice(0, seen.length, ...kept, today + moment)
    return this.taleAndChat.length + this.momentIds.indexOf(moment)
  }
}
