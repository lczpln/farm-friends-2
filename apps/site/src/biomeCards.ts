/** The four biome cards: picture, name in the game's label font, + and − lines; a tap shows Tio Cedinho's line. */
import { BIOMES, BIOME_TEXT, type Biome } from '@ff2/shared'
import { BIOME_CARD_FIELD, SELECTOR, SPEECH_LETTER_MS, artFile, biomeArtId } from './constants'
import { drawText } from './bitmapText'

function field(card: ParentNode, name: string): HTMLElement {
  const element = card.querySelector<HTMLElement>(`[data-campo="${name}"]`)
  if (!element) throw new Error(`biome card has no field ${name}`)
  return element
}

const typing = new WeakMap<HTMLElement, number>()

function toggleSpeech(card: HTMLElement, line: string): void {
  const open = card.classList.toggle('aberto')
  card.setAttribute('aria-expanded', String(open))
  const target = field(card, BIOME_CARD_FIELD.speechText)
  window.clearInterval(typing.get(card))
  if (!open) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    target.textContent = line
    return
  }
  let letters = 0
  target.textContent = ''
  typing.set(
    card,
    window.setInterval(() => {
      target.textContent = line.slice(0, ++letters)
      if (letters >= line.length) window.clearInterval(typing.get(card))
    }, SPEECH_LETTER_MS),
  )
}

async function biomeCard(template: HTMLTemplateElement, biome: Biome): Promise<DocumentFragment> {
  const fragment = template.content.cloneNode(true) as DocumentFragment
  const text = BIOME_TEXT[biome]
  const card = fragment.firstElementChild as HTMLElement
  const picture = field(fragment, BIOME_CARD_FIELD.picture) as HTMLImageElement
  picture.src = artFile(biomeArtId(biome))
  picture.alt = `Sítio na ${text.name}`
  const name = field(fragment, BIOME_CARD_FIELD.name)
  name.setAttribute('aria-label', text.name)
  name.append(await drawText('label', text.name))
  field(fragment, BIOME_CARD_FIELD.advantage).textContent = text.advantage
  field(fragment, BIOME_CARD_FIELD.drawback).textContent = text.drawback
  const open = (): void => toggleSpeech(card, text.uncle)
  card.addEventListener('click', open)
  card.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    open()
  })
  return fragment
}

export async function fillBiomes(): Promise<void> {
  const list = document.querySelector(SELECTOR.biomeList)
  const template = document.querySelector<HTMLTemplateElement>(SELECTOR.biomeTemplate)
  if (!list || !template) return
  list.replaceChildren(...(await Promise.all(BIOMES.map((biome) => biomeCard(template, biome)))))
}
