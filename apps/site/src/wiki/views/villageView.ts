/** "Vila e comércio" and "Bolsa e baú": how money and goods move, the village's people and the bag's limits. */
import { SECTION } from '../constants'
import { el } from '../dom'
import { multiplier, number, percent, reis } from '../format'
import { theftFacts } from '../model/theft'
import { npcRows, starterSeeds, villageFacts } from '../model/village'
import { BAG, SECTION_TEXT, VILLAGE } from '../texts'
import { bullets, heading3, paper, table, wikiSection } from './section'

const joined = (values: readonly string[]): string => values.join(', ')

export function villageSection(): HTMLElement {
  const facts = villageFacts
  const { reputation } = facts
  const { points } = reputation
  const seeds = joined(starterSeeds().map((seed) => `${seed.name} (${number(seed.qty)})`))
  const goals = facts.goals.map((goal) => VILLAGE.goal(VILLAGE.goalName[goal.id] ?? goal.id, reis(goal.reis)))
  const people = npcRows().map((npc) => [npc.name, VILLAGE.who[npc.id]])
  return wikiSection(
    SECTION.village,
    SECTION_TEXT.vila.title,
    SECTION_TEXT.vila.icon,
    paper(
      heading3(VILLAGE.sellTitle, 'caixote'),
      bullets([
        VILLAGE.sell(percent(facts.stallRatio)),
        VILLAGE.hours(facts.openHour, facts.closeHour),
        VILLAGE.start(reis(facts.startReis), seeds),
        VILLAGE.seedCrate(facts.crate.basicUpToLevel, facts.crate.dailyKinds, facts.crate.dailyStock),
      ]),
      heading3(VILLAGE.ordersTitle, 'carta'),
      bullets([
        VILLAGE.orders(facts.orders.perDay.min, facts.orders.perDay.max, facts.orders.dayStartHour),
        VILLAGE.ordersPay(multiplier(facts.orders.payFactor), percent(facts.orders.dayIncomeShare)),
      ]),
    ),
    paper(
      heading3(VILLAGE.donateTitle, 'sino'),
      bullets([
        VILLAGE.donate(joined(facts.donationAmounts.map((amount) => reis(amount)))),
        ...goals,
        VILLAGE.goldenBook(reis(facts.goldenBook.firstReis), multiplier(facts.goldenBook.growth)),
      ]),
      heading3(VILLAGE.friendsTitle, 'coracao'),
      bullets([
        VILLAGE.friends,
        VILLAGE.gifts(facts.giftsPerDay),
        el('span', {}, VILLAGE.theftLead, el('a', { href: `#${SECTION.theft}` }, SECTION_TEXT.roubo.title), '.'),
      ]),
      heading3(VILLAGE.reputationTitle, 'coracao'),
      bullets([
        VILLAGE.reputation(reputation.max),
        VILLAGE.reputationGood(points.gift, points.forestPlanted, points.buildHelp, points.villageOrder),
        VILLAGE.reputationBad(-points.theft, -points.forestFelled),
        VILLAGE.reputationDrift(reputation.drift.slowest, reputation.drift.fastest),
        VILLAGE.reputationTitles(reputation.title.side, reputation.title.top),
        VILLAGE.goodPerks(percent(reputation.shopDiscount), percent(reputation.orderBonus)),
        VILLAGE.badPerks(theftFacts.takeSeconds, reputation.theftSeconds, percent(reputation.stallRatio)),
      ]),
    ),
    paper(
      heading3(VILLAGE.whoTitle, 'presente'),
      table(VILLAGE.whoHead, [...people, [VILLAGE.daniloName, VILLAGE.danilo]], { stack: false }),
    ),
  )
}

export function bagSection(): HTMLElement {
  const { bagSlots, chestSlots, stackMax } = villageFacts.bag
  return wikiSection(
    SECTION.bag,
    SECTION_TEXT.bolsa.title,
    SECTION_TEXT.bolsa.icon,
    paper(bullets([BAG.bag(bagSlots, stackMax), BAG.chest(chestSlots), BAG.full, BAG.quantity, BAG.tabs, BAG.bamboo])),
  )
}
