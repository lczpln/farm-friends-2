/** The audio export's manifest (apps/client/public/assets/audio/manifest.json, written by pnpm audio:export). */
export interface SoundManifest {
  sounds: Record<string, { kind: string; loop: boolean; bus: string; urls: string[] }>
  /** A family id and its `_n` sounds, picked at random. */
  variants: Record<string, string[]>
}

/** The sound to play for an id: itself, or one of its family's variants at random. */
export function pickSound(manifest: SoundManifest, id: string, random: () => number = Math.random): string | undefined {
  const family = manifest.variants[id]
  if (family && family.length > 0) return family[Math.floor(random() * family.length)]
  return manifest.sounds[id] ? id : undefined
}

/** Every sound file behind a list of ids (families expanded), for the loader. */
export function soundsFor(manifest: SoundManifest, ids: readonly string[]): string[] {
  return [...new Set(ids.flatMap((id) => manifest.variants[id] ?? (manifest.sounds[id] ? [id] : [])))]
}
