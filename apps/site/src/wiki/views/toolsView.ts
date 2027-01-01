/** "Horta e ferramentas": the garden's steps, the can, the forge, work areas and smelting. */
import { BUILD_ID, SMELT, VILLAGE_CLOSE_MINUTE, VILLAGE_OPEN_MINUTE } from '@ff2/shared'
import { SECTION } from '../constants'
import { el } from '../dom'
import { hourOf, number, reis } from '../format'
import { BUILDINGS } from '../guideTexts'
import { ANCHOR, itemId, jobKey } from '../itemLinks'
import { areaRows, canCharges, forgeRows, gardenRows, smeltRows, type ForgeStep } from '../model/tools'
import { AREA_SHAPE, CAN, ENERGY, FORGE, GARDEN, SECTION_TEXT, TOOL_NAME, levelLabel, toolIcon } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, note, pair, paper, seeAlso, table, wikiSection } from './section'

/** A tool that stands for all its metals always shows the first one, iron (Lucas 2026-12-27). */
const FIRST_TIER = 0

function gardenTable(): HTMLElement {
  const rows = gardenRows().map((row) => [
    String(row.level),
    GARDEN.size(row.cols, row.rows),
    number(row.plots),
    row.price === 0 ? GARDEN.free : reis(row.price),
  ])
  return table(GARDEN.head, rows, { numeric: 'all', rowSearch: GARDEN.search })
}

function areaTable(): HTMLElement {
  const rows = areaRows().map((row) => [
    AREA_SHAPE[row.shape],
    ENERGY.levelEnergy(row.byTool.enxada.level, row.byTool.enxada.energy),
    ENERGY.levelEnergy(row.byTool.regador.level, row.byTool.regador.energy),
  ])
  return table(ENERGY.areaHead, rows, { stack: true })
}

/** What one tier asks for, a line for each thing. */
const forgeCell = (step: ForgeStep): HTMLElement =>
  el(
    'div',
    { class: 'wk-forja' },
    el('span', {}, el('i', { class: `wk-ponto wk-ponto-${step.tier}` }), levelLabel(step.level)),
    el('span', {}, reis(step.reis)),
    materialList([step.material]),
  )

function smeltTable(): HTMLElement {
  const rows = smeltRows().map(({ bar, ore, fee, price }) => [
    named(bar.icon, bar.name),
    materialList([ore]),
    reis(fee),
    reis(price),
  ])
  return table(FORGE.smeltHead, rows, { stack: true, about: smeltRows().map(({ bar }) => bar.icon) })
}

function forgeTable(): HTMLElement {
  const rows = forgeRows().map((row) => [
    named(toolIcon(row.tool, FIRST_TIER), TOOL_NAME[row.tool]),
    ...row.steps.map(forgeCell),
  ])
  return table(FORGE.head, rows, { stack: true, about: forgeRows().map((row) => toolIcon(row.tool, FIRST_TIER)) })
}

export function toolsSection(): HTMLElement {
  return wikiSection(
    SECTION.tools,
    SECTION_TEXT.ferramentas.title,
    SECTION_TEXT.ferramentas.icon,
    pair(
      paper(
        heading3(GARDEN.title, 'cerca', 'cerca'),
        gardenTable(),
        note(GARDEN.note),
        note(GARDEN.blocked),
        el('p', {}, seeAlso(GARDEN.second, itemId(jobKey(BUILD_ID.secondGarden)), BUILDINGS.title)),
      ),
      paper(heading3(CAN.title, 'ferramenta-regador'), el('p', {}, CAN.charges(canCharges()))),
    ),
    paper(
      heading3(FORGE.title, 'ferramenta-picareta'),
      el('p', {}, FORGE.intro(hourOf(VILLAGE_OPEN_MINUTE), hourOf(VILLAGE_CLOSE_MINUTE))),
      forgeTable(),
      bullets([
        seeAlso(FORGE.axeBenefit, SECTION.wilds, SECTION_TEXT.mato.title),
        seeAlso(FORGE.pickaxeBenefit, SECTION.mine, SECTION_TEXT.mina.title),
      ]),
      heading3(ENERGY.areaTitle, 'ferramenta-enxada', ANCHOR.workAreas),
      areaTable(),
      note(ENERGY.areaNote),
      heading3(FORGE.barsTitle, 'barra-cobre'),
      el('p', {}, FORGE.smelt(SMELT.oresPerBar)),
      smeltTable(),
    ),
  )
}
