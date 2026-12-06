/**
 * Fills in the parts of the landing page that come from data: the biome cards (texts shared with the game), the
 * game link, the pictures' pixel-exact widths and the icons of the game's icon sheet.
 */
import { BIOMES, BIOME_TEXT, type Biome } from '@ff2/shared'
import { BIOME_CARD_FIELD, CSS_VAR, GAME_URL, ICONS_INFO_FILE, SELECTOR, artFile, biomeArtId } from './constants'

interface IconSheetInfo {
  cell: number
  columns: number
  icons: readonly { id: string; x: number; y: number }[]
}

function field(card: ParentNode, name: string): HTMLElement {
  const element = card.querySelector<HTMLElement>(`[data-campo="${name}"]`)
  if (!element) throw new Error(`biome card has no field ${name}`)
  return element
}

function biomeCard(template: HTMLTemplateElement, biome: Biome): DocumentFragment {
  const card = template.content.cloneNode(true) as DocumentFragment
  const text = BIOME_TEXT[biome]
  const picture = field(card, BIOME_CARD_FIELD.picture) as HTMLImageElement
  picture.src = artFile(biomeArtId(biome))
  field(card, BIOME_CARD_FIELD.name).textContent = text.name
  field(card, BIOME_CARD_FIELD.advantage).textContent = text.advantage
  field(card, BIOME_CARD_FIELD.drawback).textContent = text.drawback
  return card
}

function fillBiomes(): void {
  const list = document.querySelector(SELECTOR.biomeList)
  const template = document.querySelector<HTMLTemplateElement>(SELECTOR.biomeTemplate)
  if (!list || !template) return
  list.replaceChildren(...BIOMES.map((biome) => biomeCard(template, biome)))
}

function pointPlayLinks(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(SELECTOR.playLink)) link.href = GAME_URL
}

/** Pictures keep whole screen pixels per art pixel: their width is the art width times --px (style.css). */
function sizePictures(): void {
  for (const picture of document.querySelectorAll<HTMLImageElement>(SELECTOR.artPicture)) {
    const setWidth = (): void => picture.style.setProperty(CSS_VAR.artWidth, String(picture.naturalWidth))
    if (picture.complete && picture.naturalWidth > 0) setWidth()
    else picture.addEventListener('load', setWidth, { once: true })
  }
}

async function placeIcons(): Promise<void> {
  const response = await fetch(ICONS_INFO_FILE)
  if (!response.ok) return
  const sheet = (await response.json()) as IconSheetInfo
  const rows = Math.ceil(sheet.icons.length / sheet.columns)
  document.documentElement.style.setProperty(CSS_VAR.iconSheetWidth, String(sheet.columns * sheet.cell))
  document.documentElement.style.setProperty(CSS_VAR.iconSheetHeight, String(rows * sheet.cell))
  for (const element of document.querySelectorAll<HTMLElement>(SELECTOR.icon)) {
    const icon = sheet.icons.find((candidate) => candidate.id === element.dataset.icone)
    if (!icon) continue
    element.style.setProperty(CSS_VAR.iconX, String(icon.x))
    element.style.setProperty(CSS_VAR.iconY, String(icon.y))
  }
}

fillBiomes()
pointPlayLinks()
sizePictures()
void placeIcons()
