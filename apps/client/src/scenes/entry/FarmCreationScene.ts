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
import { DialogVoice } from '../../audio/dialogVoice'
import { NPC_VOICE, SOUND, VILLAGE_NPC_VOICE } from '../../constants/audio'
import { playButtonSounds } from '../../ui/kit/buttonSounds'
import { CHARACTER_CYCLE, DEFAULT_LOOK, TALK_DOLL_CYCLES } from '../../constants/character'
import {
  BIOME_DRAW,
  BUTTON_FONT_KEY,
  DEED_SHEET,
  DEED_SIGNING,
  START_FEEL,
  ENTRY_DEPTH,
  ENTRY_TEXT,
  NAME_PROBLEM_TEXT,
  LAYOUT,
  NEPHEW_WORD,
  REVEAL_SHEET,
  TIMING,
  UNCLE_BEFORE_DRAW,
  UNCLE_LINES,
} from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { UNCLE_LOOK } from '../../constants/npcs'
import { SCENE_KEY } from '../../constants/scenes'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { Paperdoll } from '../../entities/Paperdoll'
import { DialogBox } from '../../ui/DialogBox'
import { nameErrorText } from '../../account/nameErrorText'
import { MessageLine } from '../../ui/entryText'
import { PictureButton } from '../../ui/PictureButton'
import { TextField } from '../../ui/TextField'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { burstLeaves, glowRound } from './BiomeLanding'
import { planBiomeDraw } from './biomeDraw'
import { DeedSheet } from './DeedSheet'
import { RevealSheet } from './RevealSheet'
import { addVeil, fadeIn, fadeOutThen, goToStep, relayoutOnResize } from './entryScreen'
import { LivingStage, type StageBounds } from './LivingStage'
import { TalkGestures, type Talker } from './TalkGestures'

/** The deed and the reveal dim the farm, so the sheet reads as one moment and not as UI over a busy map. */
const VEIL_ALPHA = 0.5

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
  /** The quill is writing the deed: the layout waits. */
  private signing = false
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
    this.signing = false
    this.tweens.timeScale = 1
    this.time.timeScale = 1
  }

  create(): void {
    fadeIn(this)
    this.audio = new GameAudio(this)
    this.audio.load([SOUND.tap, NPC_VOICE.uncle, SOUND.quill, SOUND.waxStamp, SOUND.biomeTick, SOUND.biomeLands])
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
    relayoutOnResize(
      this,
      () => ({
        look: this.look,
        step: this.step,
        name: this.field?.value ?? this.name,
        farm: this.farm,
        talked: this.talked,
      }),
      () => this.signing,
    )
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
      new DialogVoice(VILLAGE_NPC_VOICE.cedinho, (id, semitones, gain) => this.audio.play(id, semitones, gain)),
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

  /**
   * The deed: the name is typed on it and "Assinar" stands where Tio Cedinho was just speaking, as "Começar" will.
   */
  private showDeed(): void {
    addVeil(this, VEIL_ALPHA)
    const deed = new DeedSheet(this, this.look.body)
    const place = this.actionPlace()
    deed.placeMiddle(place.top / 2)
    const submit = () => void this.sign(deed, field, message, button)
    const { x, y } = deed.namePlace
    const field = new TextField(this, x, y, ENTRY_TEXT.deedPlaceholder, FARM_NAME_MAX_LENGTH, submit)
    field.value = this.name
    this.field = field.setDepth(ENTRY_DEPTH.overlay)
    const message = new MessageLine(this, x, y + DEED_SHEET.messageBelow, LABEL_FONT_KEY, 0)
    message.line.setDepth(ENTRY_DEPTH.overlay)
    const button = new PictureButton(this, x, place.y, ENTRY_SCENE.button, ENTRY_TEXT.sign, BUTTON_FONT_KEY, submit)
    button.container.setDepth(ENTRY_DEPTH.overlay)
    deed.rise((alpha) => field.moveTo(x, deed.namePlace.y, alpha))
  }

  /** Where the step's one button stands: the middle of the place the speech box takes, and that place's top. */
  private actionPlace(): { y: number; top: number } {
    const { height } = this.textures.getFrame(ENTRY_SCENE.dialogBox)
    const top = this.scale.height - LAYOUT.dialogFromBottom - height
    return { y: Math.round(top + height / 2), top }
  }

  private async sign(deed: DeedSheet, field: TextField, message: MessageLine, button: PictureButton): Promise<void> {
    if (!button.enabled) return
    const check = validateFarmName(field.value)
    if (!check.ok) {
      field.shake()
      message.set(NAME_PROBLEM_TEXT[check.problem])
      return
    }
    button.setEnabled(false)
    message.set(ENTRY_TEXT.saving)
    try {
      const farm = await accountGateway().createFarm(check.name)
      message.set('')
      this.writeDeed(deed, field, button, farm)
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

  /** The server took the name: the slot and the button go, the quill writes it, the seal falls; then the biome draw. */
  private writeDeed(deed: DeedSheet, field: TextField, button: PictureButton, farm: FarmSummary): void {
    this.signing = true
    const { x, y } = field.centre
    const slot = { alpha: 1 }
    const draw: FarmCreationData = { look: this.look, step: 'reveal', name: farm.name, farm, draw: true }
    const sounds = { scratch: () => this.audio.play(SOUND.quill), seal: () => this.audio.play(SOUND.waxStamp) }
    this.tweens.add({ targets: button.container, alpha: 0, duration: DEED_SIGNING.slotFadeMs })
    this.tweens.add({
      targets: slot,
      alpha: 0,
      duration: DEED_SIGNING.slotFadeMs,
      onUpdate: () => field.moveTo(x, y, slot.alpha),
      onComplete: () => {
        button.container.setVisible(false)
        field.destroy()
        this.field = undefined
        deed.sign(farm.name, sounds, () => fadeOutThen(this, () => this.scene.restart(draw)))
        this.input.on(Phaser.Input.Events.POINTER_DOWN, () => deed.hurry())
      },
    })
  }

  /**
   * The reveal: one sheet with the picture, the biome's name and its good and bad sides, above Tio Cedinho's speech box. The four pictures flash by and slow down (planBiomeDraw), then the
   * drawn one lands, and its name, the note and the uncle's line come one after another. "Começar" only shows once his
   * line is tapped away, in the very place his box leaves: the eye and the thumb are already there.
   */
  private reveal(farm: FarmSummary, animate: boolean): void {
    addVeil(this, VEIL_ALPHA)
    const sheet = new RevealSheet(this, farm.biome)
    const place = this.actionPlace()
    const enter = () => goToStep(this, 'farm', { character: this.look, farm })
    const centreX = this.scale.width / 2
    const start = new PictureButton(
      this,
      centreX,
      place.y,
      ENTRY_SCENE.button,
      ENTRY_TEXT.start,
      BUTTON_FONT_KEY,
      enter,
    )
    start.container.setVisible(false).setDepth(ENTRY_DEPTH.overlay)
    start.setEnabled(false)
    const box = this.dialog()
    const roomBottom = place.top - LAYOUT.cardTextGap
    sheet.placeTop(Math.max(LAYOUT.margin, (roomBottom - sheet.readHeight) * REVEAL_SHEET.topShare))

    const finish = () => {
      this.talked = true
      box.container.destroy()
      this.offerStart(start)
    }
    const uncleSays = () => box.say([BIOME_TEXT[farm.biome].uncle], finish)
    if (!animate || this.talked) {
      sheet.showName(false)
      sheet.showSides(false)
      if (this.talked) finish()
      else uncleSays()
      return
    }
    box.say([UNCLE_BEFORE_DRAW], () => {})
    const draw = planBiomeDraw(farm.biome)
    sheet.showPicture(draw.first)
    // The wheel waits for the screen to fade in, or its first pictures go by in the dark.
    const after = (ms: number, then: () => void) => this.time.delayedCall(TIMING.fadeMs + ms, then)
    for (const step of draw.steps) {
      after(step.atMs, () => {
        sheet.showPicture(step.biome)
        this.audio.play(SOUND.biomeTick, step.semitones)
      })
    }
    after(draw.landsAtMs, () => {
      sheet.showPicture(farm.biome)
      this.celebrateLanding(farm.biome, sheet)
    })
    after(draw.landsAtMs + BIOME_DRAW.nameAfterMs, () => sheet.showName(true))
    after(draw.landsAtMs + BIOME_DRAW.noteAfterMs, () => sheet.showSides(true))
    after(draw.landsAtMs + BIOME_DRAW.uncleAfterMs, uncleSays)
  }

  /** The drawn card lands (#710): the chord, a light round the sheet, a short bounce and leaves in the biome's colour. */
  private celebrateLanding(biome: Biome, sheet: RevealSheet): void {
    this.audio.playJingle(SOUND.biomeLands)
    glowRound(this, sheet.box, biome)
    if (prefersReducedMotion()) return
    burstLeaves(this, sheet.box, biome)
    const { from, low, sinkMs, settleMs } = BIOME_DRAW.bounce
    this.tweens.chain({
      targets: sheet.body,
      tweens: [
        { scale: { from, to: low }, duration: sinkMs, ease: 'Quad.easeOut' },
        { scale: 1, duration: settleMs, ease: 'Back.easeOut' },
      ],
    })
  }

  /**
   * The uncle is done: his box goes and "Começar" pops in where it stood. It wakes once the screen went a moment without
   * a tap, so tapping his lines away quickly cannot also start the game, and pulses softly if the player waits.
   */
  private offerStart(start: PictureButton): void {
    const button = start.container.setVisible(true).setScale(START_FEEL.popFromScale).setAlpha(0)
    this.tweens.add({ targets: button, alpha: 1, duration: TIMING.startShowMs })
    this.tweens.add({ targets: button, scale: 1, duration: TIMING.startPopMs, ease: 'Back.easeOut' })
    const wake = this.time.delayedCall(TIMING.startGuardMs, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, holdOff)
      start.setEnabled(true)
    })
    const holdOff = () => (wake.elapsed = 0)
    this.input.on(Phaser.Input.Events.POINTER_DOWN, holdOff)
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
