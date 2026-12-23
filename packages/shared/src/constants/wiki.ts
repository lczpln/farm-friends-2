/**
 * What the wiki page tells the game around it, by postMessage, when the game shows it in its drawer: that it is drawn
 * and may be shown, and that the player asked to leave it from inside the page (Esc, a phone's Back).
 */
export const WIKI_MESSAGE = { ready: 'ff2-wiki-ready', close: 'ff2-wiki-close' } as const
export type WikiMessage = (typeof WIKI_MESSAGE)[keyof typeof WIKI_MESSAGE]
