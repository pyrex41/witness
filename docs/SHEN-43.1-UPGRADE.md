# Default runtime upgrade to Shen 43.1

Witness now uses the fork's released ShenScript 1.1.0-rc.1, with community
ShenOSKernel 43.1/ec16a9f including PR 117. `package.json` pins the GitHub release
archive URL; `package-lock.json` records its integrity. The authenticated archive
SHA-256 is `a65cce7bf5ca2f17731dd1705154bcbc1f66a4ec1154909f0118647b2a2e7643`.

`lib/shen-runtime.js` bridges Witness's CommonJS constructor to the ESM factory.
It supplies standard streams while recognizing Witness file streams and custom
streams. Each construction initializes a fresh kernel; no mutable proof state is
shared. Ordinary compilation is the default; adaptive compilation is not enabled.

`boot()` suppresses kernel load announcements so CLI HTML and Astro rendering
stay clean. Exceptions still propagate. `boot({verbose:true})` enables those
announcements. The existing per-file checker isolation and live ill-typed probe
remain in place.

The earlier qualification's lambda/helper-name fixes are part of this migration.
The Shen 22.4 vendor directory remains historical benchmark input and is no
longer used by production boot or smoke tests. Benchmark adapters require an
explicit runtime selection; production needs no preload or environment setting.

The [profiling report](SHENSCRIPT-PERFORMANCE.md) describes the pre-migration
experiment. Its timings and raw source snapshots remain historical evidence.
They are not timings of this default-runtime integration.

`bun.lock` is regenerated from the canonical npm lockfile, including its existing
measurement/layout dependency versions. CI installs with `npm ci`; a dedicated
Bun job exercises the same default runtime. `npm test` and `npm run test:bun`
run all fifteen non-browser scripts and reject printed assertion failures even
when a legacy script exits zero.

Validation receipts for this integration are recorded separately under
`_build/upgrade-43.1/`. Browser geometry still requires a live browser/server.

## Validation

- Node 22.23.3: all 15 non-browser scripts pass without a runtime preload.
- Bun 1.4.3: all 15 scripts pass; CLI tests invoke Node internally.
- Full design gates pass, including the rejected freerange negative fixture.
- Four actual multi-file CLI controls pass on Node/Bun: a predecessor disabling
  tc or failing after a definition cannot make the next invalid file pass.
- A canonical temporary consumer outside this checkout passes production-only
  `npm ci --offline --omit=dev --ignore-scripts` using the public URL and locked
  integrity. It imports the copied CommonJS bridge with NODE_PATH cleared,
  resolves ShenScript inside its own node_modules, reports 43.1 and evaluates
  `(+ 20 23)` to 43. This checks the JS runtime dependency installation, not a
  fresh native-canvas build.

No performance claim is attached to this migration. Remote Linux CI and live
browser geometry remain separate gates.
