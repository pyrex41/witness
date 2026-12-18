# Actual default-runtime refresh, 2026-10-25

Fresh measurements still do **not** establish a Witness checking speedup.
Repeated rendering also has mixed CPU results.

Both remotes were refreshed: Witness main remains `59d3d07`, ShenScript master
remains `774f362`. No newer upstream performance implementation was found.
Witness's local default migration remains on `work/shenscript-performance`.

The comparison is historical ShenScript 0.17.0 / Shen 22.4 versus the actual
installed default, ShenScript 1.1.0-rc.1 / community Shen 43.1 ec16a9f including
PR 117. The production path has no preload adapter; both variants use current
quiet boot. Adaptive execution is disabled. This changes the kernel as well as
the port, so it cannot isolate a compiler regression.

Four reversed pairs per engine/workload produce **32 serial processes**. Every
process validates complete results, which agree across engines and profiles.
Checking runs six isolated proof cases with fresh kernels, real preludes and
live ill-typed probes. Rendering performs 50 warmups and 400 validated requests,
plus invalid-prop/reload checks. This is not a complete downstream site build.

Node 22.23.3 and Bun 1.4.3 run on the same shared 10-core arm64 Mac. Load spans
**14.84–19.64**. Results are exploratory; no synthetic load is introduced.

## Results

Median complete checking-process wall seconds:

| Engine | Historical 22.4 vendor | Current 43.1 default |
|---|---:|---:|
| Node | 4.54 | 6.30 |
| Bun | 5.67 | 7.00 |

Paired total measured checking CPU increases **74.95% Node / 24.05% Bun**, losing
all four pairs on each engine. The six actual proof checks take only **44 ms /
49 ms**, but six kernel boots cost **1.03 s / 2.10 s** and six preludes cost
**5.04 s / 4.69 s**. These are independent medians, so they need not sum to the
complete-process median. Preparation remains the main opportunity.

For 400 persistent renders, independent median wall times are **0.592 → 0.518 s
Node**, **0.822 → 0.879 s Bun**. Paired persistent CPU has small median reductions
of **2.45% / 2.20%**, but only **2/4 CPU wins per engine**, with wide positive and
negative variation. Paired versus independent medians disagree for some metrics
under this variability; neither supports a dependable rendering speedup.

Node checking has approximately **1,227 → 1,120** GC events across measured
phases. Median maximum sampled boundary RSS is **256 → 243 MiB Node / 242 →
361 MiB Bun** for checking and **163 → 189 / 209 → 263 MiB** for rendering.
Bun GC events are unavailable, not zero. RSS is not peak memory and allocated
bytes are not measured.

## Evidence

`_build/default-refresh-20261025/PASS` qualifies this cohort's completed output
validation and unchanged source/artifact hashes. The directory retains all 32
process outputs, full rows, method, source diff, identities and an exact
`source-snapshot/`. [Portable aggregate results](SHENSCRIPT-PERFORMANCE-REFRESH-RESULTS.json)
retain all paired reductions and hashes of the complete rows and identity index.

The upgrade establishes compatibility with 43.1. A useful performance change
still needs implementation and application qualification: reduce repeated
prelude preparation while preserving fresh state, or prepare Astro callables
instead of parsing new `$.exec` expressions per render.
