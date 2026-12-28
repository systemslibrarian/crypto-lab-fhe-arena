import { describe, expect, it } from 'vitest'

import fixture from '../../python/fixtures/multiplication_depth.json'
import { ToyBfvEngine } from '../toyFhe.ts'
import { bitsAfter, budgetWindow, createDepthGame, drawCircuits, runCircuits, sizeMisleads, type Circuit } from './multiplication-depth.ts'

/** Circuits with depths worked out by hand. The Python kit reproduces the same file. */
const byHand = fixture.games.map((game) => ({
  circuits: game.map(({ q, t, doublings, relinearize }): Circuit => ({ q, t, doublings, relinearize })),
  depths: game.map((one) => one.depth),
  why: game.map((one) => one.why).join(' '),
}))

/** A student's program, written again here from the rules on the card. */
function depth({ q, t, doublings, relinearize }: Circuit, knowsRelinearization = true): number {
  const limit = Math.floor(q / t) / 2
  let noise = 1
  for (let done = 0; ; done += 1) {
    noise = 24 * t * (noise * 2 ** doublings + 1)
    if (noise >= limit) return done
    if (knowsRelinearization && !relinearize) return done + 1
  }
}
const depths = (circuits: readonly Circuit[], knows = true): number[] => circuits.map((one) => depth(one, knows))

describe('Multiplication depth Challenge', () => {
  it('reproduces every circuit that was worked out by hand, with the toy engine', () => {
    expect(byHand).toHaveLength(2)
    for (const { circuits, depths: right, why } of byHand) {
      expect(runCircuits(circuits).map((one) => one.answer), why).toEqual(right)
      expect(depths(circuits), why).toEqual(right)
    }
  })

  it('is won in fresh games by following the noise, and never by forgetting relinearization', async () => {
    for (let trial = 0; trial < 20; trial += 1) {
      const circuits = drawCircuits()
      const game = createDepthGame(circuits)
      const info = (await game.oracles.info!(null)) as unknown as { circuits: Circuit[] }
      expect(info).toEqual({ n: 64, growth: 24, circuits })
      expect(await game.finish(game.parseResult(depths(info.circuits)))).toMatchObject({ won: true, title: 'All 6 predictions are right' })
      const careless = createDepthGame(circuits)
      const lost = await careless.finish(careless.parseResult(depths(circuits, false)))
      expect(lost.won).toBe(false)
      expect(lost.detail).toMatch(
        /^Your program predicted \d multiplications?\. 1 multiplication gave a result that decrypts, with \d+\.\d bits of noise budget left\. Without relinearization that result has three parts/,
      )
    }
  })

  it('draws all 360 lists of answers, and a larger number does not mean more multiplications', () => {
    const lists = new Set<string>()
    for (let draw = 0; draw < 6000; draw += 1) {
      const circuits = drawCircuits()
      const right = depths(circuits)
      expect(new Set(right).size).toBe(3)
      expect(right.filter((one) => one === 1).length).toBeGreaterThanOrEqual(2)
      expect(sizeMisleads(circuits, right)).toBe(true)
      expect(circuits.every((one) => one.q < 2 ** 26 && one.q % one.t === 1)).toBe(true)
      // Two more careless rules lose: additions are free, and the page's own answer 1 for everything.
      expect(circuits.map((one) => depth({ ...one, doublings: 0 }))).not.toEqual(right)
      lists.add(right.join())
    }
    // Some list is missing after 6,000 draws with a chance of about 1 in 50,000.
    expect(lists.size).toBe(360)
  }, 30_000)

  it('keeps the rule of thumb honest: the measured noise stays inside the room that the drawing leaves', () => {
    const room = [[1.7, 2], [2.9, 3]] as const
    for (const t of [3, 17]) {
      for (const doublings of [0, 3]) {
        // The largest q that the engine can work with, so that even the second result still decrypts.
        const engine = new ToyBfvEngine({ n: 64, t, q: t * Math.floor((2 ** 26 - 2) / t) + 1 })
        for (let run = 0; run < 25; run += 1) {
          let ciphertext = engine.encryptScalar(1)
          room.forEach(([below, above], done) => {
            if (bitsAfter(t, doublings, done + 1) + above > Math.log2(engine.delta / 2)) return
            for (let time = 0; time < doublings; time += 1) ciphertext = engine.add(ciphertext, ciphertext)
            ciphertext = engine.relinearize(engine.multiplyNoRelin(ciphertext, engine.encryptScalar(1)))
            const off = Math.log2(engine.noiseMagnitude(ciphertext)) - bitsAfter(t, doublings, done + 1)
            expect(off).toBeGreaterThan(-below)
            expect(off).toBeLessThan(above)
          })
        }
      }
    }
    // By hand for t = 3 and one doubling: 72 x 3 = 216 is 7.75 bits, and 72 x 433 = 31176 is 14.93 bits.
    const [low, high] = budgetWindow(3, 1, 1)
    expect([low, high].map((bits) => Math.round(bits * 100) / 100)).toEqual([9.75, 12.03])
  })

  it('leaves the engine of the exhibits as it was, and says what used up the budget', () => {
    const page = new ToyBfvEngine()
    expect([page.params, page.delta]).toEqual([{ n: 64, t: 17, q: 65537 }, 3855])
    const whys = byHand.flatMap((one) => runCircuits(one.circuits)).map((one) => one.why.replace(/\d+\.\d/g, '#'))
    expect(new Set(whys)).toEqual(
      new Set([
        '2 multiplications gave a result that decrypts, with # and # bits of noise budget left. The next one used up the budget.',
        '1 multiplication gave a result that decrypts, with # bits of noise budget left. The next one used up the budget.',
        '1 multiplication gave a result that decrypts, with # bits of noise budget left. Without relinearization that result has three parts, and the next one read only two of them.',
        'Already after the first multiplication no noise budget was left, so the result could not be decrypted.',
      ]),
    )
  })
})
