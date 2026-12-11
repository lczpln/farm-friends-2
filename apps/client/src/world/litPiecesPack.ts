import { PIECES_ATLAS_KEY, PIECES_LIT_PACK_KEY } from '../constants/assets'
import type { AssetPack } from '../entities/characterPack'

/**
 * Loads the pieces atlas lit at runtime in place of the painted one: atelier's `pecas_luz` entry (de-lit colour +
 * normal map, same frames) takes the pieces atlas's key and the painted entry is left out, so nothing downloads the
 * painted picture and every user of PIECES_ATLAS_KEY gets normals. A pack without it is returned as it is.
 */
export function useLitPieces(pack: AssetPack): AssetPack {
  const hasLit = Object.values(pack).some((section) => section.files?.some((file) => file.key === PIECES_LIT_PACK_KEY))
  if (!hasLit) return pack
  const out: AssetPack = {}
  for (const [name, section] of Object.entries(pack)) {
    if (!Array.isArray(section.files)) {
      out[name] = section
      continue
    }
    const files = section.files
      .filter((file) => file.key !== PIECES_ATLAS_KEY)
      .map((file) => (file.key === PIECES_LIT_PACK_KEY ? { ...file, key: PIECES_ATLAS_KEY } : file))
    out[name] = { ...section, files }
  }
  return out
}
