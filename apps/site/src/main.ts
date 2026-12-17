/**
 * The landing page as a game title screen: the scene and hen (titleScene), the biome cards, the how-to icons and the
 * play links, with every picture at a whole scale.
 */
import { GAME_URL, SELECTOR } from './constants'
import { drawText } from './bitmapText'
import { fillBiomes } from './biomeCards'
import { placeIcons } from './icons'
import { sizePictures } from './pixelScale'
import { TitleScene } from './titleScene'

function pointPlayLinks(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(SELECTOR.playLink)) link.href = GAME_URL
}

async function bitmapLabels(): Promise<void> {
  const badge = document.querySelector<HTMLElement>(SELECTOR.badge)
  const chip = badge?.querySelector('img')
  if (badge && chip) badge.append(await drawText('label', 'Versão beta'))
  const learnMore = document.querySelector<HTMLElement>(SELECTOR.learnMore)
  if (learnMore) learnMore.append(await drawText('hud', 'Saiba mais'), await drawText('hud', '↓'))
}

const title = new TitleScene()
const relayout = (): void => {
  sizePictures()
  void title.layout()
}

pointPlayLinks()
relayout()
addEventListener('resize', relayout)
void fillBiomes().then(() => sizePictures())
void placeIcons()
void bitmapLabels()
