import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FARM_COMMAND } from '../commands/farmCommand'
import { runFarmCommand } from '../commands/runFarmCommand'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { readLetter, UNLOCK } from '../mail/letters'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import { MINE_OPEN_LEVEL } from './constants'
import { cartStops, checkCartRide, doorRefusal, MINE_DOOR, MINE_ENTRANCE_REFUSAL, reachFloor } from './mineEntrance'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)
const HOUR = 3_600_000
const DAY = 24 * HOUR

const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function doc(): PlayerDoc {
  return createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 1, y: 1 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: EVENING,
  })
}

function tick(d: PlayerDoc, now: number): void {
  runFarmCommand({ doc: d, now, ground: new Ground(tileset, 4, 4) }, { type: FARM_COMMAND.tick })
}

describe("Dona Cida's mine letter (#184)", () => {
  it('comes with the round after the mine Nível is reached, once, and reading it opens the mouth', () => {
    const d = doc()
    d.progress.level = MINE_OPEN_LEVEL - 1
    tick(d, EVENING)
    expect(d.pendingLetters).toEqual([])
    d.progress.level = MINE_OPEN_LEVEL
    tick(d, EVENING)
    expect(d.pendingLetters).toEqual([{ from: 'cida', unlock: UNLOCK.mina, queuedAt: EVENING }])
    expect(doorRefusal(d, MINE_DOOR)).toBe(MINE_ENTRANCE_REFUSAL.boarded)
    tick(d, EVENING + 4 * HOUR)
    expect(d.mailbox.map((letter) => letter.unlocks)).toEqual([[UNLOCK.mina]])
    // In the mailbox, then read: never sent again.
    tick(d, EVENING + DAY + 4 * HOUR)
    readLetter(d, d.mailbox[0]!.id, EVENING + DAY + 5 * HOUR)
    d.mailbox = []
    tick(d, EVENING + 2 * DAY + 4 * HOUR)
    tick(d, EVENING + 3 * DAY + 4 * HOUR)
    expect(d.pendingLetters).toEqual([])
    expect(d.mailbox).toEqual([])
    expect(doorRefusal(d, MINE_DOOR)).toBeNull()
    expect(doorRefusal(doc(), 'porteira')).toBeNull()
  })
})

describe('the mine cart (#184)', () => {
  it('stops only at the stops reached, never where the player is', () => {
    const d = doc()
    expect(cartStops(d, 1)).toEqual([])
    reachFloor(d, 7)
    reachFloor(d, 2)
    expect(d.mine).toMatchObject({ floor: 2, deepest: 7 })
    expect(cartStops(d, 2)).toEqual([1, 6])
    expect(cartStops(d, 6)).toEqual([1])
    expect(checkCartRide(d, 2, 6)).toBeNull()
    for (const to of [11, 3, 1.5, '6', null]) expect(checkCartRide(d, 2, to)).toBe(MINE_ENTRANCE_REFUSAL.cartStop)
  })
})
