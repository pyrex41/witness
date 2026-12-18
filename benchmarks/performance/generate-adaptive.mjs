// Generation only; never part of measured application execution.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [source, release, output] = process.argv.slice(2).map(p => path.resolve(p));
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim();
if(commit!=='774f3624d3d27030b3b2759e2c555e77d2a5deaf') throw Error('Unexpected compiler source');
execFileSync('git',['diff','--exit-code','HEAD','--','lib','scripts','kernel'],{cwd:source});
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
for(const name of fs.readdirSync(path.join(release,'lib')).filter(n=>n.endsWith('.js'))) {
  if(hash(path.join(source,'lib',name))!==hash(path.join(release,'lib',name))) throw Error('Release/source mismatch '+name);
}
const get = p => import(pathToFileURL(path.join(source, p)).href);
const [{default: backend}, {default: lower, pruneAdaptiveCalls}, {parseKernel},
  {default: config}, ast] = await Promise.all([
  get('lib/backend.js'), get('lib/aot-adaptive.js'), get('scripts/parser.js'),
  get('scripts/config.js'), get('lib/ast.js')]);
const {Arrow, Block, Call, Const, ExportDefault, Id, Let, Program, Return, generate} = ast;
const stats = {}, $ = backend({aotAdaptive: lower, aotStats: stats});
const body = $.assemble(Block, ...parseKernel().filter(Array.isArray).map($.construct),
  Call(Id('overrides'), [Id('$')]), ...config.initForms.map(n => $.construct([Symbol.for(n)])));
pruneAdaptiveCalls(body.ast, stats);
fs.writeFileSync(output, `import overrides from ${JSON.stringify(pathToFileURL(path.join(release, 'lib/overrides.js')).href)};\n` +
  generate(Program([ExportDefault(Arrow([Id('$')], Block(Let(Id('w$')),
    ...Object.entries(body.subs).map(([n,v]) => Const(Id(n),v)),
    ...body.ast.body, Return(Id('$'))), true))])));
fs.writeFileSync(output + '.analysis.json', JSON.stringify(stats, null, 2) + '\n');
fs.writeFileSync(output + '.identity.json', JSON.stringify({commit,sha256:hash(output)},null,2)+'\n');
console.log('ADAPTIVE_GENERATED', output);
