import { CHARACTER_KEY_PREFIX } from '../constants/character'

/** One file entry of a Phaser asset pack (the fields the game reads). */
export interface PackFile extends Partial<SheetUrls> {
  type: string
  key: string
  /** A lit atlas's normal map (pecas_luz). */
  normalMap?: string
  url?: string
}
/** A Phaser asset pack: sections of files (atelier writes `atelier` and `meta`). */
export type AssetPack = Record<string, { files?: PackFile[] } & Record<string, unknown>>

/** Where a character sheet is (relative to the atelier path). */
export interface SheetUrls {
  textureURL: string
  atlasURL: string
  /** Deploy-only index into the atlas's RGBA palettes. Absent for ordinary Aseprite sheets. */
  palette?: number
}

const SHEET_TYPE = 'aseprite'
const isCharacterSheet = (file: PackFile) => file.type === SHEET_TYPE && file.key.startsWith(CHARACTER_KEY_PREFIX)

/**
 * Splits atelier's pack: every character sheet (one per body, skin and worn item: over a hundred, each a few MB of
 * video memory with the work cycles) is left out of the eager boot pack and kept by key, so only the sheets a look
 * wears are loaded on demand (CharacterSheets.acquire). Everything else, the layer tables included, loads as before.
 */
export function splitCharacterSheets(pack: AssetPack): { pack: AssetPack; sheets: Map<string, SheetUrls> } {
  const sheets = new Map<string, SheetUrls>()
  const out: AssetPack = {}
  for (const [name, section] of Object.entries(pack)) {
    if (!Array.isArray(section.files)) {
      out[name] = section
      continue
    }
    const files: PackFile[] = []
    for (const file of section.files) {
      if (isCharacterSheet(file) && file.textureURL && file.atlasURL) {
        sheets.set(file.key, { textureURL: file.textureURL, atlasURL: file.atlasURL, palette: file.palette })
      } else files.push(file)
    }
    out[name] = { ...section, files }
  }
  return { pack: out, sheets }
}
