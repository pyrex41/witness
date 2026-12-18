# Witness application performance

The adapter is test-only. Production now defaults to the pinned 43.1 release
without any adapter. Explicit `vendored` selects the historical 22.4 runtime;
`release` uses the separately installed npm-compatible archive; `adaptive`
uses the same release libraries with an independently compiled adaptive kernel
and adaptive dynamic compilation. Type checking needs eval, so sealing is not
assumed. These are whole-kernel profiles, not tree-shaken deployment claims.

The original profiling receipts predate the default-runtime migration. Their
exact source is retained in `_build/paired-source-snapshot`; current boot and
adapter changes require a new cohort for new timing claims.

Use Node 22.23.3 and Bun 1.4.3 for the recorded experiment. From this checkout:

```sh
npm ci
mkdir -p _build/release-consumer
# Download shen-script-1.1.0-rc.1.tgz from the fork release and verify SHA-256:
# a65cce7bf5ca2f17731dd1705154bcbc1f66a4ec1154909f0118647b2a2e7643
npm install --prefix _build/release-consumer --ignore-scripts ./ARCHIVE.tgz
node benchmarks/performance/fixtures.cjs
# Run generation with cwd set to the exact ShenScript source checkout 774f362:
node /ABS/WITNESS/benchmarks/performance/generate-adaptive.mjs \
  /ABS/ShenScript /ABS/WITNESS/_build/release-consumer/node_modules/shen-script \
  /ABS/WITNESS/_build/adaptive-kernel.mjs
python3 -u benchmarks/performance/qualify.py NEW-QUALIFICATION vendored release adaptive
python3 -u benchmarks/performance/isolation.py NEW-ISOLATION
python3 -u benchmarks/performance/measure.py NEW-COHORT 3
# Compare the actual default against historical vendoring (no production preload):
python3 -u benchmarks/performance/measure.py NEW-DEFAULT-COHORT 4 vendored,production
python3 -u benchmarks/performance/diagnose.py NEW-DIAGNOSTICS
```

Run the commands serially. Output directories must be new. Every child has a
150-second timeout; timing cohorts have a 20-minute budget and retain stdout,
stderr, complete results, source/artifact hashes and source diff. Alternating
variant order retains three-way process samples. All accepted values and full
HTML must match across engines and profiles, in addition to rejection checks.
Every proof case gets its own kernel and prelude, including the ill-typed
liveness probe. Rendering performs 50 warmups and 400 fully validated requests;
first render, invalid props and invalidation/reload are separate phases.

The adapter provides the release's explicit standard streams while retaining
Witness file streams. Timing workers capture Shen output to a recognized
in-memory stream in all profiles; console/test output is retained separately.
Profile diagnostics and Promise hooks are not speed samples. Promise-resource
counts are not total allocation. Heap deltas are not allocated bytes; RSS is a
boundary measurement. Node GC events are recorded by phase; Bun reports them
unavailable. Host load accompanies every stage. Quiet-host replication remains
necessary for release-quality performance claims.

The existing browser geometry test needs a live browser/server and is outside
this Node/Bun qualification. All other existing test scripts run, including the
Node subprocesses launched by CLI tests (via inherited NODE_OPTIONS). Bun CLI
tests still launch Node internally; they do not qualify a pure Bun CLI launch.
Reported console assertions or failure marks fail qualification even when a
legacy test exits zero.

`loads.cjs` adds a diagnostic-only wrapper around the `load` dispatch cell to
record nested module spans. Run it with the same preload/runtime environment as
the worker, outside speed samples. It checks the real canonical contract and
the rejected 31-pixel boundary after loading. See the
[experiment report](../../docs/SHENSCRIPT-PERFORMANCE.md) for accepted evidence.
