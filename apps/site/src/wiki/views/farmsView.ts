/** "Tipos de fazenda": what sets the four kinds of farm apart. */
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { duration, number, reis } from '../format'
import { FARMS, GUIDE_SECTION } from '../guideTexts'
import { ANCHOR } from '../itemLinks'
import { farmRows } from '../model/farms'
import { named } from './materials'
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
          named(row.forage.id, row.forage.name),
          FARMS.climate(row.coldest, row.hottest),
        ]),
        { stack: true },
      ),
      note(FARMS.forage(reis(rows[0]!.forage.sellPrice))),
    ),
    paper(
      heading3(FARMS.paceTitle, 'pedra', ANCHOR.farmPace),
      note(FARMS.paceIntro),
      table(
        FARMS.paceHead,
        rows.map(({ biome, name, pace }) => [
          el('span', { class: 'wk-nome' }, icon(`bioma-${biome}`), name),
          FARMS.perWeek(number(pace.rocksPerWeek)),
          FARMS.perDay(number(pace.weedsPerDay)),
          FARMS.stumpTime(duration(pace.stumpRegrowMs.small), duration(pace.stumpRegrowMs.big)),
        ]),
        { stack: true },
      ),
      note(FARMS.paceNote),
    ),
  )
}
