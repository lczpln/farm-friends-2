/**
 * asset-atelier from the tools: pieces rendered by its CLI (`mlab piece`) and labels drawn in its pixel face, so the
 * benches read in the game's own letters. The atelier checkout is found from the mlab.mjs path the tool is given.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { RgbaImage } from './image'

/** Where the CLI says a piece's foot is, and how many art px wide it is. */
const PIVOT = /pivot (-?\d+),(-?\d+)/
const ART_SIZE = /(\d+)x(\d+) art pixels/
const LOG_TAIL = 300

export interface Rendered {
  readonly image: RgbaImage
  /** The piece's pivot (its foot) in the picture's px. */
  readonly pivot: readonly [number, number]
}

export class Atelier {
  private readonly tmp = mkdtempSync(join(tmpdir(), 'atelier-'))

  constructor(
    readonly mlab: string,
    readonly project: string,
  ) {}

  /** A piece (or one of its presets) at a zoom; null, with the CLI's output printed, when it fails. */
  piece(id: string, zoom: number, preset?: string): Rendered | null {
    const path = join(this.tmp, `${id}-${preset ?? 'base'}.png`)
    const args = [this.mlab, 'piece', this.project, id, '--zoom', String(zoom), '--out', path]
    if (preset) args.push('--preset', preset)
    const r = spawnSync('node', args, { encoding: 'utf8' })
    const pivot = PIVOT.exec(r.stdout)
    const size = ART_SIZE.exec(r.stdout)
    if (r.status || !pivot || !size || !existsSync(path)) {
      console.log('fail', id, preset ?? '', r.stdout.slice(-LOG_TAIL), r.stderr.slice(-LOG_TAIL))
      return null
    }
    const image = RgbaImage.read(path)
    const screenPerArt = image.width / Number(size[1])
    return { image, pivot: [Math.round(Number(pivot[1]) * screenPerArt), Math.round(Number(pivot[2]) * screenPerArt)] }
  }

  /** A strip of a character's frames, drawn by tools/char-frames.mjs; `wear` dresses it in items of art/wear/. */
  character(id: string, zoom: number, wear: readonly string[] = []): RgbaImage | null {
    const path = join(this.tmp, `char-${[id, ...wear].join('-')}.png`)
    const script = join(dirname(import.meta.dirname), 'char-frames.mjs')
    const args = [script, this.mlab, this.project, id, path, '--zoom', String(zoom)]
    if (wear.length) args.push('--wear', wear.join(','))
    const r = spawnSync('node', args, { encoding: 'utf8' })
    if (r.status || !existsSync(path)) {
      console.log('fail', id, r.stdout.slice(-LOG_TAIL), r.stderr.slice(-LOG_TAIL))
      return null
    }
    return RgbaImage.read(path)
  }

  /** A text drawer in the project's pixel face, `scale` screen px per dot. */
  async labeller(scale: number, fill: string): Promise<(text: string) => RgbaImage> {
    const load = (file: string) => import(pathToFileURL(join(dirname(this.mlab), file)).href)
    const { loadProject, envOf, upscale } = await load('node/project.mjs')
    const { textSprite } = await load('engine/font.mjs')
    const env = envOf(loadProject(this.project))
    return (text) =>
      RgbaImage.of(
        upscale(textSprite({ text, face: 'pixel', fill, shadow: false, outline: false, light: false }, env), scale),
      )
  }
}
