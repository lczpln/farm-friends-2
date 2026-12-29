// The post spans -30..+2 about its fixed foot. The crest is opaque from
// -61..-4 on every frame, with at most 5 px of bend. At +18 the whole
// post sits safely behind that band, even at opposite bends on its two sides.
export const POST_COVER_PX = 18

// Let the crest draw in front *before* its first flecks touch the cap.
// This only changes drawing order. The pivot and every source pixel stay put.
export function postSortY(foot: number, wave: number): number {
  const behind = foot - 54
  return wave >= behind ? behind : foot
}
