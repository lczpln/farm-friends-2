import type { GroundTileData, GroundTilesetData } from './GroundTileset'

/**
 * A small tileset shaped like atelier's export, for tests: every corner combination of at most two terrains, at
 * every place of the period block, plus a `molhada` and a `secando` state tile for every tile that holds `terra-arada`.
 */
export function makeTestTilesetData(terrains: readonly string[], period = 2): GroundTilesetData {
  const tiles: GroundTileData[] = []
  const combos: string[][] = []
  const pick = (prefix: string[]): void => {
    if (prefix.length === 4) {
      if (new Set(prefix).size <= 2) combos.push(prefix)
      return
    }
    for (const terrain of terrains) pick([...prefix, terrain])
  }
  pick([])
  for (const corners of combos) {
    for (let atV = 0; atV < period; atV++) {
      for (let atU = 0; atU < period; atU++) {
        const index = tiles.length
        const corner = corners as unknown as GroundTileData['corners']
        // Laid in the image in reverse, so tests catch a tile index taken for a tile id.
        tiles.push({ index, col: 0, row: 0, corners: corner, at: [atU, atV] })
      }
    }
  }
  const stateOf: Record<string, Record<string, number>> = { molhada: {}, secando: {} }
  for (const tile of [...tiles]) {
    if (!tile.corners.includes('terra-arada')) continue
    for (const [state, byBase] of Object.entries(stateOf)) {
      const index = tiles.length
      tiles.push({ ...tile, index, state, base: tile.index })
      byBase[String(tile.index)] = index
    }
  }
  const columns = 8
  const count = tiles.length
  for (const tile of tiles) {
    const place = count - 1 - tile.index
    tile.col = place % columns
    tile.row = Math.floor(place / columns)
  }
  return { tileset: 'chao', tileArt: [32, 16], columns, terrains, period, tiles, stateOf }
}
