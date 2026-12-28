/** The decoration fence (Lucas 2026-12-28): sold by Tio Cedinho, laid in lines on the edges between two cells. */

/** What the Bolsa holds of the fence: a run, one tile long, and the gate for the opening left between them. */
export const FENCE_ITEM = { run: 'cerca-de-madeira', gate: 'portao-de-cerca' } as const
export type FenceItemId = (typeof FENCE_ITEM)[keyof typeof FENCE_ITEM]

/** The most runs one command lays or stores: longer than any line of a farm. */
export const FENCE_BATCH_MAX = 64
/** The most runs one farm holds: every one is a picture on the screen and travels to every visitor. */
export const FENCE_FARM_MAX = 400
