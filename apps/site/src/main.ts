/** The landing page is also served outside the game, so keep real links in the HTML. */
import { GAME_URL, SELECTOR, TITLE_SCALE } from './constants'
import { drawText } from './bitmapText'
import { fillBiomes } from './biomeCards'
import { placeIcons } from './icons'
import { startHen } from './hen'
import { bindComparison } from './comparison'

async function paintHeading(element: HTMLElement): Promise<void> {
  const text = element.textContent?.trim()
  if (!text) return
  const scale = Number(element.dataset.size ?? (element.matches('h2') ? TITLE_SCALE : 1))
  const canvas = await drawText(element.hasAttribute('data-ink') ? 'label' : 'hud', text, scale, true)
  element.setAttribute('aria-label', text)
  element.replaceChildren(canvas)
}

for (const link of document.querySelectorAll<HTMLAnchorElement>(SELECTOR.playLink)) link.href = GAME_URL
for (const element of document.querySelectorAll<HTMLElement>(SELECTOR.bitmap)) void paintHeading(element)
fillBiomes()
void placeIcons()
bindComparison(document.querySelector<HTMLElement>(SELECTOR.compare)!)
void startHen(document.querySelector<HTMLButtonElement>(SELECTOR.hen)!)
