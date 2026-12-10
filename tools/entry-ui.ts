/**
 * Write the screen scenes of the entry screens' widgets (title, login, character and farm creation) from one table.
 *
 * Each widget is its own screen scene (a material panel drawn once at the widget's exact size, so planks and paper keep
 * their grain instead of being stretched by a 9-slice), exported by asset-atelier as `cenas/<id>.png`. The game reads
 * the size from the picture itself, so this table is the one place the sizes live. HUD direction A: wood for buttons and
 * frames (`painel-tabua`, the house's wall planks), paper for what is read (`papel`), dark wood slots (`encaixe`).
 *
 * usage: tsx tools/entry-ui.ts && node ../asset-atelier/mlab.mjs scene art <id>
 */
import { relative } from 'node:path'
import { isMain } from './lib/cli'
import { REPO_ROOT } from './lib/paths'
import { ART_DENSITY } from './lib/paths'
import { ART_PIXEL, type Scene, writeScene } from './lib/scene'

const WOOD = 'painel-tabua'
const PAPER = 'papel'
const SLOT = 'encaixe'

interface Widget {
  readonly label: string
  readonly material: string
  readonly preset: string | null
  /** Size in density-1 art px (the scene is drawn at the project's density). */
  readonly w: number
  readonly h: number
}

export const WIDGETS: Readonly<Record<string, Widget>> = {
  'ui-botao': { label: 'Botão de tábua', material: WOOD, preset: 'HUD', w: 120, h: 22 },
  'ui-botao-largo': { label: 'Botão de tábua largo (Começar)', material: WOOD, preset: 'HUD', w: 156, h: 26 },
  'ui-botao-papel': { label: 'Botão de papel', material: PAPER, preset: 'Etiqueta', w: 120, h: 18 },
  'ui-botao-pequeno': { label: 'Botão de tábua pequeno (Sortear)', material: WOOD, preset: 'HUD', w: 72, h: 16 },
  'ui-bolha': { label: 'Botão redondo (setas)', material: WOOD, preset: 'Bolha', w: 20, h: 20 },
  'ui-faixa': { label: 'Faixa de título', material: WOOD, preset: 'HUD', w: 144, h: 18 },
  'ui-painel': { label: 'Painel de papel (4 opções + Sortear)', material: PAPER, preset: 'Etiqueta', w: 156, h: 112 },
  'ui-painel-curto': { label: 'Painel de papel (1 opção)', material: PAPER, preset: 'Etiqueta', w: 156, h: 32 },
  'ui-dialogo': { label: 'Caixa de fala', material: PAPER, preset: 'Etiqueta', w: 156, h: 64 },
  'ui-escritura': { label: 'Escritura do sítio', material: PAPER, preset: 'Etiqueta', w: 156, h: 124 },
  'ui-campo': { label: 'Campo de texto', material: SLOT, preset: null, w: 140, h: 18 },
  'ui-barra': { label: 'Moldura da barra de carregar', material: SLOT, preset: null, w: 124, h: 10 },
  'ui-cartao': { label: 'Moldura do cartão de bioma', material: WOOD, preset: 'HUD', w: 156, h: 108 },
  'ui-nota': { label: 'Nota do bioma (lado bom e desafio)', material: PAPER, preset: 'Etiqueta', w: 156, h: 62 },
}

export function scene(id: string, { label, material, preset, w, h }: Widget): Scene {
  const background: Record<string, string> = preset ? { material, preset } : { material }
  return {
    id,
    label: `Entrada: ${label}`,
    mode: 'screen',
    size: [w * ART_DENSITY * ART_PIXEL, h * ART_DENSITY * ART_PIXEL],
    layers: ['fundo'],
    background,
    items: [],
  }
}

if (isMain(import.meta.url)) {
  for (const [id, widget] of Object.entries(WIDGETS)) {
    console.log(relative(REPO_ROOT, writeScene(scene(id, widget))))
  }
}
