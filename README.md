# Witness

> A Shen extension that makes layout overflow a compile-time type error.

---

> **New here?** Watch the [4-minute narrated walkthrough](docs/video/witness-tutorial.mp4)
> or follow [`docs/TUTORIAL.md`](docs/TUTORIAL.md). Both cover every step, with the output
> you should expect.

### Where does it run?

- **Proofs run at build time, in Node.js 20+** (macOS or Linux, locally or in CI).
  Shen 43.1 (including PR 117) runs in-process through pinned ShenScript 1.1.0-rc.1,
  and text is measured on
  `node-canvas`, so you need no Shen install and no browser.
- **What you ship has no proofs in it.** You get static HTML (`witness render`),
  an Astro site (`witness/astro`), or typed React/TSX from the emitter. The
  pure proof core can also be tree-shaken to run on any Shen port.
- **The ruler uses the build machine's fonts.** Generic `sans-serif` is
  Helvetica/Arial on macOS and DejaVu Sans on Linux, so pixel counts differ
  between the two (the verdicts in these examples don't). To measure what
  users see, pin real font files in `.witness/fonts.json`
  ([details](docs/TUTORIAL.md#fonts-the-one-environment-detail-that-changes-numbers)).

See [the Shen 43.1 upgrade notes](docs/SHEN-43.1-UPGRADE.md) for the runtime pin
and Node/Bun validation.

## Quick start

```bash
git clone https://github.com/pyrex41/witness
cd witness && npm install

# Tier 1: static text proofs (fails on overflow)
node cli/check.js dev examples/card.shen
node cli/check.js dev examples/card-overflow.shen

# Render layout to static HTML
node cli/check.js render examples/card.shen --output card.html

# Tier 3 (WIP): diff computed layout against a Figma export (reports drift on the bundled fixture)
node cli/check.js check --figma examples/card-design.json examples/card.shen

# Agent: parse structured overflow errors and auto-widen containers
# (it rewrites the file in place, so work on a copy)
cp examples/card-overflow.shen /tmp/fix-me.shen && node cli/agent.js /tmp/fix-me.shen

# Tier 2: numeric bounds on the layout math downstream of the proofs
./node_modules/.bin/fr examples/ts/grid-layout.ts          # clean — 7/7 analyzed
# the broken file is excluded from tsconfig.json, so analyze it from a neutral dir:
(cd "$(mktemp -d)" && "$OLDPWD/node_modules/.bin/fr" "$OLDPWD/examples/ts/grid-layout-broken.ts")  # one range error, caught
bash docs/freerange-demo.sh                                # the 60-second tour
```

See [`docs/DEMO.md`](docs/DEMO.md) for the extended pitch with screenshots and [`WITNESS_LEAN.md`](WITNESS_LEAN.md) for the spec and roadmap.

---

## What's implemented today

| Capability | Status |
|---|---|
| `assert-fits` load-time proof (Tier 1) | works |
| `proven-text` — literal-only, enforced at read time by `trust.shen` macro | works |
| `prop-spec` — component-boundary bounds (`max-chars`, `min-chars`, `max-width`) enforced before render (Tier 2) | works |
| `handled-text` — visual fail-soft via CSS `ellipsis` / `clip` / `visible` (Tier 3) | works |
| Figma structural diff, library + CLI | **WIP** — works on hand-crafted fixtures; [not yet validated](#figma-status) against real REST API exports |
| SSR renderer → static HTML | works |
| Structured error reports with fix suggestions (`dev` / `check` / `agent`) | works |
| `witness agent` widen-fix loop | works — **note it rewrites your `.shen` files in place**, with no `--dry-run` |
| DOM runtime (`run-app`, TEA) | library exists; browser harness TBD |

---

## The core idea

Layout bugs are discovered at the worst possible time: in the browser, after deployment, by a user whose screen is slightly narrower than yours. A button label wraps. A price overflows its box. A translated string destroys a card.

Witness makes these impossible to ship. If text doesn't fit its container, **the program doesn't compile**.

```shen
(datatype layout-proofs
    if (<= (measure Text Font) MaxW)
    Text : string;  Font : string;  MaxW : number;
  ______________________________________________
    [proven-cell Text Font MaxW] : safe-text;)
```

If `measure` returns 147px and `MaxW` is 96px, you get a type error — not a runtime bug.

The `if` matters more than it looks. Shen **evaluates** an `if` side condition
during type checking, so `(measure Text Font)` really runs the ruler. A premise
written `(fits? Text Font MaxW) : verified;` — or as a bare expression, which is
sugar for the same thing — is an assertion the checker never evaluates and
nothing can discharge, so the rule fires for no input at all. This codebase had
it the second way for most of its life; see `test/tc-enforcement.test.js`, which
pins the behaviour at the exact boundary (text measuring 31.91px: `maxW` 32
compiles, 31 does not).

---

## The mental model

Think of layout proofs the way you think of tests — but mathematically exhaustive instead of example-based, and enforced at compile time instead of run time:

| Tier | When | What | Status |
|------|------|------|--------|
| 1: Always | Load / type-check time | Static text fits static containers | **works** — `if (<= (measure ...) MaxW)` side conditions + `assert-fits` |
| 2: Build | CI / pre-commit | Bounds at the component boundary; numeric ranges in generated TS | **partly** — `prop-spec` works and Gate 4 checks numeric ranges; bounded-*string* worst-case is not wired |
| 3: Comprehensive | Nightly / pre-release | Figma verification, i18n sweep | **WIP** — see the Figma status note below; no i18n sweep exists |
| 4: Runtime | Production (opt-in) | User-generated content, dynamic fonts | **by construction** — `handled-text` truncation; no runtime prover ships |

The per-tier costs previously quoted here (~1ms / ~50ms / ~500ms) were design
targets, not measurements, so they have been removed rather than dressed up.
What is measured: the full five-gate suite runs in ~12s, of which Gate 1's
type-checking pass is ~2s.

Proofs **erase after compilation** — just like TypeScript types after `tsc`. Zero proof machinery ships to production. What survives is plain JS calling Textura for layout and DOM for rendering.

That "erasure" is literal, and you can watch it happen. Once text is measured (at build time, by Pretext), the proof that it fits is pure arithmetic over a cached table — no canvas, no Yoga, no FFI. [ratatoskr](https://github.com/pyrex41/ratatoskr) tree-shakes that pure core (`examples/shake/proof.shen`) from Shen's 683-function kernel down to **102 reachable defuns, eval-free**, and [bifrost](https://github.com/pyrex41/bifrost) verifies the shaken proof runs **byte-identically on every Shen port** (shen-go, shen-lua, ShenScript, shen-swift). Try it: `bash docs/shake-demo.sh` (or `npm run shake:demo`). The live measurement/render path (`textura.measure`, `js.*`) deliberately does *not* shake — that's the host boundary, and it's supposed to be: the ruler runs at build time, the proof is what ships.

---

## The stack

```
Shen kernel          — types, Prolog, defcc, macros
ShenScript           — pinned 1.1.0-rc.1, community Shen 43.1/ec16a9f
Textura              — Pretext + Yoga: full DOM-free layout
  ├─ Pretext         — pure text measurement, 0.09ms/500 texts
  └─ Yoga WASM       — Facebook's flexbox engine (React Native)
freerange            — static numeric range analyzer, checks generated TS arithmetic
──────────────────────────────────────────────────────────────
Witness              — ~1.6k Shen + ~1.4k JS (runtime + CLI) + emitter + gates
```

Everything above the line exists and works. Witness itself is ~1,630 lines of Shen (proofs, trust macro, layout bridge, errors, figma diff, SSR + DOM renderers, tailwind macro, TEA runtime) plus ~1,410 lines of JS runtime + CLI (ShenScript/Textura interop, the measurement oracle, the checker, the agent loop), ~1,280 lines of codegen emitter, and ~1,260 lines of gate tooling.

### Why each piece matters

**Shen** is a Lisp-family language with a sequent-calculus type system. Unlike Hindley-Milner, Shen's `datatype` declarations are theorems — premises above a horizontal line must be proven before a type is granted. Crucially, those premises can call pure functions as side conditions. Layout measurement is pure math. So the type checker can *run the ruler* at compile time.

**Pretext** is Cheng Lou's canvas-based text measurement library. It uses `measureText` + `Intl.Segmenter` for near-perfect fidelity to browser layout — handling `white-space:normal`, `overflow-wrap:break-word`, bidi, CJK, and emoji. It achieves exceptional accuracy across engines at 0.09ms per 500 texts. No reflows, no DOM.

**Textura** combines Pretext with Yoga (Meta's battle-tested flexbox engine from React Native), exposing a single `computeLayout(tree)` call that returns pure `{x, y, w, h}` output. It replaced a previous ~300-line hand-rolled flex solver — deleting the riskiest piece of custom code and replacing it with battle-tested infrastructure.

**freerange** is, like Pretext, Cheng Lou's work: a static numeric-range analyzer for TypeScript. It tracks min/max/integer-ness/NaN/Infinity for every number through named top-level functions, and reads a function's leading `console.assert(...)` calls as the caller's requirements — checking every call site against them. There's a pleasing symmetry in that: Witness already stands on Cheng Lou's measurement stack (Pretext for text, Yoga/Textura for layout), and freerange closes the one gap that stack couldn't reach — the plain arithmetic a code generator writes once a Shen obligation leaves the type checker and becomes TypeScript. See [Gate 4](#gate-4-numeric-range-analysis-freerange) below.

**ShenScript** runs Shen on Node.js / browsers with a tiny footprint and clean foreign-function interop.

---

## How it works

### For static text (Tier 1)

The compiler measures the text at build time and either grants or denies the `verified` type:

```shen
;; This compiles:
;; measure("Submit", Inter 14) = 7px. 7 ≤ 96. ✓
(assert-fits "Submit" (mk-font "Inter" 14) 96)

(define submit-btn
  {safe-text}
  -> (proven-text "Submit" (mk-font "Inter" 14) 96))
```

If the text were "Submit your very long application for review", the `assert-fits` would fail to load with an exact measurement error. `(proven-text ...)` is further gated at read time: its first argument **must** be a literal string. Passing a variable or any other expression is a compile-time error, not a runtime one — the fallback to `handled-text` or `prop-spec` is spelled out in the error message.

### For dynamic text, you have two choices

Dynamic content (props, API responses, user input) never reaches `proven-text`. The compiler forces you to pick between:

```shen
;; Option 1: Declare a bound at the component boundary (Tier 2)
;; The Astro runtime enforces (max-chars N) and (max-width Font W) against
;; props BEFORE render runs, so a malformed prop fails with a message
;; pointing at the offending key — not at a downstream layout overflow.
(prop-spec "title" (max-chars 80))
(prop-spec "title" (max-width (mk-font "Inter" 14) 200))

;; Option 2: Explicit visual fail-soft with handled-text (Tier 3)
;; CSS truncation: text-overflow:ellipsis for ellipsis, overflow:hidden
;; for clip, nothing for visible. The build does not fail on overflow;
;; the rendered text does.
(define dynamic-label
  Text -> [text-node (handled-text Text (mk-font "Inter" 14) 200 ellipsis)])
```

The two tiers compose: `prop-spec` is the editorial safety net (80 chars = "this is a title, not an essay"), `handled-text` is the visual contract for what passes through. Try to feed a dynamic value into `proven-text`, and you get a load-time error before any HTML is emitted.

### Figma specs as executable contracts

Witness can parse a Figma-shaped JSON export and structurally diff it against your actual computed layout — comparing positions and sizes with a configurable tolerance. Not pixel comparison; position/size comparison. The idea: Figma designs become enforceable contracts, not reference images.

<a id="figma-status"></a>
> **Status: WIP.** `shen/figma.shen` consumes a narrow subset of Figma's schema — `name`, `absoluteBoundingBox.{x,y,width,height}`, and `children`, recursively. Everything else Figma emits (`type`, `fills`, `characters`, `constraints`, `layoutMode`, component instances, vector paths) is silently ignored. The library is tested against hand-crafted fixtures (`test/fixtures/simple-card.json`, `examples/card-design.json`) that match that schema. **It has not been validated against an actual REST API export from a live Figma file.** Real-world exports may break on: missing `absoluteBoundingBox` (masks/invisible nodes), duplicate sibling names, deeply nested component instances, or sheer size (the tree walk is unbounded recursion). Treat this as a design sketch that works for the demo, not a production integration.

### AI agent loop

Because the compiler produces structured JSON errors with ranked fix suggestions (widen the container, use ellipsis, reduce font size), AI agents can self-correct against the type checker in a tight loop (~50ms). The agent applies the top-ranked fix and recompiles until the program is clean.

```js
async function agent(files, maxIter = 10) {
  for (let i = 0; i < maxIter; i++) {
    const errors = await env.call('check-all', [files]);
    if (!errors.length) { console.log(`Done in ${i+1} iterations`); return; }
    for (const err of errors) {
      if (err.suggestions?.[0]?.edit) applyEdit(err.suggestions[0].edit);
    }
  }
}
```

---

## The runtime (optional)

**The compile-time proofs don't require a runtime.** `assert-fits`, `proven-text`, `handled-text`, the Figma diff, and the structured error/agent loop all work on plain node trees — you can ship Witness-checked layouts through any renderer (SSR to HTML, your own React components, a canvas painter). The proofs are where the value lives; what you do with the verified tree afterwards is your choice.

If you want reactive apps with the same proof guarantees frame-to-frame, Witness ships an optional **Elm Architecture (TEA)** runtime (`shen/tea.shen`, ~130 lines). Model → Update → View, with commands as data. The view function returns a layout tree; `solve-layout` runs; a renderer callback paints. Every re-render goes through the same `proven-text`/`handled-text` types, so overflow proofs hold across state changes, not just at first paint.

```
[ your node tree ]  ──►  compile-time proofs  ──►  [ verified tree ]
                                                     │
                             ┌───────────────────────┼───────────────────────┐
                             ▼                       ▼                       ▼
                       SSR → HTML          Figma structural diff        TEA runtime
                    (witness render)      (witness check --figma)    (shen/tea.shen)
```

You can use any subset. Counter-style reactive apps pick TEA; static pages pick SSR; design-vs-code diffing picks Figma. The proofs are identical across all three.

The Tailwind-style `tw` macro makes layout declarations readable:

```shen
(define view {model --> node}
  (count N) ->
    (tw [flex flex-col items-center gap-4 p-8]
      [(text-node (handled-text (str N) (mk-font "Inter" 32) 200 visible))
       (tw [flex gap-2]
         [(button "-" decrement)
          (button "+" increment)])]))
```

The `tw` macro is parsed by a `defcc` grammar that maps Tailwind class tokens to Textura props. `w-32` becomes `[width 128]`. `flex-col` becomes `[direction column]`. `truncate` becomes `[overflow ellipsis]`.

---

## CLI

```sh
witness dev <files...>         # tier 1 — assert-fits at load time, no type sigs required
witness build <files...>       # tier 1 with type checking (tc+)
witness check --full <files...># tier 1 with type checking (tc+)
witness check --figma <spec> <file>   # tier 3 — structural diff against Figma export
witness render <file.shen>     # render computed layout to static HTML
witness agent <file.shen>      # parse structured errors, auto-widen containers
```

Today these map to `node cli/check.js <command>` and `node cli/agent.js`.

---

## File structure

```
witness/
├── boot.js                 # ShenScript + Textura interop
├── lib/
│   └── measure-core.js     # the single measurement oracle (Pretext, font policy)
├── shen/
│   ├── witness.shen        # loads everything (browser/runtime path)
│   ├── witness-sbcl.shen   # prelude for the proof/checker path
│   ├── proofs.shen         # layout proof datatypes (fits? side conditions)
│   ├── trust.shen          # read-time literal gate on proven-text
│   ├── layout.shen         # node types + Textura bridge, overflow → CSS
│   ├── props.shen          # prop-spec boundary enforcement
│   ├── responsive.shen     # per-variant proofs
│   ├── tea.shen            # TEA runtime: Model/Update/View
│   ├── ssr.shen / dom.shen # renderers (static HTML / browser DOM)
│   ├── tailwind.shen       # defcc grammar for tw macro
│   ├── errors.shen         # structured JSON error construction
│   └── figma.shen          # structural diff against Figma exports
├── cli/
│   ├── check.js            # dev / build / check / render / measure
│   ├── shen-check.js       # in-process tc+ checker (Gate 1 engine)
│   ├── theorem-run.js      # executes design theorems (Gate 2)
│   ├── measure.js          # writes the measurement cache
│   ├── agent.js            # widen-fix agent loop
│   └── verify.js           # standalone Figma diff
├── codegen/emitters/
│   └── card-emitter.js     # Shen contract → Card.tsx / css / layout.ts
├── bin/witness-design-gates.sh   # the four-gate runner
└── examples/               # card.shen, card-overflow.shen, counter.shen, ts/
```

~1,630 lines of Shen. ~1,410 lines of JS runtime + CLI. ~1,280 lines of emitter. ~1,260 lines of gate tooling.

---

## Design gates (self-hosting)

Witness runs its own proof machinery on its own contracts — four gates that make design drift a build failure, the same way layout overflow is a build failure for users.

> **🚀 Try the protected Card workflow in 60 seconds**
>
> ```bash
> bash docs/card-protected-demo.sh
> ```
>
> Runs Gate 3 (emitter fidelity: the live `(card-contract-shape)` descriptor drives the emitter, output is diffed against what's committed, `fidelityChecks[]` run against the contract, `tsc`, and a semantic Yoga check). The fastest way to see the self-hosting gates on the Card contracts.

The four gates:

- High-level contracts (`verified-card`, slots) are proven by Gate 1: `specs/design/witness-core.shen` constructs the canonical Card, which forces the type checker to evaluate each slot's `if (fits? ...)` side condition against a real Pretext measurement. Shrink a slot's bound below its measured width and Gate 1 goes red.
- Gate 2 executes every property theorem it discovers and requires each to return true.
- The emitter is driven by the live `(card-contract-shape)` descriptor from Shen; if that descriptor cannot be read, the emitter fails rather than falling back.
- Gate 3 (emitter fidelity) auto-discovers `*-emitter.js`, diffs the emitter's output against what is committed, runs declared `fidelityChecks[]` against the live contract, `tsc`, and a semantic check that measures the emitted slots **unclamped** against their proven bounds.
- Adding a new protected component: write a `*-properties.shen` contract and a `*-emitter.js`; `bin/witness-component-loader.js --update` wires the contract into the prelude, Gate 3 discovers the emitter, and Gate 2 picks up its theorems automatically.

> **A note on how these gates got here.** Every one of the claims above was
> false at some point in this project's life, in ways nothing detected: Gate 1
> type-checked two comment-only files, Gate 2 was two `echo` calls, the emitter's
> semantic check passed a 500-character title, the emitter ran on hardcoded
> fallbacks because its Shen descriptor had never loaded, and the ruler measured
> at 10px because a canvas silently rejects CSS font shorthand with a
> line-height. Each gate now has a documented way to make it fail, and the ones
> that could not fail were rebuilt rather than re-described.

Formal design specs live in `specs/design/*.shen`. Obligations are written as `if` **side conditions**, which Shen evaluates during type checking — not as `: verified` assertions, which it does not.

Run the gates with:

```bash
witness gates
npm run gates
./bin/witness-design-gates.sh --gate 2   # single gate; full suite is ~12s
```

**The four gates** (numbered, individually addressable):

1. `tc+` on all design specs (using the real `fits?` / Pretext measurement + ShenScript in-process for `tc+`; `WITNESS_SHEN_ENGINE=native` uses `shen-cl` / `shen-sbcl` instead)
2. Property theorems — discovered by shape in `specs/ui/properties/*.shen` and **executed**; false, erroring, or none-found all fail the gate
3. Emitter fidelity (auto-discovers `codegen/emitters/*-emitter.js`, diffs what the emitter produces against what is committed on disk, runs their `fidelityChecks[]` against the live contract, project-wide `tsc`, and a semantic check that measures each emitted slot unclamped against its proven bound)
4. Numeric range analysis (`fr` / freerange over the emitted TypeScript — checks the arithmetic behind Gate 3's artifacts against `console.assert` pre- AND postconditions projected from the same Shen obligations)

Integrity of the source files is git + review, not a self-hashed manifest — the earlier SHA-256 "TCB audit" gate was self-attested and redundant, and has been removed.

### Gate 4: numeric range analysis (freerange)

Gate 3 proves the *shape* of what the emitter writes — tokens, factories, brands — against the live `(card-contract-shape)`. It has nothing to say about the arithmetic a generated numeric helper performs. That's Gate 4's job, and it's a genuinely different kind of composition:

1. **Shen proves the design over known values.** `card-properties.shen` discharges obligations like "a card's content width is `variant-width - 2 * space-4`, and every variant width is ≥ the minimum" against the baked constants in `(card-contract-shape)`.
2. **The emitter projects those obligations into `console.assert`s** in a self-contained generated module (`codegen/emitters/generated/card/card-layout.ts`), each tagged with the Shen theorem it came from. Leading asserts are *preconditions* (freerange enforces them at call sites); non-leading asserts are *postconditions* freerange must **prove**. The postconditions are what make token drift visible — with preconditions alone the emitter wrote both sides of the check, and setting `space-4` to 200 (every computed width negative) produced zero findings.
3. **freerange statically checks the arithmetic** against those asserts at every call site — catching a caller who could violate a precondition that Shen proved was excluded *for the values it knows about*.

```ts
// before — plain arithmetic, nothing for freerange to check
return (available - SPACE_2 * (n - 1)) / n;          // n = 0 ⇒ silent NaN

// after — Shen's `actionCount >= 1` obligation projected as a precondition
console.assert(n >= 1);                               // from card-contract-shape
return (available - SPACE_2 * (n - 1)) / n;           // freerange now proves n ≠ 0
```

Run it: `./bin/witness-design-gates.sh --gate 4` (aliases: `fr`, `freerange`, `numeric`, `range`). Full write-up — including the negative fixture that keeps the gate honest and the obligation → `console.assert` projection convention for new emitters — lives in [`specs/design/README.md`](specs/design/README.md).

> **Two honest limitations.**
> **(a) No cross-file enforcement upstream.** freerange v0.0.2 does not check contracts across `import`s — the contracted function and every call site must live in the *same file*. That's why the emitter writes self-contained modules with in-file call sites rather than importing shared layout math. **A fork under [`vendor/freerange`](vendor/freerange/WITNESS-FORK.md) closes this** with an opt-in `fr --cross-file` (default behaviour unchanged; 196/196 tests pass). On `examples/ts/cross-file/`, published 0.0.2 reports 0 findings while the fork catches both violations and lifts coverage from 2/4 to 4/4 functions. Gate 4 still runs the *published* binary — the fork is not yet the default.
> **(b) It requires `strictNullChecks`.** freerange v0.0.2 refuses to run without it, so the root `tsconfig.json` runs `strict: true`.

See:
- `specs/design/README.md`
- `bin/witness-design-gates.sh --help`
- `.claude/commands/witness/` (for `/witness:gates`, `/witness:loop`)
- The full design document for the Shen UI Specifications vision

As we build the larger system, the same proof machinery that protects *your* components will protect the implementation of the protector.

---

## What Witness is not building (v1)

- A general-purpose JS runtime emitter (ShenScript is the runtime; the codegen emitter is Card-specific, projecting Shen contracts to typed React)
- Canvas / WebGL / PixiJS renderers (DOM only; Textura's `{x,y,w,h}` output makes this trivial to add later)
- A module system (use Shen's `load`)
- Pixel-perfect screenshot diffing (structural position/size diff only)

---

## Why this matters

Every UI framework treats layout as a runtime concern. You write the layout, run the app, look at the screen, and fix what's broken. With Witness, the type system *is* the screen. The compiler runs the ruler. If it fits, it ships. If it doesn't, it can't.

Shen gives us types, Prolog, and parser combinators — for free.  
Textura gives us Pretext + Yoga as a single `computeLayout` call — for free.  
ShenScript gives us JS interop — for free.

We're not building a language or a layout engine. We're writing ~1,660 lines of Shen (plus the JS that binds it to Pretext, Yoga and freerange) that connect four proven tools in a way nobody has before.
