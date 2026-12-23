/** "Construções e máquinas": what Tio Cedinho builds and what the workbench makes. */
import {
  CHEESE_VALUE_FACTOR,
  HOUR_MS,
  JOB_HELP_MINUTES,
  PRESS_HOURS,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
} from '@ff2/shared'
import { SECTION } from '../constants'
import { durationLabel, el, icon } from '../dom'
import { duration, hours, number, reis, times } from '../format'
import { BUILDINGS, GUIDE_SECTION } from '../guideTexts'
import { buildRows, machineRows, type Material } from '../model/buildings'
import { villageFacts } from '../model/village'
import { bullets, heading3, paper, table, wikiSection } from './section'

const materialList = (materials: readonly Material[]): HTMLElement =>
  el(
    'span',
    { class: 'wk-materiais' },
    ...materials.map((material) =>
      el('span', { class: 'wk-nome' }, icon(material.icon), BUILDINGS.material(number(material.qty), material.name)),
    ),
  )

const named = (iconId: string, name: string): HTMLElement => el('span', { class: 'wk-nome' }, icon(iconId), name)

export function buildingsSection(): HTMLElement {
  const text = GUIDE_SECTION.construcoes
  const builds = buildRows().map((row) => [
    named(row.icon, BUILDINGS.name[row.id]),
    number(row.nivel),
    row.reis ? reis(row.reis) : BUILDINGS.free,
    materialList(row.materials),
    durationLabel(hours(row.workMs)),
  ])
  const machines = machineRows().map((row) => [
    named(row.icon, row.name),
    number(row.nivel),
    reis(row.reis),
    materialList(row.materials),
    durationLabel(duration(row.craftMs)),
  ])
  const { recipe, craft, place } = BUILDINGS.machinesHow
  return wikiSection(
    SECTION.buildings,
    text.title,
    text.icon,
    paper(
      heading3(BUILDINGS.title, 'desbloqueio-celeiro'),
      bullets([
        BUILDINGS.how,
        BUILDINGS.wait(villageFacts.openHour, villageFacts.closeHour),
        BUILDINGS.help(JOB_HELP_MINUTES),
      ]),
      table(BUILDINGS.head, builds, { stack: true }),
    ),
    paper(
      heading3(BUILDINGS.machinesTitle, 'moedor'),
      bullets([
        recipe,
        craft,
        place,
        BUILDINGS.use.moedor(RACAO_PER_MILHO, RACAO_PER_CAPIM),
        BUILDINGS.use.prensa(duration(PRESS_HOURS * HOUR_MS), times(CHEESE_VALUE_FACTOR)),
      ]),
      table(BUILDINGS.machinesHead, machines, { stack: true }),
    ),
  )
}
