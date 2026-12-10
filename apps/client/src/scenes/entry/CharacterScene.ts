import { CHARACTER_NAME_MAX_LENGTH, FACINGS, validateCharacterName, type CharacterLook, type Facing } from '@ff2/shared'
import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nameErrorText } from '../../account/nameErrorText'
import { CharacterDraft, NO_ITEM_CHOICE, type DraftOption } from '../../character/CharacterDraft'
import { CHARACTER_CYCLE, ENTRY_DOLL_CYCLES } from '../../constants/character'
import {
  BODY_LABEL,
  CHARACTER_OPTION_LABEL,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  HUD_FONT_KEY,
  LAYOUT,
  NAME_PROBLEM_TEXT,
  NO_ITEM_LABEL,
  TONE_LABEL,
  WEAR_VARIANT_LABEL,
} from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { Paperdoll } from '../../entities/Paperdoll'
import { ArrowSelector } from '../../ui/ArrowSelector'
import { MessageLine, addText } from '../../ui/entryText'
import { addIcon } from '../../ui/icons'
import { PictureButton } from '../../ui/PictureButton'
import { TextField } from '../../ui/TextField'
import { addBackdrop, addVeil, fadeIn, goToStep, relayoutOnResize } from './entryScreen'

/** The farm behind the character is dimmed, so the farmer and the panel stand out. */
const BACKDROP_VEIL_ALPHA = 0.35

interface CharacterSceneData {
  look?: CharacterLook
  facing?: Facing
  name?: string
}

/** What a choice reads as on the panel. */
function choiceLabel(option: DraftOption['id'], choice: string): string {
  if (choice === NO_ITEM_CHOICE) return NO_ITEM_LABEL
  if (option === 'corpo') return BODY_LABEL[choice as keyof typeof BODY_LABEL]
  if (option === 'pele') return TONE_LABEL[choice as keyof typeof TONE_LABEL]
  return WEAR_VARIANT_LABEL[option][choice] ?? choice
}

/**
 * Character creation: the farmer turns in front of the player (the paperdoll, twice its size), a paper panel lists
 * body, skin and each piece of starter clothing with arrows, a field takes the farmer's name (unique among players),
 * and "Pronto" saves both.
 */
export class CharacterScene extends Phaser.Scene {
  private draft!: CharacterDraft
  private doll!: Paperdoll
  private facing: Facing = FACINGS[0]
  private status!: MessageLine
  private done!: PictureButton
  private nameField!: TextField
  private name = ''

  constructor() {
    super(SCENE_KEY.character)
  }

  init(data: CharacterSceneData): void {
    this.draft = new CharacterDraft(data.look)
    this.facing = data.facing ?? FACINGS[0]
    this.name = data.name ?? ''
  }

  create(): void {
    fadeIn(this)
    addBackdrop(this, ENTRY_SCENE.titleBackdrop)
    addVeil(this, BACKDROP_VEIL_ALPHA, ENTRY_DEPTH.backdrop + 1)
    const centreX = this.scale.width / 2
    const fieldHeight = this.textures.getFrame(ENTRY_SCENE.textField).height
    const lift = this.shortScreenLift(fieldHeight)
    const previewFoot = LAYOUT.previewFoot - lift

    // On a short screen the title goes, and everything moves up into its room.
    if (lift === 0) {
      const banner = this.add.image(centreX, 0, ENTRY_SCENE.banner).setDepth(ENTRY_DEPTH.widgets)
      banner.y = LAYOUT.bannerTop + Math.round(banner.height / 2)
      addText(this, centreX, banner.y, HUD_FONT_KEY, ENTRY_TEXT.characterTitle, 0.5, 0.5).setDepth(ENTRY_DEPTH.widgets)
    }

    this.doll = new Paperdoll(this, this.draft.look(), ENTRY_DOLL_CYCLES)
    this.doll.sprite
      .setPosition(Math.round(centreX), previewFoot)
      .setScale(LAYOUT.previewScale)
      .setDepth(ENTRY_DEPTH.characters)
    this.doll.play(CHARACTER_CYCLE.idle, this.facing)
    this.addTurnButtons(centreX, previewFoot)

    const nameFieldY = previewFoot + LAYOUT.panelGap + Math.round(fieldHeight / 2)
    this.nameField = new TextField(
      this,
      centreX,
      nameFieldY,
      ENTRY_TEXT.characterNamePlaceholder,
      CHARACTER_NAME_MAX_LENGTH,
      () => void this.save(),
    )
    this.nameField.value = this.name
    this.nameField.setDepth(ENTRY_DEPTH.widgets)

    const panel = this.add.image(centreX, 0, ENTRY_SCENE.optionsPanel).setDepth(ENTRY_DEPTH.widgets)
    panel.y = nameFieldY + Math.round(this.nameField.height / 2) + LAYOUT.panelGap + Math.round(panel.height / 2)
    this.addOptionRows(panel)

    const doneY = panel.y + panel.height / 2 + LAYOUT.panelGap
    this.done = new PictureButton(
      this,
      centreX,
      doneY,
      ENTRY_SCENE.button,
      ENTRY_TEXT.ready,
      HUD_FONT_KEY,
      () => void this.save(),
    )
    this.done.container.y += Math.round(this.done.height / 2)
    this.done.container.setDepth(ENTRY_DEPTH.widgets)
    this.status = new MessageLine(this, centreX, doneY + this.done.height + LAYOUT.textLineGap, HUD_FONT_KEY, 0)
    this.status.line.setDepth(ENTRY_DEPTH.widgets)
    relayoutOnResize(
      this,
      () => ({ look: this.draft.look(), facing: this.facing, name: this.nameField.value }) satisfies CharacterSceneData,
    )
  }

  /**
   * How far the screen is too short for the whole column (preview, name, options, "Pronto" and its message line), up to
   * the title's room: on such a screen the title is left out and the rest moves up by this much.
   */
  private shortScreenLift(fieldHeight: number): number {
    const panelHeight = this.textures.getFrame(ENTRY_SCENE.optionsPanel).height
    const buttonHeight = this.textures.getFrame(ENTRY_SCENE.button).height
    const bottom =
      LAYOUT.previewFoot +
      LAYOUT.panelGap * 3 +
      fieldHeight +
      panelHeight +
      buttonHeight +
      LAYOUT.textLineGap +
      LAYOUT.statusLineHeight
    const tooTall = bottom + LAYOUT.margin - this.scale.height
    return tooTall <= 0 ? 0 : Math.min(tooTall, LAYOUT.titleRoom)
  }

  private addTurnButtons(centreX: number, previewFoot: number): void {
    const y = previewFoot - LAYOUT.optionRowHeight * 2
    const turn = (dx: number, icon: string, step: number) => {
      const button = new PictureButton(
        this,
        centreX + dx,
        y,
        ENTRY_SCENE.roundButton,
        step > 0 ? 'Girar >' : 'Girar <',
        null,
        () => this.turn(step),
        addIcon(this, 0, 0, icon),
      )
      button.container.setDepth(ENTRY_DEPTH.widgets)
    }
    turn(-LAYOUT.turnButtonOffsetX, 'seta-esquerda', -1)
    turn(LAYOUT.turnButtonOffsetX, 'seta-direita', 1)
  }

  private addOptionRows(panel: Phaser.GameObjects.Image): void {
    const options = this.draft.options()
    const left = panel.x - Math.floor(panel.width / 2)
    const rowsHeight = options.length * LAYOUT.optionRowHeight
    const firstRowY = panel.y - rowsHeight / 2 + LAYOUT.optionRowHeight / 2
    const rows = this.add.container(0, 0).setDepth(ENTRY_DEPTH.widgets)
    options.forEach((option, row) => {
      const before = this.children.list.length
      new ArrowSelector(
        this,
        left,
        Math.round(firstRowY + row * LAYOUT.optionRowHeight),
        CHARACTER_OPTION_LABEL[option.id],
        option.choices.map((choice) => choiceLabel(option.id, choice)),
        option.index,
        (index) => this.pick(option.id, index),
      )
      // The selector's parts were added to the scene; lift them above the panel.
      for (const child of this.children.list.slice(before)) if (child !== rows) rows.add(child)
    })
  }

  private pick(option: DraftOption['id'], index: number): void {
    this.draft.pick(option, index)
    this.doll.setLook(this.draft.look())
  }

  private turn(step: number): void {
    const index = FACINGS.indexOf(this.facing)
    this.facing = FACINGS[(index + step + FACINGS.length) % FACINGS.length] ?? FACINGS[0]
    this.doll.play(CHARACTER_CYCLE.idle, this.facing)
  }

  private async save(): Promise<void> {
    const look = this.draft.look()
    const check = validateCharacterName(this.nameField.value)
    if (!check.ok) {
      this.status.set(NAME_PROBLEM_TEXT[check.problem])
      this.nameField.focus()
      return
    }
    this.done.setEnabled(false)
    this.status.set(ENTRY_TEXT.saving)
    try {
      await accountGateway().saveCharacter(check.name, look)
      goToStep(this, 'farm-creation', { character: look, farm: null })
    } catch (error) {
      this.status.set(nameErrorText(error))
      this.done.setEnabled(true)
    }
  }
}
