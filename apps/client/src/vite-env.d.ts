/// <reference types="vite/client" />

/** Content version of every file the game loads, by its url relative to the game's base (vite/assetVersions.ts). */
declare module 'virtual:asset-versions' {
  export const revision: string
  const versions: Readonly<Record<string, string>>
  export default versions
}
