// Renders chosen frames of a character of the art project, side by side on a transparent strip, for the bench.
// usage: node tools/char-frames.mjs <mlab.mjs> <project dir> <character> <out.png> [--zoom 2] [--frames idle-down:0,walk-down-right:2]
//        [--wear botas,calca,camisa] (dress it in items of art/wear/, as the game lays them)
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const DEFAULT_FRAMES = 'idle-down:0,idle-down-right:0,idle-up-left:0,walk-down-right:1,walk-down-right:3'
const GAP_ART_PX = 3
const args = process.argv.slice(2),
  flag = (k, d) => {
    const i = args.indexOf(k)
    return i >= 0 ? args[i + 1] : d
  }
const [mlab, dir, id, out] = args,
  zoom = +flag('--zoom', 2)
const atelier = (f) => import(pathToFileURL(join(dirname(mlab), f)).href)
const { loadProject, envOf, toPng, upscale } = await atelier('node/project.mjs'),
  { renderCharacter } = await atelier('engine/character.mjs'),
  { pixelScale } = await atelier('engine/render.mjs')
const wear = flag('--wear', null)
const P = loadProject(dir),
  c = P.characters.get(id)
if (!c) throw new Error(`no character '${id}'`)
const r = renderCharacter(wear ? { ...c, wear: wear.split(',') } : c, envOf(P)),
  [fw, fh] = r.frame,
  scale = pixelScale(P.settings)
const want = flag('--frames', DEFAULT_FRAMES)
  .split(',')
  .map((s) => {
    const [tag, f] = s.split(':')
    return { tag, f: +f }
  })
const W = want.length * (fw + GAP_ART_PX),
  data = new Uint8ClampedArray(W * fh * 4)
want.forEach(({ tag, f }, k) => {
  const t = r.tags.find((q) => q.name === tag)
  if (!t) throw new Error(`no tag '${tag}'`)
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const s = ((t.y + y) * r.w + t.x + f * fw + x) * 4,
        d = (y * W + k * (fw + GAP_ART_PX) + x) * 4
      if (r.data[s + 3]) data.set(r.data.subarray(s, s + 4), d)
      else if (r.shadow[s + 3]) data.set(r.shadow.subarray(s, s + 4), d)
    }
})
writeFileSync(out, toPng(upscale({ w: W, h: fh, data }, scale * zoom)))
