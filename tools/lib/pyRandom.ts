/**
 * Python's `random.Random(seed)` (Mersenne Twister MT19937) for whole-number seeds, so the balance simulations draw
 * the same weather and catches they drew when they were Python scripts: their tables in docs/design stay valid.
 */
const N = 624
const M = 397
const MATRIX_A = 0x9908b0df
const UPPER_MASK = 0x80000000
const LOWER_MASK = 0x7fffffff
const TWO_POW_26 = 67108864
const TWO_POW_53 = 9007199254740992
const WORD_BITS = 32

export class PyRandom {
  private readonly state = new Uint32Array(N)
  private index = N + 1

  constructor(seed: number) {
    if (!Number.isSafeInteger(seed)) throw new Error(`PyRandom: seed must be a whole number, got ${seed}`)
    this.seedByArray(seedWords(Math.abs(seed)))
  }

  /** A float in [0, 1), 53 bits, as Python's random(). */
  random(): number {
    const a = this.nextWord() >>> 5
    const b = this.nextWord() >>> 6
    return (a * TWO_POW_26 + b) / TWO_POW_53
  }

  uniform(a: number, b: number): number {
    return a + (b - a) * this.random()
  }

  /** A whole number in [start, stop), as Python's randrange(start, stop). */
  randrange(start: number, stop: number): number {
    if (stop <= start) throw new Error(`PyRandom.randrange: empty range ${start}..${stop}`)
    return start + this.below(stop - start)
  }

  /** A whole number in [a, b], both ends included. */
  randint(a: number, b: number): number {
    return this.randrange(a, b + 1)
  }

  choice<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('PyRandom.choice: empty list')
    return items[this.below(items.length)] as T
  }

  /** Python's _randbelow: rejection sampling on the bit length of n. */
  private below(n: number): number {
    const bits = n.toString(2).length
    let r = this.bits(bits)
    while (r >= n) r = this.bits(bits)
    return r
  }

  private bits(k: number): number {
    if (k > WORD_BITS) throw new Error('PyRandom: more than 32 bits per draw is not ported')
    return this.nextWord() >>> (WORD_BITS - k)
  }

  private seedByArray(key: readonly number[]): void {
    this.seedWord(19650218)
    const mt = this.state
    let i = 1
    let j = 0
    for (let k = Math.max(N, key.length); k > 0; k--) {
      const prev = mt[i - 1]! ^ (mt[i - 1]! >>> 30)
      mt[i] = ((mt[i]! ^ Math.imul(prev, 1664525)) + key[j]! + j) >>> 0
      i++
      j++
      if (i >= N) {
        mt[0] = mt[N - 1]!
        i = 1
      }
      if (j >= key.length) j = 0
    }
    for (let k = N - 1; k > 0; k--) {
      const prev = mt[i - 1]! ^ (mt[i - 1]! >>> 30)
      mt[i] = ((mt[i]! ^ Math.imul(prev, 1566083941)) - i) >>> 0
      i++
      if (i >= N) {
        mt[0] = mt[N - 1]!
        i = 1
      }
    }
    mt[0] = UPPER_MASK
  }

  private seedWord(s: number): void {
    const mt = this.state
    mt[0] = s >>> 0
    for (let i = 1; i < N; i++) {
      const prev = mt[i - 1]! ^ (mt[i - 1]! >>> 30)
      mt[i] = (Math.imul(1812433253, prev) + i) >>> 0
    }
    this.index = N
  }

  private nextWord(): number {
    const mt = this.state
    if (this.index >= N) {
      for (let k = 0; k < N; k++) {
        const y = (mt[k]! & UPPER_MASK) | (mt[(k + 1) % N]! & LOWER_MASK)
        mt[k] = mt[(k + M) % N]! ^ (y >>> 1) ^ (y & 1 ? MATRIX_A : 0)
      }
      this.index = 0
    }
    let y = mt[this.index++]!
    y ^= y >>> 11
    y ^= (y << 7) & 0x9d2c5680
    y ^= (y << 15) & 0xefc60000
    y ^= y >>> 18
    return y >>> 0
  }
}

/** Python seeds an int by its 32-bit words, lowest first (0 gives one zero word). */
function seedWords(seed: number): number[] {
  const words: number[] = []
  let rest = seed
  do {
    words.push(rest % 2 ** WORD_BITS)
    rest = Math.floor(rest / 2 ** WORD_BITS)
  } while (rest > 0)
  return words
}
