import { collectAssetVersions } from '../../client/vite/assetVersions'
import type { Plugin } from 'vite'
import { versionedArt } from '../src/versionedArt'

/** Where the exported pictures are served, and any address of one written in a page or a stylesheet. */
const ART_URL = '/arte/'
const ART_ADDRESS = /\/arte\/[\w./-]+\.(?:png|json)/g

/**
 * Puts the content version in the address of every exported picture the built site asks for: the ones in its pages, in
 * its stylesheets and, through `__ART_VERSIONS__`, the ones its code loads (src/constants.ts). The dev server always
 * reads the files afresh and needs none.
 */
export function artVersions(artDir: string): Plugin {
  let versions: Record<string, string> = {}
  const versioned = (text: string): string =>
    text.replace(ART_ADDRESS, (url) => {
      if (!versions[url]) throw new Error(`${url} is not in ${artDir}`)
      return versionedArt(url, versions)
    })
  return {
    name: 'ff2-art-versions',
    config(_config, { command }) {
      const building = command === 'build'
      if (building) versions = collectAssetVersions([{ dir: artDir, urlPrefix: ART_URL }])
      return {
        define: { __ART_VERSIONS__: JSON.stringify(versions) },
        // A PostCSS plugin and not a transform: it also sees what a stylesheet imports.
        css: building
          ? {
              postcss: {
                plugins: [
                  {
                    postcssPlugin: 'ff2-art-versions',
                    OnceExit(root) {
                      root.walkDecls((declaration) => {
                        declaration.value = versioned(declaration.value)
                      })
                    },
                  },
                ],
              },
            }
          : undefined,
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { server }) => (server ? html : versioned(html)),
    },
  }
}
