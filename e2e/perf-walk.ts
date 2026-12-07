/**
 * Scripted perf walk: walks a fixed route around the farm in headless Chromium and prints frame time, fps,
 * draw calls and JS heap, for a desktop and a phone profile. Run it before and after every optimization.
 * usage: pnpm perf            (builds, serves the build, walks, prints a table, writes perf/results/*.json)
 *
 * Headless Chromium in CI renders WebGL in software (SwiftShader): absolute fps there is far below a real phone's.
 * Compare runs on the same machine; judge real devices by hand with ?perf and window.__ff2.perfStats().
 */
import { devices, chromium, type BrowserContextOptions } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PerfStats } from '../apps/client/src/debug/PerfProbe'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RESULTS_DIR = join(ROOT, 'perf/results')
const PORT = 4174
const URL = `http://localhost:${PORT}/?perf`
const SERVER_START_TIMEOUT_MS = 30_000
const WALK_TIMEOUT_MS = 30_000
const LAPS = 2
/** `pnpm perf -- --empty` walks the farm as handed over, without the planted field. */
const FILL_FIELD = !process.argv.includes('--empty')

/**
 * Ground waypoints (tiles) on the basic farm: behind the house, past the well, round the fenced field, in through
 * its opening, down the path to the entrance and back.
 */
const ROUTE: readonly (readonly [number, number])[] = [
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
  phone: devices['Pixel 7']!,
}

async function startServer(): Promise<() => void> {
  const server = spawn('pnpm', ['preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      if ((await fetch(URL)).ok) return () => server.kill()
    } catch {
      await new Promise((done) => setTimeout(done, 250))
    }
  }
  server.kill()
  throw new Error('preview server did not start')
}

async function walkProfile(name: string, options: BrowserContextOptions): Promise<PerfStats> {
  const browser = await chromium.launch()
  try {
    const page = await (await browser.newContext(options)).newPage()
    await page.goto(URL)
    await page.waitForFunction(() => window.__ff2?.ready === true)
    // Worst case to draw: every plot of the field planted (M2 farm loop).
    if (FILL_FIELD) await page.evaluate(() => window.__ff2!.fillField())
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
    await browser.close()
  }
}

const stopServer = await startServer()
try {
  mkdirSync(RESULTS_DIR, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  console.log('| profile | frames | avg fps | avg ms | p95 ms | max ms | draw calls avg/max | heap MB |')
  console.log('|---|---|---|---|---|---|---|---|')
  for (const [name, options] of Object.entries(PROFILES)) {
    const stats = await walkProfile(name, options)
    writeFileSync(join(RESULTS_DIR, `${stamp}-${name}.json`), `${JSON.stringify(stats, null, 2)}\n`)
    const heap = stats.heapUsedMb === null ? 'n/a' : stats.heapUsedMb.toFixed(1)
    console.log(
      `| ${name} | ${stats.frames} | ${stats.averageFps.toFixed(1)} | ${stats.averageFrameMs.toFixed(2)} | ` +
        `${stats.p95FrameMs.toFixed(2)} | ${stats.maxFrameMs.toFixed(2)} | ` +
        `${stats.averageDrawCalls.toFixed(1)} / ${stats.maxDrawCalls} | ${heap} |`,
    )
  }
} finally {
  stopServer()
}
