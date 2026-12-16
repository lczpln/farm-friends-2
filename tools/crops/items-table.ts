/** Prints the price tables of docs/design/economy-balance.md from items-catalogue.ts. Usage: pnpm tsx tools/crops/items-table.ts */
import { isMain } from '../lib/cli'
import { fixed, floatText, general, grouped, percent } from '../lib/pyFormat'
import { REPAIRS, repairCoins } from './economy-rules'
import * as cat from './items-catalogue'
import { nice } from './ladder'

type Cell = string | number
const DAY_LEVELS = [2, 5, 8, 10, 13, 15, 18, 20, 25, 30, 36]
const DONATION_TIERS = [0, 3, 6, 9, 12, 15]

/** Réis with a dot between thousands, as written in the docs. */
function reis(x: number): string {
  return grouped(x).replaceAll(',', '.')
}

function table(header: readonly Cell[], rows: readonly (readonly Cell[])[]): string[] {
  return [
    `| ${header.join(' | ')} |`,
    `|${'---|'.repeat(header.length)}`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
    '',
  ]
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

export function itemTables(): string[] {
  const out: string[] = []
  const heading = (text: string) => out.push(`${text}\n`)

  heading("### DAY by level (one day of a casual player's income)")
  out.push(
    ...table(['Level', ...DAY_LEVELS.map(String)], [['1 DAY (réis)', ...DAY_LEVELS.map((lv) => reis(cat.day(lv)))]]),
  )

  heading('### Tools (price per tool at the village blacksmith)')
  out.push(
    ...table(
      ['Tier', 'Level', 'DAY', 'Blacksmith (réis)', 'At your own forge', 'Energy of its work'],
      cat.TOOL_TIERS.slice(1).map(([n, lv, d, bars, coal, f], k) => {
        const price = cat.toolPrice(k + 1)
        return [
          n,
          lv,
          d,
          reis(price),
          `${reis(price * cat.OWN_FORGE_COIN_SHARE)} + ${bars} bars + ${coal} charcoal`,
          `×${f}`,
        ]
      }),
    ),
  )
  out.push(
    ...table(
      ['Tool', ...cat.TOOL_TIERS.map((t) => t[0])],
      Object.values(cat.TOOLS).map(([name, tiers]) => [name, ...tiers]),
    ),
  )

  heading('### Beds')
  out.push(
    ...table(
      ['Bed', 'Level', 'DAY', 'Réis', 'Planks', 'Wool', 'Sleep regen'],
      cat.BEDS.map(([n, lv, d, p, w, m]) => [n, lv, d, reis(cat.price(d, lv)), p, w, `×${floatText(m)}`]),
    ),
  )

  heading('### Farm animals')
  out.push(
    ...table(
      ['Animal', 'Level', 'Shelter (for 4)', 'Price', 'Makes (value)', 'Bought feed', 'Net / day', 'Pays back in'],
      cat.ANIMALS.map((a) => {
        const [name, lv, shelter, , ad, prod, every, gross, feed] = a
        const net = cat.animalNetPerDay(a)
        const price = cat.price(ad, lv)
        const unit = nice(cat.day(lv) * gross * every)
        return [
          name,
          lv,
          `${shelter} ${reis(cat.shelterPrice(a, 0))}`,
          reis(price),
          `${prod}: 1 every ${every} d, ${reis(unit)}`,
          percent(feed),
          reis(net),
          `${fixed(price / net, 0)} d`,
        ]
      }),
    ),
  )
  out.push(
    ...table(
      ['Shelter size', 'Holds', 'Cost', 'Level'],
      cat.SHELTER_SIZES.map(([cap, f, after], i) => [i + 1, cap, `×${f} the shelter`, `+${after}`]),
    ),
  )
  out.push(
    ...table(
      ['Utility animal', 'Level', 'Where', 'Réis', 'Upkeep / day', 'What for'],
      cat.UTILITY_ANIMALS.map(([n, lv, s, d, u, what]) => [
        n,
        lv,
        s,
        reis(cat.price(d, lv)),
        reis(cat.day(lv) * u),
        what,
      ]),
    ),
  )
  out.push(
    ...table(
      ['Dog training', 'Level', 'Réis'],
      cat.DOG_TRAINING.map(([lv, d], i) => [`alert ${i + 1}`, lv, reis(cat.price(d, lv))]),
    ),
  )

  heading('### Fruit trees')
  out.push(
    ...table(
      [
        'Tree',
        'Level',
        'Sapling',
        'First fruit',
        'Harvest every',
        'Per harvest',
        'Net / day (with season)',
        'Pays back in',
        'Max',
      ],
      cat.TREES.map((t) => {
        const [n, lv, d, first, every, g, mx] = t
        const net = cat.treeNetPerDay(t)
        return [
          n,
          lv,
          reis(cat.price(d, lv)),
          `${first} d`,
          `${every} d`,
          reis(cat.day(lv) * g),
          reis(net),
          `${fixed(first + cat.price(d, lv) / net, 0)} d`,
          mx,
        ]
      }),
    ),
  )

  heading('### Workshops (not in the repair list) and slots')
  out.push(
    ...table(
      ['Workshop', 'Level', 'Réis', 'Wood', 'Stone', '2nd slot', '3rd slot', '4th slot'],
      cat.WORKSHOPS.map(([n, lv, d, w, s]) => [
        n,
        lv,
        reis(cat.price(d, lv)),
        w,
        s,
        ...[0, 1, 2].map((k) => reis(cat.slotPrice(lv, k))),
      ]),
    ),
  )
  out.push(
    ...table(
      ['Output', 'Workshop', 'In', 'Time', 'Out'],
      cat.WORKSHOP_OUTPUTS.map(([o, w, i, h, m]) => [o, w, i, `${general(h)} h`, m]),
    ),
  )

  heading('### Materials')
  out.push(
    ...table(
      ['Material', 'Shop pays', 'Fair asks'],
      Object.values(cat.MATERIALS).map(([n, s, f]) => [n, s, f]),
    ),
  )

  heading("### Tio Cedinho's repairs")
  out.push(
    ...table(
      ['Repair', 'Level', 'Réis', 'Wood', 'Stone', "Tio Cedinho's time"],
      REPAIRS.map(([n, lv, w, s]) => {
        const hours = cat.REPAIR_HOURS[n] ?? 0
        return [n, lv, reis(repairCoins(lv)), w, s, hours ? `${hours} h` : 'instant']
      }),
    ),
  )

  heading('### Food (all known from the start; making a dish needs its cooking level)')
  out.push(
    ...table(
      ['Dish', 'Cooking level', 'Ingredients', 'Energy', 'Buff kind', 'Buff', 'Lasts'],
      cat.RECIPES.map(([d, lv, i, e, k, b, h]) => [d, lv || '—', i, e, k, b, h ? `${h} h` : '—']),
    ),
  )
  const cookingLevels = range(2, cat.COOKING_MAX_LEVEL)
  out.push(
    ...table(
      ['Cooking level', ...cookingLevels.map(String)],
      [
        ['Total cooking XP', ...cookingLevels.map(cat.cookingXpForLevel)],
        ['XP per dish of that level', ...cookingLevels.map(cat.cookingXpPerDish)],
      ],
    ),
  )

  heading('### Fair')
  out.push(...table(['Item', 'Price'], cat.FAIR))

  heading('### Decoration')
  out.push(...table(['Family', 'Examples', "DAY at the player's level"], cat.DECOR_FAMILIES))

  heading('### Livro de Ouro (village donations)')
  out.push(
    ...table(
      ['Tier', ...DONATION_TIERS.map((t) => String(t + 1))],
      [['Cost (réis)', ...DONATION_TIERS.map((t) => reis(cat.donationTierCost(t)))]],
    ),
  )
  return out
}

if (isMain(import.meta.url)) console.log(itemTables().join('\n'))
