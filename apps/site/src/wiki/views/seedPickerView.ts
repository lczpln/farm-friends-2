/** The seed calculator in "Culturas": the player's Nível and goal in, the best seed to plant out. */
import { CROP_ROLE, CROP_ROLE_LOOK, MINUTE_MS, type CropRole } from '@ff2/shared'
import { placeIcons } from '../../icons'
import { SEED_PICKER } from '../constants'
import { coinify, durationLabel, el, icon } from '../dom'
import { duration, number, reis, reisRange } from '../format'
import { itemId } from '../itemLinks'
import type { CropCard } from '../model/crops'
import {
  bestSeeds,
  inClimate,
  usualProfit,
  type CropInClimate,
  type SeedGoal,
  type SeedWish,
} from '../model/seedPicker'
import { CROP_STAT, SEED_PICKER_TEXT as TEXT } from '../texts'
import { inColoursOf, roleTag, stat } from './cropParts'
import { heading3, paper } from './section'
import { medal } from './timelineView'

const GOALS: readonly { value: SeedGoal; label: string }[] = [
  { value: 'reis', label: CROP_ROLE_LOOK[CROP_ROLE.reis].name },
  { value: 'xp', label: CROP_ROLE_LOOK[CROP_ROLE.xp].name },
  { value: 'balance', label: TEXT.goals.balance },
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

interface NumberQuestion {
  id: string
  question: string
  /** What the two steps beside the field say aloud. */
  steps: readonly [less: string, more: string]
  first: number
  last: number
  value?: number
}

/**
 * A number, typed or stepped. One out of range goes back to what there is. A field that may stay empty starts so and steps
 * from `usual`; any other goes back to its last number when left empty.
 */
function numberField(
  { id, question, steps, first, last, value }: NumberQuestion,
  pick: (value: number | undefined) => void,
  usual?: number,
): HTMLElement {
  const input = el('input', { id, type: 'number', inputmode: 'numeric', min: String(first), max: String(last) })
  // The dash shows that the field may stay empty.
  if (usual !== undefined) input.placeholder = '–'
  let current = value
  const show = (): void => {
    input.value = current === undefined ? '' : String(current)
  }
  const set = (typed: number | undefined): void => {
    current = typed === undefined ? undefined : Math.min(last, Math.max(first, Math.round(typed)))
    less.disabled = current === first
    more.disabled = current === last
    pick(current)
  }
  const step = (by: number, sign: string, label: string): HTMLButtonElement => {
    const button = el('button', { class: 'wk-botao', type: 'button', 'aria-label': label }, sign)
    button.addEventListener('click', () => {
      set(current === undefined ? usual : current + by)
      show()
    })
    return button
  }
  const less = step(-1, '−', steps[0])
  const more = step(1, '+', steps[1])
  less.disabled = value === first
  show()
  input.addEventListener('input', () => {
    if (input.value) set(input.valueAsNumber)
    else if (usual !== undefined) set(undefined)
  })
  input.addEventListener('focus', () => input.select())
  input.addEventListener('change', show)
  return el(
    'div',
    { class: 'wk-pergunta wk-pergunta-numero' },
    el('label', { for: id }, question),
    el('div', { class: 'wk-opcoes wk-numero' }, less, input, more),
  )
}

const nameLink = (crop: CropCard): HTMLElement => el('a', { class: 'wk-coisa', href: `#${itemId(crop.id)}` }, crop.name)

/** The kind of seed whose colours mark the line that answers a goal. */
const GOAL_ROLE: Record<SeedGoal, CropRole> = { reis: CROP_ROLE.reis, xp: CROP_ROLE.xp, balance: CROP_ROLE.steady }

/** A profit that is an average has no cents. */
const usualReis = (crop: CropCard, { level }: SeedWish): string => reis(Math.round(usualProfit(crop, level)))

/** The card answers what was asked: the first wide line is what the seed was chosen by, in the goal's colours. Always three of them, so the card keeps its height. */
function figures(crop: CropCard, wish: SeedWish): { small?: HTMLElement; wide: HTMLElement[] } {
  const usual = stat(TEXT.usualProfit, usualReis(crop, wish))
  const profit = stat(TEXT.profitRange, reisRange(crop.profits))
  const xp = stat(CROP_STAT.xp, number(crop.xp))
  const [chosenBy, ...others] = wish.goal === 'xp' ? ([xp, usual, profit] as const) : ([usual, profit] as const)
  inColoursOf(GOAL_ROLE[wish.goal], chosenBy).classList.add('wk-destaque')
  if (wish.goal === 'reis')
    return { small: xp, wide: [chosenBy, ...others, stat(CROP_STAT.profitPerHour, reisRange(crop.profitsPerHour))] }
  return { wide: wish.goal === 'xp' ? [chosenBy, ...others] : [chosenBy, ...others, xp] }
}

/** Why this seed, at the temperature told, and what that temperature costs it. */
function whyText(crop: CropCard | CropInClimate, { goal, backInMs }: SeedWish, degrees: number | undefined): string {
  const inTime = backInMs === undefined ? '' : TEXT.readyIn(duration(backInMs))
  const where = degrees !== undefined ? TEXT.atDegrees(number(degrees)) : inTime ? '' : TEXT.ofLevel
  const cost = 'growsSlower' in crop && crop.growsSlower ? TEXT.slower(crop.maxStars) : ''
  return `${TEXT.why[goal]}${where}${inTime}.${cost}`
}

function bestCard(crop: CropCard, wish: SeedWish, degrees: number | undefined): HTMLElement {
  const { small, wide } = figures(crop, wish)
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
    el('p', {}, whyText(crop, wish, degrees)),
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

const runnerUp = (crop: CropCard, wish: SeedWish): HTMLElement =>
  el(
    'li',
    {},
    icon(crop.id),
    el('b', {}, nameLink(crop)),
    el(
      'div',
      {},
      el('span', {}, usualReis(crop, wish)),
      el('span', {}, `${number(crop.xp)} XP`),
      durationLabel(duration(crop.growMs)),
    ),
  )

/** There is always a seed: the radish is open to everyone and ripe before the shortest of the times. */
function answer(seeds: readonly CropCard[], wish: SeedWish, degrees: number | undefined): HTMLElement[] {
  const next = seeds.slice(1, 1 + SEED_PICKER.runnersUp)
  return [
    bestCard(seeds[0]!, wish, degrees),
    el(
      'div',
      { class: 'wk-outras' },
      el('b', {}, TEXT.next),
      el('ul', {}, ...next.map((crop) => runnerUp(crop, wish))),
    ),
  ]
}

export function seedPicker(cards: readonly CropCard[]): HTMLElement {
  const wish: SeedWish = { level: SEED_PICKER.levels.first, goal: GOALS[0]!.value }
  const result = el('div', { class: 'wk-resposta', 'aria-live': 'polite' })
  let degrees: number | undefined
  let crops = cards
  const update = (change: Partial<SeedWish>): void => {
    Object.assign(wish, change)
    result.replaceChildren(...answer(bestSeeds(crops, wish), wish, degrees))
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
        numberField(
          {
            ...SEED_PICKER.levels,
            id: 'calculadora-nivel',
            question: TEXT.level,
            steps: [TEXT.less, TEXT.more],
            value: wish.level,
          },
          (level) => update({ level }),
        ),
        numberField(
          {
            ...SEED_PICKER.degrees,
            id: 'calculadora-graus',
            question: TEXT.degrees,
            steps: [TEXT.cooler, TEXT.warmer],
          },
          (told) => {
            degrees = told
            crops = told === undefined ? cards : inClimate(cards, told)
            update({})
          },
          SEED_PICKER.degrees.usual,
        ),
        el('p', { class: 'wk-dica' }, TEXT.degreesHint),
        choice(TEXT.goal, 'wk-objetivos', GOALS, (goal) => update({ goal })),
        choice(TEXT.back, 'wk-tempos', TIMES, (backInMs) => update({ backInMs })),
      ),
      result,
      el('ul', { class: 'wk-nota' }, ...TEXT.notes.map((line) => el('li', {}, line))),
    ),
  )
}
