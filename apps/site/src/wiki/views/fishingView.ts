/** "Pesca": the fish, rods, spots and baits, from the fishing catalogue. */
import { CHAMPIONSHIP, CHAMPIONSHIP_TROPHY, DECORATION_SALE, VILLAGE_OPEN_MINUTE } from '@ff2/shared'
import { SECTION } from '../constants'
import { hourOf, number, percent, reis, unbroken } from '../format'
import { CHAMPIONSHIP_GUIDE, GUIDE_SECTION, RARES } from '../guideTexts'
import { ANCHOR, PRICED_GROUP, itemId } from '../itemLinks'
import { baitRows, fishRows, fishingFacts, rodRows, spotRows } from '../model/fishing'
import { FISHING, SALE, SECTION_TEXT } from '../texts'
import { chip, jumps, named, namedInline } from './materials'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'
import { starCells, starHead } from './starPrices'

export function fishingSection(): HTMLElement {
  const facts = fishingFacts
  const [startMonth, startDay] = facts.piracemaStart
  const [endMonth, endDay] = facts.piracemaEnd
  const fish = fishRows().map((row) => [
    named(row.icon, row.name),
    // "Dia sem" on one line and "chuva" on the next, where the column is narrow.
    [FISHING.period[row.period], row.rain ? FISHING.rainLabel : FISHING.dryLabel].join('\u00a0'),
    row.spots.map(unbroken).join(', '),
    ...starCells(SALE.label, row.price),
    row.rod,
    FISHING.size(row.sizeMin, row.sizeMax),
    [row.rarity, row.piracema ? FISHING.piracemaTag : '', row.exotic ? FISHING.exoticTag : '']
      .filter(Boolean)
      .join(', '),
  ])
  const rods = rodRows().map((rod) => [
    named(rod.itemId, rod.name),
    number(rod.nivel),
    rod.price ? reis(rod.price) : FISHING.starter,
  ])
  const spots = spotRows().map((spot) => [spot.name, number(spot.level), FISHING.spotWhere[spot.id] ?? ''])
  const baits = baitRows().map((bait) => [
    named(bait.icon, bait.name),
    number(bait.level ?? 1),
    bait.attracts.length === 0 ? FISHING.worm(percent(1 - facts.wormWaitShare)) : namedInline(bait.attracts),
    bait.gatheredAt ?? reis(bait.price),
  ])
  return wikiSection(
    SECTION.fishing,
    SECTION_TEXT.pesca.title,
    SECTION_TEXT.pesca.icon,
    paper(
      jumps(
        chip(SECTION_TEXT.pesca.icon, FISHING.fishTitle, PRICED_GROUP.fish),
        chip('mapa', FISHING.spotsTitle),
        chip('ferramenta-vara', FISHING.rodsTitle, ANCHOR.rods),
        chip(CHAMPIONSHIP_TROPHY, CHAMPIONSHIP_GUIDE.title, ANCHOR.championship),
      ),
      heading3(FISHING.howTitle, 'fisgada'),
      bullets([
        FISHING.how.cast,
        FISHING.how.fight,
        FISHING.how.feint,
        FISHING.facts.cast(facts.castEnergy),
        FISHING.facts.first(facts.firstCatchEnergy),
      ]),
      heading3(FISHING.tipsTitle, 'estrela'),
      bullets([
        FISHING.facts.rods,
        FISHING.facts.stars,
        FISHING.how.timing(facts.dayStart, facts.nightStart),
        FISHING.rain(percent(1 - facts.rainBiteShare)),
        FISHING.facts.piracema(FISHING.month(startDay, startMonth), FISHING.month(endDay, endMonth)),
        FISHING.how.album,
        seeAlso(RARES.fishing, itemId(ANCHOR.rares), RARES.title),
        seeAlso(FISHING.how.cook, SECTION.cooking, GUIDE_SECTION.cozinha.title),
      ]),
    ),
    paper(
      heading3(FISHING.spotsTitle, 'mapa', 'mapa'),
      table(FISHING.spotsHead, spots, { stack: true }),
      note(FISHING.spotFriend),
      heading3(FISHING.rodsTitle, 'ferramenta-vara', ANCHOR.rods),
      note(FISHING.shop(facts.can, hourOf(VILLAGE_OPEN_MINUTE))),
      table(FISHING.rodsHead, rods, { about: rodRows().map((rod) => rod.itemId) }),
      heading3(FISHING.baitsTitle, 'lata-minhoca'),
      note(FISHING.bait),
      table(FISHING.baitsHead, baits, { stack: true, about: baitRows().map((bait) => bait.icon) }),
      bullets([FISHING.larvae(facts.larvae, facts.gatherEnergy)], FISHING.larvaeSearch),
    ),
    paper(
      heading3(CHAMPIONSHIP_GUIDE.title, CHAMPIONSHIP_TROPHY, ANCHOR.championship),
      bullets(
        [
          CHAMPIONSHIP_GUIDE.week,
          CHAMPIONSHIP_GUIDE.count,
          CHAMPIONSHIP_GUIDE.after,
          CHAMPIONSHIP_GUIDE.see(number(CHAMPIONSHIP.shownRows)),
          CHAMPIONSHIP_GUIDE.lead,
          CHAMPIONSHIP_GUIDE.prize,
          CHAMPIONSHIP_GUIDE.trophy(reis(DECORATION_SALE.notBought)),
          CHAMPIONSHIP_GUIDE.nobody,
          CHAMPIONSHIP_GUIDE.start,
        ],
        CHAMPIONSHIP_GUIDE.search,
      ),
    ),
    paper(
      heading3(FISHING.fishTitle, SECTION_TEXT.pesca.icon, PRICED_GROUP.fish),
      note(SECTION_TEXT.pesca.intro),
      table(starHead(FISHING.fishHead, SALE.label), fish, {
        compact: true,
        wrapHead: true,
        about: fishRows().map((row) => row.icon),
        rowSearch: FISHING.fishSearch,
      }),
    ),
  )
}
