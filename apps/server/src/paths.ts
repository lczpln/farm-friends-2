/**
 * Files the server reads, from this app's folder. This module sits at the top of src/, at the same depth as the
 * bundle (dist/main.mjs), so `import.meta.url` resolves the same in development (tsx) and in production. Keep every
 * path here: a module deeper in src/ would resolve differently once bundled.
 */
const APP_DIR = new URL('../', import.meta.url)

export const SERVER_PATHS = {
  /** SQL migrations written by drizzle-kit. */
  migrations: new URL('drizzle/', APP_DIR).pathname,
  /** The farm map without water, for the new farmer's spawn (every farm map variant keeps the same spawns). */
  farmMap: new URL('../../maps/farm.tmj', APP_DIR),
  /** A farm map variant by its file name (@ff2/shared FARM_MAP_FILE). */
  farmMapFile: (file: string) => new URL(`../../maps/${file}.tmj`, APP_DIR),
  /** Vila do Sino's map (village rooms check walking and its gate). */
  villageMap: new URL('../../maps/vila.tmj', APP_DIR),
  /** A Lavra's floor map of a band, by its file name (@ff2/shared MINE_MAP_FILES): mine rooms check walking on it. */
  mineMapFile: (file: string) => new URL(`../../maps/${file}.tmj`, APP_DIR),
  /** Atelier's tilesets as maps embed them (`maps/tilesets/atelier/<name>.tsj`): the trail builds its map from them. */
  mapTileset: (name: string) => new URL(`../../maps/tilesets/atelier/${name}.tsj`, APP_DIR),
  /** Atelier's ground tileset, the one the client lays the farm with (farm rooms rebuild each farm's ground). */
  groundTileset: new URL('../client/public/assets/atelier/tiles/chao.json', APP_DIR),
  /** Built front ends (`pnpm build:deploy`). */
  siteDist: new URL('../site/dist/', APP_DIR).pathname,
  gameDist: new URL('../client/dist/', APP_DIR).pathname,
} as const
