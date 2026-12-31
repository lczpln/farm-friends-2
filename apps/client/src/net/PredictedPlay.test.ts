import {
  createPlayerDoc,
  defaultStarterLook,
  Ground,
  GROUND_TERRAIN,
  GroundTileset,
  type GroundTilesetData,
  tileKey,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { SessionEvents } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import type { ClockSync } from './ClockSync'
import type { PositionReporter } from './PositionReporter'
import { PredictedPlay } from './PredictedPlay'

const NOW = Date.UTC(2026, 11, 30, 12)
const TILESET = new GroundTileset(
  JSON.parse(
    readFileSync(fileURLToPath(new URL('../../public/assets/atelier/tiles/chao.json', import.meta.url)), 'utf8'),
  ) as GroundTilesetData,
)
const PLOT = { u: 2, v: 3 }

/** A river's ground after the player's doc, with one tilled plot on their farm, starts playing on it. */
function groundAfterPlaying(drawsGround: boolean): Ground {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  doc.tiles[tileKey(PLOT.u, PLOT.v)] = { tilled: true, wetUntil: 0, crop: null }
  const ground = new Ground(TILESET, 6, 6, GROUND_TERRAIN.water)
  const room = { onDrop: vi.fn(), onMessage: vi.fn(() => vi.fn()) } as unknown as Room
  new PredictedPlay(
    room,
    { now: () => NOW } as GameClock,
    { seed: vi.fn() } as unknown as ClockSync,
    {} as PositionReporter,
    new SessionEvents(),
    { doc, serverTime: NOW, answeredSeq: 0 },
    { ground, drawsGround },
  )
  return ground
}

describe("the doc's plots on the ground it is played on", () => {
  it('show on the farm, and never on another map (the garden stood in the water of the Brejo do Sapo)', () => {
    expect(groundAfterPlaying(true).terrainOf(PLOT.u, PLOT.v)).toBe(GROUND_TERRAIN.tilled)
    expect(groundAfterPlaying(false).terrainOf(PLOT.u, PLOT.v)).toBe(GROUND_TERRAIN.water)
  })
})
