import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { defaultStarterLook, isBiome } from '@ff2/shared'
import { afterEach, describe, expect, it } from 'vitest'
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
import { createHttpServer } from './createHttpServer'

const CLIENT_ORIGIN = 'http://localhost:5173'
const SPAWN = { mapId: 'farm', x: 3, y: 4 }

interface Running {
  url: string
  store: GameStore
  stop: () => Promise<void>
}

const running: Running[] = []
afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop()))
})

async function startServer(env: Record<string, string>): Promise<Running> {
  const { db, close } = await createTestDatabase()
  const config = loadServerConfig({ [ENV.databaseUrl]: 'pglite://memory', [ENV.clientOrigin]: CLIENT_ORIGIN, ...env })
  const store = new GameStore(createPostgresPersistence(db))
  await store.hydrate()
  const auth = createAuth(
    db,
    { ...config, auth: { ...config.auth, url: 'http://127.0.0.1' } },
    await loadAuthPlugins(config),
  )
  const accounts = new AccountService({ db, store, spawn: SPAWN, random01: () => 0.6 })
  const server: Server = createHttpServer({ auth, accounts, onError: (error) => console.error(error) })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  const instance: Running = {
    url: `http://127.0.0.1:${port}`,
    store,
    stop: async () => {
      await new Promise((resolve) => server.close(resolve))
      await close()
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

    expect(await (await request(server, 'GET', ACCOUNT_ROUTES.profile, { cookie })).json()).toEqual({
      character: null,
      farm: null,
    })
    expect((await request(server, 'POST', ACCOUNT_ROUTES.farm, { cookie, body: { name: 'Sítio' } })).status).toBe(409)

    const look = defaultStarterLook('mulher')
    expect((await request(server, 'PUT', ACCOUNT_ROUTES.character, { cookie, body: { body: 'robo' } })).status).toBe(
      400,
    )
    expect((await request(server, 'PUT', ACCOUNT_ROUTES.character, { cookie, body: look })).status).toBe(204)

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
    expect(profile).toEqual({ character: look, farm })
    expect(server.store.playerCount).toBe(1)
  }, 30_000)
})
