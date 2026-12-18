# Witness / ShenScript: qualification and profiling, 2026-10-25

Witness is a useful real application benchmark. Repeated preparation, rather
than the final layout obligation, dominates checking. The adaptive whole kernel
does not improve complete checking here. Keep fresh environments per file and
keep adaptive execution opt-in. No environment snapshot or serialization was
introduced.

## Source and qualification

Witness baseline is `59d3d077b44c42ba66d79ede50103c362e242523`, on the user's
fork, in isolated checkout `witness-performance`, branch
`work/shenscript-performance`. The original ShenScript checkout and release
worktree are untouched.

The vendored package is **ShenScript 0.17.0 / Shen 22.4**, confirmed by querying
the running environment. The candidate is published **1.1.0-rc.1 / community
Shen 43.1 ec16a9f**, including PR 117, commit `774f362`. Archive SHA-256:
`a65cce7bf5ca2f17731dd1705154bcbc1f66a4ec1154909f0118647b2a2e7643`.
The historical-vendor comparison changes the kernel as well as the port; it
cannot isolate a compiler regression. Ordinary versus adaptive candidates do
share the same 43.1 kernel and release libraries.

The release needs integration changes; it is not a drop-in replacement:

- Supply explicit standard streams and retain Witness's file-stream recognition.
  The test-only adapter uses the release's `stdStreamOptions` and imports its ESM
  factory behind Witness's existing asynchronous constructor convention.
- Use a named unused lambda variable instead of `(/. _ false)`.
- Rename Witness's private `ceiling`, `abs` and `filter` helpers to avoid newly
  protected standard-library names. Both old and new kernels pass the changes.
- Rename trust-test fixture functions called `render`; Astro already renames
  each component entry, so its public component convention is retained.
- Correct an existing four-argument test call to the six-argument `textura-text`
  helper. It previously printed failed `console.assert` messages and exited 0
  under both runtimes. The runner now rejects printed assertion failures too.

**84/84 non-browser script processes pass:** 14 existing scripts on Node and Bun,
each under vendored, release and adaptive profiles. This includes the complete
15-case type-enforcement test: fitting text, overflowing text, exact 32/31-pixel
boundary, literal gate, curry/alias rejection and the handled-text escape hatch.
**12/12 actual CLI isolation controls pass:** disabling tc or failing after a
preceding definition cannot make the next file's invalid definition pass.
Every file still receives its own environment, prelude and live ill-typed probe.

The adaptive experiment independently renders the full authenticated kernel and
enables adaptive dynamic compilation. Generation authenticates source commit,
clean compiler/kernel inputs and byte equality of installed release libraries.
No sealing is assumed: the checker needs eval. Production still defaults to
the unchanged vendored runtime; the adapter is explicitly a qualification tool.

## Measurement boundary

Node **22.23.3**, Bun **1.4.3**, macOS **27.0.1 arm64**, Mac17,2 with 10 cores and
32 GiB RAM. Dependencies are from Witness's lockfile: canvas 3.2.3, Textura
1.59.0, Pretext 0.0.8 and astring 1.9.0. The candidate consumer also resolves
astring 1.9.0. Native canvas and the registered font file are hashed separately.

Four serial reversed-order rounds contain **48 processes**, twelve per
engine/workload combination. There is also a retained twelve-process pilot.
Every process validates complete results, and the parent requires equality
across all engines/profiles. Hashes pass before/after the accepted cohort.
The exact hashed source/artifacts were copied to a separate retained snapshot.

Checking measures a batch of **six isolated cases**: the actual canonical
`specs/design/witness-core.shen`, fitting/overflowing boundary terms, literal and
curry rejection, and the handled escape hatch. Each case has independent boot,
measurement cache, real proof prelude, liveness probe and checking phases.
These are qualification-batch timings, not a measurement of every Witness gate
or an entire downstream site's build.

Rendering exercises Astro's real cached runtime with a prop-constrained
component derived from its existing tests. It varies props, checks complete
HTML on every request, rejects invalid props, and invalidates/reloads the
component. Startup/loading and 50 warmups precede **400 persistent renders**.
Shen output is captured to a recognized in-memory stream in every profile.

Load averages during the accepted cohort span **25.51–45.20**. Earlier
qualification encountered load above 70. Defender and unrelated builds were
active. All timings are **shared-host exploratory**; CPU includes engine worker
threads and can exceed wall time. No quiet-host speed qualification is claimed.

## Checking: preparation dominates

Median wall seconds for the six-case batch:

| Phase | Node vendor | Node release | Node adaptive | Bun vendor | Bun release | Bun adaptive |
|---|---:|---:|---:|---:|---:|---:|
| Six environment boots | 0.089 | 1.115 | 1.321 | 0.055 | 1.913 | 5.169 |
| Six proof preludes | 4.890 | 5.062 | 5.052 | 5.898 | 4.459 | 4.326 |
| Six actual checks | 0.079 | 0.046 | 0.078 | 0.114 | 0.047 | 0.065 |
| Complete process | 5.413 | 6.482 | 6.706 | 6.358 | 6.608 | 9.717 |

Rows are independently computed medians and need not sum. Import, measurement
cache and live-probe phases remain in the machine-readable results. In the
ordinary release, prelude loading accounts for roughly **80% Node / 69% Bun** of
measured phase wall time. Candidate checks are small compared with preparation.

Ordinary-to-adaptive paired total measured CPU **increases 23.60% on Node and
28.64% on Bun**, with adaptive losing all four pairs on each engine. This is
consistent with keeping the profile opt-in, even though some individual phases
and steady workloads benefit.

A separate instrumented module-load diagnostic on the ordinary Node release
attributes a 512 ms prelude to approximately: proofs 97 ms, errors 42 ms,
Tailwind 118 ms, trust 11 ms, Alert 57 ms, Card 181 ms, plus top-level work.
Card and Alert each load tokens; the second token load is only about 10 ms
here. Removing that duplicate alone cannot address most of the observed cost.
These single diagnostic samples are not additional speed trials.

Node CPU samples expose reader/parser functions (`shen.<s-exprs>`,
`shen.parse-failure?` in the release, `shen.<st_input>` in the vendor),
`future`/`settle`, Cons checks, JS evaluation and GC. These establish the
reader/dispatch/allocation boundary as worth investigating, but do not yet
separate all datatype expansion from code generation and installation.

## Rendering: steady execution and startup differ

Median wall seconds:

| Phase | Node vendor | Node release | Node adaptive | Bun vendor | Bun release | Bun adaptive |
|---|---:|---:|---:|---:|---:|---:|
| First render including boot/load | 1.449 | 1.241 | 1.194 | 1.663 | 2.872 | 5.421 |
| 400 persistent renders | 0.785 | 0.582 | 0.495 | 0.907 | 0.763 | 0.681 |

On Node, adaptive versus the ordinary release reduces paired persistent CPU
by **7.74% median**, winning 4/4 pairs. On Bun it **increases CPU by 63.74%**,
losing 4/4, despite lower wall time. The ordinary release versus vendor has
mixed Bun CPU results (2/4 wins). None establishes a universal engine/profile
ranking or an end-to-end site-build gain.

The existing Astro path still defines a props getter and invokes `$.exec` twice
per cached render. Preparing late-bound callable entry points once is therefore
a concrete, testable next ablation. This report does not claim that unimplemented
change already produces a speedup.

## Allocation, GC and memory

Separate Node async-hook diagnostics count Promise resources, not allocated
bytes. For six prelude loads the counts are vendor **94.23M**, release
**49.81M**, adaptive **26.58M**. For 400 renders they are **15.86M / 9.80M /
4.03M**. Fewer resources do not imply lower total CPU: checking regresses under
adaptive despite that large reduction.

Median summed Node GC events across measured phases are approximately
**1,120 → 835** for ordinary/adaptive checking and **470 → 299** for rendering.
Per-phase event durations and heap deltas are retained. Bun GC events are
**unavailable**, not zero. Total allocated bytes are not measured.

Median maximum sampled boundary RSS for ordinary/adaptive checking is
**249 → 345 MiB Node**, **355 → 500 MiB Bun**; for rendering it is
**192 → 236 MiB Node**, **259 → 347 MiB Bun**. These are sampled boundaries,
not process peak RSS; heap deltas are not allocation. The adaptive profile has
a material memory/startup tradeoff in this application.

## Next experiments and open gates

1. Split the heaviest real prelude modules into reader, macro/datatype expansion,
   JS generation and installation costs. Test reuse of immutable compilation
   work while installing fresh state in each environment. Preserve read-time
   macro context, tc liveness, definitions, property tables and failed-load
   isolation. Do not design environment serialization before this boundary is
   measured and understood.
2. Compare prepared Astro callables with the current `$.exec` path. Preserve
   late binding, mutex ordering, per-component prop buckets, rejection and HMR
   invalidation; validate complete HTML and first-render costs.
3. Repeat accepted variants on a quiet host. Extend beyond the canonical Card
   and prop fixture before making site-build claims. Actual tree-shaken Witness
   deployment artifacts remain a separate qualification boundary.
4. Browser geometry still requires a live browser and served pages. Bun's CLI
   tests launch Node subprocesses internally; pure Bun CLI launch qualification
   is separate. No production runtime migration or publishing is included here.

## Evidence and reproduction

See [the harness](../benchmarks/performance/README.md) and
[portable aggregate results](SHENSCRIPT-PERFORMANCE-RESULTS.json).
Local retained evidence is under `_build/`:

- `qualification-final/results.json`: all 84 existing script processes.
- `isolation-final-v3/results.json`: all twelve actual CLI controls.
- `paired-20261025/`: 48 samples, stdout/stderr, complete results, identity,
  source diff and PASS; `paired-source-snapshot/` preserves the exact inputs.
- `diagnostics-20261025/`: six Node CPU profiles, six separate Promise diagnostics
  and hotspot summaries; `nested-loads-20261025/`: six instrumented load graphs.
- `host-and-dependencies.json`: engine, host and native/font/dependency identity.

The initial direct replacement failures, partial qualification attempts and
earlier isolation-harness attempts are retained. They are not the accepted
qualification or speed evidence. Raw local profiles contain local source paths;
the portable aggregate contains relative evidence references and hashes.
