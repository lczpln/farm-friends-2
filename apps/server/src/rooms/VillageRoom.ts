import { VillageBell } from './villageBell'
import {
  DEED,
  taleReply,
  FOUNTAIN,
  canSeeReflection,
  fountainNight,
  towerRestored,
  fountainInView,
  tileToWorld,
  vec2,
  forecastForFarm,
  claimRestorations,
  restoredCount,
  isNearOrderBoard,
  brazilMinuteOfDay,
  isVillageOpen,
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  PLACE_REFUSAL,
  CAUSO_MEMORY,
  advanceCauso,
  DANCE,
  danceUnlocked,
  danceSpot,
  POSITION_SLACK_TILES,
  TRAVEL_MSG,
  VILLAGE_DOC_KEY,
  VILLAGE_MSG,
  VILLAGE_NPCS,
  VILLAGE_PIECE,
  PLAYER_GROUP_MAX,
  buyAnimal,
  buyFeedAtStall,
  COOP_ITEM_ID,
  isAnimalKind,
  buySeedAtStall,
  buyFishingGear,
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
  type CraftResultReply,
  forgeCraftOf,
  orderCraft,
  npcSpawn,
  STABLE_MSG,
  stableRequestOf,
  type StableReply,
  isNearFishingBoard,
  isNearForgeBoard,
  orderTool,
  upgradeTool,
  buyDecoration,
  buyFairPiece,
  buySapling,
  treeForSapling,
  isDecorationId,
  type DecorationResultReply,
  isRepairId,
  orderRepair,
  type BuildPlanReply,
  CARPENTRY_LINES,
  type RepairResultReply,
  type ForgeRequestKind,
  type ForgeResultReply,
  donate,
  deliverOrder,
  settleOrders,
  orderDay,
  ORDER_LINES,
  ORDER_NOTES,
  isTioOnJob,
  VILLAGE_NPC,
  type OrderNpc,
  isDonationAmount,
  isNearPiece,
  isVillageNpcId,
  readGoldenBook,
  writeGoldenBook,
  sellAtStall,
  type ItemStack,
  type NpcSaidReply,
  type ChampionshipReply,
  type AnimalKind,
  type AnimalResultReply,
  type StallResultReply,
  type CollisionGrid,
  type DonatedReply,
  type GoldenBookReply,
  type OrdersReply,
  FROST_SHARE,
  VISIBLE_RAIN_MM,
  villagerMoments,
  type VillagerMoment,
  type PlayerDoc,
  type TimeReply,
  type Vec2,
  VILLAGE_POINT,
  checkPlannedBuild,
  isFirstStation,
  isPlannedBuildId,
} from '@ff2/shared'
import { NPC_TICK_MS } from './constants'
import { MapRoom, type MapRoomDeps, type Place, type SeatClient } from './MapRoom'
import { SkyFeed, type SkySource } from './skyFeed'
import { answerTravel } from './travel'
import { VillageCat } from './villageCat'
import { NpcState, VillageRoomState } from './VillageRoomState'
import { VillageNpcs } from './villageNpcs'
import { villageDocOf } from './villageDoc'
import { isRecord } from './walking'
import type { FarmWorlds } from './farmWorld'
import type { WorldMaps } from './worldMaps'
import { openRoomVoice } from '../voice/roomVoice'

export interface VillageRoomDeps extends MapRoomDeps {
  worlds: FarmWorlds
  maps: WorldMaps
  /** Dice for the rules (the order board's draw; tests pass fixed ones). */
  random: () => number
  /** The world sky (#300). */
  weather?: SkySource
}

/**
 * One copy of Vila do Sino (M4). Everyone shares one village; a copy holds at most PLAYER_GROUP_MAX and a
 * new one opens when they are all full (Colyseus locks a full room). The server decides: it checks every step
 * against the village map, keeps where each player stands in their doc, and lets them out through the gate.
 */
export abstract class VillageRoom extends MapRoom<VillageRoomState> {
  protected abstract override readonly deps: VillageRoomDeps
  override maxClients = PLAYER_GROUP_MAX
  override state = new VillageRoomState()
  private npcs!: VillageNpcs
  private cat!: VillageCat
  private bell!: VillageBell
  /** The seats whose village is on screen: a building restored while they were away was shown to them once. */
  private readonly sawLandmarks = new Set<string>()
  /** The sky at the village's point, told to everyone in it. */
  private sky!: SkyFeed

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
    this.watchSky(this.sky, () => this.sky.tick((type, message) => this.broadcast(type, message)))
    this.state.donated = villageDocOf(this.deps.store).donated
    this.bell = new VillageBell(this.deps.now())
    this.onMessage(VILLAGE_MSG.landmarksReady, (client) => {
      const session = client.userData
      if (!session || session.traveled || this.sawLandmarks.has(client.sessionId)) return
      this.sawLandmarks.add(client.sessionId)
      this.sendRestorations(client)
    })
    this.state.championshipFish = this.deps.championship?.fishId ?? ''
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.openHorses(MAP_ID.village, this.state.horses)
    this.onMessage(STABLE_MSG.ask, (client, message) => this.onStable(client, message))
    this.setSimulationInterval(() => this.tickNpcs(), NPC_TICK_MS)
    const rehearsal = danceSpot(this.deps.maps.village)
    this.onMessage(VILLAGE_MSG.sawBow, (client) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || !farmer || !rehearsal) return
      if (Math.hypot(farmer.x - rehearsal.x, farmer.y - rehearsal.y) > DANCE.radius + POSITION_SLACK_TILES) return
      const doc = this.ownDoc(client)
      if (!doc || !danceUnlocked(doc)) return
      if (!advanceCauso(doc, 'lobo', CAUSO_MEMORY.lobo)) return
      this.deps.store.markPlayerDirty(doc.id)
      this.sendDoc(client, doc)
    })
    this.onMessage(VILLAGE_MSG.heardFountain, (client, message: unknown) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || seat.waiting || farmer?.area !== MAP_ID.village) return
      if (!towerRestored(this.state.donated) || !isRecord(message) || !isRecord(message.view)) return
      const doc = this.ownDoc(client)
      if (!doc || doc.location.mapId !== MAP_ID.village || doc.id !== farmer.playerId) return
      const night = fountainNight(doc.id, this.deps.now())
      if (night === undefined || night !== message.night) return
      const fountain = this.deps.maps.village.pieces.find((p) => p.piece === VILLAGE_PIECE.fountain)
      if (
        !fountain ||
        Math.hypot(fountain.position.x - farmer.x, fountain.position.y - farmer.y) >
          FOUNTAIN.reach + POSITION_SLACK_TILES
      )
        return
      const { left, right, top, bottom } = message.view
      if (
        typeof left !== 'number' ||
        typeof right !== 'number' ||
        typeof top !== 'number' ||
        typeof bottom !== 'number' ||
        ![left, right, top, bottom].every(Number.isFinite)
      )
        return
      const foot = tileToWorld(fountain.position.x, fountain.position.y, vec2())
      if (!fountainInView(foot, { left, right, top, bottom }) || !advanceCauso(doc, 'sino', FOUNTAIN.heard)) return
      this.deps.store.markPlayerDirty(doc.id)
      this.sendDoc(client, doc)
    })
    this.onMessage(VILLAGE_MSG.inspectFountain, (client) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || seat.waiting || farmer?.area !== MAP_ID.village) return
      const doc = this.ownDoc(client)
      if (
        !doc ||
        !canSeeReflection(doc, this.state.donated, {
          map: MAP_ID.village,
          minute: brazilMinuteOfDay(this.deps.now()),
          raining: this.sky.isRaining(VISIBLE_RAIN_MM),
        })
      )
        return
      if (
        !isNearPiece(this.deps.maps.village, { x: farmer.x, y: farmer.y }, VILLAGE_PIECE.fountain, POSITION_SLACK_TILES)
      )
        return
      if (!advanceCauso(doc, 'sino', FOUNTAIN.reflection)) return
      this.deps.store.markPlayerDirty(doc.id)
      this.sendDoc(client, doc)
    })
    this.onMessage(VILLAGE_MSG.talk, (client, message) => this.onTalk(client, message))
    this.onMessage(VILLAGE_MSG.askChampionship, (client) => this.onAskChampionship(client))
    this.onMessage(VILLAGE_MSG.orderFishingGear, (client, message) => this.onFishingGear(client, message, 'order'))
    this.onMessage(VILLAGE_MSG.buyFishingGear, (client, message) => this.onFishingGear(client, message, 'buy'))
    this.onMessage(VILLAGE_MSG.stallSell, (client, message) => this.onStallSell(client, message))
    this.onMessage(VILLAGE_MSG.buyAnimal, (client, message: unknown) => {
      if (isRecord(message) && isAnimalKind(message.kind)) this.onBuyAnimal(client, message.kind)
    })
    this.onMessage(VILLAGE_MSG.buyHen, (client) => this.onBuyAnimal(client, 'galinha', true))
    this.onMessage(VILLAGE_MSG.stallBuy, (client, message) => this.onStallBuy(client, message, 'lurdinha'))
    this.onMessage(VILLAGE_MSG.buyFeed, (client, message) => this.onStallBuy(client, message, 'patricia'))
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
    this.onMessage(VILLAGE_MSG.forgeCraft, (client, message) => this.onCraft(client, message))
    this.onMessage(VILLAGE_MSG.buyDecoration, (client, message) => this.onBuyDecoration(client, message, false))
    this.onMessage(VILLAGE_MSG.buySapling, (client, message) => {
      const farmer = this.state.farmers.get(client.sessionId)
      const doc = this.ownDoc(client)
      if (!farmer || !doc || !isRecord(message)) return
      const tree = treeForSapling(message.id)
      if (!tree) return
      const now = this.deps.now()
      const near = isNearPiece(
        this.deps.maps.village,
        { x: farmer.x, y: farmer.y },
        VILLAGE_PIECE.fair,
        POSITION_SLACK_TILES,
      )
      const refusal = buySapling(doc, tree.sapling, now, near)
      if (!refusal) this.deps.store.markPlayerDirty(doc.id)
      client.send(VILLAGE_MSG.saplingResult, { id: tree.sapling, doc, serverTime: now, refusal })
    })
    this.onMessage(VILLAGE_MSG.buyFairPiece, (client, message) => this.onBuyDecoration(client, message, true))
    this.onMessage(VILLAGE_MSG.planBuild, (client, message) => {
      const farmer = this.state.farmers.get(client.sessionId)
      const doc = this.ownDoc(client)
      if (!farmer || !doc || !isRecord(message) || !isPlannedBuildId(message.what)) return
      const accepted = this.isTioAtPost(doc, farmer, this.deps.now()) && !checkPlannedBuild(doc, message.what)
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

  /** Where the doc left them in the village, else inside its gate. */
  protected override arrivalOf({ location: { mapId, x, y } }: PlayerDoc): Place {
    return { area: MAP_ID.village, ...(mapId === MAP_ID.village ? { x, y } : this.entranceOf()) }
  }

  protected override collisionOf(): CollisionGrid {
    return this.deps.maps.village.collision
  }

  protected override entranceOf(): Vec2 {
    return this.deps.maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
  }

  protected override left(client: SeatClient): void {
    this.sawLandmarks.delete(client.sessionId)
  }

  /** The village takes no commands, so none was ever answered; the sky comes with the doc. */
  protected override sendDoc(client: SeatClient, doc: PlayerDoc): void {
    super.sendDoc(client, doc)
    this.sky.join(client)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) this.takeStep(client, farmer, message)
  }

  /**
   * The village's people live by the room's clock; they notice the players around them. The village's donations
   * come along: a gift in another copy shows here by the next tick.
   */
  private tickNpcs(): void {
    this.state.donated = villageDocOf(this.deps.store).donated
    this.state.championshipFish = this.deps.championship?.fishId ?? ''
    const players = [...this.state.farmers.values()].map((farmer) => ({ x: farmer.x, y: farmer.y }))
    const now = this.deps.now()
    if (this.bell.rings(now, this.state.donated)) this.broadcast(VILLAGE_MSG.bell)
    this.npcs.update(NPC_TICK_MS, now, players)
    this.cat.update(NPC_TICK_MS, now, this.npcs)
  }

  private onTalk(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !isRecord(message) || !isVillageNpcId(message.npc)) return
    const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
    if (!doc) return
    const forecast = message.forecast ?? false
    if (typeof forecast !== 'boolean' || (forecast && message.npc !== 'cedinho')) return
    const tip = message.tip ?? false
    if (typeof tip !== 'boolean' || (tip && message.npc !== 'ana')) return
    // The can and the forecast replace the normal line. Only advance the tale if it was actually heard.
    const seen = [...doc.story.seen]
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    // He is not here for this player, so nobody answers.
    if (message.npc === VILLAGE_NPC.cedinho && isTioOnJob(doc, now)) return
    const line = this.npcs.talk(message.npc, at, now, seen, tip, Math.random, this.momentsOf(doc, now))
    const heard = typeof line === 'number'
    const primeiraLata = heard && message.npc === 'ana' && !tip && giveFirstCan(doc)
    const tale =
      heard && !forecast && !tip && !primeiraLata ? taleReply(message.npc, doc, seen, this.state.donated) : undefined
    if (heard && !forecast) {
      if (!primeiraLata && !tale) doc.story.seen = seen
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
      ...tale,
    } satisfies NpcSaidReply)
    // A completion must reach the album after the speech starts, never over its first line.
    if (tale && !tale.doc) this.sendDoc(client, doc)
  }

  private momentsOf(doc: PlayerDoc, now: number): VillagerMoment[] {
    const farmFrost = this.deps.weather?.skyAt(doc.farm.world).frost ?? 0
    return villagerMoments(doc, now, { raining: this.sky.isRaining(), frost: farmFrost >= FROST_SHARE })
  }

  private onAskChampionship(client: SeatClient): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !this.npcs.isAtPost('ana', { x: farmer.x, y: farmer.y }, this.deps.now())) return
    const reply: ChampionshipReply | null = this.deps.championship?.standingsFor(doc.id) ?? null
    client.send(VILLAGE_MSG.championship, reply)
  }

  private onFishingGear(client: SeatClient, message: unknown, action: 'buy' | 'order'): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || typeof message.itemId !== 'string') return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const { qty } = message
    if (typeof qty !== 'number' || !Number.isSafeInteger(qty)) return
    const now = this.deps.now()
    const at = { x: farmer.x, y: farmer.y }
    const refusal =
      action === 'order'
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
    client.send(FARM_MSG.fishingGearResult, {
      action,
      doc,
      itemId: message.itemId,
      qty,
      serverTime: now,
      refusal: refusal ?? undefined,
    } satisfies FishingGearReply)
  }

  private onStallSell(client: SeatClient, message: unknown): void {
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

  private onBuyAnimal(client: SeatClient, kind: AnimalKind, legacy = false): void {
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

  /** Guilherme's stable (#888): its horses come out to who asked for one, for everybody there to see. */
  private onStable(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    const request = stableRequestOf(message)
    if (!farmer || !doc || !request || !this.horses) return
    const now = this.deps.now()
    const atPost = this.npcs.isAtPost('guilherme', { x: farmer.x, y: farmer.y }, now)
    const { spawns } = this.deps.maps.village
    const keeper = spawns.get(npcSpawn('guilherme', 'posto'))!
    const yard = spawns.get(npcSpawn('guilherme', 'patio'))!
    const refusal = this.horses.askAtStable(farmer, doc, request, now, { atPost, keeper, yard })
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(STABLE_MSG.result, {
      request,
      doc,
      serverTime: now,
      ...(refusal && { refusal }),
    } satisfies StableReply)
  }

  private onStallBuy(client: SeatClient, message: unknown, vendor: 'lurdinha' | 'patricia'): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message)) return
    const itemId = vendor === 'patricia' ? COOP_ITEM_ID.racao : message.seedId
    if (typeof itemId !== 'string' || typeof message.qty !== 'number' || !Number.isInteger(message.qty)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const now = this.deps.now()
    const atPost = this.npcs.isAtPost(vendor, { x: farmer.x, y: farmer.y }, now)
    const refusal =
      vendor === 'patricia'
        ? buyFeedAtStall(doc, message.qty, now, atPost)
        : buySeedAtStall(doc, itemId, message.qty, now, atPost)
    if (!refusal) this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(VILLAGE_MSG.stallResult, {
      action: 'buy',
      doc,
      serverTime: now,
      itemId,
      qty: message.qty,
      refusal: refusal ?? undefined,
    } satisfies StallResultReply)
  }

  /** The chapel's donation box (#174): any hour, only standing by it. */
  private onDonate(client: SeatClient, message: unknown): void {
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
      const box = this.deps.maps.village.pieces.find(({ piece }) => piece === VILLAGE_PIECE.donationBox)!
      this.showDeed(client, { action: DEED.donate, at: box.position, pieceId: box.id })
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
      this.sawLandmarks.has(client.sessionId) &&
      restoredCount(village.donated) > restoredCount(village.donated - amount)
    ) {
      this.sendRestorations(client)
    }
  }

  private sendRestorations(client: SeatClient): void {
    const doc = this.ownDoc(client)
    if (!doc) return
    const changes = claimRestorations(villageDocOf(this.deps.store), doc)
    if (changes.unveil.length) this.deps.store.markWorldDirty(VILLAGE_DOC_KEY)
    if (changes.announce.length) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.restorations, changes)
  }

  /** The chapel's Golden Book (#175), anywhere in the village: the paper that opens it stands by the box. */
  private onReadGoldenBook(client: SeatClient): void {
    const session = client.userData
    if (!session) return
    const book = villageDocOf(this.deps.store).goldenBook
    client.send(VILLAGE_MSG.goldenBook, readGoldenBook(book, session.auth.playerId) satisfies GoldenBookReply)
  }

  /** The order board on the mural (#194): today's orders, drawn with the server's dice on the first read of the day. */
  private settleBoard(doc: PlayerDoc, now: number): boolean {
    if (doc.orders.day === orderDay(now)) return false
    const rain = (this.deps.weather?.skyAt(doc.farm.world).rainMm ?? 0) >= VISIBLE_RAIN_MM
    return settleOrders(doc, now, this.deps.random, rain)
  }

  private onReadOrders(client: SeatClient): void {
    const doc = this.ownDoc(client)
    if (!doc) return
    if (this.settleBoard(doc, this.deps.now())) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.orders, { doc, serverTime: this.deps.now() } satisfies OrdersReply)
  }

  /** Hands over one of today's orders: any hour, only standing by the mural. */
  private onDeliverOrder(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !Number.isInteger(message.index)) return
    const index = message.index as number
    const now = this.deps.now()
    // A board left open over 05:00 delivers nothing of yesterday's: the new day's orders come back instead.
    if (this.settleBoard(doc, now)) this.deps.store.markPlayerDirty(doc.id)
    const atBoard = isNearOrderBoard(this.deps.maps.village, { x: farmer.x, y: farmer.y }, POSITION_SLACK_TILES)
    const result = atBoard ? deliverOrder(doc, index, now) : PLACE_REFUSAL.tooFar
    if (typeof result === 'string') {
      client.send(VILLAGE_MSG.orders, { doc, serverTime: now, refusal: result } satisfies OrdersReply)
      return
    }
    this.deps.store.markPlayerDirty(doc.id)
    const npc = doc.orders.list[index]!.npc as OrderNpc
    // An NPC in bed, or Tio Cedinho at work on this player's farm, leaves a note on the mural instead of a word.
    const note = !isVillageOpen(brazilMinuteOfDay(now)) || (npc === VILLAGE_NPC.cedinho && isTioOnJob(doc, now))
    const lines = note ? ORDER_NOTES[npc] : ORDER_LINES[npc]
    const line = Math.floor(this.deps.random() * lines.length)
    client.send(VILLAGE_MSG.orders, {
      doc,
      serverTime: now,
      delivered: { index, ...result, line, note },
    } satisfies OrdersReply)
  }

  /** Whether Tio Cedinho serves this player: at his post beside them, and not at work on their farm. */
  private isTioAtPost(doc: PlayerDoc, { x, y }: Vec2, now: number): boolean {
    return !isTioOnJob(doc, now) && this.npcs.isAtPost(VILLAGE_NPC.cedinho, { x, y }, now)
  }

  /** The seat's own doc from the store. */
  private ownDoc(client: SeatClient) {
    const session = client.userData
    return session ? this.deps.store.getPlayer(session.auth.playerId) : undefined
  }

  /**
   * Dona Cida's forge: by day beside her at her anvil a tool goes up a tier at once (#170); any hour, standing by the
   * board at her door, it is ordered and Danilo brings it at midnight (#171). Both pay now.
   */
  private onForge(client: SeatClient, message: unknown, kind: ForgeRequestKind): void {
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
   * Bolsa now, her fee with it; the bars come at the next 05:00 (the farm's tick).
   */
  private onSmelt(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isSmeltableOre(message.ore)) return
    if (typeof message.bars !== 'number' || !isSmeltPlaceKind(message.at)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const { ore, bars } = message
    const kind = message.at
    const now = this.deps.now()
    const refusal = smeltOre(doc, ore, bars, now, this.forgePlaceOf(kind, farmer, now))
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

  /** Something Dona Cida makes besides tools: paid now, in the mailbox at the next 05:00 (the farm's tick). */
  private onCraft(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !isSmeltPlaceKind(message.at)) return
    const craft = forgeCraftOf(message.itemId)
    if (!craft) return
    const now = this.deps.now()
    const refusal = orderCraft(doc, craft, now, this.forgePlaceOf(message.at, farmer, now))
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    client.send(VILLAGE_MSG.craftResult, {
      itemId: craft.itemId,
      at: message.at,
      doc,
      serverTime: now,
      ...(refusal && { refusal }),
    } satisfies CraftResultReply)
  }

  /** Where at the forge the farmer stands, by what they ask from: her anvil or the board at her door. */
  private forgePlaceOf(kind: SmeltPlace['kind'], { x, y }: Vec2, now: number): SmeltPlace {
    return kind === 'anvil'
      ? { kind, atPost: this.npcs.isAtPost('cida', { x, y }, now) }
      : { kind, atBoard: isNearForgeBoard(this.deps.maps.village, { x, y }, POSITION_SLACK_TILES) }
  }

  private onBuyDecoration(client: SeatClient, message: unknown, fair: boolean): void {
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
      : buyDecoration(doc, id, now, this.isTioAtPost(doc, at, now), qty)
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
  private onOrderRepair(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.ownDoc(client)
    if (!farmer || !doc || !isRecord(message) || !isRepairId(message.repair)) return
    const { repair } = message
    const now = this.deps.now()
    const atCarpentry = this.isTioAtPost(doc, farmer, now)
    // Both bicas are ordered at their own fence, and the first station once its place is shown (`planBuild`).
    const isOrderedOnFarm = repair === 'bica' || isFirstStation(doc, repair)
    const refusal = orderRepair(doc, repair, now, atCarpentry && !isOrderedOnFarm)
    const reply: RepairResultReply = { repair, doc, serverTime: now }
    if (refusal) reply.refusal = refusal
    else {
      this.deps.store.markPlayerDirty(doc.id)
      reply.line = Math.floor(this.deps.random() * CARPENTRY_LINES.taken.length)
    }
    client.send(VILLAGE_MSG.repairResult, reply)
  }

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(
      this.deps.store,
      this.deps.maps,
      this.deps.maps.village,
      client.userData,
      farmer,
      message,
      { now: this.deps.now() },
    )
    this.answerDoor(client, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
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
