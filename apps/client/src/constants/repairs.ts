/** What a repair piece's tag says (#644, Lucas 2026-12-22 option 2): short, never a cost. */
export const REPAIR_TEXT = {
  repairsAt: (nivel: number) => `Tio Cedinho conserta no nível ${nivel}.`,
  upgradesAt: (nivel: number) => `Tio Cedinho melhora no nível ${nivel}.`,
  working: 'Em obras',
  soon: 'Em breve',
} as const
