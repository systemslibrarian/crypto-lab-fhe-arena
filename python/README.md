# FHE Arena Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-fhe-arena/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/multiplication_depth.py` and read it. It prints the six circuits of each game.
2. Run it. It says that not even one multiplication works, so it wins no games yet.

   ```sh
   python3 run_game.py starters/multiplication_depth.py
   ```

3. Replace the TODO by your own rule.

On Windows, type `py` instead of `python3`.

## The exercise

A server multiplies an encrypted number again and again, each time by a new ciphertext. Before every
multiplication it may add the ciphertext to itself a few times. Every step makes the noise larger. After
how many multiplications can the result still be decrypted?

`scenario.info()` returns a dictionary:

| Name | Value |
| --- | --- |
| `n` | the number of coefficients in a polynomial, always 64 |
| `growth` | the factor in the rule for the noise below, always 24 |
| `circuits` | a list of six circuits, each with `q`, `t`, `doublings` and `relinearize` |

`q` is the ciphertext modulus and `t` is the plaintext modulus. `doublings` says how often the ciphertext
is added to itself before each multiplication. `relinearize` is `True` when every product is turned back
into two parts, and `False` when this step is left out.

The rules for the noise:

- A new ciphertext has a noise of 1.
- Adding a ciphertext to itself doubles its noise.
- A multiplication of two ciphertexts with noise a and noise b gives a noise of about
  `growth * t * (a + b)`.
- Decryption works while the noise is below half of `q // t`.
- The multiplication of this toy reads two parts of each ciphertext. It ignores a third part.

`predict(scenario)` must return a list of six whole numbers, in the order of the circuits. You win a game
when all six are right. The answers 0, 1 and 2 all occur in every game.

The real noise is random, so the third rule is not exact. The circuits are chosen so that this does not
matter: the budget is never close to the limit. A right rule practically never loses by bad luck.

You may call `scenario.info()` up to 8 times per game. `run_game.py` prints what happened in each
game, then your success rate with a 95% interval. Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the scenario.
The computation runs only after your answer is in. Your program may use 4 seconds for each game. An
error, a broken rule or more time than that ends the whole run, and the stopped game is not a win and
not a loss.

## One difference from the page

The page multiplies polynomials coefficient by coefficient. This kit writes all coefficients of a
polynomial into one large Python number and multiplies two such numbers. The products are the same. It
also takes its random numbers from Python's `secrets` module. The scheme is still a toy: with 64
coefficients it protects nothing.

## What is in the kit

- `starters/`: the program for you to finish.
- `solutions/`: a worked answer. Try it yourself first.
- `oracle.py`: the drawing of the game and the toy scheme.
- `run_game.py`: plays the games and counts the wins.
- `labkit/`: the frame of the game, the separate process and small helper functions. You do not need
  to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.
