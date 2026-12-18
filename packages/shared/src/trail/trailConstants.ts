/** Suggested neighbours are shown only to players with fewer friends than this (#337: with 3 friends they are gone). */
export const SUGGESTION_FRIENDS_BELOW = 3
/** The server sends at most this many suggested neighbours (#337 edge case 9). */
export const SUGGESTIONS_MAX = 2
/** A suggestion must have played within this long (#337 edge case 4). */
export const SUGGESTION_ACTIVE_WITHIN_MS = 7 * 24 * 60 * 60 * 1000
/** The biome sign shows again for a biome only after this long in another biome's stretch (#337, owner's default). */
export const BIOME_SIGN_REPEAT_AFTER_MS = 5000
