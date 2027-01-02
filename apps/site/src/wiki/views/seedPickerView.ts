/** The seed calculator in "Culturas": the player's Nível and goal in, the best seed to plant out. */
import { BIOMES, BIOME_TEXT, CROP_ROLE, CROP_ROLE_LOOK, MINUTE_MS, brazilMonth, type Biome } from '@ff2/shared'
import { placeIcons } from '../../icons'
import { SEED_PICKER } from '../constants'
import { monthOf } from '../calendarWords'
import { coinify, durationLabel, el, icon } from '../dom'
import { duration, number, reis, reisRange } from '../format'
import { itemId } from '../itemLinks'
import type { CropCard } from '../model/crops'
import { bestSeeds, inClimate, type CropInClimate, type SeedGoal, type SeedWish } from '../model/seedPicker'
import { CROP_STAT, SEED_PICKER_TEXT as TEXT } from '../texts'
import { roleTag, stat } from './cropParts'
import { heading3, note, paper } from './section'
import { medal } from './timelineView'

const GOALS: readonly { value: SeedGoal; label: string }[] = [
  { value: 'reis', label: CROP_ROLE_LOOK[CROP_ROLE.reis].name },
  { value: 'xp', label: CROP_ROLE_LOOK[CROP_ROLE.xp].name },
  { value: 'balance', label: TEXT.goals.balance },
]
const FARMS: readonly { value: Biome | undefined; label: string }[] = [
  { value: undefined, label: TEXT.anyFarm },
  ...BIOMES.map((biome) => ({ value: biome, label: BIOME_TEXT[biome].name })),
]
const TIMES: readonly { value: number | undefined; label: string }[] = [
  { value: undefined, label: TEXT.anyTime },
  ...SEED_PICKER.backInMinutes.map((minutes) => ({
    value: minutes * MINUTE_MS,
    label: duration(minutes * MINUTE_MS),
  })),
]

/** A question over its answers, one of them pressed: the first at the start. */
function choice<T>(
  question: string,
  layout: string,
  options: readonly { value: T; label: string }[],
  pick: (value: T) => void,
): HTMLElement {
  const buttons = options.map(({ value, label }, place) => {
    const button = el('button', { class: 'wk-botao', type: 'button', 'aria-pressed': String(place === 0) }, label)
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      pick(value)
    })
    return button
  })
  return el(
    'div',
    { class: 'wk-pergunta', role: 'group', 'aria-label': question },
    el('b', {}, question),
    el('div', { class: `wk-opcoes ${layout}` }, ...buttons),
  )
}

/** The Nível, typed or stepped. A field left empty or out of range goes back to a Nível that exists. */
function levelField(level: number, pick: (level: number) => void): HTMLElement {
  const { first, last } = SEED_PICKER.levels
  const input = el('input', {
    id: 'calculadora-nivel',
    type: 'number',
    inputmode: 'numeric',
    min: String(first),
    max: String(last),
    value: String(level),
  })
  let current = level
  const set = (typed: number): void => {
    current = Math.min(last, Math.max(first, Math.round(typed)))
    less.disabled = current === first
    more.disabled = current === last
    pick(current)
  }
  const step = (by: number, sign: string, label: string): HTMLButtonElement => {
    const button = el('button', { class: 'wk-botao', type: 'button', 'aria-label': label }, sign)
    button.addEventListener('click', () => {
      set(current + by)
      input.value = String(current)
    })
    return button
  }
  const less = step(-1, '−', TEXT.less)
  const more = step(1, '+', TEXT.more)
  less.disabled = level === first
  input.addEventListener('input', () => {
    if (input.value) set(input.valueAsNumber)
  })
  input.addEventListener('focus', () => input.select())
  input.addEventListener('change', () => (input.value = String(current)))
  return el(
    'div',
    { class: 'wk-pergunta wk-pergunta-nivel' },
    el('label', { for: input.id }, TEXT.level),
    el('div', { class: 'wk-opcoes wk-nivel' }, less, input, more),
  )
}

const nameLink = (crop: CropCard): HTMLElement => el('a', { class: 'wk-coisa', href: `#${itemId(crop.id)}` }, crop.name)

/** The card answers what was asked: the goal has the wide lines, and what it is not about a small box. */
function figures(crop: CropCard, goal: SeedGoal): { small?: HTMLElement; wide: HTMLElement[] } {
  const profit = stat(CROP_STAT.profit, reisRange(crop.profits))
  const xp = stat(CROP_STAT.xp, number(crop.xp))
  if (goal === 'reis')
    return { small: xp, wide: [profit, stat(CROP_STAT.profitPerHour, reisRange(crop.profitsPerHour))] }
  return { wide: goal === 'xp' ? [xp, profit] : [profit, xp] }
}

/** Why this seed, in the month's climate once the kind of farm is told, and what that climate costs it. */
function whyText(crop: CropCard | CropInClimate, { goal, backInMs }: SeedWish, month: number): string {
  const isInClimate = 'growsSlower' in crop
  const inTime = backInMs === undefined ? '' : TEXT.readyIn(duration(backInMs))
  const where = isInClimate ? TEXT.inMonth(monthOf(month)) : inTime ? '' : TEXT.ofLevel
  const cost = isInClimate && crop.growsSlower ? TEXT.slower(crop.maxStars) : ''
  return `${TEXT.why[goal]}${inTime}${where}.${cost}`
}

function bestCard(crop: CropCard, wish: SeedWish, month: number): HTMLElement {
  const { small, wide } = figures(crop, wish.goal)
  return el(
    'div',
    { class: 'wk-melhor' },
    el(
      'div',
      { class: 'wk-alto' },
      icon(crop.id),
      el('div', {}, el('small', {}, TEXT.best), el('b', {}, nameLink(crop)), roleTag(crop.role)),
      medal(crop.level, CROP_STAT.level),
    ),
    el('p', {}, whyText(crop, wish, month)),
    el(
      'div',
      { class: 'wk-stats' },
      stat(CROP_STAT.grow, durationLabel(duration(crop.growMs))),
      stat(CROP_STAT.seed, reis(crop.seedPrice)),
      small,
    ),
    el('div', { class: 'wk-stats wk-stats-lucro' }, ...wide),
  )
}

const runnerUp = (crop: CropCard): HTMLElement =>
  el(
    'li',
    {},
    icon(crop.id),
    el('b', {}, nameLink(crop)),
    el(
      'div',
      {},
      el('span', {}, reisRange(crop.profits)),
      el('span', {}, `${number(crop.xp)} XP`),
      durationLabel(duration(crop.growMs)),
    ),
  )

/** There is always a seed: the radish is open to everyone and ripe before the shortest of the times. */
function answer(seeds: readonly CropCard[], wish: SeedWish, month: number): HTMLElement[] {
  const next = seeds.slice(1, 1 + SEED_PICKER.runnersUp)
  return [
    bestCard(seeds[0]!, wish, month),
    el('div', { class: 'wk-outras' }, el('b', {}, TEXT.next), el('ul', {}, ...next.map(runnerUp))),
  ]
}

export function seedPicker(cards: readonly CropCard[]): HTMLElement {
  const wish: SeedWish = { level: SEED_PICKER.levels.first, goal: GOALS[0]!.value }
  const result = el('div', { class: 'wk-resposta', 'aria-live': 'polite' })
  const month = brazilMonth(Date.now())
  let crops = cards
  const update = (change: Partial<SeedWish>): void => {
    Object.assign(wish, change)
    result.replaceChildren(...answer(bestSeeds(crops, wish), wish, month))
    coinify(result)
    void placeIcons(result)
  }
  update({})
  return paper(
    heading3(TEXT.title, 'broto'),
    el('p', {}, TEXT.intro),
    el(
      'div',
      { class: 'wk-calculadora' },
      el(
        'div',
        {},
        levelField(wish.level, (level) => update({ level })),
        choice(TEXT.farm, 'wk-fazendas', FARMS, (biome) => {
          crops = biome ? inClimate(cards, biome, month) : cards
          update({})
        }),
        choice(TEXT.goal, 'wk-objetivos', GOALS, (goal) => update({ goal })),
        choice(TEXT.back, 'wk-tempos', TIMES, (backInMs) => update({ backInMs })),
      ),
      result,
      note(TEXT.note),
    ),
  )
}
