/** Shows icons of the game's icon sheet (32 px cells, whole icons) on `[data-icone]` elements. */
import { CSS_VAR, ICONS_INFO_FILE, SELECTOR } from './constants'

interface IconSheetInfo {
  cell: number
  columns: number
  icons: readonly { id: string; x: number; y: number }[]
}

let sheetLoaded: Promise<IconSheetInfo | null> | null = null
function loadSheet(): Promise<IconSheetInfo | null> {
  sheetLoaded ??= fetch(ICONS_INFO_FILE).then((response) =>
    response.ok ? (response.json() as Promise<IconSheetInfo>) : null,
  )
  return sheetLoaded
}

/** Places every `[data-icone]` under `root`; call again for icons added later (the sheet is loaded once). */
export async function placeIcons(root: ParentNode = document): Promise<void> {
  const sheet = await loadSheet()
  if (!sheet) return
  const rows = Math.ceil(sheet.icons.length / sheet.columns)
  const style = document.documentElement.style
  style.setProperty(CSS_VAR.iconSheetWidth, String(sheet.columns * sheet.cell))
  style.setProperty(CSS_VAR.iconSheetHeight, String(rows * sheet.cell))
  style.setProperty('--icon-cell', String(sheet.cell))
  for (const element of root.querySelectorAll<HTMLElement>(SELECTOR.icon)) {
    const icon = sheet.icons.find((candidate) => candidate.id === element.dataset.icone)
    if (!icon) continue
    element.style.setProperty(CSS_VAR.iconX, String(icon.x))
    element.style.setProperty(CSS_VAR.iconY, String(icon.y))
  }
}
