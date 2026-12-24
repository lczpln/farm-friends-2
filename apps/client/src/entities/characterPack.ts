import { CHARACTER_KEY_PREFIX } from '../constants/character'
import { characterKey } from './characterLook'

/** One file entry of a Phaser asset pack (the fields the game reads). */
export interface PackFile {
  type: string
  key: string
  textureURL?: string
  atlasURL?: string
  /** A lit atlas's normal map (pecas_luz). */
  normalMap?: string
  url?: string
  painted?: PaintedSheet
}

/** What one painted sheet holds: an item of a character (or its bare body) drawn once, with a palette for every look. */
export interface PaintedSheet {
  character: string
  item: string
  /** Skin tones and colours by name; null is the character's own skin, the item's own colour. */
  skins: readonly (string | null)[]
  variants: readonly (string | null)[]
}
/** A Phaser asset pack: sections of files (atelier writes `atelier` and `meta`). */
export type AssetPack = Record<string, { files?: PackFile[] } & Record<string, unknown>>

/** Where a character sheet is (relative to the atelier path). */
export interface SheetUrls {
  textureURL: string
  atlasURL: string
  /** Which of a painted sheet's palettes colours this look (./characterPalette). Absent for an ordinary Aseprite sheet. */
  palette?: number
}

const SHEET_TYPE = 'aseprite'
const isCharacterSheet = (file: PackFile) => file.type === SHEET_TYPE && file.key.startsWith(CHARACTER_KEY_PREFIX)

/** The sheets a pack entry gives, by key: a painted one has one for each colour on each skin, from the same files. */
function sheetsOf(file: PackFile, urls: SheetUrls): [key: string, urls: SheetUrls][] {
  if (!file.painted) return [[file.key, urls]]
  const { character: body, item, skins, variants } = file.painted
  return skins.flatMap((skin, s) =>
    variants.map((variant, v): [string, SheetUrls] => [
      characterKey({ body, tone: skin ?? undefined }, item, variant ?? undefined),
      { ...urls, palette: s * variants.length + v },
    ]),
  )
}

/**
 * Splits atelier's pack: every character sheet (one per body and worn item: over a hundred, each a few MB of video
 * memory with the work cycles) is left out of the eager boot pack and kept by key, so only the sheets a look wears are
 * loaded on demand (CharacterSheets.acquire). Everything else, the layer tables included, loads as before.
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
      const { textureURL, atlasURL } = file
      if (isCharacterSheet(file) && textureURL && atlasURL) {
        for (const [key, urls] of sheetsOf(file, { textureURL, atlasURL })) sheets.set(key, urls)
      } else files.push(file)
    }
    out[name] = { ...section, files }
  }
  return { pack: out, sheets }
}
