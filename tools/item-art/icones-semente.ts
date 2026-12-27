/**
 * Seed packet icons redrawn at density 2: one paper packet, a band in the crop's colour and the crop's own harvest
 * icon shrunk onto its label, so a packet always matches its crop.
 */
import type { Icon } from './icons-build'
import { type Pt, canvas, half, leaf, line, paste, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'
import { ICONS as HARVEST } from './icones-colheita'
import { LABEL_PICTURES } from './rotulos'

/** The crops sold as seed, with their name and the colour of the packet's band. */
const CROPS: Readonly<Record<string, readonly [label: string, band: string]>> = {
  rabanete: ['Rabanete', 'rabanete'],
  alface: ['Alface', 'grama'],
  feijao: ['Feijão', 'terra'],
  couve: ['Couve', 'couve'],
  melancia: ['Melancia', 'fruta'],
  cenoura: ['Cenoura', 'laranja'],
  amendoim: ['Amendoim', 'palha'],
  girassol: ['Girassol', 'milho'],
  milho: ['Milho', 'milho'],
  abobora: ['Abóbora', 'laranja'],
  batata: ['Batata', 'terra'],
  tomate: ['Tomate', 'fruta'],
  morango: ['Morango', 'fruta'],
  'batata-doce': ['Batata-doce', 'rabanete'],
  mandioca: ['Mandioca', 'madeira'],
  cana: ['Cana', 'palha'],
  cafe: ['Café', 'fruta'],
  'milho-pipoca': ['Milho-pipoca', 'fruta'],
  cebola: ['Cebola', 'madeira'],
  algodao: ['Algodão', 'flor'],
  brocolis: ['Brócolis', 'couve'],
  arroz: ['Arroz', 'milho'],
  jilo: ['Jiló', 'laranja'],
  amaranto: ['Amaranto', 'rabanete'],
  'ora-pro-nobis': ['Ora-pro-nóbis', 'folha'],
  'ervilha-seca': ['Ervilha seca', 'grama'],
  inhame: ['Inhame', 'terra'],
  pimentao: ['Pimentão', 'fruta'],
  aveia: ['Aveia', 'palha'],
  alho: ['Alho', 'flor'],
  mamona: ['Mamona', 'tijolo'],
  berinjela: ['Berinjela', 'uva'],
  soja: ['Soja', 'madeira'],
  araruta: ['Araruta', 'folha-clara'],
  sorgo: ['Sorgo', 'tijolo'],
  linhaca: ['Linhaça', 'diamante'],
  'grao-de-bico': ['Grão-de-bico', 'palha'],
  gengibre: ['Gengibre', 'milho'],
  'cara-do-ar': ['Cará-do-ar', 'folha'],
  lentilha: ['Lentilha', 'laranja'],
  quinoa: ['Quinoa', 'laranja'],
  curcuma: ['Cúrcuma', 'madeira'],
  cevada: ['Cevada', 'palha'],
  cara: ['Cará', 'terra'],
  almeirao: ['Almeirão', 'diamante'],
  beterraba: ['Beterraba', 'rabanete'],
  espinafre: ['Espinafre', 'folha'],
  vagem: ['Vagem', 'folha-clara'],
  coentro: ['Coentro', 'grama'],
  cebolinha: ['Cebolinha', 'folha-fria'],
  salsa: ['Salsa', 'pinho'],
  hortela: ['Hortelã', 'flor'],
  repolho: ['Repolho', 'couve'],
  chuchu: ['Chuchu', 'grama'],
  quiabo: ['Quiabo', 'folha-clara'],
  'ervilha-torta': ['Ervilha-torta', 'folha-fria'],
  agriao: ['Agrião', 'folha'],
  taioba: ['Taioba', 'folha-clara'],
  'feijao-de-corda': ['Feijão-de-corda', 'palha'],
  gergelim: ['Gergelim', 'algodao'],
  pimenta: ['Pimenta', 'fruta'],
  'couve-flor': ['Couve-flor', 'couve'],
  trigo: ['Trigo', 'milho'],
  abobrinha: ['Abobrinha', 'grama'],
  milheto: ['Milheto', 'capacho'],
  manjericao: ['Manjericão', 'folha-clara'],
  pepino: ['Pepino', 'folha-fria'],
  mostarda: ['Mostarda', 'milho'],
  nabo: ['Nabo', 'flor'],
  maxixe: ['Maxixe', 'grama'],
  rucula: ['Rúcula', 'folha'],
  painco: ['Painço', 'milho'],
}
/** What is planted: seeds, or a cutting (maniva, tolete), a slip (rama) or a seedling (muda) for some crops. */
const KIND: Readonly<Record<string, string>> = {
  mandioca: 'Maniva de',
  cana: 'Tolete de',
  morango: 'Muda de',
  'batata-doce': 'Rama de',
  cafe: 'Muda de',
  'ora-pro-nobis': 'Estaca de',
  inhame: 'Muda de',
  alho: 'Dente de',
  araruta: 'Rizoma de',
  gengibre: 'Rizoma de',
  curcuma: 'Rizoma de',
  'cara-do-ar': 'Muda de',
  cara: 'Muda de',
  hortela: 'Muda de',
  taioba: 'Muda de',
  chuchu: 'Muda de',
}
/** Potato is planted from seed potatoes, which have their own name. */
const OWN_LABEL: Readonly<Record<string, string>> = { batata: 'Batata-semente' }

/** Crops whose harvest is pale on the pale label: their picture gets a dark line round it. */
const PALE_HARVEST: ReadonlySet<string> = new Set(['algodao', 'alho', 'araruta', 'grao-de-bico', 'cevada', 'gergelim'])
/** Crops whose harvest icon is too busy to be shrunk onto the label: one big thing drawn at the label's size. */
const OWN_PICTURE: Readonly<Record<string, () => Canvas>> = LABEL_PICTURES
/** The line round a pale picture on the label. */
const LABEL_LINE = ['madeira-escura', -1] as const

/** The packet's box and its label window, in art px. */
const PACKET = { left: 6, right: 25, top: 4, bottom: 29 } as const
const WINDOW = { left: 8, right: 23, top: 8, bottom: 23 } as const
const CRIMP_ROWS = 3

export function packet(band: string): Canvas {
  const c = canvas()
  const { left, right, top, bottom } = PACKET
  for (let y = top - CRIMP_ROWS + 1; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const edge = x === left ? 1 : x === right ? -2 : x === right - 1 ? -1 : 0
      if (y <= top) {
        // the crimped, folded top: a ridge every other px, its upper row cut into teeth
        if (y === top - CRIMP_ROWS + 1 && x % 2) continue
        put(c, x, y, 'capacho', (x % 2 ? 0 : -1) + Math.min(0, edge) + (y === top ? -1 : 0))
      } else if (y <= top + 2 || y >= bottom - 3)
        put(c, x, y, band, (y === top + 1 || y === bottom - 3 ? 1 : -1) + edge)
      else put(c, x, y, 'algodao', edge)
    }
  }
  const w = WINDOW
  for (let y = w.top; y <= w.bottom; y++) {
    for (let x = w.left; x <= w.right; x++) {
      const frame = y === w.top || x === w.left ? -2 : y === w.bottom || x === w.right ? 0 : 2
      put(c, x, y, 'algodao', frame)
    }
  }
  return c
}

function seedPacket(crop: string, band: string): Canvas {
  const own = OWN_PICTURE[crop]
  if (own) return labelledPacket(band, own(), PALE_HARVEST.has(crop), true)
  const draw = HARVEST.find(([id]) => id === crop || id === `fruta-${crop}`)?.[2]
  if (!draw) throw new Error(`no harvest icon for ${crop}`)
  return labelledPacket(band, draw(), PALE_HARVEST.has(crop))
}

/** A packet with a picture shrunk onto its label (drawn on a full icon cell), or laid there as it is (`atLabel`). */
function labelledPacket(band: string, picture: Canvas, pale = false, atLabel = false): Canvas {
  const c = packet(band)
  // the picture sits inside the window's frame, clipped to it
  const inner = atLabel ? picture : canvas()
  if (!atLabel) paste(inner, half(picture), WINDOW.left, WINDOW.top)
  inner.px.forEach((row, y) =>
    row.forEach((p, x) => {
      if (p && x > WINDOW.left && x < WINDOW.right && y > WINDOW.top && y < WINDOW.bottom) put(c, x, y, p[0], p[1])
    }),
  )
  if (pale) outlinePicture(c, inner)
  return c
}

/** A dark line on the label round the picture, so a pale harvest (white cotton) stands off the cream paper. */
function outlinePicture(c: Canvas, picture: Canvas): void {
  const inside = (x: number, y: number) => x > WINDOW.left && x < WINDOW.right && y > WINDOW.top && y < WINDOW.bottom
  const drawn = (x: number, y: number) => inside(x, y) && !!picture.px[y]?.[x]
  for (let y = WINDOW.top + 1; y < WINDOW.bottom; y++)
    for (let x = WINDOW.left + 1; x < WINDOW.right; x++)
      if (!drawn(x, y) && (drawn(x - 1, y) || drawn(x + 1, y) || drawn(x, y - 1) || drawn(x, y + 1)))
        put(c, x, y, LABEL_LINE[0], LABEL_LINE[1])
}

/**
 * The tree seed (#149): a round dark nut sprouting two green leaves, drawn at the label's size (in icon cell px), so
 * it reads as "a seed that becomes a plant" at a glance (a winged seed read as a feather, critic r1).
 */
const TREE_SEED = {
  band: 'folha',
  nut: { at: [15, 19] as Pt, r: [4.5, 3.8] as Pt, tilt: -0.4 },
  stem: [[16, 15] as Pt, [17, 12] as Pt],
  leaves: [
    [[17, 12], [11, 10], 4],
    [[17, 12], [22, 9], 4],
  ] as const,
} as const

function treeSeedPacket(): Canvas {
  const picture = canvas()
  const { nut, stem, leaves } = TREE_SEED
  line(stem[0], stem[1], (x, y) => put(picture, x, y, 'grama', -1))
  for (const [a, b, width] of leaves) leaf(picture, a, b, width, 'folha', { base: 0 })
  tiltedBall(picture, nut.at[0], nut.at[1], nut.r[0], nut.r[1], nut.tilt, 'madeira', {
    base: -1,
    shadow: 1,
    glint: ['palha', 1],
  })
  return labelledPacket(TREE_SEED.band, picture, false, true)
}

/**
 * The big tree's seed: the same packet with the grown tree on its label, crown lit from the upper left over a stout
 * trunk, and a wood band, so the two packets are told apart by shape and by colour.
 */
const BIG_TREE_SEED = {
  band: 'madeira',
  trunk: { left: 14, right: 17, top: 17, bottom: 21 },
  /** Back to front: middle, half axes and tone. */
  crown: [
    [[18.5, 14.5], [3.1, 2.7], -1],
    [[12.8, 14.5], [2.9, 2.6], 0],
    [[15.7, 12.8], [3.8, 2.9], 1],
  ] as const,
} as const

function bigTreeSeedPacket(): Canvas {
  const picture = canvas()
  const { trunk, crown } = BIG_TREE_SEED
  for (let y = trunk.top; y <= trunk.bottom; y++)
    for (let x = trunk.left; x <= trunk.right; x++)
      put(picture, x, y, 'madeira', x === trunk.left ? -1 : x === trunk.right ? -4 : -3)
  // One root spreads further than the other: a trunk, never a pedestal.
  for (const [x, tone] of [
    [trunk.left - 1, -2],
    [trunk.right + 1, -4],
    [trunk.right + 2, -4],
  ] as const)
    put(picture, x, trunk.bottom, 'madeira', tone)
  for (const [at, r, base] of crown) tiltedBall(picture, at[0], at[1], r[0], r[1], 0, 'folha', { base, shadow: 1 })
  return labelledPacket(BIG_TREE_SEED.band, picture, false, true)
}

/**
 * The pine's seed: the packet with the pine on its label, three tiers of dark needles narrowing to a point, and a band
 * in the pine's own dark green, so its outline alone tells it from the round crown.
 */
const PINE_SEED = {
  band: 'couve',
  trunk: { left: 15, right: 16, top: 20, bottom: 21 },
  /** Bottom to top: the tier's first and last row and its half width at the foot. */
  tiers: [
    { top: 15, foot: 19, reach: 5 },
    { top: 12, foot: 16, reach: 4 },
    { top: 10, foot: 13, reach: 3 },
  ],
} as const

function pineSeedPacket(): Canvas {
  const picture = canvas()
  const { trunk, tiers } = PINE_SEED
  for (let y = trunk.top; y <= trunk.bottom; y++)
    for (let x = trunk.left; x <= trunk.right; x++) put(picture, x, y, 'madeira', x === trunk.left ? -2 : -4)
  for (const { top, foot, reach } of tiers) {
    for (let y = top; y <= foot; y++) {
      const half = Math.max(1, Math.round((reach * (y - top + 1)) / (foot - top + 1)))
      for (let x = trunk.right - half; x < trunk.right + half; x++) {
        const across = (x + 0.5 - trunk.right) / half
        const tone = across < -0.4 ? 1 : across < 0.2 ? -1 : -3
        // The foot of a tier is in shade: it reads as boughs, not as one cone.
        put(picture, x, y, 'folha', y >= foot ? tone - 1 : tone)
      }
    }
  }
  return labelledPacket(PINE_SEED.band, picture, false, true)
}

export const ICONS: readonly Icon[] = [
  ...Object.entries(CROPS).map(([crop, [label, band]]): Icon => [
    `semente-${crop}`,
    OWN_LABEL[crop] ?? `${KIND[crop] ?? 'Semente de'} ${label.toLowerCase()}`,
    () => seedPacket(crop, band),
  ]),
  ['semente-arvore', 'Semente de aroeira', treeSeedPacket],
  ['semente-arvore-grande', 'Semente de jequitibá', bigTreeSeedPacket],
  ['semente-pinheiro', 'Semente de pinheiro', pineSeedPacket],
]
