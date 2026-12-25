import {
  BALD_STYLE,
  BASE_COLOUR,
  CHARACTER_BODIES,
  STARTER_WEAR,
  colourOfWorn,
  isCovered,
  ownColourOf,
  variantOf,
  type CharacterBody,
  type CharacterLook,
  type CharacterTone,
  type StarterWearSlot,
  type WearChoice,
  type WearSlot,
} from '@ff2/shared'

/** The skin tones in the order the screen offers them, light to dark; undefined is the base tone, the one it starts with. */
const TONES: readonly (CharacterTone | undefined)[] = ['clara', undefined, 'morena', 'escura', 'retinta']
const BASE_TONE = TONES.indexOf(undefined)

/**
 * A row of the creation screen: the body, the skin, the hair style (`corte`), or a wear slot's colour or style.
 */
export type DraftRow = 'corpo' | 'pele' | 'corte' | 'blusa' | 'parte-baixo' | 'cor-chapeu' | WearSlot

/** One row of choices: what the screen steps through, and which one is picked. */
export interface DraftOption {
  id: DraftRow
  /** Choice ids: a body, a tone ('base' for none), a style, a colour, or 'sem'. */
  choices: readonly string[]
  /** NONE_PICKED for a place under a dress. */
  index: number
}

export const NO_ITEM_CHOICE = 'sem'
const NONE_PICKED = -1
/** The dice leave an optional place (beard, glasses, hat) empty this share of the time, however many items it has. */
const EMPTY_SHARE = 0.5
const STYLE_ROWS = { camisa: 'blusa', calca: 'parte-baixo' } as const
/** The hat's own row picks the hat, so its colour has another. */
const HAT_COLOUR_ROW = 'cor-chapeu'
/** The hat every new farmer starts the screen with. */
const STARTING_HAT = 'chapeu'
/** The slot whose items are offered as styles in the `corte` row. */
const STYLE_SLOT: WearSlot = 'cabelo'

/**
 * The character being made on the creation screen: one picked index per row, turned into a look only from what
 * STARTER_WEAR offers, so the result always passes isStarterLook.
 */
export class CharacterDraft {
  private bodyIndex = 0
  private toneIndex = BASE_TONE
  /** The hair style picked, kept across a change of body (every body may wear every style); unset: the body's own. */
  private style: string | undefined
  private readonly stylesBySlot = new Map<WearSlot, string>()
  /** The colour picked per slot, worn by whatever item stands there (`colourOf`). */
  private readonly colours = new Map<WearSlot, string>()

  constructor(look?: CharacterLook) {
    if (look) this.adopt(look)
    else this.stylesBySlot.set('chapeu', STARTING_HAT)
  }

  /** The same picks, apart from this draft (what the character would look like with one more pick). */
  copy(): CharacterDraft {
    const copy = new CharacterDraft()
    copy.bodyIndex = this.bodyIndex
    copy.toneIndex = this.toneIndex
    copy.style = this.style
    copy.stylesBySlot.clear()
    for (const [slot, style] of this.stylesBySlot) copy.stylesBySlot.set(slot, style)
    for (const [slot, colour] of this.colours) copy.colours.set(slot, colour)
    return copy
  }

  /** The rows on offer to the current body, in the screen's order. */
  options(): DraftOption[] {
    const options: DraftOption[] = [
      { id: 'corpo', choices: CHARACTER_BODIES, index: this.bodyIndex },
      { id: 'pele', choices: TONES.map((tone) => tone ?? BASE_COLOUR), index: this.toneIndex },
    ]
    const styles = this.styles()
    options.push({ id: 'corte', choices: styles, index: Math.max(0, styles.indexOf(this.styleChoice())) })
    for (const slot of STARTER_WEAR) {
      if (this.itemsOf(slot).length === 0) continue
      const item = this.styleFor(slot)
      if (slot.optional) {
        const choices = [NO_ITEM_CHOICE, ...this.itemsOf(slot)]
        options.push({ id: slot.slot, choices, index: choices.indexOf(item ?? NO_ITEM_CHOICE) })
        if (slot.slot === 'chapeu') options.push(this.colourOption(HAT_COLOUR_ROW, slot))
        continue
      }
      if ((slot.slot === 'calca' || slot.slot === 'camisa') && this.itemsOf(slot).length > 1) {
        const choices = this.itemsOf(slot)
        options.push({
          id: STYLE_ROWS[slot.slot],
          choices,
          index: this.isCovered(slot.slot) ? NONE_PICKED : Math.max(0, choices.indexOf(item ?? '')),
        })
      }
      options.push(this.colourOption(slot.slot, slot))
    }
    return options
  }

  /** The row `id` on offer now, if the current body has it. */
  option(id: DraftRow): DraftOption | undefined {
    return this.options().find((option) => option.id === id)
  }

  pick(row: DraftRow, index: number): void {
    if (row === 'corpo') this.bodyIndex = index
    else if (row === 'pele') this.toneIndex = index
    else if (row === 'corte') this.style = this.styles()[index]
    else if (row === 'blusa' || row === 'parte-baixo' || isOptional(row)) {
      const slot = row === 'blusa' ? 'camisa' : row === 'parte-baixo' ? 'calca' : row
      const style = this.option(row)?.choices[index]
      // trousers or a skirt take the dress off, back to a shirt
      if (this.isCovered(slot)) this.stylesBySlot.delete('camisa')
      if (style && style !== NO_ITEM_CHOICE) this.stylesBySlot.set(slot, style)
      else this.stylesBySlot.delete(slot)
    } else {
      const slot = slotOf(row === HAT_COLOUR_ROW ? 'chapeu' : row)
      const colour = slot.colours[index]
      if (colour !== undefined) this.colours.set(slot.slot, colour)
    }
  }

  /** The dice: the given rows (all by default) pick one of their choices at random (`random` gives [0, 1)). */
  randomize(rows?: readonly DraftRow[], random: () => number = Math.random): void {
    const rolls = (option: DraftOption) => !rows || rows.includes(option.id)
    // the body first: the other rows' choices (the hair styles' order, the beard) depend on it
    const body = this.options()[0]
    if (body && rolls(body)) this.pick(body.id, Math.floor(random() * body.choices.length))
    for (const option of this.options().slice(1)) {
      // picking what a rolled dress covers would take it off again
      const covered = option.id === STYLE_ROWS.calca && this.isCovered('calca')
      if (rolls(option) && !covered) this.pick(option.id, rollChoice(option.choices, random()))
    }
  }

  get body(): CharacterBody {
    return CHARACTER_BODIES[this.bodyIndex] ?? CHARACTER_BODIES[0]
  }

  look(): CharacterLook {
    const body = this.body
    const tone = TONES[this.toneIndex]
    const wearing: WearChoice[] = []
    for (const slot of STARTER_WEAR) {
      if (this.isCovered(slot.slot)) continue
      const item = this.styleFor(slot)
      // a bald head wears no hair item; the hair colour stays picked for the beard
      if (item === undefined) continue // not offered, or the "sem" choice
      const variant = variantOf(item, this.colourOf(slot.colourOf ? slotOf(slot.colourOf) : slot))
      wearing.push(variant === undefined ? { item } : { item, variant })
    }
    return tone === undefined ? { body, wearing } : { body, tone, wearing }
  }

  private isCovered(slot: WearSlot): boolean {
    const top = this.styleFor(slotOf('camisa'))
    return top !== undefined && isCovered(slot, [top])
  }

  private colourOption(id: DraftRow, slot: StarterWearSlot): DraftOption {
    return { id, choices: slot.colours, index: Math.max(0, slot.colours.indexOf(this.colourOf(slot))) }
  }

  /** The colour picked for a slot; until one is, the one its first item is drawn in, for all its items alike. */
  private colourOf(slot: StarterWearSlot): string {
    const first = this.itemsOf(slot)[0]
    return this.colours.get(slot.slot) ?? (first === undefined ? BASE_COLOUR : ownColourOf(first))
  }

  private styleFor(slot: StarterWearSlot): string | undefined {
    if (slot.slot === STYLE_SLOT) return this.styleItem()
    const choice = this.stylesBySlot.get(slot.slot)
    const items = this.itemsOf(slot)
    if (choice && items.includes(choice)) return choice
    return slot.optional ? undefined : items[0]
  }

  private itemsOf(slot: StarterWearSlot): readonly string[] {
    return slot.itemsByBody[this.body]
  }

  /** The `corte` row's choices: the body's hair items, then a bald head where the hair may be left bare. */
  private styles(): readonly string[] {
    const slot = slotOf(STYLE_SLOT)
    return slot.mayBeBare ? [...this.itemsOf(slot), BALD_STYLE] : this.itemsOf(slot)
  }

  private styleChoice(): string {
    const styles = this.styles()
    return this.style !== undefined && styles.includes(this.style) ? this.style : (styles[0] ?? BALD_STYLE)
  }

  /** The hair item worn, none for a bald head. */
  private styleItem(): string | undefined {
    const choice = this.styleChoice()
    return choice === BALD_STYLE ? undefined : choice
  }

  /** Starts from a saved look (back to the screen after a resize); unknown wear is ignored. */
  private adopt(look: CharacterLook): void {
    this.bodyIndex = Math.max(0, CHARACTER_BODIES.indexOf(look.body))
    this.toneIndex = TONES.indexOf(look.tone)
    for (const slot of STARTER_WEAR) {
      const items = slot.itemsByBody[look.body]
      const worn = look.wearing.find((choice) => items.includes(choice.item))
      if (slot.slot === STYLE_SLOT) this.style = worn ? worn.item : BALD_STYLE
      const colour = worn && colourOfWorn(slot, worn)
      if (worn) this.stylesBySlot.set(slot.slot, worn.item)
      if (!slot.colourOf && colour) this.colours.set(slot.slot, colour)
      // a bald head's hair colour is its beard's
      if (
        slot.colourOf &&
        colour &&
        !look.wearing.some((choice) => slotOf(slot.colourOf!).itemsByBody[look.body].includes(choice.item))
      )
        this.colours.set(slot.colourOf, colour)
    }
  }
}

/** A place that may stay empty: its row picks the item worn there, "sem" first. */
const isOptional = (row: DraftRow): row is WearSlot => STARTER_WEAR.some((slot) => slot.slot === row && slot.optional)

/** The choice a roll in [0, 1) lands on. */
function rollChoice(choices: readonly string[], roll: number): number {
  if (choices[0] !== NO_ITEM_CHOICE) return Math.floor(roll * choices.length)
  if (roll < EMPTY_SHARE) return 0
  return 1 + Math.floor(((roll - EMPTY_SHARE) / (1 - EMPTY_SHARE)) * (choices.length - 1))
}

function slotOf(id: WearSlot): StarterWearSlot {
  const slot = STARTER_WEAR.find((entry) => entry.slot === id)
  if (!slot) throw new Error(`no starter wear slot "${id}"`)
  return slot
}
