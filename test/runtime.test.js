const assert = require('node:assert/strict');
const Shen = require('../lib/shen-runtime');
const { boot } = require('../boot');

async function main() {
  const first = await new Shen();
  assert.match(first.valueOf('*version*'), /43\.1/);
  assert.equal(first.valueOf('*port*'), '1.1.0-rc.1');
  assert.ok(first.isInStream(first.valueOf('*stinput*')));
  assert.ok(first.isOutStream(first.valueOf('*stoutput*')));
  assert.ok(first.isOutStream(first.valueOf('*sterror*')));
  first.assign('*witness-runtime-leak*', 123);

  class Input { read() { return -1; } close() {} }
  class Output {
    constructor() { this.text = ''; }
    write(byte) { this.text += String.fromCharCode(byte); return byte; }
    writeString(text) { this.text += text; return text; }
    close() {}
  }
  const output = new Output();
  const second = await new Shen({ InStream: Input, OutStream: Output, stoutput: output });
  assert.throws(() => second.valueOf('*witness-runtime-leak*'), /not defined/);
  assert.ok(second.isInStream(new Input()));
  assert.ok(second.isOutStream(output));
  assert.ok(second.isInStream(second.valueOf('*stinput*')));
  assert.ok(second.isOutStream(second.valueOf('*sterror*')));
  await second.exec('(pr "custom stream works" (stoutput))');
  assert.equal(output.text, 'custom stream works');

  const $ = await boot({ skipLoad: true });
  assert.match($.valueOf('*version*'), /43\.1/);
  assert.equal(await $.exec('(+ 20 23)'), 43);
  console.log('RUNTIME PASS: Shen 43.1, pinned port, fresh state, standard/custom streams');
}

main().catch(e => { console.error(e); process.exitCode = 1; });
