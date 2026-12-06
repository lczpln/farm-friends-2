import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The art project (art/) the item-art tools write into. */
export const ART_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'art')
/** The art JSON files are written with one space per level, as the atelier files are. */
export const JSON_INDENT = 1
