import {
  atDensity,
  CHARACTER_NAME_MAX_LENGTH,
  FACINGS,
  validateCharacterName,
  type CharacterLook,
  type Facing,
} from '@ff2/shared'
import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nameErrorText } from '../../account/nameErrorText'
import { CharacterDraft, NO_ITEM_CHOICE, type DraftRow } from '../../character/CharacterDraft'
import { SOUND } from '../../constants/audio'
import {
  BODY_LABEL,
  CHARACTER_OPTION_LABEL,
  CHARACTER_STEPS,
  HAIR_STYLE_LABEL,
  HAT_ITEM,
  STEP_DOTS,
  STEP_FADE_MS,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  HUD_FONT_KEY,
  LAYOUT,
  NAME_PROBLEM_TEXT,
  NO_ITEM_LABEL,
  TONE_SWATCH,
  GARMENT_LABEL,
  WEAR_VARIANT_LABEL,
} from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { GameAudio } from '../../audio/GameAudio'
import { ArrowSelector } from '../../ui/ArrowSelector'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { MessageLine, addText } from '../../ui/entryText'
import { addIcon } from '../../ui/icons'
import { PictureButton } from '../../ui/PictureButton'
import { TextField } from '../../ui/TextField'
import { CharacterPreview } from './CharacterPreview'
import { addLiveBackdrop } from './LiveBackdrop'
import { addBackdrop, addLowerVeil, fadeIn, goToStep, relayoutOnResize } from './entryScreen'

/** The farm behind the name field and the panel is dimmed so they stand out; the sky and the farmer keep the daylight. */
const BACKDROP_VEIL_ALPHA = 0.35
/** The dimming fades in over this height above the name field (the farmer stands over it, undimmed). */
const BACKDROP_VEIL_FADE = atDensity(24)
/** Rows whose change is a change of clothes (the cloth sound); body and skin are not. */
const BODY_ROWS: ReadonlySet<DraftRow> = new Set(['corpo', 'pele'])
const DICE_ICON = 'dado'
/** Curved arrows turn the farmer; the straight ones step through the options. */
const TURN_ICON = { left: 'girar-esquerda', right: 'girar-direita' } as const
const PENCIL_ICON = 'lapis'
const BACK_ICON = 'seta-esquerda'

interface CharacterSceneData {
  look?: CharacterLook
  facing?: Facing
  name?: string
  step?: number
}

type CharacterStep = (typeof CHARACTER_STEPS)[number]

/** What a choice reads as on the panel. */
function choiceLabel(option: DraftRow, choice: string): string {
  if (choice === NO_ITEM_CHOICE) return NO_ITEM_LABEL
  if (option === 'corpo') return BODY_LABEL[choice as keyof typeof BODY_LABEL]
  if (option === 'pele') return ''
  if (option === 'blusa' || option === 'parte-baixo') return GARMENT_LABEL[choice] ?? choice
  if (option === 'corte') return HAIR_STYLE_LABEL[choice] ?? choice
  return WEAR_VARIANT_LABEL[option][choice] ?? choice
}

/**
 * Character creation in three steps (Lucas 2026-12-10): name and body, hair and skin, clothes. The farmer stands and
 * turns above them all the while (the paperdoll, twice its size); each step lays its rows on a paper with arrows,
 * three dots under the banner say where the player is, the round arrow goes back and the plank goes on. The first
 * step moves on only with a valid name (unique among players, checked on saving); "Pronto" on the last saves both.
 */
export class CharacterScene extends Phaser.Scene {
  private draft!: CharacterDraft
  private preview!: CharacterPreview
  private audio!: GameAudio
  private facing: Facing = FACINGS[0]
  private name = ''
  private stepIndex = 0
  private readonly selectors = new Map<DraftRow, ArrowSelector>()
  /** What the current step drew (rebuilt on every step), its name field apart: it has a page element of its own. */
  private stepLayer?: Phaser.GameObjects.Container
  private nameField?: TextField
  private status!: MessageLine
  private next!: PictureButton
  private lift = 0
  private centreX = 0

  constructor() {
    super(SCENE_KEY.character)
  }

  init(data: CharacterSceneData): void {
    this.draft = new CharacterDraft(data.look)
    this.facing = data.facing ?? FACINGS[0]
    this.name = data.name ?? ''
    this.stepIndex = data.step ?? 0
  }

  create(): void {
    fadeIn(this)
    this.audio = new GameAudio(this)
    this.audio.load([SOUND.tap, SOUND.confirm, SOUND.denied, SOUND.cloth, SOUND.dice])
    playButtonSounds(this, this.audio)
    if (!addLiveBackdrop(this, ENTRY_SCENE.titleBackdrop)) addBackdrop(this, ENTRY_SCENE.titleBackdrop)
    this.centreX = this.scale.width / 2
    this.lift = this.shortScreenLift()
    const previewFoot = this.previewFoot
    addLowerVeil(this, previewFoot + LAYOUT.panelGap, BACKDROP_VEIL_FADE, BACKDROP_VEIL_ALPHA, ENTRY_DEPTH.backdrop + 1)
    this.preview = new CharacterPreview(
      this,
      this.shownLook(),
      this.facing,
      Math.round(this.centreX),
      previewFoot,
      LAYOUT.previewScale,
    )
    this.addTurnButtons(this.centreX, previewFoot)
    this.showStep(false)
    relayoutOnResize(
      this,
      () =>
        ({
          look: this.draft.look(),
          facing: this.preview.facing,
          name: this.nameField?.value ?? this.name,
          step: this.stepIndex,
        }) satisfies CharacterSceneData,
    )
  }

  private get step(): CharacterStep {
    return CHARACTER_STEPS[this.stepIndex] ?? CHARACTER_STEPS[0]
  }

  private get previewFoot(): number {
    return LAYOUT.previewFoot - this.lift
  }

  /** Lays out the current step under the farmer; `fade` fades it in (a step change, not the screen's first frame). */
  private showStep(fade: boolean): void {
    this.clearStep()
    const layer = this.add.container(0, 0).setDepth(ENTRY_DEPTH.widgets)
    this.stepLayer = layer
    const before = this.children.list.length
    const centreX = this.centreX
    if (this.lift === 0) this.addBanner()
    let top = this.previewFoot + LAYOUT.panelGap
    if (this.step.askName) top = this.addNameField(top) + LAYOUT.panelGap
    const panel = this.add.image(centreX, 0, this.step.dice ? ENTRY_SCENE.optionsPanel : ENTRY_SCENE.shortPanel)
    panel.y = top + Math.round(panel.height / 2)
    this.addOptionRows(panel)
    if (this.step.dice) this.addDice(panel)
    const buttonsY = panel.y + Math.round(panel.height / 2) + LAYOUT.panelGap
    this.addStepButtons(buttonsY)
    this.status = new MessageLine(this, centreX, buttonsY + this.next.height + LAYOUT.textLineGap, HUD_FONT_KEY, 0)
    // everything the step added to the scene goes in its layer (the name field's parts keep their own depth)
    const fieldParts = new Set<Phaser.GameObjects.GameObject>(this.nameField?.parts() ?? [])
    for (const child of this.children.list.slice(before))
      if (child !== layer && !fieldParts.has(child)) layer.add(child)
    this.showReady()
    if (!fade) return
    layer.setAlpha(0)
    this.tweens.add({ targets: layer, alpha: 1, duration: STEP_FADE_MS })
  }

  private clearStep(): void {
    if (this.nameField) {
      this.name = this.nameField.value
      this.nameField.destroy()
      this.nameField = undefined
    }
    this.selectors.clear()
    this.stepLayer?.destroy()
    this.stepLayer = undefined
  }

  /** The banner with the step's title and the progress dots under it (left out on a short screen). */
  private addBanner(): void {
    const centreX = this.centreX
    const banner = this.add.image(centreX, 0, ENTRY_SCENE.banner)
    banner.y = LAYOUT.bannerTop + Math.round(banner.height / 2)
    addText(this, centreX, banner.y, HUD_FONT_KEY, this.step.title, 0.5, 0.5)
    const dotsY = banner.y + Math.round(banner.height / 2) + STEP_DOTS.belowBanner
    const firstX = Math.round(centreX - ((CHARACTER_STEPS.length - 1) * STEP_DOTS.spacing) / 2)
    CHARACTER_STEPS.forEach((_, index) =>
      addIcon(
        this,
        firstX + index * STEP_DOTS.spacing,
        dotsY,
        index <= this.stepIndex ? STEP_DOTS.done : STEP_DOTS.todo,
      ),
    )
  }

  /** The name field from `top`; returns its bottom. */
  private addNameField(top: number): number {
    const fieldHeight = this.textures.getFrame(ENTRY_SCENE.textField).height
    const field = new TextField(
      this,
      this.centreX,
      top + Math.round(fieldHeight / 2),
      ENTRY_TEXT.characterNamePlaceholder,
      CHARACTER_NAME_MAX_LENGTH,
      () => this.goOn(),
    )
    field.value = this.name
    field.setDepth(ENTRY_DEPTH.widgets).addIcon(PENCIL_ICON)
    field.onInput(() => this.showReady())
    this.nameField = field
    return top + fieldHeight
  }

  private addTurnButtons(centreX: number, previewFoot: number): void {
    const y = previewFoot - LAYOUT.turnButtonAboveFoot
    const turn = (dx: number, icon: string, step: number) => {
      const button = new PictureButton(
        this,
        centreX + dx,
        y,
        ENTRY_SCENE.roundButton,
        step > 0 ? 'Girar >' : 'Girar <',
        null,
        () => this.preview.turn(step),
        addIcon(this, 0, 0, icon),
      )
      button.container.setDepth(ENTRY_DEPTH.widgets)
    }
    turn(-LAYOUT.turnButtonOffsetX, TURN_ICON.left, -1)
    turn(LAYOUT.turnButtonOffsetX, TURN_ICON.right, 1)
  }

  private addOptionRows(panel: Phaser.GameObjects.Image): void {
    const left = panel.x - Math.floor(panel.width / 2)
    const firstRowY = panel.y - Math.floor(panel.height / 2) + LAYOUT.optionsTop + LAYOUT.optionRowHeight / 2
    let row = 0
    for (const id of this.step.rows) {
      const option = this.draft.option(id)
      if (!option) continue // a row this body has not (the beard)
      const style = id === 'blusa' || id === 'parte-baixo'
      const pairedColor =
        (id === 'camisa' && this.draft.option('blusa')) || (id === 'calca' && this.draft.option('parte-baixo'))
      const selector = new ArrowSelector(
        this,
        left,
        Math.round(firstRowY + row * LAYOUT.optionRowHeight),
        CHARACTER_OPTION_LABEL[id],
        option.choices.map((choice) => choiceLabel(id, choice)),
        option.index,
        (index) => this.pick(id, index),
        style ? 'style' : pairedColor ? 'color' : id === 'pele' ? 'tone' : 'regular',
        id === 'pele' ? option.choices.map((tone) => TONE_SWATCH[tone]!) : undefined,
      )
      this.selectors.set(id, selector)
      if (!style) row += 1
    }
  }

  /** "Sortear": a small wood button with the dice, centred at the paper's foot (one thumb's reach on a phone). */
  private addDice(panel: Phaser.GameObjects.Image): void {
    const y = panel.y + Math.floor(panel.height / 2) - LAYOUT.randomButtonFromBottom
    const icon = addIcon(this, 0, 0, DICE_ICON)
    const dice = new PictureButton(
      this,
      panel.x,
      y,
      ENTRY_SCENE.smallButton,
      ENTRY_TEXT.randomLook,
      HUD_FONT_KEY,
      () => this.randomize(),
      icon,
    ).placeIconBeforeLabel(icon, LAYOUT.iconLabelGap)
    dice.sound = SOUND.dice
  }

  /** The plank that goes on ("Próximo", "Pronto" on the last step) and, after the first, the round arrow back. */
  private addStepButtons(top: number): void {
    const last = this.stepIndex === CHARACTER_STEPS.length - 1
    const withBack = this.stepIndex > 0
    // with the back arrow, the arrow and the plank are centred together
    const backRoom = LAYOUT.roundButtonHalf * 2 + LAYOUT.backButtonGap
    this.next = new PictureButton(
      this,
      this.centreX + (withBack ? Math.round(backRoom / 2) : 0),
      top,
      ENTRY_SCENE.button,
      last ? ENTRY_TEXT.ready : ENTRY_TEXT.nextStep,
      HUD_FONT_KEY,
      () => this.goOn(),
    )
    this.next.container.y += Math.round(this.next.height / 2)
    // its sound says whether it was taken: confirm or tap, or refused for want of a name
    this.next.sound = null
    if (!withBack) return
    const back = new PictureButton(
      this,
      this.next.container.x - Math.round(this.next.width / 2) - LAYOUT.backButtonGap - LAYOUT.roundButtonHalf,
      this.next.container.y,
      ENTRY_SCENE.roundButton,
      ENTRY_TEXT.previousStep,
      null,
      () => this.goTo(this.stepIndex - 1),
      addIcon(this, 0, 0, BACK_ICON),
    )
    back.container.setDepth(ENTRY_DEPTH.widgets)
  }

  private randomize(): void {
    this.draft.randomize(this.step.rows)
    for (const [id, selector] of this.selectors) {
      const option = this.draft.option(id)
      if (option) selector.show(option.index)
    }
    this.preview.setLook(this.shownLook())
  }

  private pick(row: DraftRow, index: number): void {
    this.draft.pick(row, index)
    this.preview.setLook(this.shownLook())
    if (!BODY_ROWS.has(row)) this.audio.play(SOUND.cloth)
    // the beard's row comes and goes with the body
    if (row === 'corpo') this.showStep(false)
  }

  /** The first step goes on only with a name; the dimmed plank still answers (a press shakes the field). */
  private showReady(): void {
    if (!this.nameField) {
      this.next.setDimmed(false)
      return
    }
    const ready = validateCharacterName(this.nameField.value).ok
    const woke = ready && this.next.dimmed
    this.next.setDimmed(!ready)
    if (!woke) return
    this.next.popReady()
    this.audio.play(SOUND.tap)
  }

  private goOn(): void {
    if (this.nameField) {
      const check = validateCharacterName(this.nameField.value)
      if (!check.ok) {
        this.status.set(NAME_PROBLEM_TEXT[check.problem])
        this.audio.play(SOUND.denied)
        this.nameField.shake()
        this.nameField.focus()
        return
      }
    }
    if (this.stepIndex === CHARACTER_STEPS.length - 1) {
      void this.save()
      return
    }
    this.audio.play(SOUND.tap)
    this.goTo(this.stepIndex + 1)
  }

  private goTo(step: number): void {
    const hatWasOff = this.step.hatOff
    this.stepIndex = Phaser.Math.Clamp(step, 0, CHARACTER_STEPS.length - 1)
    this.showStep(true)
    if (this.step.hatOff !== hatWasOff) this.preview.setLook(this.shownLook())
  }

  /** The look on the farmer now: the draft's, without the hat on a step that takes it off. */
  private shownLook(): CharacterLook {
    const look = this.draft.look()
    if (!this.step.hatOff) return look
    return { ...look, wearing: look.wearing.filter((worn) => worn.item !== HAT_ITEM) }
  }

  /**
   * How far the screen is too short for the whole column (preview, the tallest step, its plank and message line), up to
   * the title's room: on such a screen the title is left out and the rest moves up by this much.
   */
  private shortScreenLift(): number {
    const frame = (key: string) => this.textures.getFrame(key).height
    const nameStep = frame(ENTRY_SCENE.textField) + LAYOUT.panelGap + frame(ENTRY_SCENE.shortPanel)
    const stepHeight = Math.max(nameStep, frame(ENTRY_SCENE.optionsPanel))
    const bottom =
      LAYOUT.previewFoot +
      LAYOUT.panelGap * 2 +
      stepHeight +
      frame(ENTRY_SCENE.button) +
      LAYOUT.textLineGap +
      LAYOUT.statusLineHeight
    const tooTall = bottom + LAYOUT.margin - this.scale.height
    return tooTall <= 0 ? 0 : Math.min(tooTall, LAYOUT.titleRoom)
  }

  private async save(): Promise<void> {
    const look = this.draft.look()
    const check = validateCharacterName(this.name)
    if (!check.ok) {
      this.goTo(0)
      return
    }
    this.audio.play(SOUND.confirm)
    this.next.setEnabled(false)
    this.status.set(ENTRY_TEXT.saving)
    try {
      await accountGateway().saveCharacter(check.name, look)
      goToStep(this, 'farm-creation', { character: look, farm: null })
    } catch (error) {
      this.status.set(nameErrorText(error))
      this.next.setEnabled(true)
    }
  }
}
