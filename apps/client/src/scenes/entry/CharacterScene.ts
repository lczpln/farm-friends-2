import { CHARACTER_NAME_MAX_LENGTH, FACINGS, atDensity, validateCharacterName } from '@ff2/shared'
import type { CharacterLook, Facing } from '@ff2/shared'
import Phaser from 'phaser'
import { accountGateway } from '../../account/gateway'
import { nameErrorText } from '../../account/nameErrorText'
import { AccountError } from '../../account/AccountGateway'
import { GameAudio } from '../../audio/GameAudio'
import { playSetupMusic } from '../../audio/setupMusic'
import { CharacterDraft, type DraftRow } from '../../character/CharacterDraft'
import { lookWithout } from '../../character/pickItems'
import { SOUND } from '../../constants/audio'
import {
  BODY_STEP,
  CLOTHES_TABS,
  PICKER_PANEL,
  PICK_TABS,
  PREVIEW_SHADOW,
  SIDE_BUTTON_X,
} from '../../constants/characterPicker'
import {
  CHARACTER_STEPS,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  HUD_FONT_KEY,
  LAYOUT,
  NAME_PROBLEM_TEXT,
  STEP_DOTS,
  STEP_FADE_MS,
  type LookPart,
} from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { SCENE_KEY } from '../../constants/scenes'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { MessageLine, addText } from '../../ui/entryText'
import { addIcon } from '../../ui/icons'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { Toast } from '../../ui/kit/Toast'
import { addPickPaper } from '../../ui/picker/pickPaper'
import { WearPictures } from '../../ui/picker/WearPictures'
import { PictureButton } from '../../ui/PictureButton'
import { TextField } from '../../ui/TextField'
import { CharacterPreview } from './CharacterPreview'
import { BodyPanel } from './character/BodyPanel'
import type { CharacterPanel, PanelContext } from './character/CharacterPanel'
import { ClothesPanel } from './character/ClothesPanel'
import { FacePanel, faceTabs } from './character/FacePanel'
import { addLiveBackdrop } from './LiveBackdrop'
import { addBackdrop, addLowerVeil, fadeIn, goToStep, relayoutOnResize } from './entryScreen'

/** The farm behind the paper is dimmed so it stands out; the sky and the farmer keep the daylight. */
const BACKDROP_VEIL_ALPHA = 0.35
/** The dimming fades in over this height above the paper (the farmer stands over it, undimmed). */
const BACKDROP_VEIL_FADE = atDensity(24)
/** Rows whose change is not a change of clothes (they sound the plain tap). */
const BODY_ROWS: ReadonlySet<DraftRow> = new Set(['corpo', 'pele'])
/** Rows that give what the farmer has another colour, and where it shows; any other row changes its shape. */
const RECOLOURED_BY_ROW: Partial<Record<DraftRow, LookPart>> = {
  pele: 'whole',
  cabelo: 'head',
  camisa: 'chest',
  calca: 'legs',
  botas: 'feet',
  'cor-chapeu': 'head',
}
const DICE_ICON = 'dado'
/** Curved arrows turn the farmer; the straight one goes a step back. */
const TURN_ICON = { left: 'girar-esquerda', right: 'girar-direita' } as const
/** The title backdrop's house, by its piece. */
const BACKDROP_HOUSE = 'casa-pedra'
const PENCIL_ICON = 'lapis'
const BACK_ICON = 'seta-esquerda'
/** Refusals of the name itself, which send the player back to the name field; the rest are the connection's. */
const isNameError = (error: unknown): boolean =>
  error instanceof AccountError && nameErrorText(error) !== ENTRY_TEXT.saveFailed

interface CharacterSceneData {
  look?: CharacterLook
  facing?: Facing
  name?: string
  step?: number
  tab?: number
}

type CharacterStep = (typeof CHARACTER_STEPS)[number]

/**
 * Character creation in three steps (Lucas 2026-12-10): name and body, face and hair, clothes. The farmer stands and
 * turns above them all the while (the paperdoll, as in the game). Everything to choose is on one paper as live
 * pictures and colours, one tap each (Lucas 2026-12-23; the panels in `character/`). Three dots under the banner say
 * where the player is; under the paper the round arrow goes back, the plank goes on and the dice rolls the step. The
 * first step moves on only with a valid name (unique among players, checked on saving); "Pronto" saves both.
 */
export class CharacterScene extends Phaser.Scene {
  private draft!: CharacterDraft
  private preview!: CharacterPreview
  private pictures!: WearPictures
  private audio!: GameAudio
  private toast!: Toast
  private facing: Facing = FACINGS[0]
  private name = ''
  private stepIndex = 0
  /** The open tab of the step on screen; a new step opens its first. */
  private tab = 0
  private panel!: CharacterPanel
  /** What the current step drew (rebuilt on every step), its name field apart: it has a page element of its own. */
  private stepLayer?: Phaser.GameObjects.Container
  private nameField?: TextField
  /** Why the name was refused, under its field. */
  private nameMessage?: MessageLine
  private refusedName?: string
  private next!: PictureButton
  private centreX = 0

  constructor() {
    super(SCENE_KEY.character)
  }

  init(data: CharacterSceneData): void {
    this.draft = new CharacterDraft(data.look)
    this.facing = data.facing ?? FACINGS[0]
    this.name = data.name ?? ''
    this.stepIndex = data.step ?? 0
    this.tab = data.tab ?? 0
  }

  create(): void {
    fadeIn(this)
    this.audio = new GameAudio(this)
    this.audio.load([SOUND.tap, SOUND.confirm, SOUND.denied, SOUND.cloth, SOUND.dice])
    playButtonSounds(this, this.audio)
    playSetupMusic(this.audio)
    this.pictures = new WearPictures(this)
    this.toast = new Toast(this, this.panelTop, ENTRY_DEPTH.overlay)
    this.centreX = Math.round(this.scale.width / 2)
    const { previewFoot } = this
    const backdrop = addLiveBackdrop(this, ENTRY_SCENE.titleBackdrop, previewFoot - PICKER_PANEL.footOnBackdrop)
    if (!backdrop) addBackdrop(this, ENTRY_SCENE.titleBackdrop)
    // the paper covers the house but for a corner of its roof, which would peek out beside the tabs
    backdrop?.pieces.find((piece) => piece.name === BACKDROP_HOUSE)?.setVisible(false)
    addLowerVeil(this, this.panelTop, BACKDROP_VEIL_FADE, BACKDROP_VEIL_ALPHA, ENTRY_DEPTH.backdrop + 1)
    const { width, height, raise, colour, alpha } = PREVIEW_SHADOW
    this.add.ellipse(this.centreX, previewFoot - raise, width, height, colour, alpha).setDepth(ENTRY_DEPTH.backdrop + 2)
    const shown = this.shownLook()
    this.preview = new CharacterPreview(this, shown, this.facing, this.centreX, previewFoot, LAYOUT.previewScale)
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
          tab: this.tab,
        }) satisfies CharacterSceneData,
    )
  }

  private get step(): CharacterStep {
    return CHARACTER_STEPS[this.stepIndex] ?? CHARACTER_STEPS[0]
  }

  /** The farmer's foot: as low as the paper and the plank under it leave room for. */
  private get previewFoot(): number {
    const { lowestFoot, height, buttonsRoom } = PICKER_PANEL
    return Math.min(lowestFoot, this.scale.height - height - buttonsRoom)
  }

  private get panelTop(): number {
    return this.previewFoot + PICKER_PANEL.belowFoot
  }

  /** Lays out the current step under the farmer; `fade` fades it in (a step change, not the screen's first frame). */
  private showStep(fade: boolean): void {
    this.clearStep()
    const layer = this.add.container(0, 0).setDepth(ENTRY_DEPTH.widgets)
    this.stepLayer = layer
    const before = this.children.list.length
    this.addBanner()
    this.panel = this.addPanel()
    this.addStepButtons(this.panelTop + PICKER_PANEL.height + PICKER_PANEL.aboveButtons)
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
    this.nameMessage = undefined
    this.stepLayer?.destroy()
    this.stepLayer = undefined
  }

  private addPanel(): CharacterPanel {
    const titles = this.tabTitles()
    const tabsRoom = titles.length > 0 ? PICK_TABS.room : 0
    const { centreX, tab } = this
    const paper = { centreX, top: this.panelTop + tabsRoom, height: PICKER_PANEL.height - tabsRoom }
    addPickPaper(this, paper, { titles, open: tab, onTab: (index) => this.openTab(index) })
    const context: PanelContext = {
      ...paper,
      scene: this,
      draft: this.draft,
      pictures: this.pictures,
      left: centreX - PICKER_PANEL.width / 2,
      tab,
      pick: (row, index) => this.pick(row, index),
    }
    if (this.step.panel === 'face') return new FacePanel(context)
    if (this.step.panel === 'clothes') return new ClothesPanel(context)
    this.addNameField()
    return new BodyPanel(context)
  }

  /** The step's folder tabs; none when there is only one thing to pick. */
  private tabTitles(): string[] {
    if (this.step.panel === 'clothes') return CLOTHES_TABS.map(({ title }) => title)
    const tabs = this.step.panel === 'face' ? faceTabs(this.draft) : []
    return tabs.length > 1 ? tabs.map(({ title }) => title) : []
  }

  private openTab(tab: number): void {
    if (tab === this.tab) return
    this.tab = tab
    this.audio.play(SOUND.tap)
    this.showStep(false)
  }

  /** The banner with the step's title and the progress dots under it. */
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

  private addNameField(): void {
    const fieldHeight = this.textures.getFrame(ENTRY_SCENE.textField).height
    const field = new TextField(
      this,
      this.centreX,
      this.panelTop + BODY_STEP.nameTop + Math.round(fieldHeight / 2),
      ENTRY_TEXT.characterNamePlaceholder,
      CHARACTER_NAME_MAX_LENGTH,
      () => this.goOn(),
    )
    field.value = this.name
    field.setDepth(ENTRY_DEPTH.widgets).addIcon(PENCIL_ICON)
    field.onInput((value) => {
      // filling the field again with the refused name is not a change: the reason stays
      if (value !== this.refusedName) this.nameMessage?.set('')
      this.showReady()
    })
    this.nameField = field
    this.nameMessage = new MessageLine(this, this.centreX, this.panelTop + BODY_STEP.messageTop, LABEL_FONT_KEY, 0)
    this.nameMessage.line.setTint(BODY_STEP.messageTint).setTintMode(Phaser.TintModes.FILL)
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

  /** The plank that goes on ("Próximo", "Pronto" on the last step) and, after the first, back and dice beside it. */
  private addStepButtons(top: number): void {
    const last = this.stepIndex === CHARACTER_STEPS.length - 1
    const label = last ? ENTRY_TEXT.ready : ENTRY_TEXT.nextStep
    this.next = new PictureButton(this, this.centreX, top, ENTRY_SCENE.button, label, HUD_FONT_KEY, () => this.goOn())
    this.next.container.y += Math.round(this.next.height / 2)
    // its sound says whether it was taken: confirm or tap, or refused for want of a name
    this.next.sound = null
    if (this.stepIndex === 0) return
    const { y } = this.next.container
    const round = (x: number, name: string, icon: string, onPress: () => void) =>
      new PictureButton(this, x, y, ENTRY_SCENE.roundButton, name, null, onPress, addIcon(this, 0, 0, icon))
    round(this.centreX - SIDE_BUTTON_X, ENTRY_TEXT.previousStep, BACK_ICON, () => this.goTo(this.stepIndex - 1))
    round(this.centreX + SIDE_BUTTON_X, ENTRY_TEXT.randomLook, DICE_ICON, () => this.randomize()).sound = SOUND.dice
  }

  private randomize(): void {
    this.draft.randomize(this.step.rows)
    this.preview.setLook(this.shownLook())
    this.panel.refresh(true)
  }

  private pick(row: DraftRow, index: number): void {
    if (this.draft.option(row)?.index === index) return
    this.draft.pick(row, index)
    this.preview.setLook(this.shownLook(), RECOLOURED_BY_ROW[row])
    this.audio.play(BODY_ROWS.has(row) ? SOUND.tap : SOUND.cloth)
    this.panel.refresh()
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
        this.refuseName(this.nameField.value.trim() ? NAME_PROBLEM_TEXT[check.problem] : ENTRY_TEXT.nameMissing)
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

  private refuseName(reason: string): void {
    this.refusedName = this.nameField?.value
    this.nameMessage?.set(reason)
    this.audio.play(SOUND.denied)
    this.nameField?.shake()
    this.nameField?.focus()
  }

  private goTo(step: number): void {
    const hatWasOff = this.step.hatOff
    this.tab = 0
    this.stepIndex = Phaser.Math.Clamp(step, 0, CHARACTER_STEPS.length - 1)
    this.showStep(true)
    if (this.step.hatOff !== hatWasOff) this.preview.setLook(this.shownLook())
  }

  /** The look on the farmer now: the draft's, without the hat on a step that takes it off. */
  private shownLook(): CharacterLook {
    return lookWithout(this.draft.look(), this.step.hatOff ? ['chapeu'] : [])
  }

  private async save(): Promise<void> {
    const look = this.draft.look()
    const check = validateCharacterName(this.name)
    if (!check.ok) {
      this.goTo(0)
      return
    }
    this.audio.play(SOUND.confirm)
    this.next.setEnabled(false).setText(ENTRY_TEXT.saving)
    try {
      await accountGateway().saveCharacter(check.name, look)
      goToStep(this, 'farm-creation', { character: look, farm: null })
    } catch (error) {
      this.showSaveError(error)
    }
  }

  /** A refused name goes back to its field, said there; anything else is said where the player is, to try again. */
  private showSaveError(error: unknown): void {
    if (isNameError(error)) {
      this.goTo(0)
      this.refuseName(nameErrorText(error))
      return
    }
    this.next.setEnabled(true).setText(ENTRY_TEXT.ready)
    this.audio.play(SOUND.denied)
    this.toast.show(nameErrorText(error))
  }
}
