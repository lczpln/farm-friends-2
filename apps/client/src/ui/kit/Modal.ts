import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { BAG, PAPER_LABEL, LABEL_FONT_KEY, MODAL, FEEL, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addPaperSlice, addScreenText } from '../paperSlice'

/** A tab title, with an optional icon after it (a coin after a sum). */
export interface ModalTab {
  title: string
  iconId?: string
}

/** What the modal's owner draws inside it. */
export interface ModalContent {
  width: number
  height: number
  /** Places the owner's objects with the content's top left at (left, top), alpha for the opening fade. */
  layout(left: number, top: number, alpha: number): void
  /** A tap inside the content, in content coordinates. */
  onTap?(x: number, y: number): void
}

interface TabParts {
  text: Phaser.GameObjects.BitmapText
  icon: Phaser.GameObjects.Image
}

/**
 * A paper modal centred on the screen: a row of tab titles (the open one full strength, the others faded; tap one to
 * switch), then its owner's content. It opens by rising and fading in. The paper is the only input target: a tap
 * finds the tab or the content point under it.
 */
export class Modal {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly tabs: TabParts[] = []
  private content?: ModalContent
  private shownTabs: readonly ModalTab[] = []
  private active = 0
  private offset = 0
  private alpha = 1
  private box = { left: 0, top: 0, width: 0, height: 0 }
  /** Each tab's horizontal span on the screen (title and icon), for taps. */
  private tabSpans: { from: number; to: number }[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onTab: (index: number) => void,
    private readonly onClose: () => void,
  ) {
    this.panel = addPaperSlice(scene, BAG.cell, BAG.cell, UI_DEPTH + 2)
    this.panel.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      this.onPanelTap(pointer.x, pointer.y)
    })
    this.panel.setVisible(false)
  }

  get isOpen(): boolean {
    return this.panel.visible
  }

  /** Open and done rising (scripted checks aim only at a still modal). */
  get isSettled(): boolean {
    return this.isOpen && this.offset === 0
  }

  get activeTab(): number {
    return this.active
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.panel
  }

  tabCentre(index: number): { x: number; y: number } | null {
    const tab = this.tabs[index]?.text
    return tab?.visible ? { x: tab.x + tab.width / 2, y: tab.y + tab.height / 2 } : null
  }

  /** Shows (or redraws) the modal; it pops in only when it was closed. */
  show(tabs: readonly ModalTab[], active: number, content: ModalContent): void {
    const opening = !this.isOpen
    this.shownTabs = tabs
    this.active = active
    this.content = content
    const tabsWidth = this.writeTabs()
    const { padding, titleHeight } = MODAL
    const width = padding * 2 + Math.max(content.width, tabsWidth)
    const height = padding * 2 + titleHeight + content.height
    this.box = {
      left: Math.round((this.scene.scale.width - width) / 2),
      top: Math.round((this.scene.scale.height - height) / 2),
      width,
      height,
    }
    this.panel.setSize(width, height).setVisible(true)
    // The hit area was made at the paper's first size; a nine-slice does not resize it.
    ;(this.panel.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    if (opening) this.popIn()
    else this.place()
  }

  hide(): void {
    if (!this.isOpen) return
    this.scene.tweens.killTweensOf(this)
    this.panel.setVisible(false)
    for (const tab of this.tabs) {
      tab.text.setVisible(false)
      tab.icon.setVisible(false)
    }
    this.onClose()
  }

  private popIn(): void {
    this.offset = FEEL.popOffset
    this.alpha = FEEL.popStartAlpha
    this.place()
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      offset: 0,
      alpha: 1,
      duration: FEEL.popMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.place(),
      onComplete: () => this.place(),
    })
  }

  /** Lays everything out at the current opening offset and fade. */
  private place(): void {
    const { padding, titleHeight, tabGap, inactiveTabAlpha } = MODAL
    const left = this.box.left
    const top = this.box.top + Math.round(this.offset)
    this.panel.setPosition(left, top).setAlpha(this.alpha)
    let x = left + padding
    this.tabSpans = []
    this.tabs.forEach((tab, i) => {
      if (!tab.text.visible) return
      const from = x
      const alpha = this.alpha * (i === this.active ? 1 : inactiveTabAlpha)
      tab.text.setPosition(x, top + padding).setAlpha(alpha)
      x += tab.text.width
      if (tab.icon.visible) {
        tab.icon.setPosition(
          x + PAPER_LABEL.iconGap,
          top + padding + Math.round((tab.text.height - PAPER_LABEL.iconSize) / 2),
        )
        tab.icon.setAlpha(alpha)
        x += PAPER_LABEL.iconGap + PAPER_LABEL.iconSize
      }
      this.tabSpans.push({ from, to: x + tabGap / 2 })
      x += tabGap
    })
    this.content?.layout(left + padding, top + padding + titleHeight, this.alpha)
  }

  /** Sets the tab titles and returns the row's width. */
  private writeTabs(): number {
    while (this.tabs.length < this.shownTabs.length) this.tabs.push(this.makeTab())
    let width = 0
    this.tabs.forEach((parts, i) => {
      const tab = this.shownTabs[i]
      parts.text.setVisible(tab !== undefined)
      parts.icon.setVisible(tab?.iconId !== undefined)
      if (!tab) return
      parts.text.setText(tab.title)
      width += (i > 0 ? MODAL.tabGap : 0) + parts.text.width
      if (tab.iconId) {
        parts.icon.setFrame(iconFrame(this.scene, tab.iconId))
        width += PAPER_LABEL.iconGap + PAPER_LABEL.iconSize
      }
    })
    return width
  }

  private makeTab(): TabParts {
    const text = addScreenText(this.scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 3)
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    return { text, icon }
  }

  /** Taps are matched against what the player sees now (the modal may still be rising). */
  private onPanelTap(x: number, y: number): void {
    const { padding, titleHeight } = MODAL
    const rowTop = this.box.top + Math.round(this.offset) + padding
    if (y >= rowTop && y < rowTop + titleHeight) {
      const tab = this.tabSpans.findIndex((span) => x >= span.from && x < span.to)
      if (tab >= 0 && tab !== this.active) this.onTab(tab)
      return
    }
    this.content?.onTap?.(x - (this.box.left + padding), y - (rowTop + titleHeight))
  }
}
