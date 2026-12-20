/**
 * The audio manifest the client loads: every sound's files, whether it loops and which mixer bus it plays on,
 * plus the variant groups (passo_terra -> passo_terra_1..3) the client picks from at random.
 * Rules come from the ids (docs/audio/sound-map.md): songs loop unless they are jingles; sfx loop when their id
 * ends in _loop or they are ambience beds (amb_* or estufa).
 */

export type AudioKind = 'sfx' | 'music'
export type AudioBus = 'music' | 'jingle' | 'ambience' | 'ui' | 'sfx'

export interface AudioEntry {
  kind: AudioKind
  loop: boolean
  bus: AudioBus
  /** Paths under the client's assets/, in load-preference order (sfx: Ogg then AAC; music: AAC only). */
  urls: string[]
}

export interface AudioManifest {
  sounds: Record<string, AudioEntry>
  variants: Record<string, string[]>
}

/** File formats exported per kind, in load-preference order. Music ships as AAC (.m4a) only (Android Chrome + iOS Safari). */
export const AUDIO_FORMATS: Record<AudioKind, readonly string[]> = {
  sfx: ['ogg', 'm4a'],
  music: ['m4a'],
}
export const AUDIO_ASSET_DIR = 'audio'

const UI_IDS = new Set([
  'notificacao',
  'moeda',
  'venda',
  'compra',
  'item_pegar',
  'inventario_cheio',
  'energia_baixa',
  'carta',
  'selo',
  'pagina_caderno',
])
/** canto_*: the far calls (birds, owl, frogs, a far dog) the client scatters over the ambience beds. */
const AMBIENCE_PREFIXES = ['amb_', 'canto_', 'chuva_', 'vento_']
const AMBIENCE_IDS = new Set(['gotas', 'sapos_loop', 'estufa'])
const VARIANT_SUFFIX = /^(.+)_(\d+)$/

export function busOf(id: string, kind: AudioKind): AudioBus {
  if (id.startsWith('jingle_')) return 'jingle'
  if (kind === 'music') return 'music'
  if (AMBIENCE_PREFIXES.some((p) => id.startsWith(p)) || AMBIENCE_IDS.has(id)) return 'ambience'
  if (id.startsWith('ui_') || id.startsWith('fala_') || UI_IDS.has(id)) return 'ui'
  return 'sfx'
}

export function loops(id: string, kind: AudioKind): boolean {
  if (kind === 'music') return !id.startsWith('jingle_')
  return id.endsWith('_loop') || id.startsWith('amb_') || id === 'estufa'
}

export function buildManifest(sounds: { id: string; kind: AudioKind }[]): AudioManifest {
  const manifest: AudioManifest = { sounds: {}, variants: {} }
  for (const { id, kind } of [...sounds].sort((a, b) => a.id.localeCompare(b.id))) {
    manifest.sounds[id] = {
      kind,
      loop: loops(id, kind),
      bus: busOf(id, kind),
      urls: AUDIO_FORMATS[kind].map((ext) => `${AUDIO_ASSET_DIR}/${kind}/${id}.${ext}`),
    }
    const variant = VARIANT_SUFFIX.exec(id)
    if (variant) (manifest.variants[variant[1]!] ??= []).push(id)
  }
  return manifest
}
