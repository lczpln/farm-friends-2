/**
 * Builds every sound in audio/jogo.cx.js with chirp (the game-audio skill) and copies the files the
 * client loads (sfx: Ogg + AAC, music: AAC only) to apps/client/public/assets/audio/, with manifest.json
 * (see tools/audio-manifest.ts).
 * usage: pnpm audio:export [--chirp path/to/chirp/bin/chirp.js]   (or set CHIRP)
 * Needs ffmpeg on PATH. The engine is never vendored here.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUDIO_ASSET_DIR, AUDIO_FORMATS, type AudioKind, buildManifest } from './audio-manifest'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'audio/jogo.cx.js')
const BUILD_DIR = join(ROOT, 'audio/out')
const CLIENT_AUDIO_DIR = join(ROOT, 'apps/client/public/assets', AUDIO_ASSET_DIR)
const KINDS: AudioKind[] = ['sfx', 'music']
const DEFAULT_CHIRP = join(homedir(), '.claude/skills/game-audio/bin/chirp.js')

const flag = process.argv.indexOf('--chirp')
const chirp = resolve(flag >= 0 ? process.argv[flag + 1]! : (process.env.CHIRP ?? DEFAULT_CHIRP))
if (!existsSync(chirp)) throw new Error(`chirp not found at ${chirp}; pass --chirp or set CHIRP`)

console.log(`building ${SOURCE} with ${chirp}`)
rmSync(BUILD_DIR, { recursive: true, force: true })
execFileSync('node', [chirp, 'build', SOURCE, '--out', BUILD_DIR, '--ogg', '--m4a'], { stdio: 'inherit' })

rmSync(CLIENT_AUDIO_DIR, { recursive: true, force: true })
const sounds: { id: string; kind: AudioKind }[] = []
for (const kind of KINDS) {
  const from = join(BUILD_DIR, kind)
  const to = join(CLIENT_AUDIO_DIR, kind)
  mkdirSync(to, { recursive: true })
  for (const file of readdirSync(from).filter((f) => f.endsWith('.wav'))) {
    const id = file.slice(0, -'.wav'.length)
    for (const ext of AUDIO_FORMATS[kind]) copyFileSync(join(from, `${id}.${ext}`), join(to, `${id}.${ext}`))
    sounds.push({ id, kind })
  }
}
writeFileSync(join(CLIENT_AUDIO_DIR, 'manifest.json'), JSON.stringify(buildManifest(sounds), null, 2) + '\n')
console.log(
  `copied ${sounds.length} sounds (sfx: ${AUDIO_FORMATS.sfx.join(' + ')}, music: ${AUDIO_FORMATS.music.join(' + ')}) to ${CLIENT_AUDIO_DIR}`,
)
