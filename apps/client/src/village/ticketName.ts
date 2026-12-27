/** An item's name on an order's ticket: one too wide for it leaves its "de" out ("minério cobre"), never a letter. */
export function ticketName(name: string, fits: (words: string) => boolean): string {
  const whole = name.toLowerCase()
  return fits(whole) ? whole : whole.replace(' de ', ' ')
}
