/** "Cozinha e forno": where and how to cook, what eating gives and every recipe of the stove and of the oven. */
import { MINUTE_MS, REPAIRS } from '@ff2/shared'
import { SECTION } from '../constants'
import { durationLabel, el } from '../dom'
import { duration, number, reis } from '../format'
import { COOKING, GUIDE_SECTION } from '../guideTexts'
import { ovenDishes, stoveDishes, type DishRow } from '../model/dishes'
import { SECTION_TEXT } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'

function recipeTable(dishes: readonly DishRow[]): HTMLElement {
  const rows = dishes.map((dish) => [
    named(dish.product, dish.name),
    number(dish.level),
    materialList(dish.materials),
    durationLabel(duration(dish.minutes * MINUTE_MS)),
    `+${number(dish.energy)}`,
    number(dish.xp),
    reis(dish.price),
  ])
  return table(COOKING.head, rows, { stack: true, about: dishes.map((dish) => dish.product) })
}

export function cookingSection(): HTMLElement {
  const { title, icon } = GUIDE_SECTION.cozinha
  return wikiSection(
    SECTION.cooking,
    title,
    icon,
    paper(
      el('p', {}, COOKING.intro),
      heading3(COOKING.placesTitle),
      bullets([
        COOKING.stove(REPAIRS.casa[0]!.nivel),
        COOKING.oven(REPAIRS.forno[0]!.nivel),
        seeAlso(COOKING.order, SECTION.repairs, SECTION_TEXT.carpintaria.title),
      ]),
      heading3(COOKING.howTitle),
      bullets([...COOKING.how, seeAlso(COOKING.fish, SECTION.fishing, SECTION_TEXT.pesca.title)]),
      heading3(COOKING.starsTitle),
      bullets(COOKING.stars),
      heading3(COOKING.eatTitle),
      bullets([COOKING.eat]),
    ),
    paper(
      heading3(COOKING.stoveRecipes),
      recipeTable(stoveDishes),
      heading3(COOKING.ovenRecipes),
      recipeTable(ovenDishes),
    ),
  )
}
