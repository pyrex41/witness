const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { performance, PerformanceObserver } = require('node:perf_hooks');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../..');
const task = process.argv[2];
const stages = [], results = [], gc = [];
const gcAvailable = !process.versions.bun && PerformanceObserver.supportedEntryTypes.includes('gc');
const observer = gcAvailable ? new PerformanceObserver(list => gc.push(...list.getEntries())) : null;
if (observer) observer.observe({ entryTypes: ['gc'] });
let promises = 0, hook;
if (process.env.WITNESS_DIAGNOSTIC && !process.versions.bun) {
  hook = require('node:async_hooks').createHook({init(_id,type) { if(type==='PROMISE') promises++; }});
  hook.enable();
}
async function phase(name, fn) {
  const start = performance.now(), cpu = process.cpuUsage(), mem = process.memoryUsage(), p = promises;
  const result = await fn();
  const end = performance.now(), used = process.cpuUsage(cpu), after = process.memoryUsage();
  stages.push({name, start, end, wallMs:end-start, cpuMs:(used.user+used.system)/1000,
    heapDelta:after.heapUsed-mem.heapUsed, heapUsed:after.heapUsed, rss:after.rss,
    promises:hook ? promises-p : null, load:os.loadavg()});
  return result;
}
const sourceCases = [
  ['canonical', null, true],
  ['boundary-32', '(define tc-case { --> safe-text } -> (proven-text "Save" "14px sans-serif" 32))', true],
  ['boundary-31', '(define tc-case { --> safe-text } -> (proven-text "Save" "14px sans-serif" 31))', false, /type|error/i],
  ['literal-gate', '(define tc-case { string --> safe-text } X -> (proven-text X "14px sans-serif" 100))', false, /literal string/],
  ['curry-gate', '(define tc-case { --> safe-text } -> ((proven-text "Save") "14px sans-serif" 32))', false, /type|error/i],
  ['handled', '(define tc-case { --> safe-text } -> ((handled-text "long text" "18px sans-serif") 5 ellipsis))', true]
];
async function checking(boot) {
  for (const [name, source, accepted, errorPattern] of sourceCases) {
    const $ = await phase(name+':boot', () => boot({skipLoad:true}));
    await phase(name+':measurements', () => $.load(path.join(root,'.witness/measurements.shen')));
    await phase(name+':prelude', () => $.load(path.join(root,'shen/witness-sbcl.shen')));
    await phase(name+':live-probe', async () => {
      await assert.rejects(() => $.load(path.join(root,'_build/fixtures/probe.shen')), /type|error/i);
    });
    let error = null;
    const file = name==='canonical' ? path.join(root,'specs/design/witness-core.shen') : path.join(root,'_build/fixtures',name+'.shen');
    await phase(name+':check', async () => {
      try { await $.load(file); } catch(e) { error = String(e.message || e); }
      assert.equal(error===null, accepted, name+': '+error);
      if(errorPattern) assert.match(error, errorPattern);
    });
    if (accepted) {
      const entry = name==='canonical' ? 'canonical-verified-card' : 'tc-case';
      results.push({name,accepted,value:$.toArrayTree(await $.caller(entry)())});
    } else results.push({name,accepted});
  }
}
async function rendering() {
  const {renderComponent, invalidate} = await phase('runtime-import', () => import(pathToFileURL(path.join(root,'astro/runtime.js')).href));
  const file = path.join(root,'_build/fixtures/render.shen');
  const inputs = [{title:'short',tagline:'ok'}, {title:'again',tagline:'yes'}];
  const expected = [];
  await phase('first-render', async () => expected.push(await renderComponent(file,inputs[0])));
  expected.push(await phase('second-props', () => renderComponent(file,inputs[1])));
  expected.forEach((html,i) => assert.ok(html.includes('>'+inputs[i].title+'</span>')));
  await phase('warmup', async () => {for(let i=0;i<50;i++) assert.equal(await renderComponent(file,inputs[i%2]),expected[i%2]);});
  await phase('persistent', async () => {for(let i=0;i<400;i++) assert.equal(await renderComponent(file,inputs[i%2]),expected[i%2]);});
  await phase('invalid-props', () => assert.rejects(() => renderComponent(file,{title:'a title far beyond the bound',tagline:'ok'}), /prop-spec violations/));
  invalidate(file);
  await phase('reload', async () => assert.equal(await renderComponent(file,inputs[0]),expected[0]));
  results.push({html:expected, renders:400});
}
async function main() {
  const boot = (await phase('boot-import', async () => require('../../boot.js'))).boot;
  if(task==='check') await checking(boot);
  else if(task==='render') await rendering();
  else throw Error('Unknown workload');
  await new Promise(resolve => setTimeout(resolve,20));
  if(hook) hook.disable();
  if(observer) observer.disconnect();
  for(const s of stages) {
    const events=gc.filter(g => g.startTime>=s.start && g.startTime<s.end);
    s.gcCount=gcAvailable?events.length:null;
    s.gcMs=gcAvailable?events.reduce((n,g)=>n+g.duration,0):null;
  }
  console.log('WITNESS_PERF '+JSON.stringify({task,mode:process.env.WITNESS_RUNTIME || 'production',
    engine:process.versions.bun?'bun':'node',version:process.versions.bun||process.versions.node,
    gcAvailable, diagnostic:!!hook, stages, results}, (_k,v) => typeof v==='symbol' ? {symbol:Symbol.keyFor(v)} : v));
}
if(require.main===module) main().catch(e => {console.error(e); process.exitCode=1;});
module.exports={sourceCases};
