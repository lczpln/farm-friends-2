/** "Horta e ferramentas": the garden's steps, the can, the forge and the smelting. */
import {
  BAR_ITEM_NAMES,
  SMELT,
  smeltPrice,
  BAR_OF_ORE,
  GOLD_ORE_SELL_PRICE,
  VILLAGE_CLOSE_MINUTE,
  VILLAGE_OPEN_MINUTE,
  MINUTE_MS,
  HOUR_MS,
} from '@ff2/shared'
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { number, reis } from '../format'
import { canCharges, forgeRows, gardenRows } from '../model/tools'
import { CAN, FORGE, GARDEN, SECTION_TEXT, TOOL_NAME, toolIcon } from '../texts'
import { heading3, note, pair, paper, table, wikiSection } from './section'

const hourOf = (minute: number): string => `${number(minute / (HOUR_MS / MINUTE_MS))}h`

function gardenTable(): HTMLElement {
  const rows = gardenRows().map((row) => [
    String(row.level),
    GARDEN.size(row.cols, row.rows),
    number(row.plots),
    row.price === 0 ? GARDEN.free : reis(row.price),
  ])
  return table(GARDEN.head, rows, { numeric: 'all' })
}

function forgeTable(): HTMLElement {
  const rows = forgeRows().map((row) => [
    el('span', { class: 'wk-nome' }, icon(toolIcon(row.tool, row.steps.length)), TOOL_NAME[row.tool]),
    ...row.steps.map((step) =>
      el(
        'span',
        {},
        el('i', { class: `wk-ponto wk-ponto-${step.tier}` }),
        FORGE.cell(step.level, reis(step.reis), step.qty, step.materialName),
      ),
    ),
  ])
  return table(FORGE.head, rows, { stack: true })
}

export function toolsSection(): HTMLElement {
  const fees = Object.entries(BAR_OF_ORE).map(([oreId, barId]) =>
    FORGE.smeltFee(BAR_ITEM_NAMES[barId] ?? barId, reis(smeltPrice(oreId, 1))),
  )
  return wikiSection(
    SECTION.tools,
    SECTION_TEXT.ferramentas.title,
    SECTION_TEXT.ferramentas.icon,
    pair(
      paper(heading3(GARDEN.title, 'cerca'), gardenTable(), note(GARDEN.note)),
      paper(heading3(CAN.title, 'ferramenta-regador-ouro'), el('p', {}, CAN.charges(canCharges()))),
    ),
    paper(
      heading3(FORGE.title, 'ferramenta-picareta-ouro'),
      el('p', {}, FORGE.intro(hourOf(VILLAGE_OPEN_MINUTE), hourOf(VILLAGE_CLOSE_MINUTE))),
      forgeTable(),
      heading3(FORGE.barsTitle, 'barra-cobre'),
      el('p', {}, FORGE.smelt(SMELT.oresPerBar, fees, reis(GOLD_ORE_SELL_PRICE))),
    ),
  )
}
