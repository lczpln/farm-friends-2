import { ASSET_VERSION_PARAM } from '../constants/assetVersions'

/**
 * The url with the file's content version in its query (`assets/x.png?v=1a2b3c4d5e6f`), so a new export of a file
 * never comes out of a cache that still holds the old one. Urls the build has no version for are left as they are.
 */
export function versionedUrl(url: string, versions: Readonly<Record<string, string>>): string {
  // The pack and lazy loaders refer to source PNGs. Resolve them against the same
  // manifest as the offline cache, which lists WebP files in the deploy build.
  const source = url.replace(/^\.\//, '')
  const path = versions[source] === undefined ? source.replace(/\.png$/, '.webp') : source
  const version = versions[path]
  if (version === undefined) return url
  const prefix = url.startsWith('./') ? './' : ''
  return `${prefix}${path}?${ASSET_VERSION_PARAM}=${version}`
}
