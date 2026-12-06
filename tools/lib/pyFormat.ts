/**
 * Number rounding and formatting with Python's rules (round half to even on the exact binary value), so the balance
 * tools print the same tables they printed as Python scripts. Each helper names the Python format it stands for.
 */
const EXACT_DIGITS = 60
const MAX_FIXED_DIGITS = 100
const GENERAL_PRECISION = 6
const GENERAL_MIN_EXPONENT = -4

/** Python's round(x): the nearest whole number, ties to even. */
export function pyRound(x: number): number {
  const floor = Math.floor(x)
  const fraction = x - floor
  if (fraction !== 0.5) return Math.round(x)
  return floor % 2 === 0 ? floor : floor + 1
}

/** Python's round(x, digits). */
export function pyRoundTo(x: number, digits: number): number {
  return Number(fixed(x, digits))
}

/** f"{x:.{digits}f}" */
export function fixed(x: number, digits: number): string {
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : x < 0 ? '-inf' : 'nan'
  const negative = x < 0 || Object.is(x, -0)
  const size = Math.abs(x)
  const exact = size.toFixed(Math.min(MAX_FIXED_DIGITS, digits + EXACT_DIGITS))
  const point = exact.indexOf('.')
  const tail = exact.slice(point + 1 + digits)
  let text = size.toFixed(digits)
  if (/^50*$/.test(tail)) {
    // An exact tie: toFixed rounded up; Python keeps the even neighbour.
    const down = exact.slice(0, point + (digits ? 1 + digits : 0))
    const lastDigit = Number(down.replace('.', '').slice(-1))
    if (lastDigit % 2 === 0) text = down
  }
  return negative ? `-${text}` : text
}

/** f"{x:+.{digits}f}" */
export function signedFixed(x: number, digits: number): string {
  const text = fixed(x, digits)
  return text.startsWith('-') ? text : `+${text}`
}

/** f"{n:+d}" */
export function signedInt(n: number): string {
  return n < 0 ? String(n) : `+${n}`
}

/** f"{x:,.{digits}f}" (and f"{n:,}" for whole numbers with digits 0). */
export function grouped(x: number, digits = 0): string {
  const text = fixed(x, digits)
  const negative = text.startsWith('-')
  const [whole = '', fraction] = (negative ? text.slice(1) : text).split('.')
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${withCommas}${fraction === undefined ? '' : `.${fraction}`}`
}

/** f"{x:.{digits}%}" */
export function percent(x: number, digits = 0): string {
  return `${fixed(x * 100, digits)}%`
}

/** f"{x:g}": six significant digits, trailing zeros dropped, exponent only for very small or big numbers. */
export function general(x: number): string {
  if (x === 0) return Object.is(x, -0) ? '-0' : '0'
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : x < 0 ? '-inf' : 'nan'
  const [mantissa = '', exponentText = '0'] = x.toExponential(GENERAL_PRECISION - 1).split('e')
  const exponent = Number(exponentText)
  if (exponent < GENERAL_MIN_EXPONENT || exponent >= GENERAL_PRECISION) {
    const sign = exponent < 0 ? '-' : '+'
    return `${stripZeros(mantissa)}e${sign}${String(Math.abs(exponent)).padStart(2, '0')}`
  }
  return stripZeros(fixed(x, Math.max(0, GENERAL_PRECISION - 1 - exponent)))
}

/** str(x) of a Python float: whole values keep ".0". */
export function floatText(x: number): string {
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return `${x}.0`
  return String(x)
}

function stripZeros(text: string): string {
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}
