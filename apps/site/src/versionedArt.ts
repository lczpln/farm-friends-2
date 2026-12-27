import { ASSET_VERSION_PARAM } from '../../client/src/constants/assetVersions'

/** The content version of every file under public/arte/, by its address (`/arte/icones.png`). */
export type ArtVersions = Readonly<Record<string, string>>

/**
 * A picture's address with its content version (`/arte/icones.png?v=1a2b3c4d5e6f`). The export keeps each file's name,
 * so without it a cache may join the new table of the icon sheet to the old picture, and every icon turns into another.
 */
export function versionedArt(url: string, versions: ArtVersions): string {
  const version = versions[url]
  return version ? `${url}?${ASSET_VERSION_PARAM}=${version}` : url
}
