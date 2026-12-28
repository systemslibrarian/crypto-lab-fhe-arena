/**
 * Challenge game: how many multiplications fit into the noise budget?
 *
 * Six encrypted computations with different sizes of numbers. Each multiplies a ciphertext again
 * and again. The student predicts how many multiplications still give a result that decrypts.
 * Then the lab's own toy engine runs every computation and measures the budget that is left.
 */
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments'

import { ToyBfvEngine } from '../toyFhe.ts'
import { createScenarioGame, pick, randomBelow, shuffled, type Outcome, type ScenarioRules } from './scenario-game.ts'

const CIRCUITS = 6
/** The number of coefficients in a polynomial. */
const N = 64
/** A rule of thumb for this size: noise a and noise b give a noise of about GROWTH x t x (a + b). */
export const GROWTH = 24
/** The lab stops after this many multiplications. No drawn circuit gets further than 2. */
const MOST = 4
/** The engine needs products below 2^53, so q must stay below this. */
const Q_LIMIT = 2 ** 26
/** The values of t. */
const PLAIN = [3, 5, 7, 11, 13, 17] as const
const SHAPE = 'the number of multiplications, for example 2.'

export type Circuit = { q: number; t: number; doublings: number; relinearize: boolean }

const plural = (count: number): string => `${count} multiplication${count === 1 ? '' : 's'}`

export const rules: ScenarioRules<number> = {
  exercise: 'multiplication-depth',
  noun: 'circuit',
  shape: `each is ${SHAPE}`,
  read(item, place) {
    if (!Number.isSafeInteger(item)) throw new Error(`Item ${place} of your list is not a whole number. Return ${SHAPE}`)
    return item as number
  },
  agrees: (prediction, answer) => prediction === answer,
  say: plural,
  toWire: (value) => value,
}

/* ---------- Drawing the circuits ---------- */

/** The expected noise in bits after so many multiplications. It is used only to choose q. */
export function bitsAfter(t: number, doublings: number, count: number): number {
  let noise = 1
  for (let done = 0; done < count; done += 1) noise = GROWTH * t * (noise * 2 ** doublings + 1)
  return Math.log2(noise)
}

/**
 * The real noise is random. After multiplication number 1, 2 or 3 it is practically never more
 * than this many bits above or below the expected noise.
 */
const ABOVE = [1, 2, 3] as const
const BELOW = [0, 1.7, 2.9, 4.2] as const
/** Every new ciphertext starts with at least this many bits of budget. */
const FRESH = 6

/** The sizes of delta / 2, in bits, for which exactly `depth` multiplications surely work. */
export function budgetWindow(t: number, doublings: number, depth: number, least = 0): readonly [low: number, high: number] {
  return [
    Math.max(bitsAfter(t, doublings, depth) + ABOVE[depth]!, FRESH, least),
    Math.min(bitsAfter(t, doublings, depth + 1) - BELOW[depth + 1]!, Math.log2(Q_LIMIT / t / 2) - 0.001),
  ]
}

/** Draw t, the doublings and q so that the budget allows `depth` multiplications. */
function drawCircuit(depth: number, relinearize: boolean, { addsMatter = false, addsAreCheap = false } = {}): Circuit {
  const choices = PLAIN.flatMap((t) =>
    [0, 1, 2, 3, 4].flatMap((doublings) => {
      // When the doublings must matter, a program that forgets them has to expect one more multiplication.
      const [low, high] = budgetWindow(t, doublings, depth, addsMatter ? bitsAfter(t, 0, depth + 1) + 0.05 : 0)
      return high > low && !(addsAreCheap && doublings === 0) ? [{ t, doublings, low, high }] : []
    }),
  )
  const { t, doublings, low, high } = pick(choices)
  const half = 2 ** (low + ((high - low) * randomBelow(2 ** 32)) / 2 ** 32)
  // With q = t x delta + 1 the remainder of q adds no noise of its own.
  return { q: t * Math.ceil(2 * half) + 1, t, doublings, relinearize }
}

const deltaOf = ({ q, t }: Circuit): number => Math.floor(q / t)
/** Has one circuit a larger q and a larger delta than another, and still allows fewer multiplications? */
export function sizeMisleads(circuits: readonly Circuit[], answers: readonly number[]): boolean {
  return circuits.some((small, one) =>
    circuits.some(
      (large, two) =>
        answers[one]! < answers[two]! &&
        (answers[one] === 0 || small.relinearize) &&
        small.q > large.q &&
        deltaOf(small) > deltaOf(large),
    ),
  )
}

/** Draw the answers first: 0, 1 and 2 all occur, and 1 at least twice. Then find circuits that have them. */
export function drawCircuits(): Circuit[] {
  let answers: number[]
  do answers = Array.from({ length: CIRCUITS }, () => randomBelow(3))
  while (new Set(answers).size < 3 || answers.filter((answer) => answer === 1).length < 2)
  const placesWith = (fits: (answer: number, place: number) => boolean): number =>
    shuffled(answers.flatMap((answer, place) => (fits(answer, place) ? [place] : [])))[0]!
  // One circuit has budget for two multiplications but no relinearization, so the second one fails.
  const forgotten = placesWith((answer) => answer === 1)
  // In one circuit the doublings use up the budget of one multiplication.
  const doubled = placesWith((answer, place) => answer < 2 && place !== forgotten)
  // And in one circuit with doublings, two multiplications work all the same.
  const cheap = placesWith((answer) => answer === 2)
  for (;;) {
    const circuits = answers.map((answer, place) => {
      if (place === forgotten) return drawCircuit(2, false)
      // Without relinearization more budget would not help, so the doublings would not matter.
      const relinearize = answer === 2 || (answer === 1 && place === doubled) || randomBelow(2) === 1
      return drawCircuit(answer, relinearize, { addsMatter: place === doubled, addsAreCheap: place === cheap })
    })
    if (sizeMisleads(circuits, answers)) return circuits
  }
}

/* ---------- Running one circuit ---------- */

/** Multiply again and again until decryption fails, and measure the budget after every multiplication. */
function runCircuit({ q, t, doublings, relinearize }: Circuit): Outcome<number> {
  const engine = new ToyBfvEngine({ n: N, t, q })
  const value = () => 1 + randomBelow(t - 1)
  let ciphertext = engine.encryptScalar(value())
  const budgets: number[] = []
  let parts = 0
  while (budgets.length < MOST && budgets.at(-1) !== 0) {
    for (let time = 0; time < doublings; time += 1) ciphertext = engine.add(ciphertext, ciphertext)
    ciphertext = engine.multiplyNoRelin(ciphertext, engine.encryptScalar(value()))
    if (relinearize) ciphertext = engine.relinearize(ciphertext)
    const bits = engine.noiseBudgetBits(ciphertext)
    // The budget is a promise about decryption, so check it with a decryption.
    if (bits > 0 && engine.decryptScalar(ciphertext) !== ciphertext.message[0]) {
      throw new Error('A ciphertext with noise budget left did not decrypt. This run has no result.')
    }
    budgets.push(bits)
    parts = ciphertext.components.length
  }
  const left = budgets.filter((bits) => bits > 0)
  const depth = left.length
  const why =
    depth === 0
      ? 'Already after the first multiplication no noise budget was left, so the result could not be decrypted.'
      : `${plural(depth)} gave a result that decrypts, with ${left.map((bits) => bits.toFixed(1)).join(' and ')} bits of noise budget left. ${
          relinearize
            ? 'The next one used up the budget.'
            : 'Without relinearization that result has three parts, and the next one read only two of them.'
        }`
  return { answer: depth, why, evidence: { budget_bits: budgets, first_failing_multiplication: depth + 1, parts } }
}

export const runCircuits = (circuits: readonly Circuit[]): Outcome<number>[] => circuits.map(runCircuit)

/** One fresh game for the browser Challenge. */
export function createDepthGame(circuits: readonly Circuit[] = drawCircuits()): StudentGame<number[]> {
  return createScenarioGame(rules, {
    info: { n: N, growth: GROWTH, circuits: structuredClone(circuits) as Circuit[] },
    names: circuits.map((_, place) => `circuit ${place + 1}`),
    run: () => runCircuits(circuits),
  })
}
