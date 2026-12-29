/** "Culturas": one card per crop, read from the crop ladder, with the sort buttons and the watering table. */
import { PERCENT, MAX_WATER_DROPS, SEARCH_ATTR, SECTION, WATER_DROPS } from '../constants'
import { el, icon, durationLabel } from '../dom'
import { duration, hours, listed, number, percent, reis } from '../format'
import { GUIDE_SECTION } from '../guideTexts'
import { itemId } from '../itemLinks'
import { cropCards, sortCrops, wateringFacts, type CropCard, type CropOrder } from '../model/crops'
import { starterSeeds } from '../model/routine'
import { villageFacts } from '../model/village'
import {
  CROP_ROLE_GUIDE,
  CROP_ROLES,
  CROP_STAT,
  SECTION_TEXT,
  SEEDS,
  SORT_GROUP,
  SORT_LABEL,
  WATERING,
  WATER_LABEL,
} from '../texts'
import { bullets, heading3, note, pair, paper, seeAlso, wikiSection } from './section'
import { medal } from './timelineView'
import { CROP_ROLE, CROP_ROLE_LOOK, STARTING_REIS, type CropRole } from '@ff2/shared'

const ORDERS: readonly CropOrder[] = ['level', 'hour', 'harvest', 'xp']
const NAMED_ROLES = [CROP_ROLE.steady, CROP_ROLE.slow, CROP_ROLE.xp] as const

/** A crop's kind on the same coloured slip as on the seed's receipt in the game. */
function roleTag(role: CropRole): HTMLElement {
  const { name, fill, light, rim } = CROP_ROLE_LOOK[role]
  const slip = el('small', { class: 'wk-jeito' }, name)
  slip.style.setProperty('--cor', fill)
  slip.style.setProperty('--luz', light)
  slip.style.setProperty('--borda', rim)
  return slip
}

function stat(label: string, value: string | HTMLElement): HTMLElement {
  return el('div', {}, el('small', {}, label), el('strong', {}, value))
}

/** How much water a crop asks for: drops, and the game's word for it. */
function drops(water: CropCard['water']): HTMLElement {
  const full = WATER_DROPS[water]
  const row = el('span', { class: 'wk-gotas' })
  for (let drop = 0; drop < MAX_WATER_DROPS; drop++) row.append(icon(drop < full ? 'gota-cheia' : 'gota-vazia'))
  row.append(WATER_LABEL[water])
  return row
}

/** What the bars compare: each role of crop leads in one of them. */
const BARS = [
  { label: CROP_STAT.profitPerHarvest, of: (crop: CropCard) => crop.profit, format: reis },
  { label: CROP_STAT.profitPerHour, of: (crop: CropCard) => crop.profitPerHour, format: reis },
  { label: CROP_STAT.xpPerHour, of: (crop: CropCard) => crop.xpPerHour, format: number },
]

/** The bars of a crop, each against the best crop's. */
function bars(crop: CropCard, cards: readonly CropCard[]): HTMLElement {
  const rows = BARS.map(({ label, of, format }) => {
    const best = Math.max(...cards.map(of))
    const bar = el('span', { class: 'wk-barra' }, el('i', {}))
    bar.style.setProperty('--w', String((Math.max(0, of(crop)) / best) * PERCENT))
    return el('div', { class: 'wk-lucro' }, el('span', {}, `${label}: ${format(Math.round(of(crop)))}`), bar)
  })
  return el('div', { class: 'wk-barras' }, ...rows)
}

function card(crop: CropCard, cards: readonly CropCard[]): HTMLElement {
  return el(
    'li',
    {
      class: 'wk-carta',
      id: itemId(crop.id),
      [SEARCH_ATTR.item]: '',
      [SEARCH_ATTR.extra]: `nivel ${crop.level}`,
      'data-id': crop.id,
    },
    el(
      'div',
      { class: 'wk-alto' },
      icon(crop.id, 'g'),
      el('div', {}, el('b', {}, crop.name), roleTag(crop.role)),
      medal(crop.level, CROP_STAT.level),
    ),
    el(
      'div',
      { class: 'wk-stats' },
      stat(CROP_STAT.grow, durationLabel(duration(crop.growMs))),
      stat(CROP_STAT.seed, reis(crop.seedPrice)),
      stat(CROP_STAT.sell, reis(crop.sellPrice)),
      stat(CROP_STAT.units, number(crop.units)),
      stat(CROP_STAT.harvest, reis(crop.harvestValue)),
      stat(CROP_STAT.xp, number(crop.xp)),
    ),
    bars(crop, cards),
    el(
      'div',
      { class: 'wk-clima' },
      drops(crop.water),
      el('span', {}, `${number(crop.climate.minC)} a ${number(crop.climate.maxC)} °C`),
      crop.climate.hatesRain ? el('span', { class: 'wk-chuva' }, icon('sol-nuvem'), CROP_STAT.rain) : null,
    ),
  )
}

export function cropsSection(): HTMLElement {
  const cards = cropCards()
  const list = el('ul', { class: 'wk-culturas' })
  const byId = new Map(cards.map((crop) => [crop.id, card(crop, cards)]))
  const show = (order: CropOrder): void => {
    list.replaceChildren(...sortCrops(cards, order).map((crop) => byId.get(crop.id)!))
  }
  const buttons = ORDERS.map((order, index) => {
    const button = el(
      'button',
      { class: 'wk-botao', type: 'button', 'aria-pressed': String(index === 0) },
      SORT_LABEL[order],
    )
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      show(order)
    })
    return button
  })
  show(ORDERS[0]!)
  const { crate } = villageFacts
  const starting = listed(starterSeeds().map((seed) => `${number(seed.qty)} sementes de ${seed.name.toLowerCase()}`))
  return wikiSection(
    SECTION.crops,
    SECTION_TEXT.culturas.title,
    SECTION_TEXT.culturas.icon,
    paper(
      el('p', {}, SECTION_TEXT.culturas.intro(cards.length)),
      el('div', { class: 'wk-ferramentas', role: 'group', 'aria-label': SORT_GROUP }, ...buttons),
      note(SECTION_TEXT.culturas.profitNote),
    ),
    paper(
      heading3(CROP_ROLES.title, 'semente-milho'),
      el('p', {}, CROP_ROLES.intro),
      bullets(
        NAMED_ROLES.map((role) => el('span', {}, el('b', {}, roleTag(role)), ' ', CROP_ROLE_GUIDE[role])),
        CROP_ROLES.search,
      ),
    ),
    list,
    pair(
      paper(
        heading3(WATERING.title, 'gota-cheia'),
        el('p', {}, WATERING.intro(hours(wateringFacts.floorMs), hours(wateringFacts.maxMs))),
        note(WATERING.note(percent(wateringFacts.rewaterBelowShare))),
      ),
      paper(
        heading3(SEEDS.title, 'caixote-sementes'),
        bullets([
          SEEDS.start(reis(STARTING_REIS), starting),
          SEEDS.crate(crate.basicUpToLevel, crate.dailyKinds + crate.dailyRoleKinds, crate.dailyStock),
          seeAlso(SEEDS.climate, SECTION.weather, GUIDE_SECTION.clima.title),
        ]),
      ),
    ),
  )
}
