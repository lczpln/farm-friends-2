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
import { CharacterDraft, NO_ITEM_CHOICE, type DraftOption } from '../../character/CharacterDraft'
import { SOUND } from '../../constants/audio'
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
const BODY_ROWS: ReadonlySet<DraftOption['id']> = new Set(['corpo', 'pele'])
const DICE_ICON = 'dado'
/** Curved arrows turn the farmer; the straight ones step through the options. */
const TURN_ICON = { left: 'girar-esquerda', right: 'girar-direita' } as const
const PENCIL_ICON = 'lapis'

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
  private preview!: CharacterPreview
  private audio!: GameAudio
  private facing: Facing = FACINGS[0]
  private readonly selectors: ArrowSelector[] = []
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
    this.selectors.length = 0
    this.audio = new GameAudio(this)
    this.audio.load([SOUND.tap, SOUND.confirm, SOUND.denied, SOUND.cloth, SOUND.dice])
    playButtonSounds(this, this.audio)
    if (!addLiveBackdrop(this, ENTRY_SCENE.titleBackdrop)) addBackdrop(this, ENTRY_SCENE.titleBackdrop)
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

    this.preview = new CharacterPreview(
      this,
      this.draft.look(),
      this.facing,
      Math.round(centreX),
      previewFoot,
      LAYOUT.previewScale,
    )
    this.addTurnButtons(centreX, previewFoot)

    const nameFieldY = previewFoot + LAYOUT.panelGap + Math.round(fieldHeight / 2)
    const fieldTop = nameFieldY - Math.round(fieldHeight / 2)
    addLowerVeil(this, fieldTop, BACKDROP_VEIL_FADE, BACKDROP_VEIL_ALPHA, ENTRY_DEPTH.backdrop + 1)
    this.nameField = new TextField(
      this,
      centreX,
      nameFieldY,
      ENTRY_TEXT.characterNamePlaceholder,
      CHARACTER_NAME_MAX_LENGTH,
      () => void this.save(),
    )
    this.nameField.value = this.name
    this.nameField.setDepth(ENTRY_DEPTH.widgets).addIcon(PENCIL_ICON)
    this.nameField.onInput(() => this.showReady())

    const panel = this.add.image(centreX, 0, ENTRY_SCENE.optionsPanel).setDepth(ENTRY_DEPTH.widgets)
    panel.y = nameFieldY + Math.round(this.nameField.height / 2) + LAYOUT.panelGap + Math.round(panel.height / 2)
    this.addOptionRows(panel)
    this.addDice(panel)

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
    // Its sound says whether it was taken: confirm, or refused for want of a name (save()).
    this.done.sound = null
    this.showReady()
    this.status = new MessageLine(this, centreX, doneY + this.done.height + LAYOUT.textLineGap, HUD_FONT_KEY, 0)
    this.status.line.setDepth(ENTRY_DEPTH.widgets)
    relayoutOnResize(
      this,
      () =>
        ({
          look: this.draft.look(),
          facing: this.preview.facing,
          name: this.nameField.value,
        }) satisfies CharacterSceneData,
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
    const y = previewFoot - LAYOUT.turnButtonAboveFoot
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
    turn(-LAYOUT.turnButtonOffsetX, TURN_ICON.left, -1)
    turn(LAYOUT.turnButtonOffsetX, TURN_ICON.right, 1)
  }

  private addOptionRows(panel: Phaser.GameObjects.Image): void {
    const options = this.draft.options()
    const left = panel.x - Math.floor(panel.width / 2)
    const firstRowY = panel.y - Math.floor(panel.height / 2) + LAYOUT.optionsTop + LAYOUT.optionRowHeight / 2
    const rows = this.add.container(0, 0).setDepth(ENTRY_DEPTH.widgets)
    options.forEach((option, row) => {
      const before = this.children.list.length
      const selector = new ArrowSelector(
        this,
        left,
        Math.round(firstRowY + row * LAYOUT.optionRowHeight),
        CHARACTER_OPTION_LABEL[option.id],
        option.choices.map((choice) => choiceLabel(option.id, choice)),
        option.index,
        (index) => this.pick(option.id, index),
      )
      this.selectors.push(selector)
      // The selector's parts were added to the scene; lift them above the panel.
      for (const child of this.children.list.slice(before)) if (child !== rows) rows.add(child)
    })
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
    dice.container.setDepth(ENTRY_DEPTH.widgets + 1)
  }

  private randomize(): void {
    this.draft.randomize()
    this.draft.options().forEach((option, row) => this.selectors[row]?.show(option.index))
    this.preview.setLook(this.draft.look())
  }

  private pick(option: DraftOption['id'], index: number): void {
    this.draft.pick(option, index)
    this.preview.setLook(this.draft.look())
    if (!BODY_ROWS.has(option)) this.audio.play(SOUND.cloth)
  }

  private turn(step: number): void {
    this.preview.turn(step)
  }

  /** "Pronto" looks unavailable until a name is typed (it still answers: a press shakes the name field). */
  private showReady(): void {
    const ready = validateCharacterName(this.nameField.value).ok
    const woke = ready && this.done.dimmed
    this.done.setDimmed(!ready)
    if (!woke) return
    this.done.popReady()
    this.audio.play(SOUND.tap)
  }

  private async save(): Promise<void> {
    const look = this.draft.look()
    const check = validateCharacterName(this.nameField.value)
    if (!check.ok) {
      this.status.set(NAME_PROBLEM_TEXT[check.problem])
      this.audio.play(SOUND.denied)
      this.nameField.shake()
      this.nameField.focus()
      return
    }
    this.audio.play(SOUND.confirm)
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
