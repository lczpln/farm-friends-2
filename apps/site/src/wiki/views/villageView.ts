/** "Vila e comércio" and "Bolsa e baú": how money and goods move, the village's people and the bag's limits. */
import { VILLAGE_OPEN_MINUTE } from '@ff2/shared'
import { SECTION } from '../constants'
import { hourOf, listed, percent, reis, times } from '../format'
import { acupunctureRows, chestRows, npcRows, rareSeedLevel, villageFacts } from '../model/village'
import { BAG, SECTION_TEXT, VILLAGE } from '../texts'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

export function villageSection(): HTMLElement {
  const facts = villageFacts
  const goals = facts.goals.map((goal) => VILLAGE.goal(VILLAGE.goalName[goal.id] ?? goal.id, reis(goal.reis)))
  const people = npcRows().map((npc) => [npc.name, VILLAGE.who[npc.id]])
  return wikiSection(
    SECTION.village,
    SECTION_TEXT.vila.title,
    SECTION_TEXT.vila.icon,
    paper(
      heading3(VILLAGE.sellTitle, 'caixote'),
      bullets([VILLAGE.sell(percent(facts.stallRatio))], VILLAGE.sellSearch),
      bullets([VILLAGE.hours(facts.openHour, facts.closeHour)]),
      heading3(VILLAGE.ordersTitle, 'cesta'),
      bullets([
        VILLAGE.orders(facts.orders.perDay.min, facts.orders.perDay.max, facts.orders.dayStartHour),
        VILLAGE.ordersPay(times(facts.orders.payFactor)),
        VILLAGE.ordersXp(percent(facts.orders.xpLevelShare)),
        VILLAGE.ordersWho,
        VILLAGE.ordersSeed(rareSeedLevel()),
      ]),
      heading3(VILLAGE.lettersTitle, 'carta'),
      bullets([...Object.values(VILLAGE.letters), VILLAGE.parcels(hourOf(VILLAGE_OPEN_MINUTE)), VILLAGE.alerts]),
    ),
    paper(
      heading3(VILLAGE.donateTitle, 'sino'),
      bullets([
        VILLAGE.donate(listed(facts.donationAmounts.map((amount) => reis(amount)))),
        ...goals,
        VILLAGE.goldenBook(reis(facts.goldenBook.firstReis)),
      ]),
    ),
    clinic(),
    paper(
      heading3(VILLAGE.whoTitle, 'presente'),
      table(VILLAGE.whoHead, [...people, [VILLAGE.wilsoName, VILLAGE.wilso], [VILLAGE.daniloName, VILLAGE.danilo]], {
        stack: false,
      }),
    ),
  )
}

function clinic(): HTMLElement {
  const { how, gives, fits, worth } = VILLAGE.clinic
  const { energy, priceShare } = villageFacts.acupuncture
  const prices = acupunctureRows().map((row) => [String(row.level), reis(row.price)])
  return paper(
    heading3(VILLAGE.clinicTitle, 'acupuntura'),
    bullets([how, gives(energy), fits, worth(percent(priceShare))], VILLAGE.clinicSearch),
    table(VILLAGE.clinicHead, prices, { stack: false }),
  )
}

function chestTable(): HTMLElement {
  const rows = chestRows().map((row) => [String(row.level), String(row.slots), row.price ? reis(row.price) : BAG.free])
  return table(BAG.growHead, rows, { stack: false })
}

export function bagSection(): HTMLElement {
  const { bagSlots, chestSlots, stackMax } = villageFacts.bag
  return wikiSection(
    SECTION.bag,
    SECTION_TEXT.bolsa.title,
    SECTION_TEXT.bolsa.icon,
    paper(bullets([BAG.bag(bagSlots, stackMax), BAG.chest(chestSlots), BAG.full, BAG.quantity, BAG.tabs, BAG.bamboo])),
    paper(heading3(BAG.growTitle, 'bau', 'bau'), chestTable(), note(BAG.grow)),
  )
}
