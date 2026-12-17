/**
 * The economy's one rule (docs/design/economy-balance.md, "One rule prices everything: DAY"): 1 DAY = what a casual
 * player earns in a day at a Nível, measured by the economy sim. Points by Nível; read between them with `dayIncomeAt`.
 */
export const CASUAL_INCOME_PER_DAY: ReadonlyMap<number, number> = new Map([
  [2, 200],
  [4, 700],
  [7, 1_600],
  [10, 4_500],
  [13, 12_000],
  [16, 20_000],
  [20, 43_000],
  [25, 100_000],
  [30, 120_000],
  [33, 170_000],
  [36, 200_000],
])
