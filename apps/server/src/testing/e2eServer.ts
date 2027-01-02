import { loadFarmWorlds } from '../rooms/farmWorld'
import {
  BREJO_PAD,
  brazilDay,
  DAY_MS,
  BUILD_ID,
  npcSpawn,
  confirmBuild,
  settleBuilds,
  skipTour,
  THEFT,
  cropById,
  tileKey,
  INTERIOR_MAP,
  newBarnAnimal,
  newHen,
  addItem,
  BIOMES,
  MAP_ID,
  MAP_SPAWN,
} from '@ff2/shared'
import { AccountService } from '../account/AccountService'
import { loadFarmSpawn } from '../farmSpawn'
import { HTTP_STATUS } from '../http/httpErrors'
import { registerWithSession } from '../http/sessionScope'
import { ENV, loadServerConfig } from '../config/env'
import { startGameServer } from '../gameServer'
import { createTestDatabase } from './testDatabase'

/**
 * The game server for Playwright's checks and `pnpm dev` (Lucas, 2026-12-07: PGlite, no Postgres needed; the game is
 * online only): the real server on an in-memory PGlite with every migration, dev login on. Never for production: the
 * data dies with the process.
 */
async function main(): Promise<void> {
  const { db, close } = await createTestDatabase()
  const config = loadServerConfig({ ...process.env, [ENV.databaseUrl]: 'pglite://memory', [ENV.devLogin]: '1' })
  const spawn = await loadFarmSpawn()
  const server = await startGameServer(
    db,
    config,
    (error) => console.error('[e2e-server]', error),
    (http, auth, store, maps) => {
      // Only Playwright, never pnpm dev.
      if (process.env.FF2_PLAYWRIGHT !== '1') return
      // Use real onboarding with a fixed biome roll, shared per biome so concurrent placements see each other.
      const accounts = new Map(
        BIOMES.map(
          (biome, index) =>
            [biome, new AccountService({ db, store, spawn, random01: () => (index + 0.5) / BIOMES.length })] as const,
        ),
      )
      registerWithSession(http, auth, (scope) => {
        scope.post<{ Body: { name: string; biome: (typeof BIOMES)[number] } }>(
          '/api/e2e/farm',
          async (request, reply) => {
            const service = accounts.get(request.body.biome)
            if (!service) return reply.status(HTTP_STATUS.badRequest).send()
            const result = await service.createFarm(request.userId, request.body.name)
            if (!result.ok) return reply.status(HTTP_STATUS.conflict).send(result.refusal)
            return reply.status(HTTP_STATUS.created).send(result.value)
          },
        )
        scope.post<{ Body: { stage: 'village' | 'built' | 'expand' } }>('/api/e2e/garden', async (request, reply) => {
          const doc = store.getPlayer(request.userId)
          const { stage } = request.body
          if (!doc || doc.progress.seenAt !== undefined || !['village', 'built', 'expand'].includes(stage))
            return reply.status(HTTP_STATUS.conflict).send()
          skipTour(doc)
          doc.progress.level = 42
          doc.wallet.reis = 1_500_000
          doc.repairs.bica = 2
          addItem(doc.inventory, 'lenha', 350)
          addItem(doc.inventory, 'pedra', 400)
          const world = (await loadFarmWorlds()).of(doc.farm.biome)
          for (const spot of world.wilds.all()) {
            const p = world.map.pieces.find((p) => p.id === spot.id)?.position
            if (p && p.x >= 22 && p.x <= 33 && p.y >= 12 && p.y <= (stage === 'expand' ? 28 : 25))
              doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
          }
          const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
          doc.location =
            stage === 'village'
              ? { mapId: MAP_ID.village, x: post.x - 1, y: post.y }
              : { mapId: MAP_ID.farm, x: 24.5, y: 16.5 }
          if (stage === 'built' || stage === 'expand') {
            const now = Date.now()
            const refusal = confirmBuild(
              {
                doc,
                ground: world.newGround(),
                wilds: world.wilds,
                fieldOrigin: world.fieldOrigin,
                now: now - DAY_MS,
              },
              BUILD_ID.secondGarden,
              { x: 26, y: 17 },
            )
            if (refusal) return reply.status(HTTP_STATUS.conflict).send(refusal)
            settleBuilds(doc, now)
            if (stage === 'expand') {
              doc.progress.level = 45
              doc.layout.secondGarden!.bica = 2
              doc.location = { mapId: MAP_ID.farm, x: 26.5, y: 23.5 }
            }
            delete doc.buildDeliveries
          }
          store.markPlayerDirty(request.userId)
          return reply.status(HTTP_STATUS.noContent).send()
        })
        // Set the theft unlock and two ripe plots before the first join, or half grown ones, and a ripe tree if asked. The two accounts still
        // use the real farm room, its server clock, bag reservation and command replay.
        scope.post<{ Body: { growing?: boolean; fruitTree?: boolean } | null }>(
          '/api/e2e/ripe-plots',
          async (request, reply) => {
            const doc = store.getPlayer(request.userId)
            if (!doc || doc.progress.seenAt !== undefined) return reply.status(HTTP_STATUS.conflict).send()
            skipTour(doc)
            doc.progress.level = THEFT.minLevel
            doc.garden = { cols: 5, rows: 4 }
            doc.location = { mapId: MAP_ID.farm, x: 19.5, y: 19.5 }
            const { id, growMs: ripeMs } = cropById('rabanete')!
            const growMs = request.body?.growing ? ripeMs / 2 : ripeMs
            const now = Date.now()
            for (const u of [21, 22])
              doc.tiles[tileKey(u, 18)] = {
                tilled: true,
                wetUntil: now + 3600000,
                crop: { cropId: id, plantedAt: now - growMs, grownMs: growMs, wetMs: growMs, checkedAt: now },
              }
            if (request.body?.fruitTree)
              doc.wilds[doc.wildGrowth.nextId++] = {
                stage: 'laranjeira_adulta',
                hits: 0,
                regrowAt: now - 1,
                at: { u: 18.5, v: 21.5 },
              }
            store.markPlayerDirty(request.userId)
            return reply.status(HTTP_STATUS.noContent).send()
          },
        )
        scope.post<{ Body: { level: number; inside?: boolean; planted?: boolean } }>(
          '/api/e2e/estufa',
          async (request, reply) => {
            const doc = store.getPlayer(request.userId)
            const level = request.body.level
            if (!doc || doc.progress.seenAt !== undefined || ![1, 2, 3].includes(level))
              return reply.status(HTTP_STATUS.conflict).send()
            skipTour(doc)
            doc.progress.level = level === 1 ? 25 : level === 2 ? 28 : 34
            doc.repairs.estufa = level
            if (request.body.planted) {
              doc.estufa = {}
              const now = Date.now()
              for (let u = 1; u <= level + 2; u++)
                for (let v = 1; v <= level + 2; v++) {
                  if (level === 2 && u > 2) continue
                  const sheet = cropById(['rabanete', 'cenoura', 'milho', 'alface'][(u + v) % 4]!)!
                  const grownMs = sheet.growMs
                  doc.estufa[tileKey(u, v)] = {
                    tilled: true,
                    wetUntil: now + 3600000,
                    crop: { cropId: sheet.id, plantedAt: now - grownMs, grownMs, wetMs: grownMs, checkedAt: now },
                  }
                }
            }
            doc.location = request.body.inside
              ? {
                  mapId: INTERIOR_MAP.estufa,
                  ...maps.estufas[level === 1 ? 3 : level === 2 ? 4 : 5].spawns.get(MAP_SPAWN.houseFromFarm)!,
                }
              : { mapId: MAP_ID.farm, x: 19.5, y: 32.5 }
            addItem(doc.inventory, 'semente-rabanete', 3)
            store.markPlayerDirty(request.userId)
            return reply.status(HTTP_STATUS.noContent).send()
          },
        )
        scope.post<{ Body: { size: 4 | 8 | 12; inside?: boolean; barn?: boolean } }>(
          '/api/e2e/coop',
          async (request, reply) => {
            const doc = store.getPlayer(request.userId)
            const size = request.body.size
            if (!doc || doc.progress.seenAt !== undefined || ![4, 8, 12].includes(size))
              return reply.status(HTTP_STATUS.conflict).send()
            const barn = request.body.barn
            // Tonight's meal is behind them: a check that runs across midnight must not find the silo's feed in every slot.
            doc.mealDay = brazilDay(Date.now()) + 1
            doc.location = request.body.inside
              ? {
                  mapId: barn ? INTERIOR_MAP.barn : INTERIOR_MAP.coop,
                  ...(barn ? maps.barns : maps.coops)[size].spawns.get(MAP_SPAWN.houseFromFarm)!,
                }
              : { mapId: MAP_ID.farm, x: 9, y: 22.5 }
            if (barn) {
              doc.barn = {
                size,
                animals: Array.from({ length: size }, (_, i) => ({
                  ...newBarnAnimal(i + 1, i % 2 ? 'cabra' : 'vaca', i),
                  milk: 2 as const,
                })),
              }
              doc.layout.placed.push({
                id: doc.layout.nextPlacedId++,
                map: MAP_ID.farm,
                frame: 'celeiro-animais_' + size,
                position: { x: 9, y: 20 },
              })
              addItem(doc.inventory, 'racao', 12)
              addItem(doc.inventory, 'prensa', 1)
            } else {
              doc.coop = {
                size,
                hens: Array.from({ length: size }, (_, i) => newHen(i)),
                silo: { built: true, portions: 120 },
              }
              doc.coop.hens[0]!.nest = 2
              doc.layout.placed.push(
                {
                  id: doc.layout.nextPlacedId++,
                  map: MAP_ID.farm,
                  frame: 'galinheiro_' + size,
                  position: { x: 9, y: 20 },
                },
                { id: doc.layout.nextPlacedId++, map: MAP_ID.farm, frame: 'silo', position: { x: 13, y: 20 } },
              )
              addItem(doc.inventory, 'moedor', 1)
              addItem(doc.inventory, 'milho', 1)
              addItem(doc.inventory, 'capim', 1)
            }
            store.markPlayerDirty(request.userId)
            return reply.status(HTTP_STATUS.noContent).send()
          },
        )
        // #877 starts the camera at the bank. The crossing, flood and consultation still use the room clock.
        scope.post('/api/e2e/brejo', async (request, reply) => {
          const doc = store.getPlayer(request.userId)
          if (!doc || doc.progress.seenAt !== undefined) return reply.status(HTTP_STATUS.conflict).send()
          skipTour(doc)
          doc.progress.level = 22
          doc.wallet.reis = 1250
          doc.repairs.ponte = 1
          addItem(doc.inventory, 'ferramenta-vara-bronze', 1)
          doc.tools.tiers.vara = 1
          addItem(doc.inventory, 'larvas', 8)
          addItem(doc.inventory, 'isca-minhoca', 5)
          const { board } = (request.body ?? {}) as { board?: { u: number; v: number; enteredAtMs: number } }
          // On a board of the marsh itself, in at a low tide of the server's clock, or on the bank before the crossing.
          if (board) doc.brejoEnteredAt = board.enteredAtMs
          doc.location = board
            ? { mapId: MAP_ID.brejo, x: BREJO_PAD + board.u + 0.5, y: BREJO_PAD + board.v + 0.5 }
            : { mapId: MAP_ID.river, x: 9.5, y: 10.5 }
          store.markPlayerDirty(doc.id)
          return reply.status(HTTP_STATUS.noContent).send()
        })
        // Seed the signed-in farmer at the real village gate before opening the game.
        scope.post('/api/e2e/village', async (request, reply) => {
          const doc = store.getPlayer(request.userId)
          if (doc?.location.mapId !== MAP_ID.farm || doc.progress.seenAt !== undefined)
            return reply.status(HTTP_STATUS.conflict).send()
          const { x, y } = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
          doc.location = { mapId: MAP_ID.village, x, y }
          store.markPlayerDirty(request.userId)
          return reply.status(HTTP_STATUS.noContent).send()
        })
        // Skip the trip home after placing a repair order. The farm's joining tick still settles the real job.
        scope.post('/api/e2e/return-from-carpentry', async (request, reply) => {
          const doc = store.getPlayer(request.userId)
          if (doc?.location.mapId !== MAP_ID.village || typeof doc.builds[0]?.what !== 'object')
            return reply.status(HTTP_STATUS.conflict).send()
          doc.location = { ...spawn }
          store.markPlayerDirty(request.userId)
          return reply.status(HTTP_STATUS.noContent).send()
        })
      })
    },
  )
  const stop = async () => {
    await server.close()
    await close()
    process.exit(0)
  }
  process.once('SIGTERM', () => void stop())
  process.once('SIGINT', () => void stop())
}

main().catch((error: unknown) => {
  console.error('[e2e-server] failed to start', error)
  process.exit(1)
})
