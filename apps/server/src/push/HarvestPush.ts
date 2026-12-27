import {
  awayHarvests,
  HARVEST_ALERT,
  harvestWords,
  PUSH_EVENT,
  readyMachines,
  weatherHourOf,
  type AwayHarvest,
  type EpochMs,
  type PlayerDoc,
  type PlayerId,
} from '@ff2/shared'
import type { FarmWorlds } from '../rooms/farmWorld'
import { SoilFeed, type SoilSource } from '../rooms/soilFeed'
import type { GameStore } from '../store/GameStore'
import type { AwayCheck } from './awayChecks'
import type { PushDevices } from './PushDevices'
import type { PlayerPush } from './PushService'

export interface HarvestPushDeps {
  store: Pick<GameStore, 'getPlayer'>
  push: PlayerPush
  devices: Pick<PushDevices, 'playersWanting'>
  isPlaying: (playerId: PlayerId) => boolean
  worlds: Pick<FarmWorlds, 'of'>
  weather: SoilSource
  now: () => EpochMs
}

/** A player who is away, and what they know of their farm. */
interface Absence {
  leftAt: EpochMs
  /** The doc's own mark of it: another one means they came by between two looks. */
  seenAt: EpochMs | undefined
  toldAt: EpochMs | null
  timesTold: number
  /** The harvests told, or ready as they left. */
  known: Set<string>
  farm: { harvests: AwayHarvest[]; asOf: string }
}

/**
 * Tells players who are away that a friend could take something from their farm, the moment it is ready, at any hour
 * and whatever their Nível (Lucas 2026-12-27). `HARVEST_ALERT` says how often.
 */
export class HarvestPush implements AwayCheck {
  private readonly away = new Map<PlayerId, Absence>()
  /** Who was not away yet at this look left after it. As the server starts, everybody away just left. */
  private lookedAt: EpochMs

  constructor(private readonly deps: HarvestPushDeps) {
    this.lookedAt = deps.now()
  }

  async check(): Promise<void> {
    const { store, devices, isPlaying, now } = this.deps
    const at = now()
    const lastLook = this.lookedAt
    this.lookedAt = at
    const players = await devices.playersWanting(PUSH_EVENT.harvest)
    for (const id of this.away.keys()) if (!players.has(id) || isPlaying(id)) this.away.delete(id)
    for (const id of players) {
      const doc = store.getPlayer(id)
      if (doc && !isPlaying(id)) await this.look(doc, lastLook, at)
    }
  }

  private async look(doc: PlayerDoc, lastLook: EpochMs, now: EpochMs): Promise<void> {
    let absence = this.away.get(doc.id)
    if (!absence || absence.seenAt !== doc.progress.seenAt) {
      const farm = await this.farmOf(doc, now)
      const known = new Set(farm.harvests.filter((each) => each.isReadyAt(lastLook)).map(({ id }) => id))
      absence = { leftAt: lastLook, seenAt: doc.progress.seenAt, toldAt: null, timesTold: 0, known, farm }
      this.away.set(doc.id, absence)
    }
    if (isTooSoon(absence, now)) return
    if (absence.farm.asOf !== this.asOf(doc, now)) absence.farm = await this.farmOf(doc, now)
    await this.tell(doc, absence, now)
  }

  private async tell(doc: PlayerDoc, absence: Absence, now: EpochMs): Promise<void> {
    const { known, farm } = absence
    const standing = new Set(farm.harvests.map(({ id }) => id))
    for (const id of known) if (!standing.has(id)) known.delete(id)
    const ready = farm.harvests.filter((each) => each.isReadyAt(now))
    const news = ready.filter(({ id }) => !known.has(id))
    if (news.length === 0) return
    const later = now + HARVEST_ALERT.togetherMs
    const soon = farm.harvests.filter((each) => !known.has(each.id) && !each.isReadyAt(now) && each.isReadyAt(later))
    const words = harvestWords(
      { ready: news.map(itemOf), soon: soon.map(itemOf), waiting: ready.filter(({ id }) => known.has(id)).map(itemOf) },
      readyMachines(doc, now),
    )
    for (const { id } of [...news, ...soon]) known.add(id)
    absence.toldAt = now
    absence.timesTold += 1
    await this.deps.push.tell(doc.id, PUSH_EVENT.harvest, '', words)
  }

  private async farmOf(doc: PlayerDoc, now: EpochMs): Promise<Absence['farm']> {
    const { worlds, weather } = this.deps
    const { biome, world } = doc.farm
    const asOf = this.asOf(doc, now)
    const soil = new SoilFeed(weather, world, biome)
    await soil.load(doc)
    return { harvests: awayHarvests(doc, now, worlds.of(biome).fieldOrigin, soil.weather(doc, now)), asOf }
  }

  /** What may change a farm with its owner away: a new hour, its weather, and a thief. The rest is only time. */
  private asOf(doc: PlayerDoc, now: EpochMs): string {
    return [weatherHourOf(now), this.deps.weather.hour, doc.steal.lostToday.count].join(' ')
  }
}

function isTooSoon({ leftAt, toldAt, timesTold }: Absence, now: EpochMs): boolean {
  return (
    now < leftAt + HARVEST_ALERT.afterLeavingMs ||
    timesTold >= HARVEST_ALERT.unanswered ||
    (toldAt !== null && now < toldAt + HARVEST_ALERT.betweenMs)
  )
}

const itemOf = ({ itemId }: AwayHarvest): string => itemId
