/** Shows icons of the game's icon sheet (32 px cells, whole icons) on `[data-icone]` elements. */
import { CSS_VAR, ICONS_INFO_FILE, SELECTOR } from './constants'

interface IconSheetInfo {
  cell: number
  columns: number
  icons: readonly { id: string; x: number; y: number }[]
}

export async function placeIcons(): Promise<void> {
  const response = await fetch(ICONS_INFO_FILE)
  if (!response.ok) return
  const sheet = (await response.json()) as IconSheetInfo
  const rows = Math.ceil(sheet.icons.length / sheet.columns)
  const root = document.documentElement.style
  root.setProperty(CSS_VAR.iconSheetWidth, String(sheet.columns * sheet.cell))
  root.setProperty(CSS_VAR.iconSheetHeight, String(rows * sheet.cell))
  root.setProperty('--icon-cell', String(sheet.cell))
  for (const element of document.querySelectorAll<HTMLElement>(SELECTOR.icon)) {
    const icon = sheet.icons.find((candidate) => candidate.id === element.dataset.icone)
    if (!icon) continue
    element.style.setProperty(CSS_VAR.iconX, String(icon.x))
    element.style.setProperty(CSS_VAR.iconY, String(icon.y))
  }
}
