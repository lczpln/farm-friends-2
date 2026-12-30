import {
  CHAMPIONSHIP_DOC_KEY,
  emptyChampionshipDoc,
  isBridgeOpen,
  isChampionshipDue,
  queueChampionshipLetter,
  readChampionship,
  recordChampionshipCatch,
  SOCIAL_MSG,
  turnChampionship,
  type CatchResult,
  type ChampionshipDoc,
  type ChampionshipLeadNotice,
  type ChampionshipReply,
  type EpochMs,
  type PlayerId,
} from '@ff2/shared'
import type { AwayCheck } from '../push/awayChecks'
import type { GameStore } from '../store/GameStore'
import type { PlayerNotices } from './PlayerNotices'

export interface FishingChampionshipDeps {
  store: GameStore
  notices: Pick<PlayerNotices, 'notify' | 'docChanged'>
  now: () => EpochMs
  random: () => number
}

/**
 * Ana's weekly fishing championship (#930): it turns every Monday at 0h with everybody's letter, and counts what is
 * landed on any map. Whoever asks it something turns it first, so nothing ever sees a week that is over.
 */
export class FishingChampionship implements AwayCheck {
  constructor(private readonly deps: FishingChampionshipDeps) {}

  /** Every minute too, for the letters of a week nobody asks about. */
  async check(): Promise<void> {
    this.turn()
  }

  /** The fish of the week, or '' while no championship is on. */
  get fishId(): string {
    return this.turn().current?.fishId ?? ''
  }

  turn(): ChampionshipDoc {
    const { store, notices, now, random } = this.deps
    const doc = this.doc
    if (!isChampionshipDue(doc, now())) return doc
    const players = [...store.allPlayers()]
    const turned = turnChampionship(doc, now(), random, () => players.some(({ repairs }) => isBridgeOpen(repairs)))
    store.markWorldDirty(CHAMPIONSHIP_DOC_KEY)
    if (!turned) return doc
    for (const player of players) {
      queueChampionshipLetter(player, turned)
      store.markPlayerDirty(player.id)
      notices.docChanged(player.id)
    }
    return doc
  }

  /** Counts a landed fish, and tells who took the first place and who lost it. */
  record(player: { playerId: PlayerId; name: string }, { fishId, landed, sizeCm: cm }: CatchResult): void {
    if (!landed || cm === undefined) return
    const { store, notices, now } = this.deps
    const doc = this.turn()
    if (doc.current?.fishId !== fishId) return
    const lead = recordChampionshipCatch(doc, player, { fishId, cm }, now())
    store.markWorldDirty(CHAMPIONSHIP_DOC_KEY)
    if (!lead) return
    const tell = (id: PlayerId, notice: ChampionshipLeadNotice) =>
      notices.notify(id, SOCIAL_MSG.championshipLead, notice)
    tell(player.playerId, { change: lead.tied ? 'tied' : 'took', fishId, cm })
    for (const id of lead.lost) tell(id, { change: 'lost', fishId, cm, by: player.name })
  }

  /** What Ana shows one player; null while no championship is on. */
  standingsFor(reader: PlayerId): ChampionshipReply | null {
    const { store, now } = this.deps
    return readChampionship(this.turn(), reader, now(), (id) => store.getPlayer(id)?.look)
  }

  private get doc(): ChampionshipDoc {
    const { store } = this.deps
    const stored = store.getWorldDoc<ChampionshipDoc>(CHAMPIONSHIP_DOC_KEY)
    if (stored) return stored
    const fresh = emptyChampionshipDoc()
    store.setWorldDoc(CHAMPIONSHIP_DOC_KEY, fresh)
    return fresh
  }
}
