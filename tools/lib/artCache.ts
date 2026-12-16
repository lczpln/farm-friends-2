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
const COMMIT_MESSAGE = 'Art export cache (one commit, replaced on every publish)'

function git(root: string, args: string[], env: NodeJS.ProcessEnv = {}): string {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 1 << 30,
  }).trim()
}

function remoteHasBranch(root: string): boolean {
  return git(root, ['ls-remote', '--heads', REMOTE, ART_CACHE_BRANCH]) !== ''
}

/** Fills `<cacheDir>` from the branch (shallow, one commit). Returns false when no cache was published yet. */
export function restoreArtCache(root: string, cacheDir: string): boolean {
  if (!remoteHasBranch(root)) return false
  git(root, ['fetch', '--depth', '1', REMOTE, ART_CACHE_BRANCH])
  mkdirSync(cacheDir, { recursive: true })
  const archive = join(mkdtempSync(join(tmpdir(), 'art-cache-')), 'cache.tar')
  git(root, ['archive', '--format=tar', `--output=${archive}`, 'FETCH_HEAD'])
  execFileSync('tar', ['-xf', archive, '-C', cacheDir])
  rmSync(archive, { force: true })
  return true
}

/**
 * Pushes the carried folders of `<cacheDir>` as a parentless commit over the branch. Built with a throwaway index and
 * work tree, so the checkout's own branch, index and files are never touched.
 */
export function publishArtCache(root: string, cacheDir: string): string {
  const folders = CARRIED_FOLDERS.filter((folder) => existsSync(join(cacheDir, folder)))
  if (folders.length === 0) throw new Error(`nothing to publish: ${cacheDir} has no ${CARRIED_FOLDERS.join(' or ')}`)
  const scratch = mkdtempSync(join(tmpdir(), 'art-cache-index-'))
  try {
    const env = { GIT_INDEX_FILE: join(scratch, 'index'), GIT_WORK_TREE: cacheDir }
    git(root, ['add', '--force', '--all', '--', ...folders], env)
    const tree = git(root, ['write-tree'], env)
    const commit = git(root, ['commit-tree', tree, '-m', COMMIT_MESSAGE])
    git(root, ['push', '--force', REMOTE, `${commit}:refs/heads/${ART_CACHE_BRANCH}`])
    return commit
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
