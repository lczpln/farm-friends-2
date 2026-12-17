/** The build's module with the content version of every file the game loads (vite/assetVersions.ts). */
export const ASSET_VERSIONS_MODULE_ID = 'virtual:asset-versions'
/** The url query parameter that carries a file's content version. */
export const ASSET_VERSION_PARAM = 'v'
/** The scene plugin that versions every file a scene's loader queues (scenes/AssetVersionPlugin). */
export const ASSET_VERSION_PLUGIN_KEY = 'assetVersions'
