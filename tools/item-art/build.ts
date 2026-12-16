/**
 * Writes crop pieces (art/pieces/<id>.json) from the stage drawings of the crop modules, and their small drawn
 * pieces (a planted tree's mound).
 * Usage: pnpm exec tsx tools/item-art/build.ts fases
 */
import { isMain, scriptArgs } from '../lib/cli'
import { type CropPiece, type DrawnPiece, writeDrawnPiece, writePiece } from './crop-piece'

interface Module {
  CROPS: readonly CropPiece[]
  /** small drawn things that grow like crops but are not one (a planted tree's mound) */
  DRAWN?: readonly DrawnPiece[]
}

const MODULES: Readonly<Record<string, () => Promise<Module>>> = {
  fases: () => import('./fases'),
}

if (isMain(import.meta.url)) {
  for (const name of scriptArgs()) {
    const load = MODULES[name]
    if (!load) throw new Error(`unknown crop module ${name} (${Object.keys(MODULES).join(', ')})`)
    const module = await load()
    for (const crop of module.CROPS) console.log('wrote', writePiece(...crop))
    for (const drawn of module.DRAWN ?? []) console.log('wrote', writeDrawnPiece(...drawn))
  }
}
