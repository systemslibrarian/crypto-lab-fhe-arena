import './style.css'
import { researchHtml, wireResearch } from './research-ui'
import { ToyBfvEngine, type InternalCiphertext } from './toyFhe'
import type { Theme } from './types'
import { mountFheArenaChallenge } from './student-challenge.ts'

const engine = new ToyBfvEngine()
const { q, t } = engine.params
const app = document.querySelector('#app') as HTMLDivElement
const E3_DECRYPT_PENDING = 'Current ciphertext has not been checked. Select Attempt decrypt.'

app.innerHTML = `
  <main class="app" id="main-content" tabindex="-1">
    <div class="app-header">
      <button class="theme-toggle" data-theme-toggle aria-label="Switch to light mode">🌙</button>
      <header class="cl-hero">
        <div class="cl-hero-main">
          <h1 class="cl-hero-title">FHE Arena</h1>
          <p class="cl-hero-sub">Integer FHE · BFV scheme</p>
          <p class="cl-hero-desc">
            Encrypt integers, add and multiply them on a blind server, then decrypt via Δ·m + e and watch the noise budget shrink until decryption fails.
          </p>
          <p class="cl-hero-desc"><strong>Teaching parameters: n=64, t=17, q=65537; insecure randomness. This browser models both parties and provides no production FHE security.</strong></p>
        </div>
        <aside class="cl-hero-why" aria-label="Why it matters">
          <span class="cl-hero-why-label">WHY IT MATTERS</span>
          <p class="cl-hero-why-text">
            Homomorphic encryption lets a server compute on data it can never read — the promise behind private cloud, medical, and financial analytics. The noise budget is what makes or breaks it: overflow it and the answer is silently lost.
          </p>
        </aside>
      </header>

      <div class="guide" role="note" aria-label="How to use this lab">
        <strong>Start here.</strong> Homomorphic encryption lets a server compute on data it cannot read.
        The catch is <em>noise</em>: every ciphertext carries a little, and every operation adds more — when it
        overflows, decryption fails. Follow the path below and watch the noise budget.
        <p class="legend">
          Noise-budget meter:
          <span class="legend-chip legend-healthy">healthy: ≥ 6 bits</span>
          <span class="legend-chip legend-warning">running low: ≥ 1.5 and &lt; 6 bits</span>
          <span class="legend-chip legend-critical">critical: &lt; 1.5 bits</span>
          — measured in <strong>bits</strong>, like Microsoft SEAL's <code>invariant_noise_budget</code>.
          Labels round to one decimal; colors use the unrounded measurement. At 0 bits, correct decryption is no longer guaranteed.
        </p>
      </div>
    </div>

    <nav class="exhibit-strip" aria-label="Exhibits">
      <ol role="list">
        <li><a class="exhibit-strip-item" href="#exhibit-1"><span class="exhibit-strip-num" aria-hidden="true">01</span> The idea</a></li>
        <li><a class="exhibit-strip-item" href="#exhibit-2"><span class="exhibit-strip-num" aria-hidden="true">02</span> Encrypt &amp; add</a></li>
        <li><a class="exhibit-strip-item" href="#exhibit-3"><span class="exhibit-strip-num" aria-hidden="true">03</span> Noise budget</a></li>
        <li><a class="exhibit-strip-item" href="#exhibit-4"><span class="exhibit-strip-num" aria-hidden="true">04</span> Multiply &amp; relinearize</a></li>
        <li><a class="exhibit-strip-item" href="#exhibit-5"><span class="exhibit-strip-num" aria-hidden="true">05</span> BGV vs BFV vs TFHE</a></li>
        <li><a class="exhibit-strip-item" href="#exhibit-6"><span class="exhibit-strip-num" aria-hidden="true">06</span> In production</a></li>
        <li><a class="exhibit-strip-item" href="#research-workbench"><span class="exhibit-strip-num" aria-hidden="true">07</span> Research workbench</a></li>
        <li><a class="exhibit-strip-item" href="#challenge"><span class="exhibit-strip-num" aria-hidden="true">08</span> Challenge</a></li>
      </ol>
    </nav>

    <div class="exhibits">

      <section class="exhibit" id="exhibit-1" aria-labelledby="e1-heading" tabindex="-1">
        <h2 id="e1-heading">Exhibit 1 · The Idea: Compute on Locked Boxes</h2>
        <p>
          Encrypt your integers, hand the ciphertexts to a server, and the server can add and multiply them —
          returning a ciphertext that decrypts to exactly the plaintext answer. The server never sees your data.
        </p>
        <div class="flow" aria-label="Who sees what">
          <div class="flow-step"><span class="flow-who">You (client)</span><span class="flow-what">hold the secret key. Encrypt 3 and 4.</span></div>
          <div class="flow-arrow" aria-hidden="true">→</div>
          <div class="flow-step flow-blind"><span class="flow-who">Server (blind)</span><span class="flow-what">sees only random-looking polynomials. Computes ct(3)+ct(4) and ct(3)×ct(4).</span></div>
          <div class="flow-arrow" aria-hidden="true">→</div>
          <div class="flow-step"><span class="flow-who">You (client)</span><span class="flow-what">decrypt → 7 and 12. Same as plaintext math.</span></div>
        </div>
        <div class="grid-2">
          <div>
            <h3>BGV vs BFV</h3>
            <p>Both are RLWE-based integer FHE schemes whose ciphertexts accumulate noise.</p>
            <p>BGV controls noise with <em>modulus switching</em>: the modulus shrinks level-by-level to keep relative noise in check.</p>
            <p>BFV is instead <em>scale-invariant</em>: the plaintext rides in the high-order bits (&Delta;&nbsp;=&nbsp;&lfloor;q/t&rfloor;) and every multiplication scales the tensor product by <code>t/q</code>, so the plaintext scale stays at &Delta; and no per-level modulus switching is needed. The noise still grows with every multiplication, as Exhibit 3 measures. That is the scheme this lab implements, and SEAL's default mode. (<em>Rescaling</em> is CKKS's technique and manages the plaintext scale, not noise alone.)</p>
          </div>
          <div>
            <h3>Four Generations of FHE</h3>
            <ol>
              <li><strong>Gentry 2009</strong> — first bootstrapped FHE (proof of possibility).</li>
              <li><strong>BGV / BFV 2011–2012</strong> — practical <em>leveled</em> integer FHE (this lab runs BFV live; BGV is compared).</li>
              <li><strong>TFHE 2016</strong> — fast bootstrapped bit-level gates.</li>
              <li><strong>CKKS 2017</strong> — approximate arithmetic for real-valued workloads.</li>
            </ol>
          </div>
        </div>
        <p>Key parameters: polynomial-modulus degree <code>n</code>, coefficient modulus <code>q</code>, plaintext modulus <code>t</code>; security comes from <code>n</code> and <code>q</code> jointly.</p>
        <div class="callout" role="note">
          <strong>Why it matters:</strong> integer FHE powers private database queries, encrypted genomics, vote tallying, and private inference.
          Production libraries: Microsoft SEAL, IBM HElib, OpenFHE. For bit-level FHE (TFHE), see
          <a href="https://systemslibrarian.github.io/crypto-lab-blind-oracle/" target="_blank" rel="noreferrer">Blind Oracle</a>.
        </div>
      </section>

      <section class="exhibit" id="exhibit-2" aria-labelledby="e2-heading" tabindex="-1">
        <h2 id="e2-heading">Exhibit 2 · Encrypt, Add, Decrypt — and See the Noise</h2>
        <p>
          Pick two integers, encrypt each, add the ciphertexts on the (blind) server, then decrypt.
          The reveal panel opens up <em>exactly</em> what the secret key recovers. Arithmetic is mod t&nbsp;=&nbsp;${t}.
        </p>
        <div class="grid-2">
          <div>
            <label for="a2">Integer A (0–${t - 1})</label>
            <input id="a2" type="number" min="0" max="${t - 1}" value="3" aria-describedby="e2-note" />
          </div>
          <div>
            <label for="b2">Integer B (0–${t - 1})</label>
            <input id="b2" type="number" min="0" max="${t - 1}" value="4" aria-describedby="e2-note" />
          </div>
        </div>
        <p id="e2-note" class="sr-only">Values are computed mod ${t} using toy BFV encryption.</p>
        <div class="row" role="toolbar" aria-label="Exhibit 2 controls">
          <button class="action" data-e2-enc-a><span class="step-num">1</span> Encrypt A</button>
          <button class="action" data-e2-enc-b><span class="step-num">2</span> Encrypt B</button>
          <button class="action" data-e2-add><span class="step-num">3</span> Add ciphertexts</button>
          <button class="action action-orange" data-e2-dec><span class="step-num">4</span> Decrypt result</button>
        </div>
        <div class="grid-3">
          <div>
            <h3 id="e2-cta-label">ct(A)</h3>
            <pre class="mono" data-e2-cta aria-labelledby="e2-cta-label" role="region" aria-live="polite">awaiting…</pre>
          </div>
          <div>
            <h3 id="e2-ctb-label">ct(B)</h3>
            <pre class="mono" data-e2-ctb aria-labelledby="e2-ctb-label" role="region" aria-live="polite">awaiting…</pre>
          </div>
          <div>
            <h3 id="e2-sum-label">ct(A+B)</h3>
            <pre class="mono" data-e2-sum aria-labelledby="e2-sum-label" role="region" aria-live="polite">awaiting…</pre>
          </div>
        </div>
        <p data-e2-result aria-live="polite" role="status">Expected: (3 + 4) mod ${t} = 7. Encrypt A and B, add, then decrypt.</p>
        <div class="budget" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100" aria-label="Noise budget" data-health="healthy" data-e2-budget-bar>
          <div class="budget-fill" data-e2-budget style="width:100%"></div>
        </div>
        <p data-e2-budget-label aria-live="polite">Encrypt a value to measure its noise budget.</p>
        <div class="reveal" data-e2-reveal hidden>
          <h3>What the secret key actually recovers</h3>
          <p>
            Decryption computes <code>c0 + c1·s</code>, which equals <code>Δ·m + e</code> — your message <code>m</code>
            scaled by <code>Δ = ⌊q/t⌋</code>, plus tiny noise <code>e</code>. Divide by <code>Δ</code>, round, and the noise vanishes.
            Adjacent encoded integers are spaced by <code>Δ</code> before modular reduction. Compare the noise with half that spacing, then check the value the decoder actually returns.
          </p>
          <pre class="mono reveal-eq" data-e2-eq role="region" aria-live="polite" aria-label="Decryption equation with live values"></pre>
        </div>
        <div class="semantic">
          <h3>Randomized encryption: same input, different ciphertext</h3>
          <p>
            Encrypt the same value twice: the ciphertexts differ, yet both decrypt to the same number.
            This shows <em>randomization</em>, not a proof of semantic security. IND-CPA security asks whether
            an efficient attacker can distinguish encryptions of chosen equal-length messages. Different
            ciphertexts alone do not establish that guarantee, and this insecure toy does not provide it.
          </p>
          <div class="row" role="toolbar" aria-label="Randomized encryption demo">
            <button class="action" data-e2-sem>Encrypt A twice</button>
          </div>
          <div class="grid-2">
            <pre class="mono" data-e2-sem1 aria-label="First encryption of A">—</pre>
            <pre class="mono" data-e2-sem2 aria-label="Second encryption of A">—</pre>
          </div>
          <p data-e2-sem-note aria-live="polite" role="status"></p>
          <p class="footer-note">
            Honest caveat: this toy samples its randomness with <code>Math.random()</code>, which is not
            cryptographically secure. A real implementation (and other crypto-lab demos) would use
            <code>crypto.getRandomValues</code>. Combined with the toy parameters, that is why this lab teaches
            the structure of BFV without providing any real security.
          </p>
        </div>
        <div class="callout" role="note"><strong>Key insight:</strong> homomorphic addition just adds the two ciphertext polynomials. The server moves random-looking numbers around; the structure <code>Δ·m + e</code> only re-emerges under your secret key.</div>
      </section>

      <section class="exhibit" id="exhibit-3" aria-labelledby="e3-heading" tabindex="-1">
        <h2 id="e3-heading">Exhibit 3 · The Noise Budget: Add Is Cheap, Multiply Is Not</h2>
        <p>
          Start from a fresh ciphertext of 3 and apply operations. Addition barely dents the budget; a single
          multiplication consumes most of it (toy parameters are small, so the effect is dramatic). When the budget
          hits 0, correct decryption is no longer guaranteed. Every row below is a <strong>real measurement</strong>.
        </p>
        <div class="row" role="toolbar" aria-label="Exhibit 3 controls">
          <button class="action" data-e3-reset>Reset to fresh ct(3)</button>
          <button class="action" data-e3-add>+ Add 1</button>
          <button class="action action-orange" data-e3-mul>× Multiply by 2</button>
          <button class="action action-orange" data-e3-auto>▶ Multiply until it breaks</button>
          <button class="action" data-e3-boot>Trusted refresh</button>
          <button class="action" data-e3-dec>Attempt decrypt</button>
        </div>
        <p data-e3-ops aria-live="polite" role="status">Sequence: fresh</p>
        <div class="budget" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100" aria-label="Noise budget" data-health="healthy" data-e3-budget-bar>
          <div class="budget-fill" data-e3-budget style="width:100%"></div>
        </div>
        <p data-e3-budget-label aria-live="polite">Budget: 100%</p>
        <p data-e3-decrypt aria-live="assertive" role="alert">${E3_DECRYPT_PENDING}</p>
        <figure class="chart-wrap">
          <div class="chart" data-e3-chart role="img" aria-label="Line chart of noise budget in bits after each operation."></div>
          <figcaption>Noise budget (bits) after each operation. Addition steps are nearly flat; each multiplication drops a cliff. The dashed line is the decryption-failure floor at 0 bits.</figcaption>
        </figure>
        <div class="callout callout-why" role="note">
          <strong>Why multiply is so much costlier:</strong> adding two ciphertexts just adds their noise (<code>e₁ + e₂</code>).
          Multiplying <em>cross-multiplies</em> them. After the scaling by <code>t/q</code> the new noise is roughly <code>t·(e₁·r₂ + e₂·r₁)</code>, where <code>r₁</code> and <code>r₂</code> count how often each ciphertext wrapped around <code>q</code>. So the old noise is multiplied by a large factor that depends on <code>t</code> and <code>n</code>, and hardly on the message. Each multiplication burns a big chunk of bits; addition barely registers.
        </div>
        <div class="table-wrap">
          <table aria-label="Live measured noise budget after each operation">
            <thead><tr>
              <th scope="col">Step</th><th scope="col">Operation</th>
              <th scope="col">Max noise coeff</th><th scope="col">Budget (bits)</th><th scope="col" title="Is correct decryption guaranteed for every slot?">Guaranteed?</th>
            </tr></thead>
            <tbody data-e3-table></tbody>
          </table>
        </div>
        <div class="callout" role="note">
          <strong>Modulus switching (BGV) &amp; scale invariance (BFV)</strong> are two ways to organize a leveled computation. BGV drops to a smaller modulus level by level, which shrinks the noise along with it; BFV instead keeps the plaintext in the high-order bits (&Delta;&nbsp;=&nbsp;&lfloor;q/t&rfloor;) and keeps one modulus, so the noise grows toward the fixed limit &Delta;/2. <em>Rescaling</em> is CKKS's technique, and it manages the plaintext scale rather than noise alone.
          Under the 2018 standard profile used in Exhibit 5, n&nbsp;=&nbsp;4096 has a recommended bound of <code>log₂(q)</code> = 109 bits. This lab’s depth heuristic gives about 3 levels there and about 16 levels at n&nbsp;=&nbsp;16384 (log₂(q) = 438 bits). Actual depth depends on the parameters and circuit.
          <strong>Trusted refresh</strong> uses the secret key to decrypt the current ciphertext, then encrypts that value again. It is available while the budget is positive. FHE bootstrapping instead evaluates decryption homomorphically while the ciphertext can still be decrypted correctly.
        </div>
        <div class="callout" role="note" id="decryption-feedback-research">
          <strong>Research update — 20 October 2026: when decryption results leak.</strong>
          <p>Ordinary encryption security (IND-CPA), correct decryption, and security when an adversary learns computation results (IND-CPA-D) are different guarantees. Choe, Kang and Stehlé report attacks on particular BFV/BGV configurations using heuristic correctness assumptions, with experiments in OpenFHE and HElib. Crafted operations can exceed heuristic noise bounds; two attacks recover keys, while a third breaks indistinguishability. Parameter tables and noise estimates alone do not establish security in this feedback model. This browser lab does not reproduce those attacks or establish that its implementation is vulnerable.</p>
          <p>Source: <a href="https://eprint.iacr.org/2026/2546">New IND-CPA-D Attacks on BFV and BGV</a>
          (received 19 October; revised 20 October 2026; accepted to ACM CCS 2026).
          Demonstrated results under specific attack-model conditions.</p>
        </div>
      </section>

      <section class="exhibit" id="exhibit-4" aria-labelledby="e4-heading" tabindex="-1">
        <h2 id="e4-heading">Exhibit 4 · Multiply, Relinearize, and Pack (Batched Add)</h2>
        <p>
          Multiplying two 2-part ciphertexts yields a <strong>3-part</strong> ciphertext. The <code>t/q</code> scaling that
          returns it to &Delta; happens inside the multiply itself (BFV is scale-invariant); <em>relinearization</em> then uses a
          public key-switching key to shrink 3 parts back to 2, so you can keep computing.
          Watch the component count and the budget.
        </p>
        <div class="grid-2">
          <div>
            <label for="a4">A (0–${t - 1})</label>
            <input id="a4" type="number" min="0" max="${t - 1}" value="5" />
          </div>
          <div>
            <label for="b4">B (0–${t - 1})</label>
            <input id="b4" type="number" min="0" max="${t - 1}" value="6" />
          </div>
        </div>
        <div class="row" role="toolbar" aria-label="Multiplication controls">
          <button class="action" data-e4-enc><span class="step-num">1</span> Encrypt A &amp; B</button>
          <button class="action action-orange" data-e4-mul><span class="step-num">2</span> Multiply (no relin)</button>
          <button class="action" data-e4-relin><span class="step-num">3</span> Relinearize</button>
          <button class="action" data-e4-dec><span class="step-num">4</span> Decrypt</button>
        </div>
        <p data-e4-info aria-live="polite" role="status">Ciphertext components: 2 (a fresh ciphertext). Encrypt A &amp; B to begin.</p>
        <pre class="mono" data-e4-ct role="region" aria-label="Multiplication ciphertext" aria-live="polite">awaiting…</pre>
        <div class="budget" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100" aria-label="Noise budget" data-health="healthy" data-e4-budget-bar>
          <div class="budget-fill" data-e4-budget style="width:100%"></div>
        </div>
        <p data-e4-budget-label aria-live="polite">Budget: 100%</p>

        <h3>Coefficient packing: one add, many values</h3>
        <p>A single ciphertext packs many integers into independent <em>coefficient</em> slots. One homomorphic add processes all of them at once — this is how FHE amortizes its cost. Enter up to 4 integers each (0–${t - 1}), comma-separated.</p>
        <div class="callout" role="note">
          <strong>Honest scope:</strong> this demo packs values into polynomial <em>coefficients</em>, so
          <em>addition</em> is genuinely slot-wise (this batching exhibit only adds). That is <strong>not</strong> the
          same as production BFV <em>SIMD batching</em>, which packs into CRT/NTT evaluation slots so that
          <em>multiplication</em> is also slot-wise. Under this toy's coefficient encoding, multiplying two packed
          ciphertexts is a negacyclic convolution that mixes slots together — so we deliberately do not offer a
          &ldquo;batched multiply&rdquo; here.
        </div>
        <div class="grid-2">
          <div>
            <label for="batch-a">Batch A (1–4 integers, 0–${t - 1})</label>
            <textarea id="batch-a" data-e4-batch-a rows="2">1,2,3,4</textarea>
          </div>
          <div>
            <label for="batch-b">Batch B (same number of slots as A)</label>
            <textarea id="batch-b" data-e4-batch-b rows="2">5,6,7,8</textarea>
          </div>
        </div>
        <div class="row" role="toolbar" aria-label="Batching controls">
          <button class="action" data-e4-batch-enc><span class="step-num">1</span> Encrypt batches</button>
          <button class="action" data-e4-batch-add><span class="step-num">2</span> Add batches</button>
          <button class="action action-orange" data-e4-batch-dec><span class="step-num">3</span> Decrypt result</button>
        </div>
        <p data-e4-batch-out aria-live="polite" role="status">Result: awaiting batch operation.</p>
      </section>

      <section class="exhibit" id="exhibit-5" aria-labelledby="e5-heading" tabindex="-1">
        <h2 id="e5-heading">Exhibit 5 · BGV vs BFV vs TFHE — Choosing a Scheme</h2>
        <div class="table-wrap">
          <table aria-label="Comparison of BGV, BFV, and TFHE schemes">
            <thead>
              <tr><th scope="col">Property</th><th scope="col">BGV</th><th scope="col">BFV</th><th scope="col">TFHE</th></tr>
            </thead>
            <tbody>
              <tr><td>Data type</td><td>Integers mod t</td><td>Integers mod t</td><td>Single bits</td></tr>
              <tr><td>Operations</td><td>Add, multiply</td><td>Add, multiply</td><td>Boolean gates</td></tr>
              <tr><td>Noise management</td><td>Modulus switching</td><td>Scale-invariant (no per-level switching)</td><td>Frequent bootstrapping</td></tr>
              <tr><td>Multiplication depth</td><td>Set by parameters and circuit</td><td>Set by parameters and circuit</td><td>Unlimited (bootstrap each gate)</td></tr>
              <tr><td>Batching (SIMD)</td><td>Yes (CRT packing)</td><td>Yes (CRT packing)</td><td>No</td></tr>
              <tr><td>Best for</td><td>Exact integer arithmetic with modulus switching</td><td>Exact integer arithmetic with scaled plaintexts</td><td>Arbitrary bit logic</td></tr>
              <tr><td>Libraries</td><td>HElib, OpenFHE</td><td>SEAL (default), OpenFHE</td><td>TFHE-rs, Concrete</td></tr>
              <tr><td>In crypto-lab</td><td>Compared here (not a live engine)</td><td>This demo's live engine</td><td>Blind Oracle</td></tr>
            </tbody>
          </table>
        </div>
        <div class="callout" role="note">
          <strong>Decision tree:</strong> exact integer statistics &rarr; BFV or BGV, sized for the circuit depth and library ·
          arbitrary boolean logic &rarr; TFHE · approximate real arithmetic &rarr; CKKS.
        </div>
        <div class="row" role="toolbar" aria-label="Timing test">
          <button class="action" data-e5-run>Time a toy BFV add (100 ops)</button>
        </div>
        <p data-e5-time aria-live="polite" role="status">Timing: awaiting run.</p>

        <h3>Parameter explorer: the security ↔ depth tradeoff</h3>
        <p>
          A larger polynomial degree <code>n</code> permits a larger coefficient modulus <code>q</code> at the same
          security level, which buys more noise budget — and therefore more multiplications — but every operation gets
          slower. These recommended <code>log₂(q)</code> bounds come from Table 1 of the
          <a href="https://homomorphicencryption.org/standard/" target="_blank" rel="noreferrer">Homomorphic Encryption Standard</a>
          (128-bit classical BKZ.sieve estimates, ternary secret, error standard deviation about 3.2, March 2018 estimator). The depth estimate below is the lab’s own heuristic.
        </p>
        <label for="param-n">Polynomial degree n = <strong data-param-n-label>4096</strong></label>
        <input id="param-n" type="range" min="0" max="5" step="1" value="2" data-param-n aria-describedby="param-out" />
        <div class="param-card" id="param-out" data-param-out aria-live="polite" role="status"></div>
        <p class="footer-note">Depth is a rough estimate (≈ each multiplication consumes ~25 bits of modulus); real depth depends on the noise budget your circuit needs per level.</p>

        <nav aria-label="Cross-demo links">
          <ul class="link-list">
            <li><a href="https://systemslibrarian.github.io/crypto-lab-blind-oracle/" target="_blank" rel="noreferrer">Blind Oracle (TFHE)</a></li>
            <li><a href="https://systemslibrarian.github.io/crypto-lab-ckks-lab/" target="_blank" rel="noreferrer">CKKS Lab (Approximate FHE)</a></li>
            <li><a href="https://systemslibrarian.github.io/crypto-compare/" target="_blank" rel="noreferrer">Crypto Compare</a></li>
          </ul>
        </nav>
      </section>

      <section class="exhibit" id="exhibit-6" aria-labelledby="e6-heading" tabindex="-1">
        <h2 id="e6-heading">Exhibit 6 · FHE in Production</h2>
        <p>Deployment boundary: exposing decrypted results or failure feedback requires a separate security analysis. See the <a href="#decryption-feedback-research">BFV/BGV research note</a>.</p>
        <div class="grid-2">
          <div>
            <h3>Private database queries</h3>
            <p>PIR (Private Information Retrieval) returns a record without revealing which one was requested. Real system: Spiral, which composes two lattice-based homomorphic encryption schemes &mdash; Regev and Gentry-Sahai-Waters &mdash; rather than BFV (Menon &amp; Wu, <a href="https://eprint.iacr.org/2022/368">Spiral: Fast, High-Rate Single-Server PIR via FHE Composition</a>, IEEE S&amp;P 2022, pp. 930&ndash;947).</p>
            <h3>Private genomics</h3>
            <p>BGV/BFV pipelines run GWAS statistical tests over encrypted genotype vectors. The iDASH competition has set tasks of this kind.</p>
            <h3>Encrypted ML inference</h3>
            <p>Neural networks evaluate encrypted inputs; the model owner learns nothing about the data. Research: CryptoNets (Microsoft, 2016), HEAR, Pegasus.</p>
          </div>
          <div>
            <h3>Private voting tallying</h3>
            <p>Ballots (0/1 per candidate) are summed by BFV addition without decrypting any individual vote. Only the final tally is opened.</p>
            <h3>Financial privacy</h3>
            <p>Banks compute aggregate statistics over encrypted customer records for regulatory reporting without exposing any single record.</p>
            <h3>The readiness trend</h3>
            <p>Refreshing a ciphertext by bootstrapping took from 30 seconds to 30 minutes in the first full implementation of Gentry's scheme (<a href="https://eprint.iacr.org/2010/520">Gentry &amp; Halevi, 2010</a>). By 2016 a bit-level scheme did it in under 0.1 seconds (<a href="https://eprint.iacr.org/2016/870">Chillotti et al., 2016</a>). The schemes, parameters and machines differ, so this shows a trend, not one benchmark.</p>
          </div>
        </div>
        <div class="vote-demo">
          <h3>Try it live: an encrypted vote tally</h3>
          <p>
            Ten voters each cast a secret Yes/No ballot. Each ballot is encrypted before it reaches the server. The server sums the ciphertexts with
            homomorphic addition, and <strong>only the final tally is ever decrypted</strong> — no individual vote is
            revealed, and the budget barely moves because addition is cheap. Click a chip to flip that vote.
          </p>
          <div class="vote-grid" data-vote-grid role="group" aria-label="Ten voter ballots — click to toggle Yes or No"></div>
          <div class="row" role="toolbar" aria-label="Voting controls">
            <button class="action" data-vote-enc><span class="step-num">1</span> Encrypt ballots</button>
            <button class="action" data-vote-tally><span class="step-num">2</span> Tally (sum ciphertexts)</button>
            <button class="action action-orange" data-vote-dec><span class="step-num">3</span> Decrypt tally only</button>
          </div>
          <p data-vote-out aria-live="polite" role="status">Set the ballots above, then encrypt.</p>
        </div>
        <div class="callout" role="note">
          <strong>Why it matters:</strong> FHE is cryptography's &ldquo;holy grail&rdquo; — computing on data without decrypting it.
          Understanding noise budgets, parameter selection, and the BGV/BFV tradeoff is what separates engineers who can <em>use</em> FHE from those who only know it exists.
        </div>
      </section>
      ${researchHtml}
    </div>

    <!-- src/student-challenge.ts fills this section. -->
    <section id="challenge"></section>
  </main>
`

mountFheArenaChallenge(app.querySelector<HTMLElement>('#challenge')!)

function getCurrentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
}

const themeToggleBtn = document.querySelector('[data-theme-toggle]') as HTMLButtonElement

function syncThemeToggle(theme: Theme): void {
  themeToggleBtn.textContent = theme === 'dark' ? '🌙' : '☀️'
  themeToggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
}

function setTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme)
  localStorage.setItem('theme', theme)
  syncThemeToggle(theme)
}

syncThemeToggle(getCurrentTheme())
themeToggleBtn.addEventListener('click', () => {
  setTheme(getCurrentTheme() === 'dark' ? 'light' : 'dark')
})

const scalarHint = `Enter a whole number from 0 to ${t - 1}.`

function numFrom(id: string): number | null {
  const input = document.getElementById(id) as HTMLInputElement
  const value = input.valueAsNumber
  const valid = Number.isInteger(value) && value >= 0 && value < t
  input.setAttribute('aria-invalid', String(!valid))
  return valid ? value : null
}

function readBatch(id: string): number[] | null {
  const field = document.getElementById(id) as HTMLTextAreaElement
  const tokens = field.value.split(',').map(token => token.trim())
  const valid = tokens.length <= 4 && tokens.every(token => /^\d+$/.test(token) && Number(token) < t)
  field.setAttribute('aria-invalid', String(!valid))
  if (!valid) {
    batchOut.textContent = tokens.some(token => /^\d+$/.test(token))
      ? `Enter one to four comma-separated integers from 0 to ${t - 1} in each batch. Every slot needs a value.`
      : `Enter at least one integer (0–${t - 1}) in each batch first.`
    return null
  }
  return tokens.map(Number)
}

function clearBudget(panel: 'e2' | 'e4'): void {
  const fill = document.querySelector(`[data-${panel}-budget]`) as HTMLElement
  const bar = fill.parentElement!
  bar.removeAttribute('aria-valuenow')
  bar.removeAttribute('data-health')
  bar.removeAttribute('data-budget-bits')
  fill.style.width = '0%'
  document.querySelector(`[data-${panel}-budget-label]`)!.textContent = 'Noise budget awaiting a ciphertext.'
}

/** Shared noise-budget meter renderer: bits + percent + health color. */
function renderBudget(fillSel: string, labelSel: string, ct: InternalCiphertext): void {
  const bits = engine.noiseBudgetBits(ct)
  const pct = engine.noiseBudgetPct(ct)
  const health = engine.noiseHealth(ct)
  const fill = document.querySelector(fillSel) as HTMLDivElement
  const label = document.querySelector(labelSel) as HTMLElement
  const bar = fill.parentElement as HTMLElement
  fill.style.width = `${pct}%`
  bar.setAttribute('aria-valuenow', String(pct))
  bar.setAttribute('data-health', health)
  bar.setAttribute('data-budget-bits', String(bits))
  const tag = `<span class="health-tag health-${health}">${health}</span>`
  label.innerHTML = `Noise budget: <strong>${bits.toFixed(1)} bits</strong> (${pct}%) — ${tag}`
}

function verdictBadge(ok: boolean): string {
  return ok
    ? '<span class="badge badge-ok">✓ matches plaintext</span>'
    : '<span class="badge badge-fail">✗ noise overflow — garbage</span>'
}

// ── Exhibit 2 ──────────────────────────────────────────────────────────────
let e2A: InternalCiphertext | null = null
let e2B: InternalCiphertext | null = null
let e2Sum: InternalCiphertext | null = null

const e2Cta = document.querySelector('[data-e2-cta]') as HTMLElement
const e2Ctb = document.querySelector('[data-e2-ctb]') as HTMLElement
const e2SumEl = document.querySelector('[data-e2-sum]') as HTMLElement
const e2Result = document.querySelector('[data-e2-result]') as HTMLElement
const e2Reveal = document.querySelector('[data-e2-reveal]') as HTMLElement
const e2Eq = document.querySelector('[data-e2-eq]') as HTMLElement

function retireSum(): void {
  e2Sum = null
  e2SumEl.textContent = 'awaiting…'
  e2Reveal.hidden = true
  e2Eq.textContent = ''
}

for (const id of ['a2', 'b2']) {
  document.getElementById(id)!.addEventListener('input', () => {
    document.getElementById(id)!.removeAttribute('aria-invalid')
    if (id === 'a2') {
      e2A = null
      e2Cta.textContent = 'awaiting…'
      e2Sem1.textContent = e2Sem2.textContent = '—'
      e2SemNote.textContent = ''
    } else {
      e2B = null
      e2Ctb.textContent = 'awaiting…'
    }
    retireSum()
    clearBudget('e2')
    e2Result.textContent = 'Input changed. Encrypt the edited value before adding.'
  })
}
clearBudget('e2')

;(document.querySelector('[data-e2-enc-a]') as HTMLButtonElement).addEventListener('click', () => {
  const value = numFrom('a2')
  retireSum()
  if (value === null) { e2Result.textContent = scalarHint; return }
  e2A = engine.encryptScalar(value)
  e2Cta.textContent = engine.formatCipher(e2A)
  renderBudget('[data-e2-budget]', '[data-e2-budget-label]', e2A)
  e2Result.textContent = `Encrypted A = ${value}. The ciphertext above is two random-looking polynomials.`
})

;(document.querySelector('[data-e2-enc-b]') as HTMLButtonElement).addEventListener('click', () => {
  const value = numFrom('b2')
  retireSum()
  if (value === null) { e2Result.textContent = scalarHint; return }
  e2B = engine.encryptScalar(value)
  e2Ctb.textContent = engine.formatCipher(e2B)
  renderBudget('[data-e2-budget]', '[data-e2-budget-label]', e2B)
  e2Result.textContent = `Encrypted B = ${value}. Now add the two ciphertexts.`
})

;(document.querySelector('[data-e2-add]') as HTMLButtonElement).addEventListener('click', () => {
  if (!e2A || !e2B) {
    e2Result.textContent = 'Encrypt both A and B first.'
    return
  }
  e2Sum = engine.add(e2A, e2B)
  e2SumEl.textContent = engine.formatCipher(e2Sum)
  renderBudget('[data-e2-budget]', '[data-e2-budget-label]', e2Sum)
  e2Result.textContent = 'Added on the (blind) server — no plaintext was touched. Now decrypt.'
})

;(document.querySelector('[data-e2-dec]') as HTMLButtonElement).addEventListener('click', () => {
  if (!e2Sum) {
    e2Result.textContent = 'Add the ciphertexts first.'
    return
  }
  const a = numFrom('a2')
  const b = numFrom('b2')
  if (a === null || b === null) { e2Result.textContent = scalarHint; return }
  const tr = engine.decryptionTrace(e2Sum)
  const expected = (a + b) % t
  e2Result.innerHTML = `Decrypted: <strong>${tr.decoded}</strong> &nbsp; verify (${a} + ${b}) mod ${t} = ${expected} &nbsp; ${verdictBadge(tr.decoded === expected)}`
  e2Eq.textContent = [
    `Δ                = ⌊q / t⌋ = ⌊${q} / ${t}⌋ = ${tr.delta}`,
    `m                = (${a} + ${b}) mod ${t} = ${tr.m}`,
    `Δ·m              = ${tr.signal}                 ← the clean "signal"`,
    `c0 + c1·s        = ${tr.recovered}                 ← what the secret key recovers`,
    `noise e          = ${tr.noise >= 0 ? '+' : ''}${tr.noise}                     (half the encoding spacing: Δ/2 = ${tr.delta / 2})`,
    `round(${tr.recovered} / ${tr.delta}) mod ${t} = ${tr.decoded}   ${tr.decoded === expected ? '✓' : '✗ (expected ' + expected + ')'}`
  ].join('\n')
  e2Reveal.hidden = false
})

const e2Sem1 = document.querySelector('[data-e2-sem1]') as HTMLElement
const e2Sem2 = document.querySelector('[data-e2-sem2]') as HTMLElement
const e2SemNote = document.querySelector('[data-e2-sem-note]') as HTMLElement

;(document.querySelector('[data-e2-sem]') as HTMLButtonElement).addEventListener('click', () => {
  const v = numFrom('a2')
  if (v === null) { e2SemNote.textContent = scalarHint; return }
  const c1 = engine.encryptScalar(v)
  const c2 = engine.encryptScalar(v)
  e2Sem1.textContent = engine.formatCipher(c1)
  e2Sem2.textContent = engine.formatCipher(c2)
  const identical = JSON.stringify(c1.components) === JSON.stringify(c2.components)
  const d1 = engine.decryptScalar(c1)
  const d2 = engine.decryptScalar(c2)
  e2SemNote.innerHTML = `Both encrypt A = ${v}. The ciphertexts ${
    identical ? 'are identical (vanishingly unlikely!)' : 'differ completely'
  }, yet both decrypt to <strong>${d1}</strong> and <strong>${d2}</strong>. ${verdictBadge(d1 === v && d2 === v)}`
})

// ── Exhibit 3 ──────────────────────────────────────────────────────────────
type E3Point = { step: number; label: string; bits: number; health: string }

let e3Ct = engine.encryptScalar(3)
let e3Ops: string[] = []
let e3Step = 0
let e3History: E3Point[] = []
let e3Running = false

const e3OpsEl = document.querySelector('[data-e3-ops]') as HTMLElement
const e3DecEl = document.querySelector('[data-e3-decrypt]') as HTMLElement
const e3Table = document.querySelector('[data-e3-table]') as HTMLElement
const e3Chart = document.querySelector('[data-e3-chart]') as HTMLElement
const E3_MAX_BITS = engine.freshBudgetBits
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const healthColor: Record<string, string> = {
  healthy: 'var(--healthy)',
  warning: 'var(--warning)',
  critical: 'var(--critical)'
}

const e3Ctrls = ['[data-e3-reset]', '[data-e3-add]', '[data-e3-mul]', '[data-e3-auto]', '[data-e3-boot]', '[data-e3-dec]'].map(
  (sel) => document.querySelector(sel) as HTMLButtonElement
)

const e3Refresh = document.querySelector('[data-e3-boot]') as HTMLButtonElement

function lockE3(disabled: boolean): void {
  e3Ctrls.forEach((btn) => {
    btn.disabled = disabled || (btn === e3Refresh && engine.noiseBudgetBits(e3Ct) <= 0)
  })
}

function renderE3Chart(): void {
  const W = 620
  const H = 210
  const padL = 42
  const padR = 14
  const padT = 14
  const padB = 30
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const len = e3History.length
  const xFor = (i: number): number => (len <= 1 ? padL + plotW / 2 : padL + (i / (len - 1)) * plotW)
  const yFor = (b: number): number => padT + (1 - Math.min(Math.max(b, 0), E3_MAX_BITS) / E3_MAX_BITS) * plotH

  const yTicks = [0, Math.round(E3_MAX_BITS / 2), Math.round(E3_MAX_BITS)]
  const grid = yTicks
    .map((b) => {
      const y = yFor(b).toFixed(1)
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="chart-grid"/><text x="${padL - 6}" y="${(yFor(b) + 4).toFixed(1)}" class="chart-tick" text-anchor="end">${b}</text>`
    })
    .join('')
  const failLine = `<line x1="${padL}" y1="${yFor(0).toFixed(1)}" x2="${W - padR}" y2="${yFor(0).toFixed(1)}" class="chart-fail"/>`
  const path = e3History.map((h, i) => `${i === 0 ? 'M' : 'L'}${xFor(i).toFixed(1)},${yFor(h.bits).toFixed(1)}`).join(' ')
  const line = len > 1 ? `<path d="${path}" class="chart-line"/>` : ''
  const dots = e3History
    .map(
      (h, i) =>
        `<circle cx="${xFor(i).toFixed(1)}" cy="${yFor(h.bits).toFixed(1)}" r="4" fill="${healthColor[h.health]}"><title>step ${h.step}: ${h.label} — ${h.bits.toFixed(1)} bits</title></circle>`
    )
    .join('')
  const xLabels = e3History
    .map((h, i) => (len > 12 && i % 2 ? '' : `<text x="${xFor(i).toFixed(1)}" y="${H - 8}" class="chart-tick" text-anchor="middle">${h.step}</text>`))
    .join('')
  const yAxis = `<text x="12" y="${padT + plotH / 2}" class="chart-axis" text-anchor="middle" transform="rotate(-90 12 ${padT + plotH / 2})">budget (bits)</text>`

  e3Chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" width="100%">${grid}${failLine}${line}${dots}${xLabels}${yAxis}</svg>`
  const last = e3History[e3History.length - 1]
  e3Chart.setAttribute(
    'aria-label',
    `Noise budget chart, ${len} step${len === 1 ? '' : 's'}. Latest: ${last.label}, ${last.bits.toFixed(1)} bits, ${last.health}.`
  )
}

function syncE3(): void {
  e3Refresh.disabled = e3Running || engine.noiseBudgetBits(e3Ct) <= 0
  e3OpsEl.textContent = `Sequence: ${e3Ops.length ? e3Ops.join(' → ') : 'fresh'}`
  renderBudget('[data-e3-budget]', '[data-e3-budget-label]', e3Ct)
}

function logE3(label: string): void {
  if (e3DecEl.textContent !== E3_DECRYPT_PENDING) {
    e3DecEl.textContent = E3_DECRYPT_PENDING
  }
  const bits = engine.noiseBudgetBits(e3Ct)
  const noise = engine.noiseMagnitude(e3Ct)
  const health = engine.noiseHealth(e3Ct)
  e3History.push({ step: e3Step, label, bits, health })
  e3Table.insertAdjacentHTML(
    'beforeend',
    `<tr class="health-row-${health}">
      <td>${e3Step}</td><td>${label}</td><td>${noise}</td>
      <td>${bits.toFixed(1)}</td>
      <td>${bits > 0 ? '✓ yes' : '✗ no'}</td>
    </tr>`
  )
  renderE3Chart()
}

function multiplyE3(): void {
  e3Ct = engine.relinearize(engine.multiplyNoRelin(e3Ct, engine.encryptScalar(2)))
  e3Ops.push('mul')
  e3Step += 1
  logE3('× Multiply by 2')
  syncE3()
}

function resetE3(): void {
  e3Ct = engine.encryptScalar(3)
  e3Ops = []
  e3Step = 0
  e3History = []
  e3Table.innerHTML = ''
  logE3('Fresh ct(3)')
  // Actually decrypt rather than printing a verdict we assumed: a fresh ct(3)
  // that failed to round-trip must show that, not a hardcoded tick.
  decryptE3()
  syncE3()
}

function trustedRefreshE3(): void {
  if (e3Running || engine.noiseBudgetBits(e3Ct) <= 0) return
  e3Ct = engine.encryptScalar(engine.decryptScalar(e3Ct))
  e3Ops.push('trusted refresh')
  e3Step += 1
  logE3('Trusted refresh')
  syncE3()
}

function decryptE3(): void {
  const bits = engine.noiseBudgetBits(e3Ct)
  const expected = e3Ct.message[0]
  const actual = engine.decryptScalar(e3Ct)
  if (bits > 0 && actual === expected) {
    e3DecEl.textContent = `Decrypt output: ${actual} (expected ${expected}) — ✓ correct, budget intact.`
  } else if (bits > 0) {
    // Budget says this should have worked and it did not — report the mismatch
    // instead of stamping it correct because the meter looked healthy.
    e3DecEl.textContent = `Decrypt output: ${actual} (expected ${expected}) — ✗ WRONG despite ${bits.toFixed(1)} bits of budget left. That is a bug in this engine, not a property of BFV.`
  } else if (actual === expected) {
    e3DecEl.textContent = `Decrypt output: ${actual} (expected ${expected}) — ✗ budget exhausted. This slot happens to survive, but the ciphertext is corrupted (see the huge max-noise coefficient) and correctness is no longer guaranteed.`
  } else {
    e3DecEl.textContent = `Decrypt output: ${actual} (expected ${expected}) — ✗ budget exhausted; the noise overflowed and the result is garbage.`
  }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, prefersReduced ? 0 : ms))

async function autoRunE3(): Promise<void> {
  if (e3Running) return
  e3Running = true
  lockE3(true)
  resetE3()
  let guard = 0
  while (engine.noiseBudgetBits(e3Ct) > 0 && guard < 12) {
    await wait(450)
    multiplyE3()
    guard += 1
  }
  await wait(350)
  decryptE3()
  lockE3(false)
  e3Running = false
}

;(document.querySelector('[data-e3-reset]') as HTMLButtonElement).addEventListener('click', resetE3)

;(document.querySelector('[data-e3-add]') as HTMLButtonElement).addEventListener('click', () => {
  e3Ct = engine.add(e3Ct, engine.encryptScalar(1))
  e3Ops.push('add')
  e3Step += 1
  logE3('+ Add 1')
  syncE3()
})

;(document.querySelector('[data-e3-mul]') as HTMLButtonElement).addEventListener('click', multiplyE3)
;(document.querySelector('[data-e3-auto]') as HTMLButtonElement).addEventListener('click', autoRunE3)
;(document.querySelector('[data-e3-boot]') as HTMLButtonElement).addEventListener('click', trustedRefreshE3)
;(document.querySelector('[data-e3-dec]') as HTMLButtonElement).addEventListener('click', decryptE3)

// ── Exhibit 4 ──────────────────────────────────────────────────────────────
let e4A: InternalCiphertext | null = null
let e4B: InternalCiphertext | null = null
let e4Mul: InternalCiphertext | null = null

const e4Info = document.querySelector('[data-e4-info]') as HTMLElement
const e4Ct = document.querySelector('[data-e4-ct]') as HTMLElement

function syncE4(ct: InternalCiphertext, note: string): void {
  e4Info.innerHTML = `Ciphertext components: <strong>${ct.components.length}</strong> — ${note}`
  e4Ct.textContent = engine.formatCipher(ct)
  renderBudget('[data-e4-budget]', '[data-e4-budget-label]', ct)
}

for (const id of ['a4', 'b4']) {
  document.getElementById(id)!.addEventListener('input', () => {
    document.getElementById(id)!.removeAttribute('aria-invalid')
    e4A = e4B = e4Mul = null
    e4Ct.textContent = 'awaiting…'
    e4Info.textContent = 'Inputs changed. Encrypt both values before multiplying.'
    clearBudget('e4')
  })
}
clearBudget('e4')

;(document.querySelector('[data-e4-enc]') as HTMLButtonElement).addEventListener('click', () => {
  const a = numFrom('a4')
  const b = numFrom('b4')
  if (a === null || b === null) { e4Info.textContent = scalarHint; return }
  e4A = engine.encryptScalar(a)
  e4B = engine.encryptScalar(b)
  e4Mul = null
  syncE4(e4A, 'fresh ciphertexts have 2 parts (c0, c1). Now multiply.')
})

;(document.querySelector('[data-e4-mul]') as HTMLButtonElement).addEventListener('click', () => {
  if (!e4A || !e4B) {
    e4Info.textContent = 'Encrypt A and B first.'
    return
  }
  e4Mul = engine.multiplyNoRelin(e4A, e4B)
  syncE4(e4Mul, 'multiplication produced a 3-part ciphertext (c0, c1, c2). Relinearize to shrink it.')
})

;(document.querySelector('[data-e4-relin]') as HTMLButtonElement).addEventListener('click', () => {
  if (!e4Mul) {
    e4Info.textContent = 'Run multiply first.'
    return
  }
  if (e4Mul.components.length !== 3) {
    e4Info.textContent = 'Already relinearized — 2 components. Decrypt to check the result.'
    return
  }
  e4Mul = engine.relinearize(e4Mul)
  syncE4(e4Mul, 'relinearized back to 2 parts via the key-switching key. Now decrypt.')
})

;(document.querySelector('[data-e4-dec]') as HTMLButtonElement).addEventListener('click', () => {
  if (!e4Mul) {
    e4Info.textContent = 'No multiplication ciphertext to decrypt. Encrypt and multiply first.'
    return
  }
  const out = engine.decryptScalar(e4Mul)
  const a = numFrom('a4')
  const b = numFrom('b4')
  if (a === null || b === null) { e4Info.textContent = scalarHint; return }
  const expected = (a * b) % t
  e4Info.innerHTML = `Components: <strong>${e4Mul.components.length}</strong> · decrypted <strong>${out}</strong> · verify (${a} × ${b}) mod ${t} = ${expected} &nbsp; ${verdictBadge(out === expected)}`
})

// ── Exhibit 4: batching ────────────────────────────────────────────────────
let batchA: InternalCiphertext | null = null
let batchB: InternalCiphertext | null = null
let batchSum: InternalCiphertext | null = null
const batchOut = document.querySelector('[data-e4-batch-out]') as HTMLElement

let batchLen = 0

for (const id of ['batch-a', 'batch-b']) {
  document.getElementById(id)!.addEventListener('input', () => {
    document.getElementById(id)!.removeAttribute('aria-invalid')
    batchA = batchB = batchSum = null
    batchLen = 0
    batchOut.textContent = 'Batch changed. Encrypt the batches before adding.'
  })
}

;(document.querySelector('[data-e4-batch-enc]') as HTMLButtonElement).addEventListener('click', () => {
  const va = readBatch('batch-a')
  if (!va) return
  const vb = readBatch('batch-b')
  if (!vb) return
  if (va.length !== vb.length) {
    batchOut.textContent = 'Give both batches the same number of slots before adding.'
    return
  }
  batchLen = va.length
  batchA = engine.encryptVector(va)
  batchB = engine.encryptVector(vb)
  batchSum = null
  batchOut.textContent = `Encrypted A = [${va.join(', ')}] and B = [${vb.join(', ')}] into two packed ciphertexts. Now add them.`
})

;(document.querySelector('[data-e4-batch-add]') as HTMLButtonElement).addEventListener('click', () => {
  if (!batchA || !batchB) {
    batchOut.textContent = 'Encrypt both batches first.'
    return
  }
  batchSum = engine.add(batchA, batchB)
  batchOut.textContent = 'One homomorphic add processed all slots in parallel. Decrypt to read the per-slot results.'
})

;(document.querySelector('[data-e4-batch-dec]') as HTMLButtonElement).addEventListener('click', () => {
  if (!batchSum) {
    batchOut.textContent = 'Add the batches first.'
    return
  }
  const len = Math.min(batchSum.message.length, batchLen || 4)
  const out = engine.decryptVector(batchSum, len)
  batchOut.innerHTML = `Decrypted packed sum: <strong>[${out.join(', ')}]</strong> — ${out.length} slot-wise addition${out.length === 1 ? '' : 's'} from a single ciphertext operation.`
})

// ── Exhibit 5: timing ──────────────────────────────────────────────────────
;(document.querySelector('[data-e5-run]') as HTMLButtonElement).addEventListener('click', () => {
  const reps = 100
  const a = engine.encryptScalar(9)
  const b = engine.encryptScalar(7)
  const start = performance.now()
  let out = 0
  for (let i = 0; i < reps; i += 1) {
    out = engine.decryptScalar(engine.add(a, b))
  }
  const total = performance.now() - start
  const per = (total / reps).toFixed(3)
  ;(document.querySelector('[data-e5-time]') as HTMLElement).textContent =
    `Toy BFV add+decrypt: ${per} ms/op over ${reps} runs (last result = ${out}). This times the toy only and says nothing about a production library.`
})

// ── Exhibit 5: parameter explorer ──────────────────────────────────────────
const HE_STD = [
  { n: 1024, logq: 27 },
  { n: 2048, logq: 54 },
  { n: 4096, logq: 109 },
  { n: 8192, logq: 218 },
  { n: 16384, logq: 438 },
  { n: 32768, logq: 881 }
]
const paramSlider = document.querySelector('[data-param-n]') as HTMLInputElement
const paramLabel = document.querySelector('[data-param-n-label]') as HTMLElement
const paramOut = document.querySelector('[data-param-out]') as HTMLElement

function renderParam(): void {
  const row = HE_STD[Number(paramSlider.value)]
  const depth = Math.max(0, Math.floor((row.logq - 30) / 25))
  const relCost = Math.round((row.n / 4096) * (Math.log2(row.n) / Math.log2(4096)) * 10) / 10
  const speed =
    row.n <= 2048 ? 'very fast' : row.n <= 4096 ? 'fast' : row.n <= 8192 ? 'moderate' : row.n <= 16384 ? 'slow' : 'very slow'
  paramLabel.textContent = row.n.toLocaleString()
  paramSlider.setAttribute('aria-valuetext', `n = ${row.n}, profile bound log2 q = ${row.logq} bits, about ${depth} multiplication levels, ${speed}`)
  paramOut.innerHTML = [
    ['Recommended log₂(q) for this profile', `${row.logq} bits`],
    ['Est. multiplication depth', `≈ ${depth} level${depth === 1 ? '' : 's'}`],
    ['Relative op cost vs n=4096', `~${relCost}×`],
    ['Speed', speed]
  ]
    .map(([k, v]) => `<div><span class="param-k">${k}</span><span class="param-v">${v}</span></div>`)
    .join('')
}
paramSlider.addEventListener('input', renderParam)
renderParam()

// ── Exhibit 6: encrypted vote tally ────────────────────────────────────────
const VOTERS = 10
const votes = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1]
let voteCts: InternalCiphertext[] | null = null
let voteTally: InternalCiphertext | null = null
const voteGrid = document.querySelector('[data-vote-grid]') as HTMLElement
const voteOut = document.querySelector('[data-vote-out]') as HTMLElement

function paintChip(btn: HTMLElement, v: number): void {
  const i = Number(btn.getAttribute('data-vi'))
  btn.classList.toggle('vote-yes', v === 1)
  btn.classList.toggle('vote-no', v === 0)
  btn.setAttribute('aria-pressed', v ? 'true' : 'false')
  btn.textContent = `#${i + 1} ${v ? 'Yes' : 'No'}`
}

function renderVotes(): void {
  voteGrid.innerHTML = votes.map((_, i) => `<button class="vote-chip" data-vi="${i}"></button>`).join('')
  voteGrid.querySelectorAll<HTMLElement>('[data-vi]').forEach((btn, i) => paintChip(btn, votes[i]))
}
renderVotes()

voteGrid.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest('[data-vi]') as HTMLElement | null
  if (!btn) return
  const i = Number(btn.getAttribute('data-vi'))
  votes[i] = votes[i] ? 0 : 1
  paintChip(btn, votes[i]) // update in place so keyboard focus stays on the chip
  voteCts = null
  voteTally = null
  voteOut.textContent = 'Ballots changed — encrypt again to tally.'
})

;(document.querySelector('[data-vote-enc]') as HTMLButtonElement).addEventListener('click', () => {
  voteCts = votes.map((v) => engine.encryptScalar(v))
  voteTally = null
  voteOut.textContent = `Encrypted ${VOTERS} ballots into ${VOTERS} independent ciphertexts. The server cannot read any single vote.`
})

;(document.querySelector('[data-vote-tally]') as HTMLButtonElement).addEventListener('click', () => {
  if (!voteCts) {
    voteOut.textContent = 'Encrypt the ballots first.'
    return
  }
  voteTally = voteCts.reduce((acc, ct) => engine.add(acc, ct))
  const bits = engine.noiseBudgetBits(voteTally)
  const health = engine.noiseHealth(voteTally)
  voteOut.textContent = `Summed all ${VOTERS} ciphertexts into one tally ciphertext with homomorphic addition. Measured budget: ${bits.toFixed(1)} bits — ${health}${health === 'healthy' ? ', because addition is cheap' : ''}. Now decrypt the tally.`
})

;(document.querySelector('[data-vote-dec]') as HTMLButtonElement).addEventListener('click', () => {
  if (!voteTally) {
    voteOut.textContent = 'Tally the ciphertexts first.'
    return
  }
  const tally = engine.decryptScalar(voteTally)
  const expected = votes.reduce((sum, v) => sum + v, 0)
  voteOut.innerHTML = `Decrypted tally: <strong>${tally} Yes</strong> out of ${VOTERS} — verify plaintext sum = ${expected} ${verdictBadge(tally === expected)}. No individual ballot was ever decrypted.`
})

resetE3()


wireResearch(engine)

// ── Exhibit strip: underline the exhibit being read ────────
const stripLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item'))
const stripTargets = stripLinks.map(link => document.getElementById(link.hash.slice(1)))
let stripFrame = 0
function markCurrentExhibit(): void {
  stripFrame = 0
  // An exhibit is current once its top has passed just under the sticky top bar.
  const line = (document.querySelector('.cl-topbar')?.getBoundingClientRect().bottom ?? 0) + 32
  let current = -1
  stripTargets.forEach((target, i) => {
    if (target && target.getBoundingClientRect().top <= line) current = i
  })
  // Past the end of the last exhibit, no cell is current.
  const last = stripTargets[stripTargets.length - 1]
  if (current === stripTargets.length - 1 && last && last.getBoundingClientRect().bottom < line) current = -1
  stripLinks.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  })
}
window.addEventListener('scroll', () => {
  if (!stripFrame) stripFrame = requestAnimationFrame(markCurrentExhibit)
}, { passive: true })
window.addEventListener('resize', markCurrentExhibit)
markCurrentExhibit()
