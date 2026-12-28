"""The FHE Arena game: how many multiplications fit into the noise budget?

Your job is to predict, for each of six encrypted computations, how many multiplications still
give a result that can be decrypted.

This file is a separate Python version of the toy BFV scheme on the page, with the same small and
insecure numbers. It really encrypts, adds, multiplies and decrypts. To be fast, it multiplies two
polynomials as two large Python integers.
"""

import math
import secrets
from array import array

from labkit.scenario import Game, Outcome, Round, Rules, shuffled

EXERCISES = ("multiplication-depth",)
CIRCUITS = 6
N = 64         # the number of coefficients in a polynomial
GROWTH = 24    # rule of thumb for this size: noise a and noise b give about GROWTH * t * (a + b)
MOST = 4       # the lab stops after this many multiplications; no drawn circuit gets further than 2
Q_LIMIT = 2**26  # the page needs products below 2**53, so q must stay below this
PLAIN = (3, 5, 7, 11, 13, 17)  # the values of t
SHAPE = "the number of multiplications, for example 2."


# ---------- The rules ----------

def read(item, place):
    if isinstance(item, bool) or not isinstance(item, int):
        raise TypeError(f"Item {place} of your list is not a whole number. Return {SHAPE}")
    return item


def plural(count):
    return f"{count} multiplication{'' if count == 1 else 's'}"


RULES = Rules("circuit", f"each is {SHAPE}", read, lambda prediction, answer: prediction == answer, plural)


# ---------- The toy scheme ----------

def pack(poly):
    """Write the coefficients side by side into one large number, 64 bits for each."""
    plus = array("Q", [value if value > 0 else 0 for value in poly])
    minus = array("Q", [-value if value < 0 else 0 for value in poly])
    return int.from_bytes(plus.tobytes(), "little") - int.from_bytes(minus.tobytes(), "little")


OFFSET = sum(1 << (64 * place + 62) for place in range(2 * N))


def multiply_polynomials(a, b):
    """The product of two polynomials when x**N counts as -1. No coefficient is reduced."""
    digits = array("Q", (pack(a) * pack(b) + OFFSET).to_bytes(16 * N, "little"))
    return [low - high for low, high in zip(digits[:N], digits[N:])]


def centered(value, q):
    """The same remainder, between -q/2 and q/2."""
    value %= q
    return value - q if value > q // 2 else value


class ToyBfv:
    """A key pair and the operations on ciphertexts. A ciphertext is a list of parts."""

    def __init__(self, q, t):
        self.q, self.t, self.delta = q, t, q // t
        self.secret = self.small()
        a = self.random()
        square = multiply_polynomials(self.secret, self.secret)
        product = multiply_polynomials(a, self.secret)
        self.relin_key = [self.reduce(x - y for x, y in zip(square, product)), a]

    def reduce(self, poly):
        return [centered(value, self.q) for value in poly]

    def small(self):
        return [secrets.randbelow(3) - 1 for _ in range(N)]

    def random(self):
        return [centered(secrets.randbelow(self.q), self.q) for _ in range(N)]

    def encrypt(self, message):
        a, noise = self.random(), self.small()
        hidden = multiply_polynomials(a, self.secret)
        first = [error - value for error, value in zip(noise, hidden)]
        first[0] += self.delta * message
        return [self.reduce(first), a]

    def add(self, one, two):
        return [self.reduce(x + y for x, y in zip(*parts)) for parts in zip(one, two)]

    def multiply(self, one, two):
        """The result has three parts. Like the function on the page, this one reads only two parts of its inputs."""
        (a0, a1), (b0, b1) = one[:2], two[:2]
        middle = zip(multiply_polynomials(a0, b1), multiply_polynomials(a1, b0))
        parts = multiply_polynomials(a0, b0), [x + y for x, y in middle], multiply_polynomials(a1, b1)
        return [self.reduce((2 * value * self.t + self.q) // (2 * self.q) for value in part) for part in parts]

    def relinearize(self, one):
        """Turn three parts into two that decrypt to the same value."""
        if len(one) != 3:
            return one
        return [self.reduce(x + y for x, y in zip(part, multiply_polynomials(one[2], key)))
                for part, key in zip(one, self.relin_key)]

    def budget(self, one, message):
        """The bits of noise budget that are left. 0 means that decryption fails."""
        total, power = [0] * N, [1] + [0] * (N - 1)
        for part in one:
            total = [x + y for x, y in zip(total, multiply_polynomials(part, power))]
            power = self.reduce(multiply_polynomials(power, self.secret))
        total[0] -= self.delta * message
        noise = max(abs(value) for value in self.reduce(total))
        return max(0.0, math.log2(self.delta / 2 / max(1, noise)))


# ---------- Drawing the circuits ----------

def bits_after(t, doublings, count):
    """The expected noise in bits after so many multiplications. It is used only to choose q."""
    noise = 1
    for _ in range(count):
        noise = GROWTH * t * (noise * 2**doublings + 1)
    return math.log2(noise)


# The real noise is random. After multiplication number 1, 2 or 3 it is practically never more than
# this many bits above or below the expected noise (measured; see the tests).
ABOVE, BELOW = {0: 1.0, 1: 2.0, 2: 3.0}, {1: 1.7, 2: 2.9, 3: 4.2}
FRESH = 6.0  # every new ciphertext starts with at least this many bits of budget


def window(t, doublings, depth, least=0.0):
    """The sizes of delta/2, in bits, for which exactly `depth` multiplications surely work."""
    low = max(bits_after(t, doublings, depth) + ABOVE[depth], FRESH, least)
    high = min(bits_after(t, doublings, depth + 1) - BELOW[depth + 1], math.log2(Q_LIMIT / t / 2) - 0.001)
    return low, high


def draw_circuit(depth, relinearize, adds_matter=False, adds_are_cheap=False):
    """Draw t, the doublings and q so that the budget allows `depth` multiplications."""
    choices = []
    for t in PLAIN:
        for doublings in range(5):
            # When the doublings must matter, a program that forgets them has to expect one more multiplication.
            least = bits_after(t, 0, depth + 1) + 0.05 if adds_matter else 0.0
            low, high = window(t, doublings, depth, least)
            if high > low and not (adds_are_cheap and doublings == 0):
                choices.append((t, doublings, low, high))
    t, doublings, low, high = secrets.choice(choices)
    half = 2 ** (low + (high - low) * secrets.randbelow(2**32) / 2**32)
    # With q = t * delta + 1 the remainder of q adds no noise of its own.
    return {"q": t * math.ceil(2 * half) + 1, "t": t, "doublings": doublings, "relinearize": relinearize}


def size_misleads(circuits, answers):
    """True if one circuit has a larger q and a larger delta than another, and still allows fewer multiplications."""
    return any(few < many and (few == 0 or small["relinearize"])
               and small["q"] > large["q"] and small["q"] // small["t"] > large["q"] // large["t"]
               for small, few in zip(circuits, answers) for large, many in zip(circuits, answers))


def draw_circuits():
    """Draw the answers first: 0, 1 and 2 all occur, and 1 at least twice. Then find circuits that have them."""
    while True:
        answers = [secrets.randbelow(3) for _ in range(CIRCUITS)]
        if len(set(answers)) == 3 and answers.count(1) >= 2:
            break
    # One circuit has budget for two multiplications but no relinearization, so the second one fails.
    forgotten = shuffled(place for place, answer in enumerate(answers) if answer == 1)[0]
    # In one circuit the doublings use up the budget of one multiplication.
    doubled = shuffled(place for place, answer in enumerate(answers) if answer < 2 and place != forgotten)[0]
    # And in one circuit with doublings, two multiplications work all the same.
    cheap = shuffled(place for place, answer in enumerate(answers) if answer == 2)[0]

    def draw(place, answer):
        if place == forgotten:
            return draw_circuit(2, False)
        # Without relinearization more budget would not help, so the doublings would not matter.
        relinearize = answer == 2 or (answer == 1 and place == doubled) or secrets.randbelow(2) == 1
        return draw_circuit(answer, relinearize, place == doubled, place == cheap)

    while True:
        circuits = [draw(place, answer) for place, answer in enumerate(answers)]
        if size_misleads(circuits, answers):
            return circuits


# ---------- Running the circuits ----------

def run_circuit(circuit):
    """Multiply again and again until decryption fails. Return the budget after every multiplication."""
    scheme = ToyBfv(circuit["q"], circuit["t"])
    message = 1 + secrets.randbelow(scheme.t - 1)
    result, budgets = scheme.encrypt(message), []
    while len(budgets) < MOST and (not budgets or budgets[-1] > 0):
        for _ in range(circuit["doublings"]):
            result, message = scheme.add(result, result), message * 2 % scheme.t
        factor = 1 + secrets.randbelow(scheme.t - 1)
        result, message = scheme.multiply(result, scheme.encrypt(factor)), message * factor % scheme.t
        if circuit["relinearize"]:
            result = scheme.relinearize(result)
        budgets.append(scheme.budget(result, message))
    return budgets


def replay(circuits):
    outcomes = []
    for circuit in circuits:
        budgets = run_circuit(circuit)
        depth = sum(bits > 0 for bits in budgets)
        if depth == 0:
            why = "Already after the first multiplication no noise budget was left, so the result could not be decrypted."
        else:
            left = " and ".join(f"{bits:.1f}" for bits in budgets[:depth])
            why = f"{plural(depth)} gave a result that decrypts, with {left} bits of noise budget left. "
            if circuit["relinearize"]:
                why += "The next one used up the budget."
            else:
                why += "Without relinearization that result has three parts, and the next one read only two of them."
        outcomes.append(Outcome(depth, why))
    return outcomes


def create_game(exercise, circuits=None):
    if exercise not in EXERCISES:
        raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
    circuits = circuits or draw_circuits()
    names = [f"circuit {number}" for number in range(1, len(circuits) + 1)]
    return Game(RULES, Round({"n": N, "growth": GROWTH, "circuits": circuits}, names, lambda: replay(circuits)))
