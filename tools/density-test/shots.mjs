// Renders assets of an art project to PNGs at their size on the screen (art px x the project's pixel scale), so a
// project and its double-density copy (asset-atelier `mlab redensity`) can be laid side by side at the same size.
// usage: node shots.mjs <asset-atelier dir> <project dir> <out dir> <spec,...>
//   spec: piece:<id>[@<preset>] | icon:<id> | icons:<prefix> | char:<id>[/<wear>+<wear>] | tileset:<id> | scene:<id>
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [atelier, proj, outDir, specArg] = process.argv.slice(2)
const lib = (f) => import(join(atelier, f))
const { loadProject, envOf, toPng, upscale, renderSceneOf, renderTilesetOf } = await lib('node/project.mjs')
const { renderPiece, withShadow } = await lib('engine/piece.mjs')
const { renderIcon } = await lib('engine/icon.mjs')
const { renderCharacter } = await lib('engine/character.mjs')
const { pixelScale } = await lib('engine/render.mjs')
const P = loadProject(proj),
  env = envOf(P),
  S = pixelScale(P.settings)
mkdirSync(outDir, { recursive: true })
const save = (name, img) => writeFileSync(join(outDir, name.replace(/[/:@+ ]/g, '_') + '.png'), toPng(upscale(img, S)))
const pieceImg = (id, preset) => {
  const r = renderPiece(P.pieces.get(id), preset ? { preset } : {}, env)
  return withShadow ? withShadow(r) : r
}

for (const spec of specArg.split(',').filter(Boolean)) {
  const [kind, rest] = [spec.slice(0, spec.indexOf(':')), spec.slice(spec.indexOf(':') + 1)]
  try {
    if (kind === 'piece') {
      const [id, preset] = rest.split('@')
      save(spec, pieceImg(id, preset))
    } else if (kind === 'icon') save(spec, renderIcon(P.icons.get(rest), env))
    else if (kind === 'icons')
      for (const id of [...P.icons.keys()].filter((k) => k.startsWith(rest)).sort())
        save('icon:' + id, renderIcon(P.icons.get(id), env))
    else if (kind === 'char') {
      const [id, wear] = rest.split('/'),
        c = P.characters.get(id),
        r = renderCharacter(wear ? { ...c, wear: wear.split('+') } : c, env)
      const [fw, fh] = r.frame,
        t = r.tags?.find((q) => q.name === 'idle-down') ?? { from: 0 },
        f = t.from ?? 0
      const cols = Math.floor(r.w / fw),
        x0 = (f % cols) * fw,
        y0 = Math.floor(f / cols) * fh,
        data = new Uint8ClampedArray(fw * fh * 4)
      for (let y = 0; y < fh; y++)
        for (let x = 0; x < fw; x++) {
          const s = ((y0 + y) * r.w + x0 + x) * 4,
            d = (y * fw + x) * 4
          if (r.data[s + 3]) data.set(r.data.subarray(s, s + 4), d)
          else if (r.shadow?.[s + 3]) data.set(r.shadow.subarray(s, s + 4), d)
        }
      save(spec, { w: fw, h: fh, data })
    } else if (kind === 'tileset') save(spec, renderTilesetOf(P, rest))
    else if (kind === 'scene') save(spec, renderSceneOf(P, rest))
    else throw new Error('unknown kind ' + kind)
  } catch (e) {
    console.error('fail', spec, String(e.message).slice(0, 200))
  }
}
console.log('done', outDir, 'scale', S)
