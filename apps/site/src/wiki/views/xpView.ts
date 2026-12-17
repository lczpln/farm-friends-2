/** "Nível, XP e energia": the energy bar, the work areas, the XP curve and the table of every Nível. */
import {
  BED_SLEEP_MULTIPLIERS,
  ENERGY_COST,
  LEVEL_XP_SCALE,
  RESTED_CAP_SPANS,
  RESTED_SHARE_PER_HOUR,
  SPAN_STEP_AFTER_TABLE,
  TABLE_FROM_LEVEL,
  maxEnergyForLevel,
} from '@ff2/shared'
import { LEVEL_SEARCH_LIMIT, SECTION } from '../constants'
import { el } from '../dom'
import { number, percent } from '../format'
import { areaRows } from '../model/tools'
import { energyFacts, levelBlocks, levelRows } from '../model/levels'
import { AREA_SHAPE, ENERGY, SECTION_TEXT, XP } from '../texts'
import { bullets, heading3, note, pair, paper, table, wikiSection } from './section'
import { CAST_ENERGY } from '@ff2/shared'

/** The first Nível at which the energy bar reaches its soft cap. */
function softCapLevel(): number {
  let level = 1
  while (maxEnergyForLevel(level) < energyFacts.softCap && level < LEVEL_SEARCH_LIMIT) level++
  return level
}

function areaTable(): HTMLElement {
  const rows = areaRows().map((row) => [
    AREA_SHAPE[row.shape],
    ENERGY.levelEnergy(row.byTool.enxada.level, row.byTool.enxada.energy),
    ENERGY.levelEnergy(row.byTool.regador.level, row.byTool.regador.energy),
  ])
  return table(ENERGY.areaHead, rows, { stack: true })
}

export function xpSection(): HTMLElement {
  const blocks = levelBlocks(levelRows()).map((block) =>
    table(
      [XP.head.level, XP.head.span, XP.head.total, XP.head.energy],
      block.map((row) => [String(row.level), number(row.span), number(row.total), number(row.maxEnergy)]),
      { numeric: 'all' },
    ),
  )
  return wikiSection(
    SECTION.xp,
    SECTION_TEXT.xp.title,
    SECTION_TEXT.xp.icon,
    pair(
      paper(
        heading3(ENERGY.title, 'energia'),
        bullets([
          ENERGY.bar(energyFacts.base, energyFacts.step, energyFacts.everyLevels, energyFacts.softCap, softCapLevel()),
          ENERGY.afterCap(energyFacts.stepAfterCap, energyFacts.everyLevels),
          ENERGY.regen(
            number(energyFacts.awakePerMinute, 1),
            number(energyFacts.asleepPerMinute, 1),
            number(BED_SLEEP_MULTIPLIERS[0] ?? 1, 1),
          ),
          ENERGY.costs(ENERGY_COST.till, ENERGY_COST.plant, ENERGY_COST.water, ENERGY_COST.harvest),
          ENERGY.cast(CAST_ENERGY),
        ]),
        heading3(ENERGY.areaTitle),
        areaTable(),
        note(ENERGY.areaNote),
      ),
      paper(
        heading3(XP.title, 'estrela'),
        bullets([
          XP.oldCurve(LEVEL_XP_SCALE, TABLE_FROM_LEVEL - 1),
          XP.table(TABLE_FROM_LEVEL, number(SPAN_STEP_AFTER_TABLE)),
          XP.rested(percent(RESTED_SHARE_PER_HOUR), XP.restedCap(RESTED_CAP_SPANS)),
        ]),
      ),
    ),
    paper(heading3(XP.tableTitle), el('div', { class: 'wk-xp' }, ...blocks)),
  )
}
