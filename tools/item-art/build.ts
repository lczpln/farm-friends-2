/**
 * Writes crop pieces (art/pieces/<id>.json) from the stage drawings of the crop modules.
 * Usage: pnpm tsx tools/item-art/build.ts lote1 lote2 lote3 lote4
 */
import { isMain, scriptArgs } from '../lib/cli'
import { type CropPiece, writePiece } from './crop-piece'

const MODULES: Readonly<Record<string, () => Promise<{ CROPS: readonly CropPiece[] }>>> = {
  lote1: () => import('./lote1'),
  lote2: () => import('./lote2'),
  lote3: () => import('./lote3'),
  lote4: () => import('./lote4'),
}

if (isMain(import.meta.url)) {
  for (const name of scriptArgs()) {
    const load = MODULES[name]
    if (!load) throw new Error(`unknown crop module ${name} (${Object.keys(MODULES).join(', ')})`)
    for (const crop of (await load()).CROPS) console.log('wrote', writePiece(...crop))
  }
}
