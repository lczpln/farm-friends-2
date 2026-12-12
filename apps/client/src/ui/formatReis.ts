/** A sum of réis as a Brazilian reads it, thousands split by dots: 17400 -> "17.400" (critic, Danilo r2). */
export function formatReis(reis: number): string {
  const sign = reis < 0 ? '-' : ''
  return sign + String(Math.abs(Math.trunc(reis))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
