/** "Estrelas e qualidade": the price multiplier of each quality and how a harvest gets its stars. */
import {
  MAX_QUALITY,
  MIN_CARE_FOR_STARS,
  MIN_CARE_FOR_THREE_STARS,
  QUALITY_NAMES,
  QUALITY_PRICE_MULTIPLIERS,
  SEASON_STAR_CAP,
  STAR_CHANCE_BASE,
  STAR_CHANCE_LEVEL_CAP,
  STAR_CHANCE_PER_LEVEL,
  THREE_STAR_SHARE,
  TWO_STAR_SHARE,
} from '@ff2/shared'
import { SEARCH_ATTR, SECTION } from '../constants'
import { el, icon } from '../dom'
import { multiplier, percent } from '../format'
import { FRIENDS, GUIDE_SECTION } from '../guideTexts'
import { ANCHOR, PRICED_GROUP, itemId } from '../itemLinks'
import { NUMBERS_TITLE, QUALITY, SECTION_TEXT } from '../texts'
import { chip } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'

/** Where to see the price of each thing with every number of stars. */
const PRICED = [
  chip(SECTION_TEXT.culturas.icon, QUALITY.priced.crops, PRICED_GROUP.crops),
  chip(SECTION_TEXT.pesca.icon, QUALITY.priced.fish, PRICED_GROUP.fish),
  chip(GUIDE_SECTION.cozinha.icon, QUALITY.priced.dishes, PRICED_GROUP.dishes),
  chip('fruta-uva', QUALITY.priced.fruits, PRICED_GROUP.fruits),
  chip('queijo', QUALITY.priced.animalProducts, PRICED_GROUP.animalProducts),
]

function starBox(quality: number, value: string): HTMLElement {
  const stars = el('span', { class: 'wk-estrelinhas' })
  for (let star = 0; star < quality; star++) stars.append(icon('estrela'))
  return el(
    'div',
    { class: 'wk-estrela', [SEARCH_ATTR.item]: '' },
    stars,
    el('b', {}, QUALITY_NAMES[quality]),
    el('span', { class: 'wk-x' }, value),
  )
}

const activityCell = (iconId: string, name: string): HTMLElement =>
  el('span', { class: 'wk-nome' }, icon(iconId), el('b', {}, name))

export function qualitySection(): HTMLElement {
  const boxes = QUALITY_NAMES.map((_, quality) => starBox(quality, multiplier(QUALITY_PRICE_MULTIPLIERS[quality] ?? 1)))
  const oneStarShare = 1 - THREE_STAR_SHARE - TWO_STAR_SHARE
  const oddsBoxes = [
    starBox(1, percent(oneStarShare)),
    starBox(MAX_QUALITY - 1, percent(TWO_STAR_SHARE)),
    starBox(MAX_QUALITY, percent(THREE_STAR_SHARE)),
  ]
  const otherRows = [
    [
      activityCell('trevo-sorte', FRIENDS.luckTitle),
      seeAlso(QUALITY.other.luck, itemId(ANCHOR.luck), FRIENDS.luckTitle),
    ],
    [
      activityCell('fruta-uva', QUALITY.priced.fruits),
      seeAlso(QUALITY.other.fruits(SEASON_STAR_CAP), SECTION.orchard, GUIDE_SECTION.frutiferas.title),
    ],
    [
      activityCell(SECTION_TEXT.pesca.icon, QUALITY.priced.fish),
      seeAlso(QUALITY.other.fish, SECTION.fishing, SECTION_TEXT.pesca.title),
    ],
    [
      activityCell('queijo', QUALITY.priced.animalProducts),
      seeAlso(QUALITY.other.animals, SECTION.animals, SECTION_TEXT.bichos.title),
    ],
    [
      activityCell(GUIDE_SECTION.cozinha.icon, QUALITY.priced.dishes),
      seeAlso(QUALITY.other.dishes, SECTION.cooking, GUIDE_SECTION.cozinha.title),
    ],
  ]
  return wikiSection(
    SECTION.quality,
    SECTION_TEXT.estrelas.title,
    SECTION_TEXT.estrelas.icon,
    paper(
      el('p', {}, SECTION_TEXT.estrelas.intro),
      el('div', { class: 'wk-estrelas' }, ...boxes),
      heading3(QUALITY.pricesTitle),
      el('div', { class: 'wk-chips' }, ...PRICED),
    ),
    paper(
      heading3(QUALITY.how, 'broto'),
      bullets(
        [
          QUALITY.care(percent(MIN_CARE_FOR_STARS)),
          QUALITY.chance(percent(STAR_CHANCE_BASE + STAR_CHANCE_LEVEL_CAP)),
          QUALITY.shares(MAX_QUALITY, percent(MIN_CARE_FOR_THREE_STARS)),
          QUALITY.season(SEASON_STAR_CAP),
        ],
        'conseguir estrela estrelas',
      ),
      heading3(NUMBERS_TITLE),
      el(
        'p',
        {},
        QUALITY.numbers(percent(STAR_CHANCE_BASE), percent(STAR_CHANCE_PER_LEVEL), percent(STAR_CHANCE_LEVEL_CAP)),
      ),
      el('div', { class: 'wk-estrelas' }, ...oddsBoxes),
    ),
    paper(heading3(QUALITY.otherTitle, 'estrela'), table(QUALITY.otherHead, otherRows)),
  )
}
