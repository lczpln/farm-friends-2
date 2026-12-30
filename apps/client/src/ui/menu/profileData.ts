import { cmWords, FISH, fishItemId, type PlayerDoc } from '@ff2/shared'
import { FORGE_TEXT } from '../../constants/forge'
import { toolTierIcon } from '../../constants/wilds'

export interface ProfileLine {
  icon: string
  name: string
  detail?: string
  stars?: number
  paw?: boolean
}

export function toolLines(tools: PlayerDoc['tools']): ProfileLine[] {
  const toolsInOrder = ['enxada', 'regador', 'machado', 'picareta'] as const
  return [
    ...toolsInOrder.map((tool) => {
      const tier = tools.tiers[tool]
      return {
        icon: toolTierIcon(tool, tier),
        name: FORGE_TEXT.toolAt(tool, tier).replace(/ de (.)/, (_, initial: string) => ' de ' + initial.toUpperCase()),
      }
    }),
    { icon: 'foice', name: 'Foice' },
  ]
}

export function albumLines(fishing: Pick<PlayerDoc['fishing'], 'album'>, witnessed = false): ProfileLine[] {
  return FISH.flatMap<ProfileLine>((fish) => {
    const record = fishing.album[fish.id]
    if (!record) return []
    const { caught, bestCm, bestQuality } = record
    return [
      {
        icon: fishItemId(fish),
        name: fish.name,
        detail: caught ? caught + 'x  Maior ' + cmWords(bestCm) : 'Avistado',
        stars: caught ? bestQuality : 0,
        ...(witnessed && caught >= 1 && fish.id === 'pintado' ? { paw: true } : {}),
      },
    ]
  })
}
