import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ArtCacheShrinkError, StaleArtCacheError, publishArtCache, restoreArtCache } from './artCache'

const run = (cwd: string, ...args: string[]): void => void execFileSync('git', args, { cwd, stdio: 'ignore' })

/** A checkout with a local bare `origin` and a cache folder holding one entry and one blob. */
function checkout(remote: string, name: string): { root: string; cache: string } {
  const root = join(tmpdir(), name)
  run(tmpdir(), 'clone', '-c', 'user.email=t@example.com', '-c', 'user.name=test', remote, root)
  const cache = join(root, 'cache')
  for (const folder of ['export', 'blobs', 'pieces']) mkdirSync(join(cache, folder), { recursive: true })
  writeFileSync(join(cache, 'export', `${name}.job`), name)
  writeFileSync(join(cache, 'blobs', name), name)
  writeFileSync(join(cache, 'pieces', name), name)
  return { root, cache }
}

describe('art export cache branch', () => {
  // Keep the bare origin, checkouts and temporary archives in one disposable sandbox.
  beforeEach(() => {
    const sandbox = mkdtempSync(join(tmpdir(), 'art-cache-test-'))
    for (const key of ['TMPDIR', 'TMP', 'TEMP']) vi.stubEnv(key, sandbox)
    return () => {
      vi.unstubAllEnvs()
      rmSync(sandbox, { recursive: true, force: true })
    }
  })

  it('carries export and blobs only, and refuses to overwrite another agent', () => {
    const remote = mkdtempSync(join(tmpdir(), 'art-cache-remote-'))
    run(remote, 'init', '--bare')
    const first = checkout(remote, 'one')
    const second = checkout(remote, 'two')

    expect(restoreArtCache(first.root, first.cache)).toBeNull()
    expect(restoreArtCache(second.root, second.cache)).toBeNull()
    publishArtCache(first.root, first.cache, null)

    expect(() => publishArtCache(second.root, second.cache, null)).toThrow(StaleArtCacheError)

    const head = restoreArtCache(second.root, second.cache)
    expect(head).not.toBeNull()
    expect(existsSync(join(second.cache, 'export', 'one.job'))).toBe(true)
    expect(existsSync(join(second.cache, 'pieces', 'one'))).toBe(false)
    publishArtCache(second.root, second.cache, head)
  })

  it('keeps the restored jobs when a run adds one, and refuses a publish that lost most of them', () => {
    const remote = mkdtempSync(join(tmpdir(), 'art-cache-remote-'))
    run(remote, 'init', '--bare')
    const full = checkout(remote, 'full')
    const jobs = Array.from({ length: 20 }, (_, i) => `job${i}`)
    for (const [i, name] of jobs.entries()) writeFileSync(join(full.cache, 'export', name), String(i))
    publishArtCache(full.root, full.cache, null)

    // A run that touched one new job after a restore publishes the union, not just its own job.
    const next = checkout(remote, 'next')
    const head = restoreArtCache(next.root, next.cache)
    writeFileSync(join(next.cache, 'export', 'new.job'), 'new')
    const published = publishArtCache(next.root, next.cache, head)
    rmSync(next.cache, { recursive: true })
    const latest = restoreArtCache(next.root, next.cache)
    expect(latest).toBe(published)
    expect(readdirSync(join(next.cache, 'export')).sort()).toEqual([...jobs, 'full.job', 'next.job', 'new.job'].sort())
    expect(readdirSync(join(next.cache, 'blobs')).sort()).toEqual(['full', 'next'])

    // A cache that lost most of its jobs (a prune, a partial restore) is refused.
    for (const name of readdirSync(join(next.cache, 'export'))) rmSync(join(next.cache, 'export', name))
    writeFileSync(join(next.cache, 'export', 'only.job'), 'x')
    expect(() => publishArtCache(next.root, next.cache, latest)).toThrow(ArtCacheShrinkError)
  })
})
