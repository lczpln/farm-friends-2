/**
 * Writes the fruit trees of the world (art/pieces/<tree>.json), drawn in arvores-frutas.ts.
 * Usage: pnpm tsx tools/item-art/arvores.ts
 */
import { isMain } from '../lib/cli'
import { build } from './arvores-frutas'

if (isMain(import.meta.url)) build()
