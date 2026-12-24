import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'

/** What the water shader reads of a place, one RGBA px per world px: see WATER_MAP. */
export interface WaterMap {
  /** World px of the map's top left. */
  x: number
  y: number
  width: number
  height: number
  data: Uint8Array
}

/** What each byte of a px holds. */
export const WATER_MAP = {
  bytes: 4,
  /** How far the shore is over the ground (px); 0 = no water here. */
  shore: 0,
  /** How far straight up the bank is (px), up to NO_BANK: what stands there is mirrored below it. */
  bankAbove: 1,
  /** What is mirrored here (MIRRORED * MIRRORED_STEP). */
  mirrored: 2,
  /** Always full: the px must reach the shader as written. */
  alpha: 3,
} as const
/** `bankAbove` where no bank is near. */
export const NO_BANK = 255

/** What a mirrored px is made of, which is all the flat mirror keeps of it. */
export const MIRRORED = { nothing: 0, leaves: 1, wood: 2, stone: 3 } as const
export type Mirrored = (typeof MIRRORED)[keyof typeof MIRRORED]
/** The kinds are this far apart in the byte. */
export const MIRRORED_STEP = 64

/** What a tile's px is. */
export const TILE_PX = { outside: 0, land: 1, water: 2 } as const
/** A tile's px (TILE_PX, row by row); undefined for a tile without water. */
export type TileMask = Uint8Array | undefined

/** The ground as the water reads it. */
export interface TiledGround {
  width: number
  height: number
  tileAt(u: number, v: number): number
}

/** A step on the ground plane costs twice as much down the screen as across it (2:1). */
const ACROSS = 1
const DOWN = 2
const DIAGONAL = Math.hypot(ACROSS, DOWN)

/** The water of a map; undefined when it has none. */
export function mapWater(ground: TiledGround, maskOf: (tile: number) => TileMask): WaterMap | undefined {
  const bounds = wetBounds(ground, maskOf)
  if (!bounds) return undefined
  return waterMapOf(bounds.x, bounds.y, bounds.width, bounds.height, tilePx(ground, maskOf, bounds))
}

/**
 * The cells that are water from edge to edge, so that the painted water hides their tile whole. Not those along the
 * map's edge: there the tile closes the seam to the bank under it.
 */
export function hiddenCells(ground: TiledGround, maskOf: (tile: number) => TileMask): { u: number; v: number }[] {
  const cells: { u: number; v: number }[] = []
  forEachCell(ground, (u, v) => {
    if (u === 0 || v === 0 || u === ground.width - 1 || v === ground.height - 1) return
    const mask = maskOf(ground.tileAt(u, v))
    if (mask && !mask.includes(TILE_PX.land)) cells.push({ u, v })
  })
  return cells
}

/** The map of a picture whose px are already told apart (TILE_PX, row by row). */
export function waterMapOf(x: number, y: number, width: number, height: number, px: Uint8Array): WaterMap {
  const map: WaterMap = { x, y, width, height, data: new Uint8Array(width * height * WATER_MAP.bytes) }
  for (let i = WATER_MAP.alpha; i < map.data.length; i += WATER_MAP.bytes) map.data[i] = 255
  writeShore(map, px)
  writeBankAbove(map, px)
  return map
}

/** Whether there is water at a world point. */
export function isWaterAt(map: WaterMap, x: number, y: number): boolean {
  const px = Math.round(x - map.x)
  const py = Math.round(y - map.y)
  if (px < 0 || py < 0 || px >= map.width || py >= map.height) return false
  return map.data[(py * map.width + px) * WATER_MAP.bytes + WATER_MAP.shore]! > 0
}

const cellLeft = (u: number, v: number): number => (u - v) * TILE_HALF_WIDTH - TILE_HALF_WIDTH
const cellTop = (u: number, v: number): number => (u + v) * TILE_HALF_HEIGHT

function forEachCell(ground: TiledGround, visit: (u: number, v: number) => void): void {
  for (let v = 0; v < ground.height; v++) for (let u = 0; u < ground.width; u++) visit(u, v)
}

/** The world px that hold every cell with water. */
function wetBounds(ground: TiledGround, maskOf: (tile: number) => TileMask) {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  forEachCell(ground, (u, v) => {
    if (!maskOf(ground.tileAt(u, v))) return
    left = Math.min(left, cellLeft(u, v))
    top = Math.min(top, cellTop(u, v))
    right = Math.max(right, cellLeft(u, v) + TILE_WIDTH)
    bottom = Math.max(bottom, cellTop(u, v) + TILE_HEIGHT)
  })
  return right > left ? { x: left, y: top, width: right - left, height: bottom - top } : undefined
}

/** Every px of the bounds told apart: water, land or outside the map. */
function tilePx(
  ground: TiledGround,
  maskOf: (tile: number) => TileMask,
  bounds: { x: number; y: number; width: number; height: number },
): Uint8Array {
  const { width, height } = bounds
  const px = new Uint8Array(width * height).fill(TILE_PX.outside)
  forEachCell(ground, (u, v) => {
    const left = cellLeft(u, v) - bounds.x
    const top = cellTop(u, v) - bounds.y
    if (left <= -TILE_WIDTH || top <= -TILE_HEIGHT || left >= width || top >= height) return
    const mask = maskOf(ground.tileAt(u, v))
    for (let y = Math.max(0, -top); y < TILE_HEIGHT && top + y < height; y++) {
      // A dry tile has no mask to read: its diamond's row is all land.
      const half = 2 * (y < TILE_HALF_HEIGHT ? y + 1 : TILE_HEIGHT - y)
      const from = Math.max(0, TILE_HALF_WIDTH - half, -left)
      const to = Math.min(TILE_WIDTH, TILE_HALF_WIDTH + half, width - left)
      for (let x = from; x < to; x++) {
        const kind = mask ? mask[y * TILE_WIDTH + x]! : TILE_PX.land
        if (kind !== TILE_PX.outside) px[(top + y) * width + left + x] = kind
      }
    }
  })
  return px
}

/** The distance to the nearest land over the ground, in two sweeps. Past the map's edge there is no shore. */
function writeShore({ width, height, data }: WaterMap, px: Uint8Array): void {
  const distance = new Float32Array(width * height)
  for (let i = 0; i < distance.length; i++) distance[i] = px[i] === TILE_PX.land ? 0 : Infinity
  const relax = (x: number, y: number, dx: number, dy: number, cost: number) => {
    const nx = x + dx
    const ny = y + dy
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) return
    const through = distance[ny * width + nx]! + cost
    if (through < distance[y * width + x]!) distance[y * width + x] = through
  }
  const sweep = (x: number, y: number, back: 1 | -1) => {
    relax(x, y, -back, 0, ACROSS)
    relax(x, y, 0, -back, DOWN)
    relax(x, y, -back, -back, DIAGONAL)
    relax(x, y, back, -back, DIAGONAL)
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) sweep(x, y, 1)
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) sweep(x, y, -1)
  for (let i = 0; i < distance.length; i++)
    if (px[i] === TILE_PX.water)
      data[i * WATER_MAP.bytes + WATER_MAP.shore] = Math.max(1, Math.min(255, Math.round(distance[i]!)))
}

function writeBankAbove({ width, height, data }: WaterMap, px: Uint8Array): void {
  for (let x = 0; x < width; x++) {
    let up = NO_BANK
    for (let y = 0; y < height; y++) {
      const i = y * width + x
      if (px[i] === TILE_PX.land) up = 0
      else if (up < NO_BANK) up++
      if (px[i] === TILE_PX.water) data[i * WATER_MAP.bytes + WATER_MAP.bankAbove] = up
    }
  }
}
