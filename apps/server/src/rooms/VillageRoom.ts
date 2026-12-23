import { VillageBell } from './villageBell'
import { Room, type Client } from '@colyseus/core'
import {
  forecastForFarm,
  claimRestorations,
  restoredCount,
  FACINGS,
  isNearOrderBoard,
  brazilMinuteOfDay,
  isVillageOpen,
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  PLACE_REFUSAL,
  POSITION_SLACK_TILES,
  StepBudget,
  TRAVEL_MSG,
  VILLAGE_DOC_KEY,
  VILLAGE_MSG,
  VILLAGE_NPCS,
  VILLAGE_PIECE,
  VILLAGE_ROOM_MAX_PLAYERS,
  buyAnimal,
  isAnimalKind,
  buySeedAtStall,
  buyFishingGear,
  equipFishingGear,
  giveFirstCan,
  type FishingGearReply,
  isForgeTool,
  isMachineId,
  buyRecipe,
  type RecipeResultReply,
  isSmeltableOre,
  isSmeltPlaceKind,
  smeltOre,
  type SmeltPlace,
  type SmeltResultReply,
  isNearFishingBoard,
  isNearForgeBoard,
  orderTool,
  upgradeTool,
  buyDecoration,
  buyFairPiece,
  isDecorationId,
  type DecorationResultReply,
  isRepairId,
  canExtendBica,
  orderRepair,
  isCoopBuildId,
  checkCoopBuild,
  type BuildPlanReply,
  CARPENTRY_LINES,
  type RepairResultReply,
  type ForgeRequestKind,
  type ForgeResultReply,
  donate,
  deliverOrder,
  settleOrders,
  ORDER_LINES,
  ORDER_NOTES,
  isDonationAmount,
  isNearPiece,
  isVillageNpcId,
  readGoldenBook,
  writeGoldenBook,
  sellAtStall,
  type ItemStack,
  type NpcSaidReply,
  type AnimalKind,
  type AnimalResultReply,
  type StallResultReply,
  type CorrectMessage,
  type DonatedReply,
  type GoldenBookReply,
  type OrdersReply,
  type DocMessage,
  type PlayerDoc,
  type TimeReply,
  type Location,
  VILLAGE_POINT,
} from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'
import { MAX_MESSAGES_PER_SECOND, NPC_TICK_MS, SEAT_RESERVATION_SECONDS } from './constants'
import type { SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { SKY_CHECK_MS, SkyFeed, type SkySource } from './skyFeed'
import { answerTravel } from './travel'
import { VillageCat } from './villageCat'
import { NpcState, VillageRoomState } from './VillageRoomState'
import { VillageNpcs } from './villageNpcs'
import { seatClosed, seatOpened } from './presence'
import { villageDocOf } from './villageDoc'
import { applyMove, isRecord } from './walking'
import type { FarmWorlds } from './farmWorld'
import type { WorldMaps } from './worldMaps'
import { openRoomVoice } from '../voice/roomVoice'
import type { VoicePairs } from '../voice/VoicePairs'

export interface VillageRoomDeps {
  store: GameStore
  worlds: FarmWorlds
  maps: WorldMaps
  now: () => number
  /** Dice for the rules (the order board's draw; tests pass fixed ones). */
  random: () => number
  /** Where the server tells a player something wherever they play (a friend request). */
  notices: PlayerNotices
  /** The world sky (#300). */
  weather?: SkySource
}

interface VillagerSession {
  auth: SeatAuth
  steps: StepBudget
  landmarksReady?: boolean
  traveled: boolean
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type VillageClient = Client<{ userData: VillagerSession; auth: SeatAuth }>

/**
 * One copy of Vila do Sino (M4). Everyone shares one village; a copy holds at most VILLAGE_ROOM_MAX_PLAYERS and a
 * new one opens when they are all full (Colyseus locks a full room). The server decides: it checks every step
 * against the village map, keeps where each player stands in their doc, and lets them out through the gate.
 */
export abstract class VillageRoom extends Room<{ state: VillageRoomState; client: VillageClient }> {
  protected abstract readonly deps: VillageRoomDeps
  override maxClients = VILLAGE_ROOM_MAX_PLAYERS
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new VillageRoomState()
  private npcs!: VillageNpcs
  private cat!: VillageCat
  private bell!: VillageBell
  /** The sky at the village's point, told to everyone in it. */
  private sky!: SkyFeed
  /** Proximity voice between the players here (#660). */
  private voice!: VoicePairs

  override onCreate(): void {
    this.npcs = new VillageNpcs(this.deps.maps.village, this.deps.now(), (npc) => {
      const info = VILLAGE_NPCS[npc]
      // The actor places them at once (post by day, home at night).
      const look = JSON.stringify(info.look)
      const state = new NpcState({
        name: info.name,
        look,
        x: 0,
        y: 0,
        facing: info.postFacing,
        moving: false,
        outside: false,
      })
      this.state.npcs.set(npc, state)
      return state
    })
    this.cat = new VillageCat(this.deps.maps.village, this.state.cat, this.deps.now())
    this.sky = new SkyFeed(this.deps.weather, VILLAGE_POINT)
    this.clock.setInterval(() => this.sky.tick((type, message) => this.broadcast(type, message)), SKY_CHECK_MS)
    this.state.donated = villageDocOf(this.deps.store).donated
    this.bell = new VillageBell(this.deps.now())
    this.onMessage(VILLAGE_MSG.landmarksReady, (client) => {
      const session = client.userData
      if (!session || session.landmarksReady || session.traveled) return
      session.landmarksReady = true
      this.sendRestorations(client)
    })
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.setSimulationInterval(() => this.tickNpcs(), NPC_TICK_MS)
    this.onMessage(VILLAGE_MSG.talk, (client, message) => this.onTalk(client, message))
    this.onMessage(VILLAGE_MSG.orderFishingGear, (client, message) => this.onFishingGear(client, message, 'order'))
    this.onMessage(VILLAGE_MSG.buyFishingGear, (client, message) => this.onFishingGear(client, message, 'buy'))
    this.onMessage(VILLAGE_MSG.equipFishingGear, (client, message) => this.onFishingGear(client, message, 'equip'))
    this.onMessage(VILLAGE_MSG.stallSell, (client, message) => this.onStallSell(client, message))
    this.onMessage(VILLAGE_MSG.buyAnimal, (client, message: unknown) => {
      if (isRecord(message) && isAnimalKind(message.kind)) this.onBuyAnimal(client, message.kind)
    })
    this.onMessage(VILLAGE_MSG.buyHen, (client) => this.onBuyAnimal(client, 'galinha', true))
    this.onMessage(VILLAGE_MSG.stallBuy, (client, message) => this.onStallBuy(client, message))
    this.onMessage(VILLAGE_MSG.donate, (client, message) => this.onDonate(client, message))
    this.onMessage(VILLAGE_MSG.readGoldenBook, (client) => this.onReadGoldenBook(client))
    this.onMessage(VILLAGE_MSG.readOrders, (client) => this.onReadOrders(client))
    this.onMessage(VILLAGE_MSG.deliverOrder, (client, message) => this.onDeliverOrder(client, message))
    this.onMessage(VILLAGE_MSG.comprarReceita, (client, message) => {
      const farmer = this.state.farmers.get(client.sessionId)
      const doc = this.ownDoc(client)
      if (!farmer || !doc || !isRecord(message) || !isMachineId(message.machine)) return
      const now = this.deps.now()
      const refusal = buyRecipe(doc, message.machine, now, this.npcs.isAtPost('cida', farmer, now))
      if (!refusal) this.deps.store.markPlayerDirty(doc.id)
      client.send(VILLAGE_MSG.recipeResult, {
        machine: message.machine,
        doc,
        serverTime: now,
        refusal: refusal ?? undefined,
      } satisfies RecipeResultReply)
    })
    this.onMessage(VILLAGE_MSG.forgeUpgrade, (client, message) => this.onForge(client, message, 'upgrade'))
    this.onMessage(VILLAGE_MSG.forgeOrder, (client, message) => this.onForge(client, message, 'order'))
    this.onMessage(VILLAGE_MSG.forgeSmelt, (client, message) => this.onSmelt(client, message))
    this.onMessage(VILLAGE_MSG.buyDecoration, (client, message) => this.onBuyDecoration(client, message, false))
    this.onMessage(VILLAGE_MSG.buyFairPiece, (client, message) => this.onBuyDecoration(client, message, true))
    this.onMessage(VILLAGE_MSG.planBuild, (client, message) => {
      const farmer = this.state.farmers.get(client.sessionId)
      const doc = this.ownDoc(client)
      if (!farmer || !doc || !isRecord(message) || !isCoopBuildId(message.what)) return
      const accepted =
        this.npcs.isAtPost('cedinho', { x: farmer.x, y: farmer.y }, this.deps.now()) &&
        !checkCoopBuild(doc, message.what)
      if (accepted) {
        doc.buildPlan = message.what
        this.deps.store.markPlayerDirty(doc.id)
      }
      client.send(VILLAGE_MSG.buildPlan, { doc, accepted } satisfies BuildPlanReply)
    })
    this.onMessage(VILLAGE_MSG.orderRepair, (client, message) => this.onOrderRepair(client, message))
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  override onJoin(client: VillageClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    const spawn = this.arrivalOf(doc.location)
    seatOpened(this.deps, auth.playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
      stopNotices: this.deps.notices.connectPlayer(
        doc,
        this.deps.store,
        this.deps.now(),
        (type, message) => client.send(type, message),
        () => this.sendDoc(client, doc),
      ),
    }
    this.state.farmers.set(
      client.sessionId,
      new FarmerState({
        area: MAP_ID.village,
        playerId: auth.playerId,
        name: auth.name,
        look: JSON.stringify(doc.look),
        owner: false,
        x: spawn.x,
        y: spawn.y,
        facing: FACINGS[0],
        moving: false,
      }),
    )
    this.sendDoc(client, doc)
  }

  /** The player's own doc, for the HUD and the bag. The village takes no commands, so none was answered. */
  private sendDoc(client: VillageClient, doc: PlayerDoc): void {
    client.send(FARM_MSG.doc, { doc, serverTime: this.deps.now(), answeredSeq: 0 } satisfies DocMessage)
    this.sky.join(client)
  }

  override onLeave(client: VillageClient): void {
    this.voice.left(client.sessionId)
    client.userData?.stopNotices()
    if (client.userData) seatClosed(this.deps, client.userData.auth.playerId)
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (farmer && session && !session.traveled) {
      const doc = this.deps.store.getPlayer(session.auth.playerId)
      // A connection left behind (a reload, a dropped socket) may close after the player went home: keep that.
      if (doc?.location.mapId === MAP_ID.village) {
        doc.location = { mapId: MAP_ID.village, x: farmer.x, y: farmer.y }
        this.deps.store.markPlayerDirty(session.auth.playerId)
      }
    }
    this.state.farmers.delete(client.sessionId)
  }

  private onMove(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.deps.maps.village.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  /**
   * The village's people live by the room's clock; they notice the players around them. The village's donations
   * come along: a gift in another copy shows here by the next tick.
   */
  private tickNpcs(): void {
    this.state.donated = villageDocOf(this.deps.store).donated
    const players = [...this.state.farmers.values()].map((farmer) => ({ x: farmer.x, y: farmer.y }))
    const now = this.deps.now()
    if (this.bell.rings(now, this.state.donated)) this.broadcast(VILLAGE_MSG.bell)
    this.npcs.update(NPC_TICK_MS, now, players)
    this.cat.update(NPC_TICK_MS, now, this.npcs)
  }

  private onTalk(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !isRecord(message) || !isVillageNpcId(message.npc)) return
    const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
    if (!doc) return
    const forecast = message.forecast ?? false
    if (typeof forecast !== 'boolean' || (forecast && message.npc !== 'cedinho')) return
    const tip = message.tip ?? false
    if (typeof tip !== 'boolean' || (tip && message.npc !== 'ana')) return
    // The can replaces the normal line. Only advance the tale if it was actually heard.
    const seen = [...doc.story.seen]
    const line = this.npcs.talk(message.npc, { x: farmer.x, y: farmer.y }, this.deps.now(), seen, tip)
    const spokeToAna = message.npc === 'ana' && typeof line === 'number'
    const primeiraLata = spokeToAna && !tip && giveFirstCan(doc)
    if (spokeToAna) {
      if (!primeiraLata) doc.story.seen = seen
      this.deps.store.markPlayerDirty(doc.id)
    }
    client.send(VILLAGE_MSG.said, {
      npc: message.npc,
      line,
      tip,
      ...(forecast && typeof line === 'number'
        ? { prediction: forecastForFarm(this.deps.weather?.forecast, doc.farm.world, doc.farm.biome) }
        : {}),
      ...(primeiraLata ? { primeiraLata, doc } : {}),
    } satisfies NpcSaidReply)
  }

  private onFishingGear(client: VillageClient, message: unknown, action: FishingGearReply['action']): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || typeof message.itemId !== 'string') return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const qty = action === 'equip' ? 1 : message.qty
    if (typeof qty !== 'number' || !Number.isSafeInteger(qty)) return
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    const refusal =
      action === 'equip'
        ? equipFishingGear(doc, message.itemId, now)
        : action === 'order'
          ? buyFishingGear(
              doc,
              message.itemId,
              qty,
              isNearFishingBoard(this.deps.maps.village, at, POSITION_SLACK_TILES),
              now,
              now,
            )
          : buyFishingGear(doc, message.itemId, qty, this.npcs.isAtPost('ana', at, now), now)
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.fishingGearResult, {
      action,
      doc,
      itemId: message.itemId,
      qty,
      serverTime: now,
      refusal: refusal ?? undefined,
    } satisfies FishingGearReply)
  }

  private onStallSell(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !Array.isArray(message.items)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const items = parseStacks(message.items)
    if (!items) return
    const now = this.deps.now()
    const atPost = this.npcs.isAtPost('lurdinha', { x: farmer.x, y: farmer.y }, now)
    const outcome = sellAtStall(doc, items, now, atPost)
    if (!outcome.refusal) this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(VILLAGE_MSG.stallResult, {
      action: 'sell',
      doc,
      serverTime: now,
      reis: outcome.reis,
      itemId: items[0]?.itemId,
      qty: items[0]?.qty,
      refusal: outcome.refusal ?? undefined,
    } satisfies StallResultReply)
  }

  private onBuyAnimal(client: VillageClient, kind: AnimalKind, legacy = false): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const now = this.deps.now()
    const atPost = this.npcs.isAtPost('patricia', { x: farmer.x, y: farmer.y }, now)
    const refusal = buyAnimal(doc, kind, now, atPost)
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(legacy ? VILLAGE_MSG.henResult : VILLAGE_MSG.animalResult, {
      kind,
      doc,
      refusal: refusal ?? undefined,
    } satisfies AnimalResultReply)
  }

  private onStallBuy(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message)) return
    if (typeof message.seedId !== 'string' || typeof message.qty !== 'number' || !Number.isInteger(message.qty)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const now = this.deps.now()
    const atPost = this.npcs.isAtPost('lurdinha', { x: farmer.x, y: farmer.y }, now)
    const refusal = buySeedAtStall(doc, message.seedId, message.qty, now, atPost)
    if (!refusal) this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(VILLAGE_MSG.stallResult, {
      action: 'buy',
      doc,
      serverTime: now,
      itemId: message.seedId,
      qty: message.qty,
      refusal: refusal ?? undefined,
    } satisfies StallResultReply)
  }

  /** The chapel's donation box (#174): any hour, only standing by it. */
  private onDonate(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isDonationAmount(message.amount)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const amount = message.amount
    const village = villageDocOf(this.deps.store)
    const atBox = isNearPiece(
      this.deps.maps.village,
      { x: farmer.x, y: farmer.y },
      VILLAGE_PIECE.donationBox,
      POSITION_SLACK_TILES,
    )
    const refusal = atBox ? donate(doc, village, amount) : PLACE_REFUSAL.tooFar
    let goldenTier: number | null = null
    if (!refusal) {
      goldenTier = writeGoldenBook(village.goldenBook, {
        playerId: session.auth.playerId,
        name: session.auth.name,
        donated: doc.donated,
      })
      this.deps.store.markPlayerDirty(session.auth.playerId)
      this.deps.store.markWorldDirty(VILLAGE_DOC_KEY)
      this.state.donated = village.donated
    }
    client.send(VILLAGE_MSG.donated, {
      amount,
      doc,
      serverTime: this.deps.now(),
      villageDonated: village.donated,
      refusal: refusal ?? undefined,
      goldenTier: goldenTier ?? undefined,
    } satisfies DonatedReply)
    if (
      !refusal &&
      session.landmarksReady &&
      restoredCount(village.donated) > restoredCount(village.donated - amount)
    ) {
      this.sendRestorations(client)
    }
  }

  private sendRestorations(client: VillageClient): void {
    const doc = this.ownDoc(client)
    if (!doc) return
    const changes = claimRestorations(villageDocOf(this.deps.store), doc)
    if (changes.unveil.length) this.deps.store.markWorldDirty(VILLAGE_DOC_KEY)
    if (changes.announce.length) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.restorations, changes)
  }

  /** The chapel's Golden Book (#175), anywhere in the village: the paper that opens it stands by the box. */
  private onReadGoldenBook(client: VillageClient): void {
    const session = client.userData
    if (!session) return
    const book = villageDocOf(this.deps.store).goldenBook
    client.send(VILLAGE_MSG.goldenBook, readGoldenBook(book, session.auth.playerId) satisfies GoldenBookReply)
  }

  /** The order board on the mural (#194): today's orders, drawn with the server's dice on the first read of the day. */
  private onReadOrders(client: VillageClient): void {
    const doc = this.ownDoc(client)
    if (!doc) return
    if (settleOrders(doc, this.deps.now(), this.deps.random)) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.orders, { doc, serverTime: this.deps.now() } satisfies OrdersReply)
  }

  /** Hands over one of today's orders: any hour, only standing by the mural. */
  private onDeliverOrder(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !Number.isInteger(message.index)) return
    const index = message.index as number
    const now = this.deps.now()
    // A board left open over 05:00 delivers nothing of yesterday's: the new day's orders come back instead.
    if (settleOrders(doc, now, this.deps.random)) this.deps.store.markPlayerDirty(doc.id)
    const atBoard = isNearOrderBoard(this.deps.maps.village, { x: farmer.x, y: farmer.y }, POSITION_SLACK_TILES)
    const result = atBoard ? deliverOrder(doc, index, now) : PLACE_REFUSAL.tooFar
    if (typeof result === 'string') {
      client.send(VILLAGE_MSG.orders, { doc, serverTime: now, refusal: result } satisfies OrdersReply)
      return
    }
    this.deps.store.markPlayerDirty(doc.id)
    const npc = doc.orders.list[index]!.npc as keyof typeof ORDER_LINES
    // While the village sleeps the NPC is in bed: they leave a note on the mural instead of a word.
    const note = !isVillageOpen(brazilMinuteOfDay(now))
    const lines = note ? ORDER_NOTES[npc] : ORDER_LINES[npc]
    const line = Math.floor(this.deps.random() * lines.length)
    client.send(VILLAGE_MSG.orders, {
      doc,
      serverTime: now,
      delivered: { index, reis: result, line, note },
    } satisfies OrdersReply)
  }

  /** The seat's own doc from the store. */
  private ownDoc(client: VillageClient) {
    const session = client.userData
    return session ? this.deps.store.getPlayer(session.auth.playerId) : undefined
  }

  /**
   * Dona Cida's forge: by day beside her at her anvil a tool goes up a tier at once (#170); any hour, standing by the
   * board at her door, it is ordered and Danilo brings it at midnight (#171). Both pay now.
   */
  private onForge(client: VillageClient, message: unknown, kind: ForgeRequestKind): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isForgeTool(message.tool)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const tool = message.tool
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    const refusal =
      kind === 'upgrade'
        ? upgradeTool(doc, tool, now, this.npcs.isAtPost('cida', at, now))
        : orderTool(doc, tool, now, isNearForgeBoard(this.deps.maps.village, at, POSITION_SLACK_TILES))
    if (!refusal) this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(VILLAGE_MSG.forgeResult, {
      tool,
      kind,
      tier: doc.tools.tiers[tool] ?? 0,
      doc,
      serverTime: now,
      refusal: refusal ?? undefined,
    } satisfies ForgeResultReply)
  }

  /**
   * Smelting (#173): ore left by day beside Dona Cida at her anvil or any hour on the board at her door leaves the
   * Bolsa now; the bars come at the next 05:00 (the farm's tick).
   */
  private onSmelt(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isSmeltableOre(message.ore)) return
    if (typeof message.bars !== 'number' || !isSmeltPlaceKind(message.at)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const { ore, bars } = message
    const kind = message.at
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    const place: SmeltPlace =
      kind === 'anvil'
        ? { kind, atPost: this.npcs.isAtPost('cida', at, now) }
        : { kind, atBoard: isNearForgeBoard(this.deps.maps.village, at, POSITION_SLACK_TILES) }
    const refusal = smeltOre(doc, ore, bars, now, place)
    if (!refusal) this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(VILLAGE_MSG.smeltResult, {
      ore,
      bars,
      at: kind,
      doc,
      serverTime: now,
      refusal: refusal ?? undefined,
    } satisfies SmeltResultReply)
  }

  private onBuyDecoration(client: VillageClient, message: unknown, fair: boolean): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !isDecorationId(message.id)) return
    const { id, qty = 1 } = message
    if (typeof qty !== 'number' || !Number.isSafeInteger(qty) || qty < 1) return
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    const refusal = fair
      ? buyFairPiece(
          doc,
          id,
          now,
          isNearPiece(this.deps.maps.village, at, VILLAGE_PIECE.fair, POSITION_SLACK_TILES),
          qty,
        )
      : buyDecoration(doc, id, now, this.npcs.isAtPost('cedinho', at, now), qty)
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(fair ? VILLAGE_MSG.fairResult : VILLAGE_MSG.decorationResult, {
      id,
      qty,
      doc,
      serverTime: now,
      refusal: refusal ?? undefined,
    } satisfies DecorationResultReply)
  }

  /**
   * Tio Cedinho's carpentry (#273, #446): a repair's next level is ordered only by day, beside him at his post (the
   * server decides the place, never the client). It pays now and starts his job; the farm's tick finishes it.
   */
  private onOrderRepair(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !isRepairId(message.repair)) return
    const { repair } = message
    const now = this.deps.now()
    const atCarpentry = this.npcs.isAtPost('cedinho', { x: farmer.x, y: farmer.y }, now)
    const refusal = orderRepair(doc, repair, now, atCarpentry, (level) => {
      const world = this.deps.worlds.of(doc.farm.biome)
      return canExtendBica(
        { doc, now, wilds: world.wilds, ground: world.newGround(), fieldOrigin: world.fieldOrigin },
        level,
      )
    })
    const reply: RepairResultReply = { repair, doc, serverTime: now }
    if (refusal) reply.refusal = refusal
    else {
      this.deps.store.markPlayerDirty(doc.id)
      reply.line = Math.floor(this.deps.random() * CARPENTRY_LINES.taken.length)
    }
    client.send(VILLAGE_MSG.repairResult, reply)
  }

  private onTravel(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(
      this.deps.store,
      this.deps.maps,
      this.deps.maps.village,
      client.userData,
      farmer,
      message,
    )
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: VillageClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  /** Where the doc left them in the village, else inside the gate. */
  private arrivalOf(location: Location): { x: number; y: number } {
    if (location.mapId === MAP_ID.village) return location
    return this.deps.maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function villageRoomWith(deps: VillageRoomDeps): new () => VillageRoom {
  return class BoundVillageRoom extends VillageRoom {
    protected readonly deps = deps
  }
}

function parseStacks(raw: readonly unknown[]): ItemStack[] | null {
  const stacks: ItemStack[] = []
  for (const item of raw) {
    if (!isRecord(item)) return null
    if (
      typeof item.itemId !== 'string' ||
      typeof item.qty !== 'number' ||
      typeof item.quality !== 'number' ||
      !Number.isInteger(item.qty) ||
      !Number.isInteger(item.quality)
    ) {
      return null
    }
    stacks.push({ itemId: item.itemId, qty: item.qty, quality: item.quality })
  }
  return stacks
}
