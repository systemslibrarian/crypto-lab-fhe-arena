import starter from '../python/starters/multiplication_depth.py?raw';
import solution from '../python/solutions/multiplication_depth.py?raw';
import { mountScenarioPanel } from './challenge/panel';
import { createDepthGame } from './challenge/multiplication-depth';

export function mountFheArenaChallenge(panel: HTMLElement): void {
  mountScenarioPanel(panel, {
    lab: 'fhe-arena',
    level: 'Advanced',
    goal: 'Predict how many multiplications an encrypted computation survives before its result can no longer be decrypted.',
    intro:
      'In the noise budget exhibit, the second multiplication always breaks the result, because the page uses one fixed set of small numbers. Now you get six computations with other numbers. Some add before they multiply, and some leave out relinearization. You write the rule that says how many multiplications work. Then the lab really runs every computation and measures the noise after each step.',
    rules:
      'Every game has 6 new circuits. The answers 0, 1 and 2 all occur, and 1 occurs at least twice. There are 360 possible lists of answers and all are equally likely, so guessing wins about 1 game in 360. You win a game when all 6 predictions are right. A right rule does not lose by bad luck in practice. An exception, a wrong return type or a timeout stops the run as an error, and an error is never counted as a win.',
    exercise: {
      id: 'multiplication-depth',
      label: 'Count the multiplications that survive',
      description:
        'A server holds an encrypted number. Before each multiplication it may add the ciphertext to itself a few times. Then it multiplies it by a new ciphertext, and it goes on like this until the result cannot be decrypted. Your program must return the number of multiplications that still gave a good result.',
      inputHint:
        'Return a list of 6 whole numbers, in the order of the circuits. 0 means that already the first multiplication fails.',
      apiHint:
        'def predict(scenario) -> list[int]. Call scenario.info() with nothing between the parentheses. It returns a dictionary with "n", "growth" and "circuits". Each circuit has "q" and "t", the two moduli, "doublings", which says how often the ciphertext is added to itself before each multiplication, and "relinearize", which is True if every product is turned back into two parts.',
      explanation:
        'The success rate is the percentage of fresh games for which all your predictions were right. It shows that you can plan the noise of this toy. Real systems use much larger numbers, and their relinearization adds noise of its own. The toy has no security at all.',
      card: {
        construction:
          'This is the toy BFV scheme from the exhibits above, with n = 64 and other values of q and t. A new ciphertext has a noise of 1. Adding a ciphertext to itself doubles its noise. Multiplying two ciphertexts with noise a and noise b gives a noise of about growth times t times (a + b). Decryption works while the noise is below half of delta, and delta is q divided by t, rounded down.',
        game: 'The other factor of every multiplication is a new ciphertext. A product has three parts, and relinearization turns it back into two. The multiplication of this toy reads only the first two parts of a ciphertext. The lab counts a result as good when its noise budget is above 0 bits.',
        budget: 'Reading the facts is free, and you may do it up to 8 times. You get one list of answers per game.',
        predict:
          'Suppose that you add a ciphertext to itself three times and then multiply. Before you run anything, decide what costs more of the noise budget, the three additions or the one multiplication.',
        notes: [
          'The real noise is random, and the rule gives only its usual size. The circuits are chosen so that the budget is never close to the limit.',
          'The doublings are repeated before every multiplication, not only before the first.',
          'A larger q does not always allow more multiplications.',
        ],
        links: [
          { href: 'https://eprint.iacr.org/2012/144', label: 'Fan and Vercauteren: Somewhat Practical Fully Homomorphic Encryption' },
          { href: 'https://doi.org/10.1007/978-3-642-32009-5_50', label: 'Brakerski: fully homomorphic encryption without modulus switching' },
        ],
      },
      starter,
      solution,
      solutionTitle: 'Follow the noise, then look at the parts.',
      prediction: 'Every fresh game is won: 100% success.',
      solutionExplanation:
        'The program starts with a noise of 1 and repeats the steps of the circuit. Each doubling multiplies the noise by 2. Each multiplication multiplies it by the growth factor and by t. The program counts how often this can happen before the noise passes half of delta. An addition costs exactly one bit of the budget, and a multiplication costs about 6 to 10 bits here, so a few additions still matter. The last step is about relinearization. Without it the first product has three parts. It can still be decrypted, but the next multiplication ignores the third part and gives a useless result. So at most one multiplication works, even when the budget would allow two.',
      createGame: () => createDepthGame(),
    },
    returnShape:
      'In this lab, <code>predict(scenario)</code> returns a list of 6 whole numbers, for example <code>return [2, 0, 1, 1, 0, 2]</code>.',
    classroom: {
      steps: [
        'Run the starter without changing it. Take one circuit and work out delta, half of delta, and the noise after the first multiplication.',
        'Write down your six answers for one game before you change the program.',
        'Finish the program and compare your measured success with your prediction.',
        'Change the solution so that it ignores the doublings. Find a circuit that it gets wrong and say how many bits the doublings cost.',
        'A server needs three multiplications with t = 3 and no doublings. Work out the smallest q that the rule allows, and say why a careful designer takes a larger one.',
      ],
      handIn: 'Hand in your program, the exported results and your answers to the last two steps.',
    },
  });
}
