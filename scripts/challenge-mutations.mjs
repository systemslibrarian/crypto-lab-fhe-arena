/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/multiplication-depth.ts';
export const testFile = 'src/challenge';

const frame = 'src/challenge/scenario-game.ts';
const byHand = "reproduces every circuit that was worked out by hand, with the toy engine";

export const mutations = [
  // The win and lose check.
  { name: 'a game with a wrong prediction is won', owner: 'is won only when every prediction is right', file: frame,
    before: 'won: right === cases.length',
    after: 'won: right >= cases.length - 1' },
  { name: 'a wrong prediction counts as right', owner: "is won in fresh games by following the noise, and never by forgetting relinearization",
    before: "prediction === answer,",
    after: "prediction !== answer," },
  // The lab's own outcome.
  { name: "every circuit is relinearized", owner: byHand,
    before: "if (relinearize) ciphertext",
    after: "if (relinearize || !relinearize) ciphertext" },
  { name: "the doublings are left out", owner: byHand,
    before: "time < doublings; time",
    after: "time < 0 * doublings; time" },
  { name: "every circuit uses the numbers of the page", owner: byHand,
    before: "new ToyBfvEngine({ n: N, t, q })",
    after: "new ToyBfvEngine({ n: N, t: 17 + 0 * t, q: 65537 + 0 * q })" },
];
