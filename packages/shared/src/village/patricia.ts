import type { AnimalKind } from './stall'

export const HEN_SOLD_LINE = 'Já mandei pro seu galinheiro! É boa poedeira, viu?'

export const ANIMAL_SOLD_LINE: Readonly<Record<AnimalKind, string>> = {
  galinha: HEN_SOLD_LINE,
  vaca: 'Já mandei pro seu celeiro! Essa adora um cafuné.',
  cabra: 'Já mandei pro seu celeiro! Essa cabrinha é uma figura!',
}
