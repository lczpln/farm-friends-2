import { DEPTH } from '../constants/depth'

/** Depth of a world sprite standing with its foot at world y: lower on screen draws in front (y-sort). */
export function depthOfFoot(footWorldY: number): number {
  return DEPTH.worldSprites + footWorldY
}
