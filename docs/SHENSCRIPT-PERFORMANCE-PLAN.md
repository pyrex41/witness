# Witness / ShenScript qualification and profiling

Witness baseline: 59d3d077b44c42ba66d79ede50103c362e242523.
Candidate: published ShenScript 1.1.0-rc.1, commit 774f362, archive SHA-256
a65cce7bf5ca2f17731dd1705154bcbc1f66a4ec1154909f0118647b2a2e7643.

1. Retain unchanged vendored runtime and qualify its existing tests on Node/Bun.
2. Install the release archive in a private consumer; qualify with a benchmark-only
   runtime adapter. Record any API adaptations and behavioral differences.
3. Run serial reversed process pairs. Separate imports, fresh kernel creation,
   measurement-cache/prelude loading, live tc probe, and acceptance/rejection.
   Preserve a fresh environment per checked file, including failed loads.
4. Measure cached Astro rendering separately from startup/loading. Validate complete
   HTML, varying props, prop rejection, invalidation and component isolation.
5. Compare ordinary and explicitly adaptive kernel/dynamic compilation, retaining
   all raw samples, identities, host load, heap/RSS and available GC telemetry.
6. Profile in separate diagnostic processes; select changes from application
   evidence. Do not substitute a distilled proof demo for real proof checking.

Shared-host timings are exploratory. Heap deltas are not allocated bytes and
Bun GC event support must be recorded as unavailable when unsupported. No
environment serialization or cross-file state reuse is assumed safe.
