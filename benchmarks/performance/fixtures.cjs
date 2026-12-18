// Derived from tc-enforcement.test.js, witness-core.shen and Astro's prop fixture.
const fs = require('node:fs');
const path = require('node:path');
const {sourceCases} = require('./worker.cjs');
const out = path.resolve(__dirname, '../../_build/fixtures');
fs.mkdirSync(out, {recursive:true});
for(const [name, source] of sourceCases) if(source) fs.writeFileSync(path.join(out,name+'.shen'),source+'\n');
fs.writeFileSync(path.join(out,'probe.shen'), '(define shen-check-tc-probe { --> number } -> "not a number")\n');
fs.writeFileSync(path.join(out,'render.shen'), `(prop-spec "title" (max-chars 10))
(prop-spec "tagline" (min-chars 1))
(define render Props -> [frame (mk-props9 200 0 "row" 0 0 "" "" 0 0)
 [[text-node (handled-text (js.get Props "title") "12px monospace" 200 ellipsis)]]])\n`);
