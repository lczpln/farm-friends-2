/**
 * The art export's cache travels on its own orphan branch, never on main (Lucas 2026-12-16): a fresh container
 * restores it before `pnpm art:export` and exports only what changed; `--publish-cache` pushes it back as one forced
 * commit, so the branch stays the size of the cache. Atelier keeps the two folders that carry between checkouts
 * (docs/export.md): `export/` (job entries) and `blobs/` (file bytes, once each by sha1).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const ART_CACHE_BRANCH = 'art-cache'
const REMOTE = 'origin'
/** The only cache folders worth carrying; `pieces`, `glb` and `thumbs` are local speed-ups. */
const CARRIED_FOLDERS = ['export', 'blobs']
/** A publish may lose at most this share of the restored head's jobs; more means a partial cache (it cost ~75 min twice). */
const MAX_SHRINK_SHARE = 0.1
const COMMIT_MESSAGE = 'Art export cache (one commit, replaced on every publish)'

function git(root: string, args: string[], env: NodeJS.ProcessEnv = {}): string {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 1 << 30,
  }).trim()
}

function remoteHeadChanged(root: string, restoredHead: string | null): boolean {
  const line = git(root, ['ls-remote', '--heads', REMOTE, ART_CACHE_BRANCH])
  return (line.split('\t')[0] || null) !== restoredHead
}

function remoteHasBranch(root: string): boolean {
  return git(root, ['ls-remote', '--heads', REMOTE, ART_CACHE_BRANCH]) !== ''
}

/** Another agent published between this export's restore and its publish: the cache must be restored and exported again. */
export class StaleArtCacheError extends Error {
  constructor() {
    super(`${ART_CACHE_BRANCH} changed since it was restored`)
  }
}

/** A publish would have shrunk the cache sharply: refused so a partial export can never wipe it. */
export class ArtCacheShrinkError extends Error {
  constructor(
    readonly before: number,
    readonly after: number,
  ) {
    super(
      `refusing to publish: the cache would drop from ${before} to ${after} jobs (more than ${MAX_SHRINK_SHARE * 100}% fewer). ` +
        `Restore it (no --no-cache-restore) and export again; nothing was pushed`,
    )
  }
}

/** Job entries under `export/` of a commit or tree. */
function countJobs(root: string, ref: string): number {
  const names = git(root, ['ls-tree', '-r', '--name-only', ref, 'export'])
  return names === '' ? 0 : names.split('\n').length
}

/**
 * Fills `<cacheDir>` from the branch (shallow, one commit). Returns the head it restored, to hand to
 * `publishArtCache`, or null when no cache was published yet.
 */
export function restoreArtCache(root: string, cacheDir: string): string | null {
  if (!remoteHasBranch(root)) return null
  git(root, ['fetch', '--depth', '1', REMOTE, ART_CACHE_BRANCH])
  const head = git(root, ['rev-parse', 'FETCH_HEAD'])
  mkdirSync(cacheDir, { recursive: true })
  const archive = join(mkdtempSync(join(tmpdir(), 'art-cache-')), 'cache.tar')
  git(root, ['archive', '--format=tar', `--output=${archive}`, 'FETCH_HEAD'])
  execFileSync('tar', ['-xf', archive, '-C', cacheDir])
  rmSync(archive, { force: true })
  return head
}

/**
 * Pushes the carried folders of `<cacheDir>` as a parentless commit over the branch. The restore only adds files, so
 * what is pushed is the union of the restored cache and this run's jobs; nothing is pruned (a stale job is only a few
 * bytes, a lost one is an hour of drawing). Refuses with `ArtCacheShrinkError` when it holds sharply fewer jobs than
 * `restoredHead`. Built with a throwaway index and work tree, so the checkout's own branch, index and files are never touched. The push is a force that holds only
 * while the branch is still at `restoredHead` (null: still absent), so one agent never overwrites another's cache;
 * otherwise it throws `StaleArtCacheError`.
 */
export function publishArtCache(root: string, cacheDir: string, restoredHead: string | null): string {
  const folders = CARRIED_FOLDERS.filter((folder) => existsSync(join(cacheDir, folder)))
  if (folders.length === 0) throw new Error(`nothing to publish: ${cacheDir} has no ${CARRIED_FOLDERS.join(' or ')}`)
  const scratch = mkdtempSync(join(tmpdir(), 'art-cache-index-'))
  try {
    const env = { GIT_INDEX_FILE: join(scratch, 'index'), GIT_WORK_TREE: cacheDir }
    git(root, ['add', '--force', '--all', '--', ...folders], env)
    const tree = git(root, ['write-tree'], env)
    if (restoredHead) {
      const before = countJobs(root, restoredHead)
      const after = countJobs(root, tree)
      if (after < before * (1 - MAX_SHRINK_SHARE)) throw new ArtCacheShrinkError(before, after)
    }
    const commit = git(root, ['commit-tree', tree, '-m', COMMIT_MESSAGE])
    const lease = `--force-with-lease=refs/heads/${ART_CACHE_BRANCH}:${restoredHead ?? ''}`
    try {
      git(root, ['push', lease, REMOTE, `${commit}:refs/heads/${ART_CACHE_BRANCH}`])
    } catch (error) {
      if (remoteHeadChanged(root, restoredHead)) throw new StaleArtCacheError()
      throw error
    }
    return commit
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
