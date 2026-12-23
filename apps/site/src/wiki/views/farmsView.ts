/** "Tipos de fazenda": what sets the four kinds of farm apart. */
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { reis } from '../format'
import { FARMS, GUIDE_SECTION } from '../guideTexts'
import { farmRows } from '../model/farms'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

export function farmsSection(): HTMLElement {
  const rows = farmRows()
  const text = GUIDE_SECTION.fazendas
  return wikiSection(
    SECTION.farms,
    text.title,
    text.icon,
    paper(
      el('p', {}, FARMS.intro),
      heading3(FARMS.aboutTitle, 'mapa'),
      bullets(rows.map((row) => el('span', {}, el('b', {}, `${row.name}. `), FARMS.about[row.biome]))),
      table(
        FARMS.head,
        rows.map((row) => [
          el('span', { class: 'wk-nome' }, icon(`bioma-${row.biome}`), row.name),
          row.spot ? FARMS.spot(row.spot.name, row.spot.level) : FARMS.noSpot,
          FARMS.soil[row.dryingRank],
          el('span', { class: 'wk-nome' }, icon(row.forage.id), row.forage.name),
          FARMS.climate(row.coldest, row.hottest),
        ]),
        { stack: true },
      ),
      note(FARMS.forage(reis(rows[0]!.forage.sellPrice))),
    ),
  )
}
