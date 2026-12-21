import { sceneSoundIds } from '../audio/sceneSounds'
import { soundsFor, type SoundManifest } from '../audio/soundManifest'
import { ATELIER_PATH, PIECES_ATLAS_KEY } from '../constants/assets'
import { AUDIO_PATH } from '../constants/audio'
import type { AssetPack } from '../entities/characterPack'
import { useLitPieces } from '../world/litPiecesPack'
import { versionedUrl } from './versionedUrl'

/**
 * A subset just for the offline download. Keep the complete version table and both manifests
 * intact so a new scene can still load an omitted file on demand through the normal Phaser loader.
 */
export function downloadVersions(
  versions: Readonly<Record<string, string>>,
  pack: AssetPack,
  audio: SoundManifest,
  select: (urls: string[]) => string | undefined,
): Record<string, string> {
  const wanted = { ...versions }
  // Tiled's PNGs and XML tilesets are for editing. The game reads the JSON maps and tilesets.
  for (const path of Object.keys(wanted)) {
    if (/^maps\/tilesets\/atelier\/.*\.(png|tsx)$/.test(path)) delete wanted[path]
  }

  const active = useLitPieces(pack)
  if (active !== pack) {
    const files = Object.values(active).flatMap((section) => section.files ?? [])
    for (const section of Object.values(pack)) {
      for (const file of section.files ?? []) {
        if (file.key !== PIECES_ATLAS_KEY) continue
        // The lit multiatlas has its own frame list. Keep a shared atlas JSON when using a single page.
        for (const url of [file.textureURL, file.atlasURL]) {
          if (
            !url ||
            files.some((other) => [other.textureURL, other.normalMap, other.url, other.atlasURL].includes(url))
          )
            continue
          const path = versionedUrl(ATELIER_PATH + url, versions).split('?')[0]!
          delete wanted[path]
        }
      }
    }
  }

  const selected = new Set<string>()
  for (const key of soundsFor(audio, sceneSoundIds())) {
    const sound = audio.sounds[key]
    const url = sound && select(sound.urls)
    if (url) selected.add(url)
  }
  for (const { urls } of Object.values(audio.sounds)) {
    for (const url of urls) if (!selected.has(url)) delete wanted[AUDIO_PATH + url]
  }
  return wanted
}
