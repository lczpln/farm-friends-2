/**
 * Writes crop pieces (art/pieces/<id>.json) from the stage drawings of the crop modules.
 * Usage: pnpm exec tsx tools/item-art/build.ts fases
 */
import { isMain, scriptArgs } from '../lib/cli'
import { type CropPiece, writePiece } from './crop-piece'

const MODULES: Readonly<Record<string, () => Promise<{ CROPS: readonly CropPiece[] }>>> = {
  fases: () => import('./fases'),
}

if (isMain(import.meta.url)) {
  for (const name of scriptArgs()) {
    const load = MODULES[name]
    if (!load) throw new Error(`unknown crop module ${name} (${Object.keys(MODULES).join(', ')})`)
    for (const crop of (await load()).CROPS) console.log('wrote', writePiece(...crop))
  }
}
