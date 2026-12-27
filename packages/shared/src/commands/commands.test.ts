import { parseRepairsView, repairsView } from '../repairs/repairPieces'
import { isVisitorCommand } from './farmCommand'
import { startBuild, helpBuild } from '../builds/builds'
import { BUILD_ID } from '../constants/builds'
import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { weatherHourOf } from '../weather/weatherClock'
import { HOUR_MS } from '../constants/time'
import { shipItem, unreadPayoutReis } from '../farming/shipping'
import { cropById } from '../items/catalogue'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { countOf } from '../inventory/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, tileKey, type PlayerDoc } from '../player/PlayerDoc'
import { addItem } from '../inventory/inventory'
import type { AppliedCommand } from './applied'
import { FARM_COMMAND, parsePlayerCommand, type PlayerCommand } from './farmCommand'
import { executeFarmCommand, type FarmState } from './farmState'
import { PredictedFarm } from './PredictedFarm'
import { MAX_FIGHT_MS } from '../fishing/rhythm'
import { buyFishingGear } from '../fishing/gear'
import { CAST_ENERGY } from '../fishing/catalogue'
import { sideWorkXp } from '../progress/sideWork'

const T0 = Date.UTC(2026, 11, 6, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const SIZE = 6

function newDoc(): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  addItem(doc.inventory, 'semente-rabanete', 3)
  doc.wallet.reis = 100
  return doc
}

/** The server's truth and a client predicting on its own copy, joined at T0. */
function serverAndClient() {
  const server: FarmState = { doc: newDoc(), ground: new Ground(tileset, SIZE, SIZE) }
  const client = new PredictedFarm(server.doc, new Ground(tileset, SIZE, SIZE), T0)
  return { server, client }
}

const till = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.till, u, v })
const plant = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.plant, u, v, seedId: 'semente-rabanete' })
const water = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.water, u, v })
const harvest = (u: number, v: number): PlayerCommand => ({ type: FARM_COMMAND.harvest, u, v })

describe('player commands from the network', () => {
  it('only names a repaired doghouse, and keeps the normalized name in the public repair view', () => {
    const { server } = serverAndClient()
    for (const name of ['', '  ', 'MelzinhaX', '😺', 'Боб', 5])
      expect(parsePlayerCommand({ type: 'nameDog', name })).toBeNull()
    const command = parsePlayerCommand({ type: 'nameDog', name: '  Paçoca ' })!
    expect(command).toEqual({ type: 'nameDog', name: 'Paçoca' })
    expect(isVisitorCommand(command)).toBe(false)
    expect(executeFarmCommand(server, command, T0).outcome.refusal).not.toBeNull()
    expect(server.doc.dogName).toBeUndefined()
    server.doc.repairs.casinha = 1
    expect(executeFarmCommand(server, command, T0).outcome.refusal).toBeNull()
    expect(cloneDoc(server.doc).dogName).toBe('Paçoca')
    const rename = parsePlayerCommand({ type: 'nameDog', name: 'Melzinha' })!
    expect(executeFarmCommand(server, rename, T0).outcome.refusal).toBeNull()
    expect(parseRepairsView(JSON.stringify(repairsView(server.doc, T0))).dogName).toBe('Melzinha')
  })

  it('keeps a finished coop for one delivery after a reload and names the helpers even after they leave', () => {
    const { server } = serverAndClient()
    const spot = { x: 2, y: 2 }
    expect(startBuild(server.doc, BUILD_ID.coop4, spot, T0)).toBeNull()
    expect(helpBuild(server.doc, 'guest', T0 + 1, 'Nina')).toBeNull()
    expect(helpBuild(server.doc, 'guest', T0 + 2, 'Nina')).not.toBeNull()
    const now = T0 + 6 * HOUR_MS
    executeFarmCommand(server, { type: 'tick' }, now)
    server.doc = cloneDoc(server.doc)
    executeFarmCommand(server, { type: 'tick' }, now + 1000)
    const receipt = { type: FARM_COMMAND.readBuild, startedAt: T0 }
    expect(parsePlayerCommand(receipt)).toEqual(receipt)
    executeFarmCommand(server, { ...receipt, startedAt: T0 - 1 }, now)
    expect(server.doc.buildDeliveries).toMatchObject([{ what: BUILD_ID.coop4, place: spot, helperNames: ['Nina'] }])
    executeFarmCommand(server, receipt, now)
    server.doc = cloneDoc(server.doc)
    executeFarmCommand(server, { type: 'tick' }, now + 2000)
    expect(server.doc.buildDeliveries).toEqual([])
    expect(server.doc.coop.size).toBe(4)
  })

  it('wets only newly worked cells in the current rain, even across a garden expansion (#524)', () => {
    const doc = newDoc()
    doc.wallet.reis = 4000
    doc.progress.level = 5
    doc.tools.tiers.enxada = 1
    doc.soilHour = weatherHourOf(T0)
    const fieldOrigin = { u: 0, v: 0 }
    const server = { doc, ground: new Ground(tileset, SIZE, SIZE), fieldOrigin }
    const client = new PredictedFarm(doc, server.ground.clone(), T0, undefined, fieldOrigin)
    const send = (command: PlayerCommand, raining = false) => {
      const { seq } = client.run(command, T0)
      expect(seq).not.toBeNull()
      const actual = raining && command.type === FARM_COMMAND.till ? { ...command, rainAt: T0 } : command
      const { applied, outcome } = executeFarmCommand(server, actual, T0, seq!)
      expect(outcome.refusal).toBeNull()
      client.confirm(applied)
      expect(client.state.doc).toEqual(doc)
    }
    const forged = parsePlayerCommand({ type: 'till', u: 1, v: 1, rainAt: T0 })!
    send(forged)
    expect(server.ground.isWet(1, 1)).toBe(false)
    const soil = { fromHour: doc.soilHour, hours: [{ rain: true, dew: false, stretch: 0 }] }
    const tick = executeFarmCommand(server, { type: FARM_COMMAND.tick, soil }, T0)
    client.confirm(tick.applied)
    expect(server.ground.isWet(1, 1)).toBe(true)
    send(till(2, 2), true)
    expect(client.state.ground.isWet(2, 2)).toBe(true)
    send(plant(2, 2))
    const existing = cloneDoc(doc).tiles[tileKey(2, 2)]!
    expect(existing.crop?.cropId).toBe('rabanete')
    expect(existing.wetUntil).toBe(doc.tiles[tileKey(1, 1)]!.wetUntil)
    expect(client.run(till(5, 2), T0).outcome.refusal).toBe('outside-garden')
    send({ type: FARM_COMMAND.growGarden })
    send(till(5, 1), true)
    send({ type: FARM_COMMAND.till, u: 5, v: 3, area: { shape: 'line', axis: 'v' } }, true)
    for (let v = 1; v <= 4; v++) {
      expect(server.ground.isWet(5, v)).toBe(true)
      expect(client.state.ground.isWet(5, v)).toBe(true)
      expect(doc.tiles[tileKey(5, v)]!.wetUntil).toBe(existing.wetUntil)
    }
    expect(doc.tiles[tileKey(2, 2)]).toEqual(existing)
    expect(doc.tools.canCharges).toBe(newDoc().tools.canCharges)
  })

  it('reads well-formed commands and refuses anything else', () => {
    expect(parsePlayerCommand({ type: 'till', u: 2, v: 3 })).toEqual({ type: 'till', u: 2, v: 3 })
    expect(parsePlayerCommand({ type: 'plant', u: 2, v: 3, seedId: 'semente-alface', extra: 1 })).toEqual({
      type: 'plant',
      u: 2,
      v: 3,
      seedId: 'semente-alface',
    })
    expect(parsePlayerCommand({ type: 'ship', itemId: 'rabanete', qty: 2, quality: 1 })).not.toBeNull()
    expect(parsePlayerCommand({ type: 'till', u: -1, v: 3 })).toBeNull()
    expect(parsePlayerCommand({ type: 'till', u: 1.5, v: 3 })).toBeNull()
    expect(parsePlayerCommand({ type: 'ship', itemId: 'rabanete', qty: 0, quality: 0 })).toBeNull()
    expect(parsePlayerCommand({ type: 'ship', itemId: 'rabanete', qty: 1, quality: 9 })).toBeNull()
    expect(parsePlayerCommand({ type: 'tick' })).toBeNull()
    expect(parsePlayerCommand({ type: 'announcePayout' })).toBeNull()
    expect(parsePlayerCommand({ type: 'cut', pieceId: 12, stage: 'mato' })).toEqual({ type: 'cut', pieceId: 12 })
    expect(parsePlayerCommand({ type: 'cut', pieceId: 0 })).toBeNull()
    expect(parsePlayerCommand('till')).toBeNull()
    expect(parsePlayerCommand(null)).toBeNull()
  })

  it('reads the Baú commands by a stack index (#410)', () => {
    expect(parsePlayerCommand({ type: 'guardarNoBau', index: 3 })).toEqual({ type: 'guardarNoBau', index: 3 })
    expect(parsePlayerCommand({ type: 'pegarDoBau', index: 0 })).toEqual({ type: 'pegarDoBau', index: 0 })
    for (const type of ['pegarDoBau', 'guardarNoBau']) {
      expect(parsePlayerCommand({ type, index: 0, qty: 2 })).toEqual({ type, index: 0, qty: 2 })
      for (const qty of [0, -1, 1.5, '2', null, NaN, Infinity, 10000]) {
        expect(parsePlayerCommand({ type, index: 0, qty })).toBeNull()
      }
    }
    expect(parsePlayerCommand({ type: 'pegarDoBau', index: -1 })).toBeNull()
    expect(parsePlayerCommand({ type: 'guardarNoBau', index: 1.5 })).toBeNull()
    expect(parsePlayerCommand({ type: 'guardarIguais', index: 2 })).toEqual({ type: 'guardarIguais' })
  })

  it('brings Cida’s and Ana’s orders in an envelope each, each redeemable once', () => {
    const { server } = serverAndClient()
    const doc = server.doc
    doc.progress.level = 18
    doc.forge.orders.push({ tool: 'enxada', tier: 1, day: 0 })
    for (const id of ['isca-minhoca', 'isca-boa', 'isca-viva'])
      expect(buyFishingGear(doc, id, 1, true, T0, T0)).toBeNull()
    const tick = T0 + 24 * HOUR_MS
    executeFarmCommand(server, { type: FARM_COMMAND.tick }, tick)
    const fromCida = doc.mailbox.find((m) => m.from === 'cida' && m.attachments)!
    executeFarmCommand(server, { type: FARM_COMMAND.claimOrder, id: fromCida.id, itemId: 'enxada' }, tick)
    expect(doc.tools.tiers.enxada).toBe(1)
    const notices = doc.mailbox.filter((m) => m.attachments)
    expect(notices).toHaveLength(1)
    expect(notices[0]!.attachments).toHaveLength(3)
    expect(countOf(doc.inventory, 'isca-boa')).toBe(0)
    const id = notices[0]!.id
    const claim = { type: FARM_COMMAND.claimOrder, id }
    expect(parsePlayerCommand({ ...claim, qty: 99 })).toEqual(claim)
    expect(parsePlayerCommand({ ...claim, id: undefined })).toBeNull()
    expect(parsePlayerCommand({ ...claim, itemId: null })).toBeNull()
    expect(executeFarmCommand(server, { ...claim, itemId: 'fake' }, tick).outcome.refusal).toBe('no-letter')
    const first = executeFarmCommand(server, { type: FARM_COMMAND.readLetter, id }, tick)
    expect(first.outcome.readMail).toBeUndefined()
    expect(notices[0]!.readAt).toBe(tick)
    expect(executeFarmCommand(server, claim, tick + 1).outcome.readMail).toMatchObject({ id, claimedAt: tick + 1 })
    expect(executeFarmCommand(server, claim, tick + 2).outcome.refusal).toBe('no-letter')
    executeFarmCommand(server, { type: FARM_COMMAND.tick }, tick + 3)
    expect(doc.mailbox.filter((m) => m.attachments)).toHaveLength(0)
    expect(countOf(doc.inventory, 'isca-boa')).toBe(1)
  })
  it('reads a move of one named piece to a position in tiles (#257)', () => {
    const position = { x: 20, y: 28.5 }
    expect(parsePlayerCommand({ type: 'mover', piece: { map: 2 }, position })).toEqual({
      type: 'mover',
      piece: { map: 2 },
      position,
    })
    expect(parsePlayerCommand({ type: 'mover', piece: { placed: 500_001 }, position })).not.toBeNull()
    expect(parsePlayerCommand({ type: 'mover', piece: { placed: 7 }, position })).toBeNull()
    expect(parsePlayerCommand({ type: 'mover', piece: { map: 2, placed: 500_001 }, position })).toBeNull()
    expect(parsePlayerCommand({ type: 'mover', piece: { map: 2 }, position: { x: Infinity, y: 1 } })).toBeNull()
    expect(parsePlayerCommand({ type: 'mover', piece: { map: 2 } })).toBeNull()
  })

  it('reads casts and reels; taps must be whole ms going forward within the longest fight', () => {
    expect(parsePlayerCommand({ type: 'cast', u: 1 })).toEqual({ type: 'cast' })
    expect(parsePlayerCommand({ type: 'cast', float: { x: 'a', y: 1 } })).toEqual({ type: 'cast' })
    expect(parsePlayerCommand({ type: 'reel', hookMs: -40, taps: [0, 700, 700, 1500] })).toEqual({
      type: 'reel',
      hookMs: -40,
      taps: [0, 700, 700, 1500],
    })
    expect(parsePlayerCommand({ type: 'reel', hookMs: 10, taps: [700, 600] })).toBeNull()
    expect(parsePlayerCommand({ type: 'reel', hookMs: 10, taps: [1.5] })).toBeNull()
    expect(parsePlayerCommand({ type: 'reel', hookMs: 10, taps: [MAX_FIGHT_MS + 1] })).toBeNull()
    expect(parsePlayerCommand({ type: 'reel', hookMs: 10, taps: 'all' })).toBeNull()
    expect(parsePlayerCommand({ type: 'reel', taps: [] })).toBeNull()
  })
})

describe('server truth and client prediction', () => {
  it('ends with the same doc on both sides after the server answers', () => {
    const { server, client } = serverAndClient()
    const sent: { command: PlayerCommand; seq: number }[] = []
    for (const command of [till(2, 2), plant(2, 2), water(2, 2)]) {
      const { outcome, seq } = client.run(command, T0)
      expect(outcome.refusal).toBeNull()
      sent.push({ command, seq: seq! })
    }
    expect(client.pendingCount).toBe(3)
    expect(client.state.doc.tiles[tileKey(2, 2)]?.crop?.cropId).toBe('rabanete')

    for (const { command, seq } of sent) client.confirm(executeFarmCommand(server, command, T0 + 50, seq).applied)
    expect(client.pendingCount).toBe(0)
    expect(client.state.doc).toEqual(server.doc)
    expect(client.state.ground.terrainOf(2, 2)).toBe(GROUND_TERRAIN.tilled)
  })

  it('takes the server rolls for harvest quality; the prediction shows plain quality until then', () => {
    const { server, client } = serverAndClient()
    const grow = cropById('rabanete')!.growMs
    let seq = 0
    const both = (command: PlayerCommand, now: number, rolls?: () => number) => {
      seq = client.run(command, now).seq ?? seq
      return client.confirm(executeFarmCommand(server, command, now, seq, rolls).applied)
    }
    both(till(1, 1), T0)
    both(plant(1, 1), T0)
    both(water(1, 1), T0)
    const ripe = T0 + grow + HOUR_MS

    const predicted = client.run(harvest(1, 1), ripe)
    expect(predicted.outcome.harvest?.quality).toBe(0)
    expect(client.state.doc.tiles[tileKey(1, 1)]?.crop).toBeNull()

    const { applied, outcome } = executeFarmCommand(server, harvest(1, 1), ripe, predicted.seq!, () => 0)
    expect(outcome.harvest!.quality).toBeGreaterThan(0)
    const confirmed = client.confirm(applied)
    expect(confirmed.ownCommand).toBe(true)
    expect(confirmed.outcome.harvest?.quality).toBe(outcome.harvest!.quality)
    expect(countOf(client.state.doc.inventory, 'rabanete', outcome.harvest!.quality)).toBe(outcome.harvest!.qty)
    expect(client.state.doc).toEqual(server.doc)
  })

  it('undoes a prediction the server refused, on the doc and on the ground', () => {
    const { server, client } = serverAndClient()
    const { seq } = client.run(till(3, 3), T0)
    expect(client.state.ground.terrainOf(3, 3)).toBe(GROUND_TERRAIN.tilled)

    // The server had already spent the energy elsewhere: the till is refused there.
    server.doc.energy.current = 0
    const later = client.run(till(1, 1), T0)
    const { outcome } = executeFarmCommand(server, till(3, 3), T0, seq!)
    expect(outcome.refusal).toBe('no-energy')
    server.doc.energy.current = 100 // (a bed, say)
    // A refusal comes back with the server's whole doc; the later command stays predicted on top.
    const cells = client.reset(server.doc, new Ground(tileset, SIZE, SIZE), T0, seq!)
    expect(client.pendingCount).toBe(1)
    expect(later.seq).toBeGreaterThan(seq!)
    client.confirm(executeFarmCommand(server, till(1, 1), T0, later.seq!).applied)
    expect(client.state.doc).toEqual(server.doc)
    expect(client.state.ground.terrainOf(3, 3)).toBe(GROUND_TERRAIN.grass)
    expect(cells).toContainEqual({ u: 3, v: 3 })
  })

  it('keeps unanswered commands on top of commands the server applied on its own', () => {
    const { server, client } = serverAndClient()
    const first = client.run(till(1, 1), T0)
    client.run(till(4, 4), T0)
    // The server answers the first and runs its own tick between; the second is still in flight.
    client.confirm(executeFarmCommand(server, till(1, 1), T0, first.seq!).applied)
    const tick: AppliedCommand = executeFarmCommand(server, { type: FARM_COMMAND.tick }, T0 + 1).applied
    expect(client.confirm(tick).ownCommand).toBe(false)
    expect(client.pendingCount).toBe(1)
    expect(client.state.ground.terrainOf(4, 4)).toBe(GROUND_TERRAIN.tilled)
  })

  it('fills the porch jar with the hours in bed while the game stays open, and only with those (#206)', () => {
    const { server, client } = serverAndClient()
    const toBed = T0 + 3 * HOUR_MS
    const up = toBed + 8 * HOUR_MS
    for (const [type, now] of [
      [FARM_COMMAND.deitar, toBed],
      [FARM_COMMAND.acordar, up],
    ] as const) {
      const { seq } = client.run({ type }, now)
      client.confirm(executeFarmCommand(server, { type }, now, seq!).applied)
    }
    expect(server.doc.progress).toMatchObject({ jar: { hours: 8 }, seenAt: up })
    expect(client.state.doc).toEqual(server.doc)
  })

  it('keeps an in-person sale visible through reconnect and closing the receipt (#539)', () => {
    const { server, client } = serverAndClient()
    addItem(server.doc.inventory, 'rabanete', 3)
    expect(shipItem(server.doc, 'rabanete', 3, 0, T0)).toBeNull()
    client.reset(server.doc, server.ground, T0, 0)
    const now = T0 + 24 * HOUR_MS
    const shown = () => client.state.doc.wallet.reis - unreadPayoutReis(client.state.doc)
    client.confirm(executeFarmCommand(server, { type: 'tick' }, now).applied)
    expect(shown()).toBe(100)
    client.confirm(executeFarmCommand(server, { type: 'announcePayout' }, now).applied)
    expect(shown()).toBe(106)
    client.reset(server.doc, server.ground, now, 0)
    expect(client.state.doc.shipping.lastPayout).toMatchObject({ seen: false, paidInPerson: true })
    expect(shown()).toBe(106)
    const read = client.run({ type: 'readNote' }, now)
    expect(shown()).toBe(106)
    client.confirm(executeFarmCommand(server, { type: 'readNote' }, now, read.seq!).applied)
    expect(client.state.doc.shipping.lastPayout?.seen).toBe(true)
    expect(client.state.doc).toEqual(server.doc)
    expect(shown()).toBe(106)
  })

  it('after a reconnect, drops what the server already took and keeps the rest to send again', () => {
    const { server, client } = serverAndClient()
    const taken = client.run(till(1, 1), T0)
    const lost = client.run(till(4, 4), T0)
    // The connection drops: the server ran the first command, but its answer never came; the second never arrived.
    executeFarmCommand(server, till(1, 1), T0, taken.seq!)
    client.reset(server.doc, new Ground(tileset, SIZE, SIZE), T0, taken.seq!)
    expect(client.unanswered.map((p) => p.seq)).toEqual([lost.seq])
    expect(client.unanswered[0]!.command).toEqual(till(4, 4))
    // Sent again, the server answers it and both sides agree, with the first command applied once.
    client.confirm(executeFarmCommand(server, till(4, 4), T0, lost.seq!).applied)
    expect(client.unanswered).toEqual([])
    expect(client.state.doc).toEqual(server.doc)
    expect(client.state.ground.terrainOf(1, 1)).toBe(GROUND_TERRAIN.tilled)
  })

  it('predicts equipment, then replays the same baited cast without accepting a mid-fight swap', () => {
    const server: FarmState = { doc: newDoc(), ground: new Ground(tileset, SIZE, SIZE) }
    server.doc.farm.biome = 'rio'
    server.doc.progress.level = 12
    const rod = 'ferramenta-vara-bronze',
      bait = 'isca-viva'
    for (const id of [rod, bait]) addItem(server.doc.inventory, id, 1)
    const client = new PredictedFarm(server.doc, new Ground(tileset, SIZE, SIZE), T0)
    const equip = (itemId: string): PlayerCommand => ({ type: FARM_COMMAND.equipFishingGear, itemId })
    for (const command of [equip(rod), equip(bait), { type: FARM_COMMAND.cast } as const]) {
      const { seq } = client.run(command, T0)
      expect(seq).not.toBeNull()
      const { applied, outcome } = executeFarmCommand(server, command, T0, seq!, () => 0.4)
      expect(outcome.refusal).toBeNull()
      client.confirm(applied)
      expect(client.state.doc).toEqual(server.doc)
    }
    expect(server.doc.tools.tiers.vara).toBe(1)
    expect(server.doc.fishing.cast?.bait).toBe(bait)
    expect(client.run(equip('ferramenta-vara'), T0).seq).toBeNull()
  })

  it('takes the cast rolls from the server, so both sides play the same fish', () => {
    const server: FarmState = { doc: newDoc(), ground: new Ground(tileset, SIZE, SIZE) }
    server.doc.farm.biome = 'rio'
    const client = new PredictedFarm(server.doc, new Ground(tileset, SIZE, SIZE), T0)
    const cast: PlayerCommand = { type: FARM_COMMAND.cast }
    const { seq } = client.run(cast, T0)
    const { applied, outcome } = executeFarmCommand(server, cast, T0, seq!, () => 0.3)
    const confirmed = client.confirm(applied)
    expect(confirmed.outcome.cast).toEqual(outcome.cast)
    expect(client.state.doc).toEqual(server.doc)
    // Every command tells the Nível XP it gave (#404), so side work can show its "+XP" on the server's answer.
    expect(confirmed.outcome.xpGain).toEqual({ xp: sideWorkXp(1, CAST_ENERGY), levelsGained: 0, level: 1 })
    expect(outcome.xpGain?.xp).toBeCloseTo(sideWorkXp(1, CAST_ENERGY))
  })

  it('does not send what its own rules refuse', () => {
    const { client } = serverAndClient()
    expect(client.run(plant(2, 2), T0)).toEqual({ outcome: { refusal: 'not-tilled' }, seq: null })
    expect(client.pendingCount).toBe(0)
  })
})
