/** The carpenter's catalogue. A global search temporarily looks across all families. */
import {
  CHAMPIONSHIP_TROPHY,
  DECORATION_SALE,
  decorationById,
  decorationSellPrice,
  FENCE_FARM_MAX,
  FENCE_ITEM,
  RARE_ID,
  seasonById,
  SEASONS,
} from '@ff2/shared'
import { spanWords } from '../calendarWords'
import { SEARCH_ATTR, SECTION } from '../constants'
import { el, icon } from '../dom'
import { capitalized, listed, number, percent, reis } from '../format'
import { CHAMPIONSHIP_GUIDE, DECORATE, RARES } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { carpentryPieces, decorationIcon, fairPieces, fitsIndoors, gatePieces, touchPieces } from '../model/decorations'
import { mostOfEach, rareRows } from '../model/rares'
import { CROP_STAT, DECORATION_TEXT, SECTION_TEXT, levelLabel } from '../texts'
import { named } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'
import { medal } from './timelineView'

export function decorationsSection(): HTMLElement {
  const text = SECTION_TEXT.decoracao
  const lantern = decorationById(RARE_ID.lantern)
  const cards = carpentryPieces.map((piece) => {
    const season = piece.season ? seasonById(piece.season).name : undefined
    return el(
      'li',
      {
        class: 'wk-carta',
        id: itemId(piece.id),
        [SEARCH_ATTR.item]: '',
        [SEARCH_ATTR.extra]: `${text.title} ${levelLabel(piece.nivel)}`,
      },
      el(
        'div',
        { class: 'wk-alto' },
        icon(decorationIcon(piece.id), 'g'),
        el('b', {}, capitalized(piece.name)),
        medal(piece.nivel, CROP_STAT.level),
      ),
      el(
        'div',
        { class: 'wk-ficha' },
        el(
          'span',
          {},
          [DECORATION_TEXT.family[piece.family], season, fitsIndoors(piece.id) ? DECORATE.indoorsTag : undefined]
            .filter(Boolean)
            .join(' · '),
        ),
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
      heading3(DECORATE.title, 'mover'),
      bullets([
        DECORATE.place,
        DECORATE.beside,
        DECORATE.move,
        DECORATE.sell(percent(DECORATION_SALE.shareOfPrice)),
        DECORATE.path,
        DECORATE.indoors,
        DECORATE.touch(listed(touchPieces.map((piece) => piece.name))),
      ]),
      heading3(DECORATE.fenceTitle, decorationIcon(FENCE_ITEM.run)),
      bullets([
        DECORATE.fenceLay,
        DECORATE.fenceJoin,
        DECORATE.fenceGate,
        DECORATE.fenceStore,
        DECORATE.fenceMost(FENCE_FARM_MAX),
      ]),
      heading3(DECORATE.seasonTitle, 'arvore-de-natal'),
      bullets([...SEASONS.map((season) => DECORATE.season(season.name, spanWords(season))), DECORATE.seasonKeep]),
      heading3(DECORATE.gateTitle, 'porteira-natal'),
      bullets([
        DECORATE.gate(listed(gatePieces.map((piece) => piece.name))),
        DECORATE.gateChange,
        DECORATE.gateTrail,
        DECORATE.gateConfetti(decorationById('porteira-carnaval').name),
      ]),
    ),
    paper(
      heading3(RARES.title, RARE_ID.chime, ANCHOR.rares),
      note(RARES.intro(mostOfEach)),
      table(
        RARES.head,
        rareRows().map(({ id, name, how }) => [named(id, capitalized(name)), how]),
        { stack: true, about: rareRows().map(({ id }) => id), rowSearch: RARES.search },
      ),
      note(RARES.keep(reis(DECORATION_SALE.notBought), lantern.name, reis(decorationSellPrice(lantern)))),
      heading3(CHAMPIONSHIP_GUIDE.trophyTitle, CHAMPIONSHIP_TROPHY, CHAMPIONSHIP_TROPHY),
      bullets([seeAlso(CHAMPIONSHIP_GUIDE.trophyLink, itemId(ANCHOR.championship), CHAMPIONSHIP_GUIDE.title)]),
    ),
    paper(
      heading3(DECORATE.fairTitle, 'galo-de-barro'),
      note(DECORATE.fair(fairPieces.length)),
      table(
        DECORATE.fairHead,
        fairPieces.map((piece) => [named(piece.id, capitalized(piece.name)), number(piece.nivel), reis(piece.reis)]),
        { about: fairPieces.map((piece) => piece.id) },
      ),
    ),
    paper(
      heading3(DECORATE.catalogue, text.icon),
      el('div', { class: 'wk-filtros', role: 'group', 'aria-label': DECORATION_TEXT.group }, ...buttons),
      el('ul', { class: 'wk-enfeites' }, ...cards),
    ),
  )
}
