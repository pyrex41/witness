// Run the complete non-browser suite under the invoking engine. Some legacy
// scripts use console.assert, which reports failure without a nonzero exit.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const tests = ['runtime.test.js', 'smoke.js', ...[
  'cli', 'layout', 'proofs', 'tc-enforcement', 'trust', 'responsive',
  'astro-runtime', 'boot', 'errors', 'figma', 'tailwind', 'tea', 'dom'
].map(name => name + '.test.js')];
const start = Date.now();
const output = process.env.WITNESS_TEST_EVIDENCE;
if (output) fs.mkdirSync(output, { recursive: true });
for (const test of tests) {
  const remaining = 1200000 - (Date.now() - start);
  if (remaining <= 0) throw Error('Suite exceeded 20-minute budget');
  const result = spawnSync(process.execPath, [path.join(__dirname, test)], {
    cwd: root, encoding: 'utf8', timeout: Math.min(150000, remaining), maxBuffer: 8388608,
  });
  if (output) {
    fs.writeFileSync(path.join(output, test + '.stdout'), result.stdout || '');
    fs.writeFileSync(path.join(output, test + '.stderr'), result.stderr || '');
  }
  const failed = result.error || result.status !== 0 ||
    /Assertion failed:/.test(result.stderr || '') || /✗/.test(result.stdout || '');
  console.log(`${failed ? 'FAIL' : 'PASS'} ${test}`);
  if (failed) {
    process.stderr.write((result.stdout || '') + (result.stderr || ''));
    if (result.error) console.error(result.error);
    process.exit(1);
  }
}
console.log(`SUITE PASS: ${tests.length} scripts (${process.versions.bun ? 'Bun ' + process.versions.bun : 'Node ' + process.versions.node})`);
