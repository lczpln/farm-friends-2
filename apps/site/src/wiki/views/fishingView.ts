/** "Pesca": the fish, rods, spots and baits, from the fishing catalogue. */
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { number, percent, reis } from '../format'
import { baitRows, fishRows, fishingFacts, rodRows, spotRows } from '../model/fishing'
import { FISHING, SECTION_TEXT, TIER_NAME } from '../texts'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

const named = (iconId: string, name: string): HTMLElement => el('span', { class: 'wk-nome' }, icon(iconId), name)

export function fishingSection(): HTMLElement {
  const facts = fishingFacts
  const [startMonth, startDay] = facts.piracemaStart
  const [endMonth, endDay] = facts.piracemaEnd
  const fish = fishRows().map((row) => [
    named(row.icon, row.name),
    row.rod,
    FISHING.size(row.sizeMin, row.sizeMax),
    reis(row.price),
    row.spots.join(', '),
    [row.rarity, row.piracema ? FISHING.piracemaTag : '', row.exotic ? FISHING.exoticTag : '']
      .filter(Boolean)
      .join(', '),
  ])
  const rods = rodRows().map((rod, index) => [
    named(index === 0 ? 'ferramenta-vara' : `ferramenta-vara-${TIER_NAME[index]}`, rod.name),
    number(rod.level),
  ])
  const spots = spotRows().map((spot) => [spot.name, number(spot.level), FISHING.spotWhere[spot.id] ?? ''])
  const baits = baitRows().map((bait) => [
    named(`isca-${bait.id.replace('isca-', '')}`, bait.name),
    bait.attracts.length === 0 ? FISHING.baitNone : bait.attracts.join(', '),
    bait.price === 0 ? FISHING.baitFree : FISHING.baitPerFish(reis(bait.price)),
    FISHING.baitSource[bait.id] ?? '',
  ])
  return wikiSection(
    SECTION.fishing,
    SECTION_TEXT.pesca.title,
    SECTION_TEXT.pesca.icon,
    paper(
      heading3(SECTION_TEXT.pesca.title, SECTION_TEXT.pesca.icon),
      note(SECTION_TEXT.pesca.intro),
      bullets([
        FISHING.facts.cast(facts.castEnergy),
        FISHING.facts.first(facts.firstCatchEnergy),
        FISHING.facts.big(facts.bigFishCm),
        FISHING.facts.piracema(FISHING.month(startDay, startMonth), FISHING.month(endDay, endMonth)),
        FISHING.rain(percent(1 - facts.rainBiteShare)),
      ]),
      table(FISHING.fishHead, fish, { compact: true }),
    ),
    paper(
      heading3(FISHING.spotsTitle, 'mapa'),
      table(FISHING.spotsHead, spots, { stack: true }),
      heading3(FISHING.rodsTitle),
      table(FISHING.rodsHead, rods),
      heading3(FISHING.baitsTitle),
      table(FISHING.baitsHead, baits, { stack: true }),
    ),
  )
}
