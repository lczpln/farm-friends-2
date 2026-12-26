/** Camera follow smoothing (1 = locked to the player). */
export const CAMERA_FOLLOW_LERP = 0.2

/** Going through a door: the screen fades to black, the next map loads, and it fades back in (ms each way). */
export const TRAVEL_FADE_MS = 250

/** A tap on the farmer's pin glides the view back to the farmer over this long (ms, eased in and out). */
export const CAMERA_RECENTRE_MS = 480

/**
 * A tap on the pin of a road that leaves the map stops the view with the road's end this far down it (share of its
 * height): the way out shows, not the black past the map.
 */
export const ROAD_END_DOWN_VIEW = 2 / 3
