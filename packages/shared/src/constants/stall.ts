/**
 * The stall before every farm gate on the trail (#756, Lucas 2026-12-25): its owner sells items of the Bolsa to whoever
 * walks by, playing or not.
 */
export const STALL = {
  /** Slots of the counter: each holds one stack of one item. */
  slots: 4,
  /**
   * The price band, in times the reference price (what Danilo pays with the stars). Never under it, or a buyer would
   * sell to Danilo at a profit and the stall would be a gift past the daily quota (#645); the top stays under the fair.
   */
  priceBand: { min: 1, max: 2 },
  /** Units one player may buy per Brasília day, from every stall together. */
  perBuyerDay: 20,
  /** Units one player may buy per Brasília day from any one stall; part of the twenty. */
  perBuyerStallDay: 10,
  /**
   * The most a seller may earn per Brasília day over Danilo's prices, as a share of a day's income at their Nível
   * (`dayIncomeAt`): dear junk can't move a rich player's réis to a second account.
   */
  profitDayShare: 0.5,
} as const
