import { existsSync } from 'node:fs'
import fastifyStatic from '@fastify/static'
import { GAME_PATH, HASHED_ASSETS_DIR, WIKI_PATH } from '@ff2/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { SERVER_PATHS } from '../paths'

/** Hashed build files never change under their name: cache them for a year. */
const HASHED_CACHE = 'public, max-age=31536000, immutable'
/** Everything else (index.html, exported art, maps, sounds) is checked again on each load (ETag keeps it cheap). */
const REVALIDATE_CACHE = 'no-cache'
const MOVED_PERMANENTLY = 301

export interface FrontEndDirs {
  site: string
  game: string
}

/**
 * One deploy (Lucas, 2026-12-07): the landing site at "/" and the game at GAME_PATH, from their Vite builds
 * (`pnpm build:deploy`). Missing builds are skipped, so the API runs alone in development.
 */
export function registerFrontEnds(
  app: FastifyInstance,
  dirs: FrontEndDirs = { site: SERVER_PATHS.siteDist, game: SERVER_PATHS.gameDist },
): string[] {
  const served: string[] = []
  if (existsSync(dirs.game)) {
    void app.register(fastifyStatic, staticOptions(dirs.game, GAME_PATH, true))
    // The game's relative asset paths need the trailing slash.
    app.get(GAME_PATH.slice(0, -1), (_request, reply) => reply.redirect(GAME_PATH, MOVED_PERMANENTLY))
    served.push(GAME_PATH)
  }
  if (existsSync(dirs.site)) {
    void app.register(fastifyStatic, staticOptions(dirs.site, '/', false))
    // The wiki is a page of the site; its relative links need the trailing slash.
    app.get(WIKI_PATH.slice(0, -1), (_request, reply) => reply.redirect(WIKI_PATH, MOVED_PERMANENTLY))
    served.push('/')
  }
  return served
}

function staticOptions(root: string, prefix: string, decorateReply: boolean) {
  return {
    root,
    prefix,
    decorateReply,
    cacheControl: false,
    setHeaders: (reply: FastifyReply, path: string) => {
      reply.header('cache-control', isHashed(root, path) ? HASHED_CACHE : REVALIDATE_CACHE)
      // Tiled JSON extensions otherwise default to octet-stream and miss proxy compression.
      if (path.endsWith('.tmj') || path.endsWith('.tsj')) reply.header('content-type', 'application/json')
    },
  }
}

function isHashed(root: string, path: string): boolean {
  return path.startsWith(`${root}${HASHED_ASSETS_DIR}/`)
}
