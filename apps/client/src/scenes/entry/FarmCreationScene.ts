import {
  BIOME_TEXT,
  FARM_NAME_MAX_LENGTH,
  validateFarmName,
  type Biome,
  type CharacterLook,
  type Facing,
} from '@ff2/shared'
import Phaser from 'phaser'
import { AccountError, type FarmSummary } from '../../account/AccountGateway'
import { accountGateway } from '../../account/gateway'
import { GameAudio } from '../../audio/GameAudio'
import { playSetupMusic } from '../../audio/setupMusic'
import { NPC_VOICE, SOUND } from '../../constants/audio'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { CHARACTER_CYCLE, DEFAULT_LOOK, TALK_DOLL_CYCLES } from '../../constants/character'
import {
  BIOME_DRAW,
  BUTTON_FONT_KEY,
  NOTE_MARKER_ICON,
  START_FEEL,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  NAME_PROBLEM_TEXT,
  HUD_FONT_KEY,
  LAYOUT,
  NEPHEW_WORD,
  TIMING,
  UNCLE_BEFORE_DRAW,
  UNCLE_LINES,
} from '../../constants/entry'
import { BIOME_SCENE, ENTRY_SCENE } from '../../constants/entryArt'
import { UNCLE_LOOK } from '../../constants/npcs'
import { SCENE_KEY } from '../../constants/scenes'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { Paperdoll } from '../../entities/Paperdoll'
import { DialogBox } from '../../ui/DialogBox'
import { nameErrorText } from '../../account/nameErrorText'
import { MessageLine, addText } from '../../ui/entryText'
import { stackTops } from '../../ui/columnLayout'
import { addIcon } from '../../ui/icons'
import { PictureButton } from '../../ui/PictureButton'
import { TextField } from '../../ui/TextField'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { burstLeaves, glowRound } from './BiomeLanding'
import { planBiomeDraw } from './biomeDraw'
import { addVeil, fadeIn, goToStep, relayoutOnResize } from './entryScreen'
import { LivingStage, type StageBounds } from './LivingStage'
import { TalkGestures, type Talker } from './TalkGestures'

const VEIL_ALPHA = 0.35
/** The reveal dims the farm more, so the card column reads as one moment and not as UI over a busy map. */
const REVEAL_VEIL_ALPHA = 0.5
const BIOME_ICON: Record<Biome, string> = {
  rio: 'bioma-rio',
  mata: 'bioma-mata',
  serra: 'bioma-serra',
  campo: 'bioma-campo',
}

type Step = 'story' | 'deed' | 'reveal'

/** The uncle at the porch faces down-right toward the player, who faces him up-left. */
const UNCLE_FACING: Facing = 'down-right'
const PLAYER_FACING: Facing = 'up-left'

interface FarmCreationData {
  look?: CharacterLook | null
  step?: Step
  name?: string
  farm?: FarmSummary
  /** The biome was just drawn: play the draw before showing it. */
  draw?: boolean
  talked?: boolean
}

/** A picture, text or icon of the reveal's column, which comes in on its own. */
type RevealPart = Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText

/**
 * Farm creation: Tio Cedinho hands over his run-down land (a short talk on the farm itself), the player names the
 * sítio on the deed, then the biome is drawn (by the backend) and revealed on a card. Then into the farm.
 */
export class FarmCreationScene extends Phaser.Scene {
  private look: CharacterLook = DEFAULT_LOOK
  private step: Step = 'story'
  private name = ''
  private farm: FarmSummary | undefined
  private field: TextField | undefined
  private drawPending = false
  /** Tio Cedinho already said his line on the reveal: show "Começar" straight away (after a resize). */
  private talked = false
  /** Tio Cedinho gestures as he talks, the player nods. */
  private gestures: TalkGestures | undefined
  private audio!: GameAudio

  constructor() {
    super(SCENE_KEY.farmCreation)
  }

  init(data: FarmCreationData): void {
    this.look = data.look ?? DEFAULT_LOOK
    this.step = data.step ?? 'story'
    this.name = data.name ?? ''
    this.farm = data.farm
    this.field = undefined
    this.drawPending = data.draw ?? false
    this.talked = data.talked ?? false
  }

  create(): void {
    fadeIn(this)
    this.audio = new GameAudio(this)
    this.audio.load([SOUND.tap, NPC_VOICE.uncle, SOUND.biomeTick, SOUND.biomeLands])
    playButtonSounds(this, this.audio)
    playSetupMusic(this.audio)
    const stage = new LivingStage(this, ENTRY_SCENE.abandonedFarm, (height) => this.backdropTop(height))
    this.addCharacters(stage.bounds)
    // One pool between the two feet lights them both.
    stage.lightUp({
      x: stage.bounds.x + (LAYOUT.uncleFoot.x + LAYOUT.playerFoot.x) / 2,
      y: stage.bounds.y + (LAYOUT.uncleFoot.y + LAYOUT.playerFoot.y) / 2,
    })
    if (this.step === 'story') this.tellStory()
    else if (this.step === 'deed') this.showDeed()
    else if (this.farm) this.reveal(this.farm, this.drawPending)
    relayoutOnResize(this, () => ({
      look: this.look,
      step: this.step,
      name: this.field?.value ?? this.name,
      farm: this.farm,
      talked: this.talked,
    }))
  }

  /**
   * Slides the backdrop (`height` tall) up until the characters' feet clear the speech box (a short phone screen would
   * hide them behind it), never so far that its bottom edge comes into view (a tall screen keeps it at the bottom).
   */
  private backdropTop(height: number): number {
    const dialogTop = this.scale.height - LAYOUT.dialogFromBottom - this.textures.getFrame(ENTRY_SCENE.dialogBox).height
    const lowestFoot = Math.max(LAYOUT.uncleFoot.y, LAYOUT.playerFoot.y)
    const wanted = dialogTop - LAYOUT.stageAboveDialog - lowestFoot
    const lowest = this.scale.height - height
    // A tall screen anchors the ground at the bottom (never black under the speech box); the sky goes on above it
    // (LiveBackdrop).
    if (lowest > 0) return Math.round(lowest)
    return Math.round(Phaser.Math.Clamp(wanted, lowest, 0))
  }

  /** The uncle at the foot of the porch steps, the player in front of him, facing each other. */
  private addCharacters(backdrop: StageBounds): void {
    const place = (look: CharacterLook, foot: { x: number; y: number }, facing: Facing): Talker => {
      const doll = new Paperdoll(this, look, TALK_DOLL_CYCLES)
      doll.sprite.setPosition(backdrop.x + foot.x, backdrop.y + foot.y).setDepth(ENTRY_DEPTH.characters)
      doll.play(CHARACTER_CYCLE.idle, facing)
      return { doll, facing }
    }
    const uncle = place(UNCLE_LOOK, LAYOUT.uncleFoot, UNCLE_FACING)
    const player = place(this.look, LAYOUT.playerFoot, PLAYER_FACING)
    this.gestures = new TalkGestures(this, uncle, player, ENTRY_DEPTH.widgets)
  }

  private dialog(): DialogBox {
    const box = new DialogBox(
      this,
      this.scale.width / 2,
      this.scale.height - LAYOUT.dialogFromBottom,
      ENTRY_TEXT.uncleName,
      (semitones) => this.audio.play(NPC_VOICE.uncle, semitones),
    )
    box.container.setDepth(ENTRY_DEPTH.overlay)
    box.showSpeaker('cedinho')
    this.gestures?.follow(box)
    return box
  }

  private tellStory(): void {
    const nephew = NEPHEW_WORD[this.look.body]
    const lines = UNCLE_LINES.map((line) => line.replace('{sobrinho}', nephew))
    const box = this.dialog()
    box.say(lines, () => {
      box.container.destroy()
      this.step = 'deed'
      this.showDeed()
    })
  }

  private showDeed(): void {
    addVeil(this, VEIL_ALPHA)
    const centreX = this.scale.width / 2
    const paper = this.add.image(centreX, Math.round(this.scale.height / 2), ENTRY_SCENE.deed)
    const top = paper.y - Math.floor(paper.height / 2)
    const left = paper.x - Math.floor(paper.width / 2)
    const banner = this.add.image(centreX, top, ENTRY_SCENE.banner)
    const title = addText(this, centreX, banner.y, HUD_FONT_KEY, ENTRY_TEXT.deedTitle, 0.5, 0.5)
    const labelY = top + LAYOUT.deedFieldTop - LAYOUT.deedLabelAbove
    const label = addText(this, left + LAYOUT.deedLabelLeft, labelY, LABEL_FONT_KEY, ENTRY_TEXT.deedLabel, 0, 0)
    const message = new MessageLine(this, centreX, top + LAYOUT.deedMessageTop, LABEL_FONT_KEY, 0)
    const submit = () => void this.sign(field, message, button)
    const field = new TextField(
      this,
      centreX,
      top + LAYOUT.deedFieldTop,
      ENTRY_TEXT.deedPlaceholder,
      FARM_NAME_MAX_LENGTH,
      submit,
    )
    field.value = this.name
    this.field = field
    const buttonY = paper.y + Math.floor(paper.height / 2) - LAYOUT.deedTitleTop
    const button = new PictureButton(this, centreX, buttonY, ENTRY_SCENE.button, ENTRY_TEXT.sign, HUD_FONT_KEY, submit)
    button.container.y -= Math.round(button.height / 2)
    for (const object of [paper, banner, title, label, message.line, button.container])
      object.setDepth(ENTRY_DEPTH.overlay)
    field.setDepth(ENTRY_DEPTH.overlay)
  }

  private async sign(field: TextField, message: MessageLine, button: PictureButton): Promise<void> {
    const check = validateFarmName(field.value)
    if (!check.ok) {
      message.set(NAME_PROBLEM_TEXT[check.problem])
      return
    }
    button.setEnabled(false)
    message.set(ENTRY_TEXT.saving)
    try {
      const farm = await accountGateway().createFarm(check.name)
      this.scene.restart({
        look: this.look,
        step: 'reveal',
        name: farm.name,
        farm,
        draw: true,
      } satisfies FarmCreationData)
    } catch (error) {
      button.setEnabled(true)
      if (error instanceof AccountError && error.code === 'fazenda-existe') {
        const profile = await accountGateway().getProfile()
        goToStep(this, 'farm', profile)
        return
      }
      message.set(nameErrorText(error))
    }
  }

  /**
   * The reveal: the card (picture + biome name), the note with its good and bad sides and "Começar", laid as one
   * column centred above Tio Cedinho's speech box. The four pictures flash by and slow down (planBiomeDraw), then the
   * drawn one lands, and its name, the note and the uncle's line come one after another. "Começar" only shows once his
   * line is tapped away (and his box goes), so it never sits on the box and is read last, right under the card it
   * confirms.
   */
  private reveal(farm: FarmSummary, animate: boolean): void {
    addVeil(this, REVEAL_VEIL_ALPHA)
    const centreX = this.scale.width / 2
    const frame = this.add.image(centreX, 0, ENTRY_SCENE.biomeCardFrame)
    const picture = this.add.image(centreX, 0, BIOME_SCENE[farm.biome])
    const banner = this.add.image(centreX, 0, ENTRY_SCENE.banner)
    const note = this.add.image(centreX, 0, ENTRY_SCENE.biomeNote)
    const start = new PictureButton(this, centreX, 0, ENTRY_SCENE.wideButton, ENTRY_TEXT.start, BUTTON_FONT_KEY, () =>
      goToStep(this, 'farm', { character: this.look, farm }),
    )
    const box = this.dialog()
    const roomBottom = this.scale.height - LAYOUT.dialogFromBottom - box.height - LAYOUT.cardTextGap
    const [cardTop = 0, bannerTop = 0, noteTop = 0, startTop = 0] = stackTops(
      [frame.height, banner.height, note.height, start.height],
      LAYOUT.cardTextGap,
      LAYOUT.margin,
      roomBottom,
    )
    frame.y = cardTop + Math.round(frame.height / 2)
    picture.y = frame.y
    banner.y = bannerTop + Math.round(banner.height / 2)
    note.y = noteTop + Math.round(note.height / 2)
    start.container.y = startTop + Math.round(start.height / 2)
    for (const object of [frame, picture, banner, note, start.container]) object.setDepth(ENTRY_DEPTH.overlay)
    banner.setVisible(false)
    note.setVisible(false)
    start.container.setVisible(false)
    start.setEnabled(false)

    const uncleSays = () => box.say([BIOME_TEXT[farm.biome].uncle], () => this.offerStart(start, box))
    if (!animate || this.talked) {
      this.showBiomeName(farm, banner)
      this.showBiomeNote(farm, note)
      if (this.talked) this.offerStart(start, box)
      else uncleSays()
      return
    }
    box.say([UNCLE_BEFORE_DRAW], () => {})
    const draw = planBiomeDraw(farm.biome)
    picture.setTexture(BIOME_SCENE[draw.first])
    // The wheel waits for the screen to fade in, or its first pictures go by in the dark.
    const after = (ms: number, then: () => void) => this.time.delayedCall(TIMING.fadeMs + ms, then)
    for (const step of draw.steps) {
      after(step.atMs, () => {
        picture.setTexture(BIOME_SCENE[step.biome])
        this.audio.play(SOUND.biomeTick, step.semitones)
      })
    }
    after(draw.landsAtMs, () => {
      picture.setTexture(BIOME_SCENE[farm.biome])
      this.celebrateLanding(farm.biome, frame, picture)
    })
    after(draw.landsAtMs + BIOME_DRAW.nameAfterMs, () => this.arrive(this.showBiomeName(farm, banner)))
    after(draw.landsAtMs + BIOME_DRAW.noteAfterMs, () => this.arrive(this.showBiomeNote(farm, note)))
    after(draw.landsAtMs + BIOME_DRAW.uncleAfterMs, uncleSays)
  }

  /** A part of the drawn biome's text comes in: it rises a little into its place as it shows. */
  private arrive(parts: readonly RevealPart[]): void {
    const { rise, ms } = BIOME_DRAW.arrive
    for (const part of parts) {
      const from = prefersReducedMotion() ? part.y : part.y + rise
      this.tweens.add({
        targets: part,
        y: { from, to: part.y },
        alpha: { from: 0, to: 1 },
        duration: ms,
        ease: 'Quad.easeOut',
      })
    }
  }

  /** The drawn card lands (#710): the chord, a light round the frame, a short bounce and leaves in the biome's colour. */
  private celebrateLanding(biome: Biome, frame: Phaser.GameObjects.Image, picture: Phaser.GameObjects.Image): void {
    this.audio.playJingle(SOUND.biomeLands)
    glowRound(this, frame, biome)
    if (prefersReducedMotion()) return
    burstLeaves(this, frame, biome)
    const { from, low, sinkMs, settleMs } = BIOME_DRAW.bounce
    this.tweens.chain({
      targets: [frame, picture],
      tweens: [
        { scale: { from, to: low }, duration: sinkMs, ease: 'Quad.easeOut' },
        { scale: 1, duration: settleMs, ease: 'Back.easeOut' },
      ],
    })
  }

  /** The biome's name on the banner, its icon on the left. */
  private showBiomeName(farm: FarmSummary, banner: Phaser.GameObjects.Image): RevealPart[] {
    const { name } = BIOME_TEXT[farm.biome]
    const nameX = this.scale.width / 2 + LAYOUT.biomeNameShift
    const nameLine = addText(this, nameX, banner.y, HUD_FONT_KEY, name, 0.5, 0.5)
    const iconX = nameLine.x - nameLine.width / 2 - LAYOUT.biomeIconGap
    const icon = addIcon(this, iconX, banner.y, BIOME_ICON[farm.biome])
    for (const part of [nameLine, icon]) part.setDepth(ENTRY_DEPTH.overlay)
    return [banner.setVisible(true), nameLine, icon]
  }

  /** The biome's good and bad sides on the note. */
  private showBiomeNote(farm: FarmSummary, note: Phaser.GameObjects.Image): RevealPart[] {
    const text = BIOME_TEXT[farm.biome]
    const parts: RevealPart[] = [note.setVisible(true)]
    const noteLeft = Math.round(this.scale.width / 2 - note.width / 2) + LAYOUT.notePadding
    const textLeft = noteLeft + LAYOUT.noteMarkerWidth + LAYOUT.noteMarkerGap
    const textWidth = note.width - LAYOUT.notePadding * 2 - LAYOUT.noteMarkerWidth - LAYOUT.noteMarkerGap
    let lineTop = note.y - Math.round(note.height / 2) + LAYOUT.notePadding
    for (const [marker, line] of [
      [NOTE_MARKER_ICON.advantage, text.advantage],
      [NOTE_MARKER_ICON.drawback, text.drawback],
    ] as const) {
      const shown = addText(this, textLeft, lineTop, LABEL_FONT_KEY, 'A', 0, 0).setDepth(ENTRY_DEPTH.overlay)
      const firstLineMiddle = lineTop + Math.round(shown.height / 2)
      shown.setMaxWidth(textWidth).setText(line)
      const icon = addIcon(this, noteLeft + LAYOUT.noteMarkerWidth / 2, firstLineMiddle, marker)
      parts.push(shown, icon.setDepth(ENTRY_DEPTH.overlay))
      lineTop += shown.height + LAYOUT.textLineGap
    }
    return parts
  }

  /**
   * The uncle is done: his box goes and "Começar" pops in under the note. It wakes a moment later, so the tap that
   * closed the box cannot also start the game, and pulses softly if the player waits.
   */
  private offerStart(start: PictureButton, box: DialogBox): void {
    this.talked = true
    box.container.destroy()
    const button = start.container.setVisible(true).setScale(START_FEEL.popFromScale).setAlpha(0)
    this.tweens.add({ targets: button, alpha: 1, duration: TIMING.startShowMs })
    this.tweens.add({ targets: button, scale: 1, duration: TIMING.startPopMs, ease: 'Back.easeOut' })
    this.time.delayedCall(TIMING.startGuardMs, () => start.setEnabled(true))
    this.time.delayedCall(TIMING.startIdlePulseMs, () =>
      this.tweens.add({
        targets: button,
        scale: START_FEEL.pulseScale,
        duration: TIMING.startPulseMs / 2,
        yoyo: true,
        repeat: -1,
        repeatDelay: TIMING.startPulseGapMs,
        ease: 'Sine.easeInOut',
      }),
    )
  }
}
