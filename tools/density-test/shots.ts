/**
 * Renders assets of an art project to PNGs at their size on the screen (art px x the project's pixel scale), so two
 * projects of different density (asset-atelier `mlab redensity`) can be laid side by side at the same size (pair.ts).
 * Usage: pnpm exec tsx tools/density-test/shots.ts <mlab.mjs> <project dir> <out dir> <spec,...>
 *   spec: piece:<id>[@<preset>] | icon:<id> | icons:<prefix> | char:<id>[/<wear>+<wear>] | tileset:<id> | scene:<id>
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMain, scriptArgs, usage } from '../lib/cli'

/** An atelier sprite: w x h RGBA, a character's frame size and tags, its shadow layer. */
interface Sprite {
  w: number
  h: number
  data: Uint8ClampedArray | Uint8Array
  frame?: [number, number]
  tags?: { name: string; from?: number }[]
  shadow?: Uint8ClampedArray
}
/** The character frame laid in a shot: facing the viewer, standing. */
const CHARACTER_FRAME_TAG = 'idle-down'
const CHANNELS = 4
const FILE_UNSAFE = /[/:@+ ]/g
const ERROR_TAIL = 200

/** The frame of a character strip that faces the viewer, its ground shadow under it. */
function standingFrame(r: Sprite): Sprite {
  const [fw, fh] = r.frame!
  const first = r.tags?.find((q) => q.name === CHARACTER_FRAME_TAG)?.from ?? 0
  const cols = Math.floor(r.w / fw)
  const x0 = (first % cols) * fw
  const y0 = Math.floor(first / cols) * fh
  const data = new Uint8ClampedArray(fw * fh * CHANNELS)
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const s = ((y0 + y) * r.w + x0 + x) * CHANNELS
      const d = (y * fw + x) * CHANNELS
      if (r.data[s + 3]) data.set(r.data.subarray(s, s + CHANNELS), d)
      else if (r.shadow?.[s + 3]) data.set(r.shadow.subarray(s, s + CHANNELS), d)
    }
  }
  return { w: fw, h: fh, data }
}

export async function shots(mlab: string, project: string, outDir: string, specs: readonly string[]): Promise<void> {
  const lib = (file: string) => import(pathToFileURL(join(dirname(mlab), file)).href)
  const { loadProject, envOf, toPng, upscale, renderSceneOf, renderTilesetOf } = await lib('node/project.mjs')
  const { renderPiece, withShadow } = await lib('engine/piece.mjs')
  const { renderIcon } = await lib('engine/icon.mjs')
  const { renderCharacter } = await lib('engine/character.mjs')
  const { pixelScale } = await lib('engine/render.mjs')
  const P = loadProject(project)
  const env = envOf(P)
  const scale: number = pixelScale(P.settings)
  mkdirSync(outDir, { recursive: true })
  const save = (name: string, sprite: Sprite) =>
    writeFileSync(join(outDir, `${name.replace(FILE_UNSAFE, '_')}.png`), toPng(upscale(sprite, scale)))
  for (const spec of specs) {
    const cut = spec.indexOf(':')
    const kind = spec.slice(0, cut)
    const rest = spec.slice(cut + 1)
    try {
      if (kind === 'piece') {
        const [id, preset] = rest.split('@')
        const r = renderPiece(P.pieces.get(id), preset ? { preset } : {}, env)
        save(spec, withShadow ? withShadow(r) : r)
      } else if (kind === 'icon') save(spec, renderIcon(P.icons.get(rest), env))
      else if (kind === 'icons') {
        const ids = ([...P.icons.keys()] as string[]).filter((k) => k.startsWith(rest)).sort()
        for (const id of ids) save(`icon:${id}`, renderIcon(P.icons.get(id), env))
      } else if (kind === 'char') {
        const [id, wear] = rest.split('/')
        const c = P.characters.get(id)
        save(spec, standingFrame(renderCharacter(wear ? { ...c, wear: wear.split('+') } : c, env)))
      } else if (kind === 'tileset') save(spec, renderTilesetOf(P, rest))
      else if (kind === 'scene') save(spec, renderSceneOf(P, rest))
      else throw new Error(`unknown kind ${kind}`)
    } catch (e) {
      console.error('fail', spec, String((e as Error).message).slice(0, ERROR_TAIL))
    }
  }
  console.log('done', outDir, 'scale', scale)
}

if (isMain(import.meta.url)) {
  const [mlab, project, outDir, specArg] = scriptArgs()
  if (!mlab || !project || !outDir || !specArg) usage('shots.ts <mlab.mjs> <project dir> <out dir> <spec,...>')
  await shots(mlab, project, outDir, specArg.split(',').filter(Boolean))
}
