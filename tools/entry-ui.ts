/**
 * Write the screen scenes of the UI widgets (the entry screens' title, login, character and farm creation, and the
 * farm's HUD) from one table.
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
import type { JsonValue } from './lib/pyJson'
import { ART_PIXEL, type Scene, writeScene } from './lib/scene'
import {
  BAG_SHEET_ART,
  bagFrameScene,
  bagPaperScene,
  bagPaperSize,
  CARPENTRY_SCENE,
  carpentryPaperSize,
  FRIENDS_SCENE,
  FRIENDS_SHEET_ART,
  friendsSheetSizes,
  MENU_SCENE,
  MENU_SHEET_ART,
  menuPaperSize,
  menuXpBarSize,
  WEATHER_SHEET_ART,
  WEATHER_TWO_LINE_COUNTS,
  weatherFrameScene,
  weatherPaperScene,
  weatherPaperSize,
  NOTICE_ART,
  NOTICE_SCENE,
  DANILO_NOTE_ART,
  DANILO_NOTE_SCENE,
  LETTER_ART,
  LETTER_SCENE,
  LETTER_SEAL_COUNTS,
  letterSealScene,
  letterSealSize,
  GATE_PLAQUE_ART,
  GATE_PLAQUE_SCENE,
} from '../apps/client/src/constants/entryArt'

/** The paper corner that keeps the letter head frame's inner disc a true circle, concentric with its ring. */
const LETTER_HEAD_INNER_CORNER = 40

const WOOD = 'painel-tabua'
const PAPER = 'papel'
const SLOT = 'encaixe'
/** The farm HUD's widgets are named `hud-*`; the rest belong to the entry screens. */
const HUD_PREFIX = 'hud-'
/** Village props drawn as screen scenes (a door's plank). */
const VILLAGE_PREFIX = 'vila-'

interface Widget {
  readonly label: string
  readonly material: string
  readonly preset: string | null
  /** The material's values over its preset (a green button is the wood panel in `@hera`). */
  readonly values?: Readonly<Record<string, string | number>>
  /** Size in density-1 art px (the scene is drawn at the project's density). */
  readonly w: number
  readonly h: number
  /** A second panel laid inside the first, `inset` art px (density 1) from its edge: a seal's inner ring. */
  readonly inner?: { readonly inset: number; readonly values: Readonly<Record<string, string | number>> }
  /** A fold across the middle: a shaded art px line with a lit one under it, short of the edges. */
  readonly fold?: { readonly inset: number; readonly shade: string; readonly light: string }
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
  // The farm's HUD (critique 04, Lucas 2026-12-10): wood for what is touched or framed, paper for numbers.
  'hud-medalha': { label: 'medalha do Nível', material: WOOD, preset: 'Bolha', w: 22, h: 22 },
  'hud-progresso': { label: 'trilho do progresso', material: SLOT, preset: null, w: 42, h: 8 },
  'hud-progresso-verde': {
    label: 'progresso da obra',
    material: WOOD,
    preset: 'HUD',
    values: { color: '@hera+2' },
    w: 38,
    h: 4,
  },
  'hud-energia': { label: 'trilho da barra de energia', material: SLOT, preset: null, w: 62, h: 9 },
  'hud-passagem': { label: 'pedra da passagem', material: 'encaixe-ardosia', preset: null, w: 42, h: 8 },
  'hud-passagem-azul': {
    label: 'progresso da passagem',
    material: WOOD,
    preset: 'HUD',
    values: { color: '@agua+2' },
    w: 38,
    h: 4,
  },
  'hud-moedas': {
    label: 'pílula das moedas',
    material: PAPER,
    preset: 'Bolha',
    values: { borderCorner: 28 },
    w: 40,
    h: 15,
  },
  'hud-relogio': { label: 'disco do relógio sol/lua', material: PAPER, preset: 'Bolha', w: 20, h: 20 },
  'hud-chip': { label: 'chip do regador na mão (ícone, gotas, ✓)', material: PAPER, preset: 'Etiqueta', w: 88, h: 26 },
  // #401: the can's chip with the work area slot beside its drops (the long chip plus a slot and its gap).
  'hud-chip-largo': {
    label: 'chip do regador com a área (ícone, gotas, área, ✓)',
    material: PAPER,
    preset: 'Etiqueta',
    w: 106,
    h: 26,
  },
  'hud-chip-curto': {
    label: 'chip da ferramenta na mão (ícone, ✓)',
    material: PAPER,
    preset: 'Etiqueta',
    w: 50,
    h: 26,
  },
  'hud-ok': {
    label: 'botão verde de terminar',
    material: WOOD,
    preset: 'Bolha',
    values: { color: '@hera+1' },
    w: 20,
    h: 20,
  },
  // The bag sheet (critique 04, Bolsa): wood is what is touched or frames, paper is what is read.
  'hud-aba': { label: 'aba de papel da bolsa', material: PAPER, preset: 'Etiqueta', w: 40, h: 26 },
  'hud-fechar': { label: 'botão redondo de fechar a bolsa', material: WOOD, preset: 'Bolha', w: 16, h: 16 },
  // The trail's biome sign (#337): one plank for every biome, a lighter inner panel as its trim; ropes and corner
  // ornaments are icons laid over it in the game.
  'hud-placa-bioma': {
    label: 'placa de madeira do bioma na trilha',
    material: WOOD,
    preset: 'HUD',
    w: 128,
    h: 36,
    inner: { inset: 3, values: { color: '@madeira+1', borderDepth: 2, edgeDark: 1 } },
  },
  // A neighbour's plaque over their gate on the trail (#639): dark planks in a lighter frame for the farm's name, and
  // the light plate under it for the owner's. The game cuts both to the names' width, never stretched.
  [GATE_PLAQUE_SCENE.farm]: {
    label: 'placa da porteira: nome da fazenda',
    material: WOOD,
    preset: 'HUD',
    values: { color: '@madeira+1', borderCorner: 16 },
    ...GATE_PLAQUE_ART.farm,
    inner: { inset: 2, values: { color: '@madeira-1', borderCorner: 12, borderDepth: 2, edgeDark: 1 } },
  },
  [GATE_PLAQUE_SCENE.owner]: {
    label: 'placa da porteira: nome do dono',
    material: WOOD,
    preset: 'HUD',
    values: { color: '@madeira+2', borderCorner: 12 },
    ...GATE_PLAQUE_ART.owner,
  },
  [GATE_PLAQUE_SCENE.medallion]: {
    label: 'medalhão do retrato na placa da porteira',
    material: WOOD,
    preset: 'Bolha',
    values: { color: '@madeira+1' },
    ...GATE_PLAQUE_ART.medallion,
  },
  ...bagSheetWidgets(),
  ...carpentrySheetWidgets(),
  ...menuSheetWidgets(),
  ...friendsSheetWidgets(),
  ...weatherSheetWidgets(),
  ...noticeWidgets(),
  ...letterWidgets(),
  // The village (critic 2026-12-11): a plank hung on a villager's door at night, "Fechado" painted on it.
  'vila-fechado': { label: 'plaquinha "Fechado" na porta', material: WOOD, preset: 'HUD', w: 33, h: 8 },
}

/** One wood frame and its paper for every row count the bag sheet can show. */
function bagSheetWidgets(): Record<string, Widget> {
  const widgets: Record<string, Widget> = {}
  for (let rows = BAG_SHEET_ART.minRows; rows <= BAG_SHEET_ART.maxRows; rows++) {
    const paper = bagPaperSize(rows)
    const border = BAG_SHEET_ART.border * 2
    widgets[bagFrameScene(rows)] = {
      label: `moldura de tábua da bolsa, ${rows} fileiras`,
      material: WOOD,
      preset: 'HUD',
      w: paper.w + border,
      h: paper.h + border,
    }
    widgets[bagPaperScene(rows)] = {
      label: `papel da bolsa, ${rows} fileiras`,
      material: PAPER,
      preset: 'Etiqueta',
      w: paper.w,
      h: paper.h,
    }
  }
  return widgets
}

/** Tio Cedinho's carpentry sheet (#273): the bag sheet's wood and paper at its own size. */
function carpentrySheetWidgets(): Record<string, Widget> {
  const paper = carpentryPaperSize()
  const border = BAG_SHEET_ART.border * 2
  return {
    [CARPENTRY_SCENE.frame]: {
      label: 'moldura de tábua da carpintaria',
      material: WOOD,
      preset: 'HUD',
      w: paper.w + border,
      h: paper.h + border,
    },
    [CARPENTRY_SCENE.paper]: { label: 'papel da carpintaria', material: PAPER, preset: 'Etiqueta', ...paper },
  }
}

/** The menu under the Nível medal: its wood frame and strap, its paper, the XP and volume slots. */
function menuSheetWidgets(): Record<string, Widget> {
  const paper = menuPaperSize()
  const border = MENU_SHEET_ART.border * 2
  return {
    [MENU_SCENE.frame]: {
      label: 'moldura de tábua do menu do Nível',
      material: WOOD,
      preset: 'HUD',
      w: paper.w + border,
      h: paper.h + border,
    },
    [MENU_SCENE.paper]: { label: 'papel do menu do Nível', material: PAPER, preset: 'Etiqueta', ...paper },
    [MENU_SCENE.volumeTrack]: { label: 'trilho do volume', material: SLOT, preset: null, ...MENU_SHEET_ART.track },
    [MENU_SCENE.xpTrack]: { label: 'trilho do XP na ficha', material: SLOT, preset: null, ...menuXpBarSize() },
    [MENU_SCENE.strap]: { label: 'alça de tábua do menu', material: WOOD, preset: 'HUD', ...MENU_SHEET_ART.strap },
  }
}

/** The weather panel under the clock (#306): a wood frame and paper per count of two-line rows. */
function weatherSheetWidgets(): Record<string, Widget> {
  const border = WEATHER_SHEET_ART.border * 2
  const widgets: Record<string, Widget> = {}
  for (const count of WEATHER_TWO_LINE_COUNTS) {
    const paper = weatherPaperSize(count)
    widgets[weatherFrameScene(count)] = {
      label: `moldura de tábua do painel do tempo (${count} linhas duplas)`,
      material: WOOD,
      preset: 'HUD',
      w: paper.w + border,
      h: paper.h + border,
    }
    widgets[weatherPaperScene(count)] = {
      label: `papel do painel do tempo (${count} linhas duplas)`,
      material: PAPER,
      preset: 'Etiqueta',
      ...paper,
    }
  }
  return widgets
}

/** The friends sheet (#165): its wood frame and paper, the name slot and the Pedir button. */
function friendsSheetWidgets(): Record<string, Widget> {
  const { paper, field, askButton } = friendsSheetSizes()
  const border = FRIENDS_SHEET_ART.border * 2
  return {
    [FRIENDS_SCENE.frame]: {
      label: 'moldura de tábua da folha de amigos',
      material: WOOD,
      preset: 'HUD',
      w: paper.w + border,
      h: paper.h + border,
    },
    [FRIENDS_SCENE.paper]: { label: 'papel da folha de amigos', material: PAPER, preset: 'Etiqueta', ...paper },
    [FRIENDS_SCENE.field]: { label: 'campo do nome do amigo', material: SLOT, preset: null, ...field },
    [FRIENDS_SCENE.askButton]: { label: 'botão de tábua Pedir', material: WOOD, preset: 'HUD', ...askButton },
  }
}

/** The parchment notices (critique 06): the other-tab panel's wood frame and paper, and the toast's strip. */
function noticeWidgets(): Record<string, Widget> {
  const { panel, strip, border } = NOTICE_ART
  return {
    [NOTICE_SCENE.frame]: {
      label: 'moldura de tábua do aviso',
      material: WOOD,
      preset: 'HUD',
      w: panel.w + border * 2,
      h: panel.h + border * 2,
    },
    [NOTICE_SCENE.paper]: { label: 'papel do aviso', material: PAPER, preset: 'Etiqueta', ...panel },
    // Danilo's note: a loose sheet folded in his pocket, so its creases show.
    [DANILO_NOTE_SCENE]: {
      label: 'bilhete do Danilo (papel solto, dobrado)',
      material: PAPER,
      preset: 'Etiqueta',
      values: { creaseCount: 3, creaseAmount: 0.24 },
      ...DANILO_NOTE_ART,
    },
    [NOTICE_SCENE.strip]: {
      label: 'tira de papel dos recados',
      material: PAPER,
      preset: 'Etiqueta',
      // No crease: the strip is cut at any width, and a crease would end abruptly at the cut.
      values: { creaseCount: 0 },
      ...strip,
    },
  }
}

/** A letter from an NPC (#291): the sheet, the round frame for the sender's head, and a seal per icon count. */
function letterWidgets(): Record<string, Widget> {
  const seals = Object.fromEntries(
    LETTER_SEAL_COUNTS.map((icons) => [
      letterSealScene(icons),
      {
        label: `selo da carta (${icons} ${icons === 1 ? 'ícone' : 'ícones'})`,
        material: PAPER,
        preset: 'Bolha',
        // A round paper seal with a pinked edge, in straw, so the unlock icons stand out on it.
        values: { color: '@palha+1', creaseCount: 0 },
        // The stamped ring: a smaller disc inside, a tone down, its line drawn round it.
        inner: { inset: 3, values: { color: '@palha', creaseCount: 0, stainCount: 0 } },
        ...letterSealSize(icons),
      },
    ]),
  )
  return {
    // A letter that came folded in Danilo's bag: yellowed a little, one fold across the middle.
    [LETTER_SCENE.paper]: {
      label: 'papel da carta (amarelado, uma dobra)',
      material: PAPER,
      preset: 'Etiqueta',
      // Yellowed by its tone and a soft blotch; only two small faint stains (critic r1: big ones read as dirt).
      values: {
        color: '@janela-1',
        stainCount: 2,
        stainSize: 14,
        stainStrength: 0.18,
        stainRim: 0.15,
        blotchAmount: 0.12,
        creaseCount: 0,
      },
      fold: { inset: 1, shade: '@janela-2', light: '@janela' },
      ...LETTER_ART.paper,
    },
    [LETTER_SCENE.headFrame]: {
      label: 'moldura redonda da cabeça de quem manda a carta',
      material: PAPER,
      preset: 'Bolha',
      values: { color: '@palha', creaseCount: 0 },
      // The head sits on the inner disc; the ring and its line frame it like a cameo. The Bolha corner is sized for
      // the outer disc: on the smaller inner one it bulged into a lumpy, crooked circle (Lucas), so it gets its own.
      inner: { inset: 3, values: { color: '@janela-1', stainCount: 0, borderCorner: LETTER_HEAD_INNER_CORNER } },
      ...LETTER_ART.headFrame,
    },
    ...seals,
  }
}

export function scene(id: string, { label, material, preset, values, w, h, inner, fold }: Widget): Scene {
  const scale = ART_DENSITY * ART_PIXEL
  const panel: { [key: string]: JsonValue } = {
    material,
    ...(preset ? { preset } : {}),
    ...(values ? { values } : {}),
  }
  const foldY = Math.round(h / 2) * scale
  const foldLine = (color: string, y: number): JsonValue => ({
    // A flat line in a tone of the palette (a bare `color` takes palette names only).
    material: 'plain',
    values: { color, amplitude: 0, outline: false, borderDepth: 0, edgeDark: 0 },
    at: [(fold?.inset ?? 0) * scale, y],
    size: [(w - (fold?.inset ?? 0) * 2) * scale, scale],
  })
  const background: JsonValue = fold
    ? [
        { ...panel, at: [0, 0], size: [w * scale, h * scale] },
        foldLine(fold.shade, foldY),
        foldLine(fold.light, foldY + scale),
      ]
    : inner
      ? [
          { ...panel, at: [0, 0], size: [w * scale, h * scale] },
          {
            ...panel,
            values: { ...values, ...inner.values },
            at: [inner.inset * scale, inner.inset * scale],
            size: [(w - inner.inset * 2) * scale, (h - inner.inset * 2) * scale],
          },
        ]
      : panel
  return {
    id,
    label: `${id.startsWith(HUD_PREFIX) ? 'HUD' : id.startsWith(VILLAGE_PREFIX) ? 'Vila' : 'Entrada'}: ${label}`,
    mode: 'screen',
    size: [w * scale, h * scale],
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
