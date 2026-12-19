import { ASSET_VERSION_PARAM } from '../constants/assetVersions'

/**
 * The url with the file's content version in its query (`assets/x.png?v=1a2b3c4d5e6f`), so a new export of a file
 * never comes out of a cache that still holds the old one. Urls the build has no version for are left as they are.
 */
export function versionedUrl(url: string, versions: Readonly<Record<string, string>>): string {
  // Packs and lazy character sheets name the source PNG. Only deploy builds
  // whose manifest actually contains a smaller WebP switch to that URL.
  let path = url.replace(/^\.\//, '')
  if (path.endsWith('.png') && !versions[path]) {
    const webp = path.slice(0, -4) + '.webp'
    if (versions[webp]) {
      url = url.slice(0, -4) + '.webp'
      path = webp
    }
  }
  const version = versions[path]
  if (version === undefined) return url
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}${ASSET_VERSION_PARAM}=${version}`
}
