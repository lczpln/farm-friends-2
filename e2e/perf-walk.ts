/**
 * Scripted perf walk: walks a fixed route around the farm in headless Chromium and prints frame time, fps,
 * draw calls and JS heap, for a desktop and a phone profile, alone on the farm and with visitors walking it too
 * (bots with no screen, apps/server testing/visitorBots). Run it before and after every optimization.
 * usage: pnpm perf   (builds a dev-login client, starts the PGlite game server and a preview, walks, prints a table,
 *                    writes perf/results/*.json). The game is online only, so the walk plays on the server too.
 *
 * Headless Chromium in CI renders WebGL in software (SwiftShader): absolute fps there is far below a real phone's.
 * Compare runs on the same machine; judge real devices by hand with ?perf and window.__ff2.perfStats().
 */
import { devices, chromium, type BrowserContextOptions } from '@playwright/test'
import { defaultStarterLook } from '@ff2/shared'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PerfStats } from '../apps/client/src/debug/PerfProbe'
import { startVisitorBots } from '../apps/server/src/testing/visitorBots'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RESULTS_DIR = join(ROOT, 'perf/results')
const PORT = 4174
const GAME_SERVER_PORT = 2620
const ORIGIN = `http://localhost:${PORT}`
/** Night (22h Brasília) is the light's worst case: the light map is redrawn every frame with the lanterns. */
/** `pnpm perf -- --tempo=tempestade` walks under a debug sky (#304: heavy rain, splashes, lightning), drawn only. */
const SKY = process.argv.find((arg) => arg.startsWith('--tempo='))?.slice('--tempo='.length)
const DECORATIONS = process.argv.includes('--decoracoes') ? '&decoracoes=30' : ''
/** Profile twelve active animals at noon with --galinheiro or --celeiro. */
const BARN = process.argv.includes('--celeiro')
const LIVESTOCK = BARN || process.argv.includes('--galinheiro')
const URL = LIVESTOCK ? ORIGIN + '/?perf&hora=12' : `${ORIGIN}/?perf&hora=22${DECORATIONS}${SKY ? `&tempo=${SKY}` : ''}`
const SERVER_START_TIMEOUT_MS = 30_000
const WALK_TIMEOUT_MS = 30_000
const LAPS = 2
/** Visitors walking the farm in the second run of each profile (M3: visits are dev only; a farm's busy afternoon). */
const VISITORS = 4
const RUNS = LIVESTOCK ? [0] : [0, VISITORS]
const PROFILE_PATH = '/api/profile'

/**
 * Ground waypoints (tiles) on the basic farm: behind the house, past the well, round the fenced field, in through
 * its opening, down the path to the entrance and back.
 */
const ROUTE: readonly (readonly [number, number])[] = BARN
  ? [
      [2.5, 2.5],
      [9.5, 2.5],
      [9.5, 6.5],
      [5.5, 7.5],
    ]
  : LIVESTOCK
    ? [
        [1.5, 1.5],
        [8.5, 1.5],
        [8.5, 5.5],
        [4.5, 6.5],
      ]
    : [
        [11, 7],
        [12.5, 16.5],
        [21, 12],
        [27, 16],
        [26, 26],
        [20, 21],
        [11.5, 30],
        [12.5, 16.5],
      ]

const PROFILES: Record<string, BrowserContextOptions> = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { ...devices['Pixel 7']!, deviceScaleFactor: 1 },
}

async function waitFor(url: string, what: string): Promise<void> {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      await fetch(url)
      return
    } catch {
      await new Promise((done) => setTimeout(done, 250))
    }
  }
  throw new Error(`${what} did not start`)
}

/** The game server on PGlite (dev login on) and a preview of the dev-login build (dist-online) in front of it. */
async function startServers(): Promise<() => void> {
  const gameServer = spawn('pnpm', ['e2e:server'], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: true,
    env: {
      ...process.env,
      FF2_PLAYWRIGHT: LIVESTOCK ? '1' : undefined,
      PORT: String(GAME_SERVER_PORT),
      CLIENT_ORIGIN: ORIGIN,
      BETTER_AUTH_URL: ORIGIN,
    },
  })
  const preview = spawn(
    'pnpm',
    [
      '--filter',
      '@ff2/client',
      'exec',
      'vite',
      'preview',
      '--outDir',
      'dist-online',
      '--port',
      String(PORT),
      '--strictPort',
    ],
    { cwd: ROOT, stdio: 'ignore', detached: true, env: { ...process.env, GAME_SERVER_PORT: String(GAME_SERVER_PORT) } },
  )
  // pnpm starts the real servers as its children: stop each whole process group.
  const stop = () => {
    for (const child of [preview, gameServer]) if (child.pid) process.kill(-child.pid)
  }
  try {
    await waitFor(`http://localhost:${GAME_SERVER_PORT}/`, 'game server')
    await waitFor(URL, 'preview server')
  } catch (error) {
    stop()
    throw error
  }
  return stop
}

async function walkProfile(name: string, options: BrowserContextOptions, visitors: number): Promise<PerfStats> {
  const browser = await chromium.launch()
  let bots: { stop: () => Promise<void> } | undefined
  try {
    const page = await (await browser.newContext({ ...options, baseURL: ORIGIN })).newPage()
    if (LIVESTOCK) {
      const player = 'Teste' + name
      await page.request.post('/api/auth/dev/sign-in', { data: { name: player } })
      await page.request.put('/api/profile/character', { data: { name: player, look: defaultStarterLook('mulher') } })
      await page.request.post('/api/e2e/farm', { data: { name: 'Sitio ' + player, biome: 'campo' } })
      const seed = await page.request.post('/api/e2e/coop', { data: { size: 12, inside: true, barn: BARN } })
      if (!seed.ok()) throw Error('Could not seed livestock')
    }
    await page.goto(URL)
    await page.waitForFunction(() => window.__ff2?.ready === true)
    if (LIVESTOCK)
      await page.waitForFunction(
        (barn) =>
          barn
            ? window.__ff2?.area === 'celeiro' && window.__ff2.player().fedStalls.length === 12
            : window.__ff2?.area === 'galinheiro' && window.__ff2.player().fedSlots.length === 12,
        BARN,
      )
    if (visitors > 0) {
      // ?perf signed a new dev player in with a farm of their own; the visitors come to it by its name.
      const farmName = await page.evaluate(
        async (path) => ((await (await fetch(path)).json()) as { farm: { name: string } }).farm.name,
        PROFILE_PATH,
      )
      bots = await startVisitorBots({
        url: `http://localhost:${GAME_SERVER_PORT}`,
        origin: ORIGIN,
        farmName,
        count: visitors,
        route: ROUTE,
      })
      await page.waitForFunction((count) => window.__ff2!.otherFarmers() === count, visitors)
    }
    // The farm as a new player gets it: no cheats fill the field (Lucas, 2026-12-07).
    await page.evaluate(() => window.__ff2!.perfReset())
    for (let lap = 0; lap < LAPS; lap++) {
      for (const [u, v] of ROUTE) {
        const started = await page.evaluate(([tu, tv]) => window.__ff2!.walkTo(tu!, tv!), [u, v])
        if (!started) throw new Error(`${name}: no path to ${u}, ${v}`)
        await page.waitForFunction(() => !window.__ff2!.isWalking(), null, { timeout: WALK_TIMEOUT_MS })
      }
    }
    const stats = await page.evaluate(() => window.__ff2!.perfStats())
    if (!stats) throw new Error(`${name}: perf probe is off (expected ?perf)`)
    return stats
  } finally {
    await bots?.stop()
    await browser.close()
  }
}

const stopServer = await startServers()
try {
  mkdirSync(RESULTS_DIR, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  console.log('| profile | visitors | frames | avg fps | avg ms | p95 ms | max ms | draw calls avg/max | heap MB |')
  console.log('|---|---|---|---|---|---|---|---|---|')
  for (const [name, options] of Object.entries(PROFILES)) {
    for (const visitors of RUNS) {
      const stats = await walkProfile(name, options, visitors)
      const file = `${stamp}-${BARN ? 'barn-12-' : LIVESTOCK ? 'coop-12-' : ''}${name}${visitors > 0 ? `-${visitors}-visitors` : ''}.json`
      writeFileSync(join(RESULTS_DIR, file), `${JSON.stringify(stats, null, 2)}\n`)
      const heap = stats.heapUsedMb === null ? 'n/a' : stats.heapUsedMb.toFixed(1)
      console.log(
        `| ${name} | ${visitors} | ${stats.frames} | ${stats.averageFps.toFixed(1)} | ` +
          `${stats.averageFrameMs.toFixed(2)} | ${stats.p95FrameMs.toFixed(2)} | ${stats.maxFrameMs.toFixed(2)} | ` +
          `${stats.averageDrawCalls.toFixed(1)} / ${stats.maxDrawCalls} | ${heap} |`,
      )
    }
  }
} finally {
  stopServer()
}
