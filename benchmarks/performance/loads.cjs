// Diagnostic only: replace load's dispatch cell to observe nested module loads.
// Do not enable this wrapper in a speed cohort.
const path = require('node:path');
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {boot} = require('../../boot.js');
const root=path.resolve(__dirname,'../..');
async function main() {
  const $=await boot({skipLoad:true}), rows=[], stack=[];
  const cell=$.lookup('load'), original=cell.f;
  const wrapped=async (...args) => {
    const row={file:path.relative(root,path.resolve(root,args[0])),depth:stack.length,childrenMs:0};
    const start=performance.now(); stack.push(row);
    try {return await $.settle(original(...args));}
    finally {
      row.wallMs=performance.now()-start; row.exclusiveMs=row.wallMs-row.childrenMs;
      stack.pop(); if(stack.length) stack[stack.length-1].childrenMs+=row.wallMs;
      rows.push(row);
    }
  };
  Object.assign(wrapped,original); wrapped.async=true; cell.f=wrapped;
  await $.load(path.join(root,'.witness/measurements.shen'));
  await $.load(path.join(root,'shen/witness-sbcl.shen'));
  await $.load(path.join(root,'specs/design/witness-core.shen'));
  await assert.rejects(() => $.load(path.join(root,'_build/fixtures/boundary-31.shen')), /type|error/i);
  console.log('WITNESS_LOADS '+JSON.stringify({mode:process.env.WITNESS_RUNTIME,
    engine:process.versions.bun?'bun':'node',rows}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
