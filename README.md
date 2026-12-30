# crypto-lab-fhe-arena

## What It Is

FHE Arena runs a live toy of **BFV** (Brakerski; Fan-Vercauteren, 2012) — one of the two most widely deployed integer Fully Homomorphic Encryption schemes — and **compares** it against its close relative **BGV** (Brakerski-Gentry-Vaikuntanathan, 2012) in the tables and prose. Only BFV is implemented as a runnable engine here; BGV is discussed for contrast, not executed. Both schemes encrypt integers and support addition and multiplication directly on ciphertexts, allowing a server to compute on encrypted data without ever decrypting it. The central challenge is the noise budget: every operation adds noise to the ciphertext, and when noise exceeds a threshold, decryption fails. BGV manages this via **modulus switching**, dropping to a smaller modulus level by level to keep relative noise in check; BFV instead is **scale-invariant** — the plaintext rides in the high-order bits (Δ = ⌊q/t⌋) and every multiplication is scaled by t/q, so the modulus stays the same and no per-level modulus switching is required. The noise still grows with every multiplication. *Rescaling* is CKKS's technique, and it manages the plaintext **scale**, not noise alone. This demo is the integer FHE companion to Blind Oracle (TFHE bit-level FHE).

> **Honesty note.** The live engine is a *toy* BFV over real negacyclic ring arithmetic at insecure parameters (n=64, t=17, q=65537). It samples randomness with `Math.random()` (not cryptographically secure) and does **not** implement production BFV *SIMD batching*: values are packed into polynomial **coefficient** slots, so batched **addition** is genuinely slot-wise, but multiplication is a negacyclic convolution that mixes slots — unlike real CRT/NTT-slot SIMD. BGV is not a second live engine. Everything the demo *computes* (encrypt/decrypt, add, multiply with BFV scale correction → relinearize, noise budgets, the vote tally) is real and unit-tested; nothing is faked.

## When to Use It

- BFV: encrypted integer arithmetic, simple-to-moderate computation depth, most accessible starting point (Microsoft SEAL default)
- BGV: exact encrypted integer arithmetic using modulus switching. Compare parameters, circuit depth and library support when choosing between BGV and BFV.
- Both: encrypted database queries, private genomics, encrypted voting tallying, private machine learning inference on integer data
- Neither is suitable for encrypted floating-point / approximate arithmetic — use CKKS for that (see crypto-lab-ckks-lab)
- Neither supports unlimited computation depth without bootstrapping (expensive — plan your circuit depth carefully)
- Not yet practical for real-time applications without GPU acceleration (2024 state of the art for deep circuits)
- Do NOT use this for real encrypted workloads — it runs toy parameters for teaching, not production FHE security.

## Live Demo

The scalar controls accept whole numbers from 0 through 16. Editing either operand retires the affected ciphertext and result. The packing exercise takes two equally long lists of one to four such integers and preserves each slot’s position.


**[systemslibrarian.github.io/crypto-lab-fhe-arena](https://systemslibrarian.github.io/crypto-lab-fhe-arena/)**

Every number in the demo is computed by a real (toy-parameter) BFV engine over genuine negacyclic ring arithmetic — nothing is faked. The lab is built to *teach*, so the hidden machinery is made visible:

- **The decryption equation, live.** Exhibit 2 opens up exactly what the secret key recovers: `c0 + c1·s = Δ·m + e`. You see the clean signal `Δ·m`, the actual recovered value, and the noise `e` — so "noise" stops being abstract.
- **Noise budget in bits.** Every meter reports the budget in *bits* (like Microsoft SEAL's `invariant_noise_budget`), color-coded healthy → low → fails, alongside a visual bar.
- **Measured, not asserted.** Exhibit 3 logs the *real measured* noise and budget after each operation and plots it on a live chart — addition steps glide flat, each multiplication drops a cliff. A "multiply until it breaks" button animates the collapse to the decryption-failure floor.
- **Honest about failure.** When the budget is exhausted the demo shows the *actual* (corrupted) decryption and explains that the budget is a guarantee over the whole ciphertext — a single slot may coincidentally survive while the rest is garbage. Nothing is faked to look broken.
- **Randomized encryption, shown.** Encrypt the same value twice and compare distinct ciphertexts that both decrypt correctly. This demonstrates randomization, not IND-CPA security: differing ciphertexts alone do not establish indistinguishability, and this insecure toy provides no such guarantee.
- **Trusted refresh.** While the budget is positive, decrypt with the teaching key and re-encrypt that value. At zero budget the control is disabled. Actual bootstrapping evaluates decryption homomorphically and requires a still-decryptable input.
- **The parameter tradeoff, hands-on.** A slider over one 2018 Homomorphic Encryption Standard profile (128-bit classical BKZ.sieve, ternary secret, error standard deviation about 3.2) shows how a larger degree `n` buys a larger modulus `q` → more multiplicative depth → but slower operations.
- **A live private computation.** Cast ten secret Yes/No ballots, encrypt them, homomorphically sum the ciphertexts, and decrypt *only the tally* — the headline FHE application, verifiable end to end, with no individual vote ever revealed.
- **Verification badges.** Encrypted results are checked against plaintext arithmetic with ✓/✗ badges, so the homomorphic payoff is unmissable.

Six exhibits: the core idea (compute on locked boxes, with a client/server trust diagram); encrypt-add-decrypt with the live `Δ·m + e` reveal and a randomized-encryption demo; the noise-budget visualizer with a live chart, animated "multiply until it breaks", and a trusted decrypt-and-re-encrypt refresh; multiplication, relinearization (2→3→2 ciphertext components) and coefficient packing (batched add); a BGV vs BFV vs TFHE comparison table, decision tree, and interactive parameter explorer; and real-world FHE deployments capped by a live encrypted vote tally.

The page ends with a Python **Challenge**. Students predict how many multiplications fit into the noise budget.

## What Can Go Wrong

- **Decryption-feedback research — 20 October 2026.** Ordinary encryption security (IND-CPA), correct decryption, and security when an adversary learns computation results (IND-CPA-D) are different guarantees. Choe, Kang and Stehlé report attacks on particular BFV/BGV configurations using heuristic correctness assumptions, with experiments in OpenFHE and HElib. Crafted operations can exceed heuristic noise bounds; two attacks recover keys, while a third breaks indistinguishability. Parameter tables and noise estimates alone do not establish security in this feedback model. This browser lab does not reproduce those attacks or establish that its implementation is vulnerable. [Choe, Kang and Stehlé, *New IND-CPA-D Attacks on BFV and BGV*, ePrint 2026/2546](https://eprint.iacr.org/2026/2546), received 19 October and revised 20 October 2026; accepted to ACM CCS 2026. **Demonstrated results; attack-model-conditional.**

- **Noise budget exhaustion.** Every homomorphic operation grows ciphertext noise; exceed the budget and decryption silently returns garbage. Multiplicative depth must be planned before the circuit is built.
- **Wrong scheme for the data.** BGV/BFV are integer schemes. Forcing real-valued or approximate workloads onto them gives poor results — CKKS exists for that, with its own approximation caveats.
- **Insecure parameter selection.** Polynomial degree and modulus must follow the Homomorphic Encryption Standard; ad-hoc parameters can drop below the claimed security level or fail to support the intended depth.
- **No integrity by default.** FHE ciphertexts are malleable by design (that is the whole point), so a malicious server can tamper with results unless you add separate verification. IND-CPA security does not imply CCA security.
- **Bootstrapping cost and timing.** Bootstrapping refreshes noise but is expensive and must run before overflow, not after; treating it as free or as a recovery step after corruption does not work.

## Real-World Usage

- **Private machine learning inference.** Encrypted prediction services let a model run on a client's encrypted inputs without seeing the data, a primary commercial driver for FHE.
- **Encrypted database and analytics queries.** Servers compute sums, counts, and statistics over encrypted records, relevant to regulated medical and financial data.
- **Private genomics.** Encrypted comparison of genomic data is a long-standing FHE research and deployment target where data sensitivity is extreme.
- **Secure voting and aggregation.** Homomorphic summation lets only the final tally be decrypted while individual contributions stay encrypted.
- **Production libraries.** Microsoft SEAL, OpenFHE, HElib, and PALISADE implement BGV/BFV/CKKS and are used in research and industry FHE deployments.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-fhe-arena
cd crypto-lab-fhe-arena
npm install
npm run dev
```

## Challenge: How Many Multiplications?

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-fhe-arena/#challenge) lets students write and run Python in the page. It has one exercise, at advanced level.

| The program receives | It must return |
| --- | --- |
| six encrypted computations, each with the ciphertext modulus `q`, the plaintext modulus `t`, the number of doublings before each multiplication, and whether the result is relinearized | a list of six whole numbers: how many multiplications still give a result that decrypts |

A game is won only when all answers agree with the lab. The lab computes no outcome before it has the answers. It then runs every computation with the toy BFV engine of the exhibits and measures the noise budget after each multiplication.

| Program | Predicted wins | Why |
| --- | --- | --- |
| The worked solution | every game | It follows the noise with the rule on the card and compares it with half of `q / t`. |
| The starter, which answers 0 for everything | none | In every game 0, 1 and 2 all occur. |
| A program that forgets relinearization | none | In every game one computation has budget left but a third part that the next multiplication ignores. |
| The best guess without the facts | 1 in 360 | The answers are drawn first, and the 360 possible lists are equally likely. |

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval. An exception, a wrong return type or a timeout stops the run as an error and is never counted as a win. The Challenge uses other values of `q` and `t` than the exhibits, because with `q = 65537` and `t = 17` the answer would always be 1. The growth factor 24 on the card is a rule of thumb for this toy size, checked by measurement. It is not a formula from a paper.

The rules of the game are in `src/challenge/multiplication-depth.ts`. Python runs in the browser with Pyodide, which is served from this site and is loaded only after the first run.

**Python kit.** The panel links to `fhe-arena-python-kit.zip`, which plays the same game on your own computer. It needs Python 3.10 or newer and nothing else. Its source is in [`python/`](python/), with its own [README](python/README.md).

## Tests

```bash
npm test          # the Python kit's tests, then vitest: the Challenge and the toy-BFV crypto unit tests (round-trip, add, multiply with BFV scale correction → relinearize, noise budget, vote tally)
npm run test:a11y # Playwright: browser claim assertions (e2e/claims.spec.ts) + axe-core WCAG A/AA gate (e2e/a11y.spec.ts, both themes)
```

`npm test` runs the crypto unit tests in `src/toyFhe.test.ts` and does **not** collect the Playwright specs in `e2e/`. The tests assert the claims the demo makes on screen: encrypt/decrypt round-trips for every plaintext, homomorphic add and multiply match plaintext arithmetic mod *t*, relinearization shrinks 3→2 components without changing the value, the noise budget is a real measurement (multiply consumes far more than add and eventually reaches 0 bits), encryption is randomized (this is not an IND-CPA security test), and the encrypted vote tally returns the true sum.

`e2e/claims.spec.ts` re-checks those claims in a real browser, against the rendered page: the decryption verdict is recomputed from the integers the test types in (so no baked-in string can pass), the `Δ·m + e` reveal must be internally consistent (Δ = ⌊q/t⌋, signal + noise = what the key recovers, and the decoded answer must be what rounding that recovered value actually yields), the measured-noise column must agree with the budget-in-bits column and with the chart tooltips, the vote tally must equal the Yes chips visible on screen, and every "encrypt this first" / budget-exhausted / stale-ballot path must both reach its failure state and say why.

The Challenge adds:

- 11 unit tests: scenarios worked out by hand and run with the lab's own code, the win and lose check, fresh scenarios, and every refused answer.
- 15 tests of the Python kit, which run with `npm test` and need only Python 3.10 or newer.
- 13 browser tests that run real Python in the page, with an axe check of the finished panel at three widths.
- `npm run test:challenge-mutations`, which makes 5 deliberate mistakes in the rules, one at a time, and requires a named test to fail for each. The record is `mutation-evidence-challenge.json`.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*


## Research scope review — November 2026

The research workbench adds four bounded exercises: actual toy-BFV server substitution with local recomputation (not a proof); a synthetic complete-cost/occupancy worksheet; separate modular-wrap, controlled phase-error, fixed-point precision and depth-allocation examples; and plaintext traces of printed sorting pseudocode with proposed repairs. Sources: Omar Ahmed, Charles Gouert and Nektarios Georgios Tsoutsos, *PEEV: Parse Encrypt Execute Verify — A Verifiable FHE Framework*, IEEE Access 12 (2024), https://doi.org/10.1109/ACCESS.2024.3424420, preprint https://eprint.iacr.org/2026/1871; Zhaoyang Liang, Runkun Liu, Jingwei Fang and Dan Ding, *A New Approach to Reducing Modulus Requirements in Homomorphic Computation: Precision Allocation in CKKS* (2026), https://eprint.iacr.org/2026/2562; Jung Hee Cheon, Kyungah Cho, Junyoung Jung and Junho Lim, *Low-Latency Parallel Digit Decomposition and Sign Evaluation for CKKS* (2026), https://eprint.iacr.org/2026/2368; and Omar Ahmed, Rostin Shokri and Nektarios Georgios Tsoutsos, *Oblivious Sorting under Fully Homomorphic Encryption: A Comprehensive Survey and Performance Analysis* (2026), https://eprint.iacr.org/2026/1495, Algorithms 1/9/16/18. No PEEV, specialized CKKS method or encrypted sorting implementation is claimed. Tests exhaustively cover sorting repairs over all arrays of length 0–4 with values 0–3 and actual toy-BFV substitution over all UI inputs. Tied upper ranks remain valid for sorting value/rank pairs; they are not unique scatter destinations. The authors’ executables and benchmark results were not tested.

## Attribution review — 15 November 2026

The "B" in BFV is Brakerski. The scheme is two papers: Brakerski, *Fully Homomorphic Encryption without Modulus Switching from Classical GapSVP*, CRYPTO 2012, pp. 868–886 ([DOI 10.1007/978-3-642-32009-5_50](https://doi.org/10.1007/978-3-642-32009-5_50); sole author, per [ePrint 2012/078](https://eprint.iacr.org/2012/078)), and Fan and Vercauteren, *Somewhat Practical Fully Homomorphic Encryption*, [ePrint 2012/144](https://eprint.iacr.org/2012/144), whose abstract opens by saying it ports "Brakerski's fully homomorphic scheme based on the Learning With Errors (LWE) problem to the ring-LWE setting". The lead sentence credited only Fan and Vercauteren and now names Brakerski as well.

## Noise-depth review — 15 November 2026

Exhibit 3's noise callout promised that "a production ciphertext (n ≥ 4096, large q) starts with ~100+ bits of budget — enough for 10–30 multiplications". This lab's own Exhibit 5 parameter explorer contradicts that at n = 4096: its [Homomorphic Encryption Standard](https://homomorphicencryption.org/standard/) row caps `log₂(q)` at 109 bits for 128-bit classical security, and the explorer's stated depth rule — roughly 25 bits of modulus a multiplication above a ~30-bit floor — scores that degree at about 3 levels. The callout now quotes 109 bits and ~3 levels, and names n = 16384 (`log₂(q)` = 438 bits, ~16 levels) as the degree where 10–30 multiplications actually live. `e2e/claims.spec.ts` re-derives both pairs from the explorer and fails if the prose drifts from them. Exhibit 5's scheme-comparison row no longer gives level counts: it says that depth is set by the parameters and the circuit.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **BFV construction report.** Junfeng Fan, Frederik Vercauteren. Somewhat Practical Fully Homomorphic Encryption. Cryptology ePrint Archive, Paper 2012/144, 2012. [ePrint report](https://eprint.iacr.org/2012/144). The Fan–Vercauteren construction report for the BFV model implemented by the lab.
- **BGV comparison construction.** Zvika Brakerski, Craig Gentry, Vinod Vaikuntanathan. (Leveled) fully homomorphic encryption without bootstrapping. Proceedings of the 3rd Innovations in Theoretical Computer Science Conference, 2012, pp. 309-325. [doi:10.1145/2090236.2090262](https://doi.org/10.1145/2090236.2090262). The 2012 conference paper for the BGV comparison; the runnable engine is the separate BFV model.
- **Original scale-invariant FHE construction.** Zvika Brakerski. Fully Homomorphic Encryption without Modulus Switching from Classical GapSVP. Advances in Cryptology — CRYPTO 2012, LNCS 7417, pp. 868–886, 2012. [doi:10.1007/978-3-642-32009-5_50](https://doi.org/10.1007/978-3-642-32009-5_50). Brakerski’s original scale-invariant construction is a defining source for the BFV line studied here. The separately linked Fan–Vercauteren report supplies the ring-based BFV context; the browser’s tiny-parameter model is not a production implementation.
- **CKKS approximate-arithmetic comparison.** Jung Hee Cheon, Andrey Kim, Miran Kim, Yongsoo Song. Homomorphic Encryption for Arithmetic of Approximate Numbers. Advances in Cryptology — ASIACRYPT 2017, LNCS 10624, pp. 409–437, 2017. [doi:10.1007/978-3-319-70694-8_15](https://doi.org/10.1007/978-3-319-70694-8_15). The original CKKS construction grounds the lab’s comparison with approximate real-valued arithmetic and its separate rescaling operation. CKKS is comparison reading and is not another engine executed by this page.
- **TFHE companion construction.** Ilaria Chillotti, Nicolas Gama, Mariya Georgieva, Malika Izabachène. TFHE: Fast Fully Homomorphic Encryption Over the Torus. Journal of Cryptology 33, pp. 34–91, 2020. [doi:10.1007/s00145-019-09319-x](https://doi.org/10.1007/s00145-019-09319-x). The published TFHE construction grounds the different homomorphic-encryption family in the comparison table and linked Blind Oracle companion. It does not turn this page’s BFV refresh illustration into TFHE bootstrapping.
- **Homomorphic schemes and chosen-ciphertext attacks.** Jake Loftus, Alexander May, Nigel P. Smart, Frederik Vercauteren. On CCA-Secure Somewhat Homomorphic Encryption. Selected Areas in Cryptography – SAC 2011, Springer, 2012, pp. 55–72. [doi:10.1007/978-3-642-28496-0_4](https://doi.org/10.1007/978-3-642-28496-0_4). Starts from the fact that no scheme supporting a homomorphic operation can be secure against adaptive chosen-ciphertext attacks, shows that a trivial lunchtime (IND-CCA1) attack recovers the secret key of the basic Gentry scheme, and modifies a related somewhat homomorphic scheme to reach IND-CCA1. It is the research behind the README's warning that FHE ciphertexts are malleable by design and that IND-CPA security does not give CCA security.
- **IND-CPA-D attacks on exact FHE.** Jung Hee Cheon, Hyeongmin Choe, Alain Passelègue, Damien Stehlé, Elias Suvanto. Attacks Against the IND-CPA-D Security of Exact FHE Schemes. Proceedings of the 2024 ACM SIGSAC Conference on Computer and Communications Security (CCS 2024), ACM, 2024, pp. 2505–2519. [doi:10.1145/3658644.3690341](https://doi.org/10.1145/3658644.3690341). Shows that the belief that IND-CPA and IND-CPA-D security coincide for exact schemes rests on a negligible probability of incorrect decryption, which competitive implementations give up by analysing correctness heuristically, and turns that loose correctness into indistinguishability and key-recovery attacks, implemented for BFV in OpenFHE. Exhibit 3 drives a ciphertext to decryption failure on purpose; this paper shows what an adversary who sees decrypted results can do when real parameter sets allow such failures.
- **New IND-CPA-D attacks on BFV and BGV.** Hyeongmin Choe, Minsik Kang, Damien Stehlé. New IND-CPA-D Attacks on BFV and BGV. Proceedings of the 2026 ACM SIGSAC Conference on Computer and Communications Security (CCS 2026), ACM, 2026, pp. 4732–4746. [doi:10.1145/3830454.3846665](https://doi.org/10.1145/3830454.3846665). Three attacks on BFV and BGV parameters set with common heuristic correctness assumptions: one extends the bootstrapping-failure attacks of the paper above, one crafts plaintexts so that BFV plaintext-ciphertext multiplication noise outpaces its heuristic bound, and one skews the ciphertext mask so that ciphertext-ciphertext multiplication noise does. The first two recover the secret key and the third breaks indistinguishability, in experiments with HElib and OpenFHE. It is the paper behind the research note in Exhibit 3; this lab does not reproduce the attacks.
- **Parameter security standard.** Martin Albrecht, Melissa Chase, Hao Chen, Jintai Ding, Shafi Goldwasser, Sergey Gorbunov, Shai Halevi, Jeffrey Hoffstein, Kim Laine, Kristin Lauter, Satya Lokam, Daniele Micciancio, Dustin Moody, Travis Morrison, Amit Sahai, Vinod Vaikuntanathan. Homomorphic Encryption Standard. In Protecting Privacy through Homomorphic Encryption, Springer, 2021, pp. 31–62. [doi:10.1007/978-3-030-77287-1_2](https://doi.org/10.1007/978-3-030-77287-1_2). The 2021 book chapter of the Homomorphic Encryption Standard. Exhibit 5's parameter explorer quotes the standard's recommended log₂(q) bounds for 128-bit classical security, such as 109 bits at n = 4096 and 438 bits at n = 16384, and the README's insecure-parameter warning names it.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Blind Oracle](https://systemslibrarian.github.io/crypto-lab-blind-oracle/)
- [CKKS Lab](https://systemslibrarian.github.io/crypto-lab-ckks-lab/)
- [Paillier Gate](https://systemslibrarian.github.io/crypto-lab-paillier-gate/)
- [ElGamal Plain](https://systemslibrarian.github.io/crypto-lab-elgamal-plain/)

<!-- END GENERATED RELATED DEMOS -->
