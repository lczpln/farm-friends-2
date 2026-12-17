import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { StaleArtCacheError, publishArtCache, restoreArtCache } from './artCache'

const run = (cwd: string, ...args: string[]): void => void execFileSync('git', args, { cwd, stdio: 'ignore' })

/** A checkout with a local bare `origin` and a cache folder holding one entry and one blob. */
function checkout(remote: string, name: string): { root: string; cache: string } {
  const root = join(mkdtempSync(join(tmpdir(), 'art-cache-test-')), name)
  run(tmpdir(), 'clone', remote, root)
  run(root, 'config', 'user.email', 't@example.com')
  run(root, 'config', 'user.name', 'test')
  const cache = join(root, 'cache')
  for (const folder of ['export', 'blobs', 'pieces']) mkdirSync(join(cache, folder), { recursive: true })
  writeFileSync(join(cache, 'export', `${name}.job`), name)
  writeFileSync(join(cache, 'blobs', name), name)
  writeFileSync(join(cache, 'pieces', name), name)
  return { root, cache }
}

describe('art export cache branch', () => {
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
})
