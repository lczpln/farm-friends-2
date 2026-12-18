/** "Galinheiro e celeiro": the animals' rules that exist today (the buildings' own prices wait for their systems). */
import { SECTION } from '../constants'
import { el, icon } from '../dom'
import { multiplier, number, reis } from '../format'
import { barnAnimalRows, barnFacts, coopFacts } from '../model/animals'
import { ANIMALS, SECTION_TEXT } from '../texts'
import { bullets, heading3, note, paper, table, wikiSection } from './section'

const list = (values: readonly number[]): string => values.map((value) => number(value)).join(', ')

export function animalsSection(): HTMLElement {
  const coop = coopFacts
  const barn = barnFacts
  const animals = barnAnimalRows().map((row) => [
    el('span', { class: 'wk-nome' }, icon(ANIMALS.milkIcon[row.kind] ?? 'leite'), ANIMALS.name[row.kind] ?? row.kind),
    number(row.level),
    reis(row.price),
    reis(row.milkPrice),
    reis(row.cheesePrice),
  ])
  return wikiSection(
    SECTION.animals,
    SECTION_TEXT.bichos.title,
    SECTION_TEXT.bichos.icon,
    paper(
      heading3(ANIMALS.coopTitle, 'ovo'),
      note(SECTION_TEXT.bichos.intro),
      bullets([
        ANIMALS.coopSizes(list(coop.sizes)),
        ANIMALS.hen(reis(coop.henPrice)),
        ANIMALS.racao(reis(coop.racaoPrice), coop.racaoPerMilho, coop.racaoPerCapim),
        ANIMALS.silo(coop.silo),
        ANIMALS.meal(coop.portionsPerMeal),
        ANIMALS.egg(reis(coop.eggPrice), coop.eggsPerNest),
        ANIMALS.streak(list(coop.streakSteps)),
      ]),
    ),
    paper(
      heading3(ANIMALS.barnTitle, 'leite'),
      bullets([
        ANIMALS.barnSizes(list(barn.sizes)),
        ANIMALS.milking(barn.milkPerMilking),
        ANIMALS.cheese(multiplier(barn.cheeseFactor)),
      ]),
      table(ANIMALS.barnHead, animals, { stack: true }),
    ),
  )
}
