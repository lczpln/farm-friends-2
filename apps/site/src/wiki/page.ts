/** The wiki's sections in page order, and the index chips that jump to them. */
import { ID, type SectionId } from './constants'
import { coinify, el, icon } from './dom'
import { GUIDE_SECTION } from './guideTexts'
import { linkItems } from './itemLinks'
import { PAGE, SECTION_TEXT } from './texts'
import { animalsSection } from './views/animalsView'
import { buildingsSection } from './views/buildingsView'
import { cookingSection } from './views/cookingView'
import { cropsSection } from './views/cropsView'
import { decorationsSection } from './views/decorationsView'
import { farmsSection } from './views/farmsView'
import { fishingSection } from './views/fishingView'
import { friendsSection } from './views/friendsView'
import { horsesSection } from './views/horsesView'
import { mineSection } from './views/mineView'
import { placesSection } from './views/placesView'
import { repairsSection } from './views/repairsView'
import { qualitySection } from './views/qualityView'
import { startSection } from './views/startView'
import { theftSection } from './views/theftView'
import { timelineSection } from './views/timelineView'
import { toolsSection } from './views/toolsView'
import { bagSection, villageSection } from './views/villageView'
import { weatherSection } from './views/weatherView'
import { wildsSection } from './views/wildsView'
import { xpSection } from './views/xpView'

const TITLES = { ...SECTION_TEXT, ...GUIDE_SECTION }

/** Every section builder, in the order the page shows them. */
const SECTIONS: readonly (() => HTMLElement)[] = [
  startSection,
  timelineSection,
  cropsSection,
  qualitySection,
  xpSection,
  toolsSection,
  farmsSection,
  weatherSection,
  repairsSection,
  cookingSection,
  buildingsSection,
  decorationsSection,
  mineSection,
  wildsSection,
  fishingSection,
  animalsSection,
  villageSection,
  horsesSection,
  friendsSection,
  theftSection,
  placesSection,
  bagSection,
]

export function buildSections(): HTMLElement[] {
  return SECTIONS.map((build) => build())
}

/** One chip per section: its icon and title, linking to it. */
export function indexChips(sections: readonly HTMLElement[]): HTMLElement[] {
  return sections.map((section) => {
    const id = section.id as SectionId
    const text = TITLES[id]
    return el('li', { 'data-para': id }, el('a', { href: `#${id}` }, icon(text.icon), text.title))
  })
}

export function mountPage(): HTMLElement[] {
  const content = document.getElementById(ID.content)!
  const sections = buildSections()
  linkItems(sections)
  content.replaceChildren(...sections)
  coinify(content)
  document.getElementById(ID.index)!.replaceChildren(...indexChips(sections))
  return sections
}

const setText = (id: string, text: string): void => {
  document.getElementById(id)!.textContent = text
}

/** The header, search box and footer words, from texts.ts (the page file only holds the structure). */
export function fillPageTexts(): void {
  setText('titulo-texto', PAGE.title)
  setText('intro', PAGE.intro)
  setText('busca-rotulo', PAGE.searchLabel)
  setText(ID.clear, '×')
  setText('rodape-texto', PAGE.footer)
  setText('rodape-inicio', PAGE.home)
  setText('rodape-jogar', PAGE.play)
  document.getElementById(ID.query)!.setAttribute('placeholder', PAGE.searchPlaceholder)
  document.getElementById(ID.clear)!.setAttribute('aria-label', PAGE.clear)
  document.getElementById('indice-nav')!.setAttribute('aria-label', PAGE.indexLabel)
  document.getElementById('subir')!.setAttribute('aria-label', PAGE.top)
}
