import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  defaultStarterLook,
  GAME_PATH,
  WIKI_PATH,
  HASHED_ASSETS_DIR,
  isBiome,
  isInBlock,
  STARTER_SEEDS,
  WORLD_VERSION,
} from '@ff2/shared'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { AccountService } from '../account/AccountService'
import { createAuth } from '../auth/createAuth'
import { DEV_SIGN_IN_PATH } from '../auth/devLogin/devLoginPlugin'
import { loadAuthPlugins } from '../auth/loadAuthPlugins'
import { AUTH_BASE_PATH } from '../config/constants'
import { ENV, loadServerConfig } from '../config/env'
import { GameStore } from '../store/GameStore'
import { createPostgresPersistence } from '../store/postgresPersistence'
import { createTestDatabase } from '../testing/testDatabase'
import { ACCOUNT_ROUTES } from './accountRoutes'
import { createHttpApp, HEALTH_PATH } from './createHttpApp'
import { MAX_JSON_BODY_BYTES } from './httpErrors'
import type { FrontEndDirs } from './staticFiles'

const CLIENT_ORIGIN = 'http://localhost:5173'
const SPAWN = { mapId: 'farm', x: 3, y: 4 }

interface Running {
  url: string
  store: GameStore
  stop: () => Promise<void>
}

let testDb: Awaited<ReturnType<typeof createTestDatabase>>
const running: Running[] = []

beforeAll(async () => {
  testDb = await createTestDatabase()
}, 30_000)

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop()))
  await testDb.reset()
})

afterAll(async () => {
  await testDb.close()
})

async function startServer(env: Record<string, string>, frontEnds?: FrontEndDirs): Promise<Running> {
  const { db } = testDb
  const config = loadServerConfig({ [ENV.databaseUrl]: 'pglite://memory', [ENV.clientOrigin]: CLIENT_ORIGIN, ...env })
  const store = new GameStore(createPostgresPersistence(db))
  await store.hydrate()
  const auth = createAuth(
    db,
    { ...config, auth: { ...config.auth, url: 'http://127.0.0.1' } },
    await loadAuthPlugins(config),
  )
  const accounts = new AccountService({ db, store, spawn: SPAWN, random01: () => 0.6 })
  const app = createHttpApp({
    auth,
    accounts,
    onError: (error) => console.error(error),
    frontEnds: frontEnds ?? { site: '/nonexistent-site', game: '/nonexistent-game' },
  })
  const url = await app.listen({ port: 0, host: '127.0.0.1' })
  const instance: Running = {
    url,
    store,
    stop: async () => {
      await app.close()
    },
  }
  running.push(instance)
  return instance
}

function request(server: Running, method: string, path: string, options: { cookie?: string; body?: unknown } = {}) {
  return fetch(`${server.url}${path}`, {
    method,
    headers: {
      origin: CLIENT_ORIGIN,
      'content-type': 'application/json',
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
}

async function devSignIn(server: Running, name: string): Promise<string> {
  const response = await request(server, 'POST', `${AUTH_BASE_PATH}${DEV_SIGN_IN_PATH}`, { body: { name } })
  expect(response.status).toBe(200)
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  expect(cookie).toContain('session_token')
  return cookie
}

describe('HTTP server', () => {
  it('answers the health check', async () => {
    const server = await startServer({})
    expect(await (await request(server, 'GET', HEALTH_PATH)).json()).toEqual({ ok: true })
  })

  it('sends Google sign-in to Google with the client page as callback, asking which account to use', async () => {
    const server = await startServer({ [ENV.googleClientId]: 'id', [ENV.googleClientSecret]: 'secret' })
    const response = await request(server, 'POST', `${AUTH_BASE_PATH}/sign-in/social`, {
      body: { provider: 'google', callbackURL: CLIENT_ORIGIN },
    })
    expect(response.status).toBe(200)
    const { url } = (await response.json()) as { url: string }
    expect(new URL(url).hostname).toBe('accounts.google.com')
    expect(new URL(url).searchParams.get('prompt')).toBe('select_account')
  })

  it('refuses invalid JSON and oversized bodies with their codes', async () => {
    const server = await startServer({ [ENV.devLogin]: '1' })
    const cookie = await devSignIn(server, 'Json')
    const invalid = await fetch(`${server.url}${ACCOUNT_ROUTES.farm}`, {
      method: 'POST',
      headers: { origin: CLIENT_ORIGIN, 'content-type': 'application/json', cookie },
      body: '{nope',
    })
    expect([invalid.status, await invalid.json()]).toEqual([400, { error: 'json-invalido' }])
    const huge = await request(server, 'POST', ACCOUNT_ROUTES.farm, {
      cookie,
      body: { name: 'x'.repeat(MAX_JSON_BODY_BYTES) },
    })
    expect([huge.status, await huge.json()]).toEqual([413, { error: 'corpo-grande-demais' }])
  })

  it('has no dev login unless FF2_DEV_LOGIN=1', async () => {
    const server = await startServer({})
    const response = await request(server, 'POST', `${AUTH_BASE_PATH}${DEV_SIGN_IN_PATH}`, { body: {} })
    expect(response.status).toBe(404)
  })

  it('needs a session for the profile', async () => {
    const server = await startServer({})
    expect((await request(server, 'GET', ACCOUNT_ROUTES.profile)).status).toBe(401)
  })

  it('takes a dev player through character and farm creation', async () => {
    const server = await startServer({ [ENV.devLogin]: '1' })
    const cookie = await devSignIn(server, 'Lucas')
    const session = (await (await request(server, 'GET', `${AUTH_BASE_PATH}/get-session`, { cookie })).json()) as {
      user: { id: string; name: string }
    }
    expect(session.user.name).toBe('Lucas')

    expect(await (await request(server, 'GET', ACCOUNT_ROUTES.profile, { cookie })).json()).toEqual({
      character: null,
      characterName: null,
      farm: null,
    })
    expect((await request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name: 'Sítio' } })).status).toBe(409)

    const look = defaultStarterLook('mulher')
    const robot = { name: 'Lucas', look: { body: 'robo' } }
    expect((await request(server, 'PUT', ACCOUNT_ROUTES.character, { cookie, body: robot })).status).toBe(400)
    const character = { name: ' Lucas ', look }
    expect((await request(server, 'PUT', ACCOUNT_ROUTES.character, { cookie, body: character })).status).toBe(204)

    const badName = await request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name: '<b>' } })
    expect(badName.status).toBe(400)
    expect(await badName.json()).toEqual({ error: 'nome-invalido', problem: 'caracteres' })

    const created = await request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name: '  Sítio   do Zé ' } })
    expect(created.status).toBe(201)
    const farm = (await created.json()) as { name: string; biome: string }
    expect(farm.name).toBe('Sítio do Zé')
    expect(isBiome(farm.biome)).toBe(true)

    const again = await request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name: 'Outro' } })
    expect(again.status).toBe(409)

    const profile = await (await request(server, 'GET', ACCOUNT_ROUTES.profile, { cookie })).json()
    expect(profile).toEqual({ character: look, characterName: 'Lucas', farm })
    expect(server.store.playerCount).toBe(1)
    const inventory = server.store.getPlayer(session.user.id)!.inventory
    expect(inventory).toHaveLength(Object.keys(STARTER_SEEDS).length + 1)
    expect(Object.fromEntries(inventory.map((stack) => [stack.itemId, stack.qty]))).toEqual({
      'ferramenta-vara': 1,
      ...STARTER_SEEDS,
    })
    const placed = server.store.getPlayer(session.user.id)?.farm
    expect(placed && isInBlock(placed.world, placed.biome)).toBe(true)
    expect(placed?.worldVersion).toBe(WORLD_VERSION)
  })
  it('keeps character and farm names unique, ignoring case and accents', async () => {
    const server = await startServer({ [ENV.devLogin]: '1' })
    const look = defaultStarterLook('homem')
    const first = await devSignIn(server, 'Primeiro')
    const second = await devSignIn(server, 'Segundo')

    const save = (cookie: string, name: string) =>
      request(server, 'PUT', ACCOUNT_ROUTES.character, { cookie, body: { name, look } })
    expect((await save(first, 'José')).status).toBe(204)
    const taken = await save(second, 'JOSE')
    expect([taken.status, await taken.json()]).toEqual([409, { error: 'nome-em-uso' }])
    expect((await save(second, 'Josefa')).status).toBe(204)
    expect((await save(first, 'José')).status).toBe(204)

    const farm = (cookie: string, name: string) =>
      request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name } })
    expect((await farm(first, 'Sítio Bom')).status).toBe(201)
    const farmTaken = await farm(second, 'sitio bom')
    expect([farmTaken.status, await farmTaken.json()]).toEqual([409, { error: 'nome-em-uso' }])
    expect((await farm(second, 'Sítio Bonito')).status).toBe(201)
  })
  it('serves the site at /, the wiki at /wiki/ and the game at /jogar/, caching only hashed build files for long', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ff2-front-'))
    const site = join(root, 'site')
    const game = join(root, 'game')
    for (const dir of [site, game]) await mkdir(join(dir, HASHED_ASSETS_DIR), { recursive: true })
    await mkdir(join(site, 'wiki'), { recursive: true })
    await writeFile(join(site, 'index.html'), 'site')
    await writeFile(join(site, 'wiki', 'index.html'), 'wiki')
    await writeFile(join(game, 'index.html'), 'game')
    await writeFile(join(game, HASHED_ASSETS_DIR, 'main-AbC123xy.js'), 'code')
    await mkdir(join(game, 'assets'), { recursive: true })
    await writeFile(join(game, 'assets', 'pecas.png'), 'art')
    await mkdir(join(game, 'maps'))
    for (const file of ['farm.tmj', 'pecas.tsj']) await writeFile(join(game, 'maps', file), '{}')
    const server = await startServer({}, { site: `${site}/`, game: `${game}/` })

    const home = await request(server, 'GET', '/')
    expect([await home.text(), home.headers.get('cache-control')]).toEqual(['site', 'no-cache'])
    expect(await (await request(server, 'GET', GAME_PATH)).text()).toBe('game')
    expect(await (await request(server, 'GET', WIKI_PATH)).text()).toBe('wiki')
    const bareWiki = await fetch(`${server.url}${WIKI_PATH.slice(0, -1)}`, { redirect: 'manual' })
    expect([bareWiki.status, bareWiki.headers.get('location')]).toEqual([301, WIKI_PATH])
    const bundle = await request(server, 'GET', `${GAME_PATH}${HASHED_ASSETS_DIR}/main-AbC123xy.js`)
    expect(bundle.headers.get('cache-control')).toContain('immutable')
    const art = await request(server, 'GET', `${GAME_PATH}assets/pecas.png`)
    expect(art.headers.get('cache-control')).toBe('no-cache')
    for (const file of ['farm.tmj', 'pecas.tsj']) {
      const map = await request(server, 'GET', `${GAME_PATH}maps/${file}?v=abcdef`)
      expect(map.headers.get('content-type')).toMatch(/^application\/json\b/)
      expect(map.headers.get('cache-control')).toBe('no-cache')
      expect(await map.text()).toBe('{}')
    }
    const bare = await fetch(`${server.url}${GAME_PATH.slice(0, -1)}`, { redirect: 'manual' })
    expect([bare.status, bare.headers.get('location')]).toEqual([301, GAME_PATH])
    expect((await request(server, 'GET', ACCOUNT_ROUTES.profile)).status).toBe(401)
    expect((await request(server, 'GET', '/nada')).status).toBe(404)
  })
})
