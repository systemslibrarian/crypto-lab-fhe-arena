"""Checks for the take-home kit. Run from the kit's folder: python3 -m unittest discover -s tests"""

import json
import math
import re
import unittest
from collections import Counter

from kit_checks import ROOT, FrameChecks, oracle, run_game

GAMES = json.loads((ROOT / "fixtures" / "multiplication_depth.json").read_text(encoding="utf-8"))["games"]
FACTS = ("q", "t", "doublings", "relinearize")


def by_the_rule(circuit, doublings=None, operations=1):
    """How many multiplications the rule of thumb allows, or a careless version of it."""
    limit, noise, count = circuit["q"] // circuit["t"] / 2, 1, 0
    doublings = circuit["doublings"] if doublings is None else doublings
    while True:
        for _ in range(operations):
            noise = oracle.GROWTH * circuit["t"] * (noise * 2**doublings + 1)
        if noise > limit:
            return count
        count += 1


class FheArenaTests(FrameChecks, unittest.TestCase):
    EXERCISE = "multiplication-depth"
    SOLUTION = STARTER = "multiplication_depth.py"
    # This program looks only at the noise and forgets relinearization.
    CONTROL = ('not circuit["relinearize"]', "False")
    WRONG_ITEMS = (1.0, "1", None, True, [1])

    def wrong(self, answer):
        return answer + 1

    def test_games_worked_out_by_hand_are_reproduced(self):
        for circuits in GAMES:
            dealt = [{fact: one[fact] for fact in FACTS} for one in circuits]
            predicted = self.program()(run_game.open_oracle(oracle.create_game(self.EXERCISE, dealt))[0])
            for one, prediction, outcome in zip(circuits, predicted, oracle.replay(dealt), strict=True):
                with self.subTest(one["why"]):
                    self.assertEqual((prediction, outcome.answer), (one["depth"], one["depth"]))
                    # The numbers in "why" are the noise after 1, 2, ... multiplications, and the limit.
                    noise = re.search(r"oise ([\d, ]+)\.", one["why"])
                    for count, value in enumerate(noise[1].split(", ") if noise else (), 1):
                        self.assertAlmostEqual(oracle.bits_after(one["t"], one["doublings"], count), math.log2(int(value)), 9)
            self.assertTrue(oracle.create_game(self.EXERCISE, dealt).finish([one["depth"] for one in circuits]).won)

    def test_polynomials_and_the_toy_scheme(self):
        # (1 + x^63) * x = x - 1, because x^64 counts as -1.
        one, two = [1] + [0] * 62 + [1], [0, 1] + [0] * 62
        self.assertEqual(oracle.multiply_polynomials(one, two), [-1, 1] + [0] * 62)
        big = [2**25] * 64
        self.assertEqual(oracle.multiply_polynomials(big, [-v for v in big])[63], -(64 * 2**50))
        scheme = oracle.ToyBfv(6_000_001, 3)
        a, b = scheme.encrypt(2), scheme.encrypt(2)
        self.assertGreater(scheme.budget(a, 2), 19.9)
        self.assertEqual(scheme.budget(a, 1), 0)
        self.assertGreater(scheme.budget(scheme.add(a, b), 4 % 3), 18)
        product = scheme.multiply(a, b)
        self.assertEqual((len(product), len(scheme.relinearize(product))), (3, 2))
        self.assertAlmostEqual(scheme.budget(product, 1), scheme.budget(scheme.relinearize(product), 1), 9)

    def test_the_rule_of_thumb_leaves_enough_room(self):
        """The real noise stays inside the bounds that choose the circuits, with room to spare."""
        for t, doublings in ((3, 2), (7, 1), (13, 0)):
            circuit = {"q": t * (oracle.Q_LIMIT // t - 1) + 1, "t": t, "doublings": doublings, "relinearize": True}
            full = math.log2(circuit["q"] // t / 2)
            for _ in range(120):
                for count, bits in enumerate(oracle.run_circuit(circuit)[:2], 1):
                    off = full - bits - oracle.bits_after(t, doublings, count)
                    self.assertGreater(off, -oracle.BELOW[count] + 0.1)
                    self.assertLess(off, oracle.ABOVE[count] - 0.1)

    def test_every_game_catches_each_careless_rule(self):
        answers = Counter()
        for _ in range(800):
            circuits = oracle.draw_circuits()
            self.assertEqual(len(circuits), oracle.CIRCUITS)
            for one in circuits:
                self.assertTrue(one["q"] < oracle.Q_LIMIT and one["q"] % one["t"] == 1 and one["q"] // one["t"] >= 2**7)
            allowed = [by_the_rule(one) for one in circuits]
            right = [count if one["relinearize"] else min(count, 1) for count, one in zip(allowed, circuits)]
            self.assertEqual(set(right), {0, 1, 2})
            self.assertGreaterEqual(right.count(1), 2)
            answers[tuple(right)] += 1
            self.assertNotEqual(allowed, right)  # relinearization is forgotten
            self.assertTrue(oracle.size_misleads(circuits, right))  # q alone, or delta alone, does not decide
            free = [by_the_rule(one, doublings=0) for one in circuits]
            costly = [by_the_rule(one, doublings=0, operations=1 + one["doublings"]) for one in circuits]
            for careless in (free, costly):
                self.assertNotEqual([count if one["relinearize"] else min(count, 1) for count, one in zip(careless, circuits)], right)
        # With two, three or four ones: 15 x 14 + 20 x 6 + 15 x 2 = 360 lists contain all three answers.
        self.assertGreater(len(answers), 280)
        self.assertLess(max(answers.values()), 14)


if __name__ == "__main__":
    unittest.main()
