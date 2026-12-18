/**
 * One deploy (Lucas, 2026-12-07): the game server (Fastify) also serves the landing site at "/" and the game at
 * GAME_PATH. Both Vite builds put their hashed files in HASHED_ASSETS_DIR, which the server caches for a year.
 */
export const GAME_PATH = '/jogar/'
export const HASHED_ASSETS_DIR = '_build'
/** The game wiki, a second page of the landing site (apps/site), built from the game's own data. */
export const WIKI_PATH = '/wiki/'
