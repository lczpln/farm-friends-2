import {
  CHARACTER_BODIES,
  CHARACTER_TONES,
  STARTER_WEAR,
  type CharacterBody,
  type CharacterLook,
  type CharacterTone,
  type StarterWearSlot,
  type WearChoice,
} from '@ff2/shared'

/** The skin tones in the order the screen offers them: the base tone (no variant) first. */
const TONES: readonly (CharacterTone | undefined)[] = [undefined, ...CHARACTER_TONES]

/** One row of choices: what the screen steps through, and which one is picked. */
export interface DraftOption {
  id: 'corpo' | 'pele' | StarterWearSlot['slot']
  /** Choice ids: a body, a tone ('base' for none), a wear variant ('base' for the item's own colours) or 'sem'. */
  choices: readonly string[]
  index: number
}

export const BASE_CHOICE = 'base'
export const NO_ITEM_CHOICE = 'sem'

const choiceOf = (variant: string | undefined) => variant ?? BASE_CHOICE

/**
 * The character being made on the creation screen: one picked index per row (body, skin, each starter wear slot),
 * turned into a look only from what STARTER_WEAR offers, so the result always passes isStarterLook.
 */
export class CharacterDraft {
  private bodyIndex = 0
  private toneIndex = 0
  private readonly wearIndex = new Map<StarterWearSlot['slot'], number>()

  constructor(look?: CharacterLook) {
    if (look) this.adopt(look)
  }

  options(): DraftOption[] {
    return [
      { id: 'corpo', choices: CHARACTER_BODIES, index: this.bodyIndex },
      { id: 'pele', choices: TONES.map(choiceOf), index: this.toneIndex },
      ...STARTER_WEAR.map((slot) => ({
        id: slot.slot,
        choices: [...slot.variants.map(choiceOf), ...(slot.optional ? [NO_ITEM_CHOICE] : [])],
        index: this.wearIndex.get(slot.slot) ?? 0,
      })),
    ]
  }

  pick(option: DraftOption['id'], index: number): void {
    if (option === 'corpo') this.bodyIndex = index
    else if (option === 'pele') this.toneIndex = index
    else this.wearIndex.set(option, index)
  }

  /** The dice: every row picks one of its choices at random (`random` gives [0, 1), Math.random by default). */
  randomize(random: () => number = Math.random): void {
    for (const option of this.options()) this.pick(option.id, Math.floor(random() * option.choices.length))
  }

  get body(): CharacterBody {
    return CHARACTER_BODIES[this.bodyIndex] ?? CHARACTER_BODIES[0]
  }

  look(): CharacterLook {
    const body = this.body
    const tone = TONES[this.toneIndex]
    const wearing: WearChoice[] = []
    for (const slot of STARTER_WEAR) {
      const index = this.wearIndex.get(slot.slot) ?? 0
      if (index >= slot.variants.length) continue // the "sem" choice of an optional slot
      const variant = slot.variants[index]
      const item = slot.itemByBody[body]
      wearing.push(variant === undefined ? { item } : { item, variant })
    }
    return tone === undefined ? { body, wearing } : { body, tone, wearing }
  }

  /** Starts from a saved look (back to the screen after a resize); unknown wear is ignored. */
  private adopt(look: CharacterLook): void {
    this.bodyIndex = Math.max(0, CHARACTER_BODIES.indexOf(look.body))
    this.toneIndex = Math.max(0, TONES.indexOf(look.tone))
    for (const slot of STARTER_WEAR) {
      const worn = look.wearing.find((choice) => choice.item === slot.itemByBody[look.body])
      const index = worn ? slot.variants.indexOf(worn.variant) : slot.optional ? slot.variants.length : 0
      this.wearIndex.set(slot.slot, Math.max(0, index))
    }
  }
}
