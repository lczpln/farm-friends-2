/** The carpenter's catalogue. A global search temporarily looks across all families. */
import { SEARCH_ATTR, SECTION } from '../constants'
import { el, icon } from '../dom'
import { reis } from '../format'
import { carpentryPieces } from '../model/decorations'
import { CROP_STAT, DECORATION_TEXT, SECTION_TEXT, levelLabel } from '../texts'
import { paper, wikiSection } from './section'
import { medal } from './timelineView'

export function decorationsSection(): HTMLElement {
  const text = SECTION_TEXT.decoracao
  const cards = carpentryPieces.map((piece) => {
    const season = piece.season ? DECORATION_TEXT.seasons[piece.season] : undefined
    return el(
      'li',
      { class: 'wk-carta', [SEARCH_ATTR.item]: '', [SEARCH_ATTR.extra]: `${text.title} ${levelLabel(piece.nivel)}` },
      el(
        'div',
        { class: 'wk-alto' },
        icon(piece.id, 'g'),
        el('b', {}, piece.name),
        medal(piece.nivel, CROP_STAT.level),
      ),
      el(
        'div',
        { class: 'wk-ficha' },
        el('span', {}, season ? `${piece.family} · ${season}` : piece.family),
        reis(piece.reis),
      ),
    )
  })
  const families = new Set(carpentryPieces.map((piece) => piece.family))
  const buttons = [undefined, ...families].map((family) => {
    const button = el(
      'button',
      { class: 'wk-botao', type: 'button', 'aria-pressed': String(!family) },
      family ?? DECORATION_TEXT.all,
    )
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      cards.forEach((card, index) =>
        card.classList.toggle('fora-da-familia', !!family && family !== carpentryPieces[index]!.family),
      )
    })
    return button
  })
  return wikiSection(
    SECTION.decorations,
    text.title,
    text.icon,
    paper(
      el('p', {}, text.intro),
      el('div', { class: 'wk-filtros', role: 'group', 'aria-label': DECORATION_TEXT.group }, ...buttons),
      el('ul', { class: 'wk-enfeites' }, ...cards),
    ),
  )
}
