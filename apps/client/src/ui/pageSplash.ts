const PAGE_SPLASH_ID = 'splash'
const BEHIND = 'behind'
const GONE = 'gone'

/** How many opening pictures the canvas shows now (one scene may raise its own before the last one's is destroyed). */
let shown = 0

/**
 * The page's own opening picture (index.html) shows alone until the canvas draws the same one, then stays under it:
 * on a tablet lying down the game is a column, and the page's picture fills the sides.
 */
export function sendPageSplashBehind(): void {
  document.getElementById(PAGE_SPLASH_ID)?.classList.add(BEHIND)
}

/** The canvas raised its opening picture: the page's shows with it. */
export function showPageSplash(): void {
  shown += 1
  document.getElementById(PAGE_SPLASH_ID)?.classList.remove(GONE)
}

/** The canvas's opening picture left: the page's fades away unless another scene shows it. */
export function leavePageSplash(): void {
  shown -= 1
  if (shown === 0) document.getElementById(PAGE_SPLASH_ID)?.classList.add(GONE)
}
