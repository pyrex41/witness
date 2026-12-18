"""Bounded serial samples. Reversed order; full output equality across modes."""
import hashlib, json, os, pathlib, shutil, statistics, subprocess, sys, time
root = pathlib.Path(__file__).resolve().parents[2]
out = root/'_build'/sys.argv[1]
out.mkdir(exist_ok=False)
rounds = int(sys.argv[2]) if len(sys.argv)>2 else 3
assert 1 <= rounds <= 6
modes_requested = sys.argv[3].split(',') if len(sys.argv)>3 else ['vendored','release','adaptive']
assert len(modes_requested)==len(set(modes_requested)) and modes_requested
assert set(modes_requested) <= {'vendored','release','adaptive','production'}
capture_output = 'production' not in modes_requested
release = root/'_build/release-consumer/node_modules/shen-script'
def hashes():
    files = [root/'package-lock.json', *root.glob('benchmarks/performance/*.*'),
        *root.glob('shen/*.shen'), *root.glob('specs/**/*.shen'),
        *root.glob('astro/*.js'), *root.glob('lib/*.js'), root/'boot.js', root/'.witness/measurements.shen',
        *root.glob('vendor/shen-script/lib/*.js'), *release.glob('lib/*.js'),
        *root.glob('node_modules/shen-script/lib/*.js'),
        root/'_build/adaptive-kernel.mjs', *root.glob('_build/fixtures/*.shen')]
    return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
identity = hashes()
(out/'identity.json').write_text(json.dumps(identity,indent=2)+'\n')
for name in identity:
    dest=out/'source-snapshot'/name
    dest.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(root/name,dest)
(out/'method.json').write_text(json.dumps(dict(modes=modes_requested,rounds=rounds,
    captureOutput=capture_output,productionUsesPreload=False),indent=2)+'\n')
subprocess.run(['git','diff','--binary'],cwd=root,stdout=(out/'source.diff').open('w'),check=True)
rows, references = [], {}
begin = time.monotonic()
for round_index in range(rounds):
    for engine in ['node','bun']:
        for task in ['check','render']:
            modes = list(modes_requested)
            if round_index%2: modes.reverse()
            for mode in modes:
                assert time.monotonic()-begin < 1200, 'Cohort timeout'
                env = dict(os.environ, WITNESS_RUNTIME=mode, WITNESS_CAPTURE_OUTPUT='1' if capture_output else '',
                    WITNESS_RELEASE_ROOT=str(release), WITNESS_ADAPTIVE_KERNEL=str(root/'_build/adaptive-kernel.mjs'))
                env.pop('NODE_OPTIONS',None)
                cmd = [engine]
                if mode!='production': cmd += ['--require','./benchmarks/performance/runtime.cjs']
                cmd += ['benchmarks/performance/worker.cjs',task]
                start=time.monotonic()
                r=subprocess.run(cmd,cwd=root,env=env,capture_output=True,timeout=150)
                stem=f'{round_index}-{engine}-{task}-{mode}'
                (out/(stem+'.stdout')).write_bytes(r.stdout)
                (out/(stem+'.stderr')).write_bytes(r.stderr)
                assert r.returncode==0, (stem,r.stderr.decode()[-2500:])
                lines=[s for s in r.stdout.decode().splitlines() if s.startswith('WITNESS_PERF ')]
                assert len(lines)==1 and len(r.stdout)<8388608
                row=json.loads(lines[0].split(' ',1)[1])
                row.update(round=round_index,processWallMs=(time.monotonic()-start)*1000)
                key=task
                if key not in references: references[key]=row['results']
                assert row['results']==references[key], (stem,'complete result divergence')
                rows.append(row)
                (out/'rows.json').write_text(json.dumps(rows,indent=2)+'\n')
                print(stem,'PASS',int(row['processWallMs']),flush=True)
assert hashes()==identity, 'Source or artifact drift'
summary={}
for engine in ['node','bun']:
 for task in ['check','render']:
  for mode in modes_requested:
   selected=[r for r in rows if r['engine']==engine and r['task']==task and r['mode']==mode]
   names=sorted({s['name'].split(':')[-1] for r in selected for s in r['stages']})
   summary[f'{engine}/{task}/{mode}']={name:{metric:statistics.median(
      sum(s[metric] for s in r['stages'] if s['name'].split(':')[-1]==name) for r in selected)
      for metric in ['wallMs','cpuMs','heapDelta']} for name in names}
   summary[f'{engine}/{task}/{mode}']['processWallMs']=statistics.median(r['processWallMs'] for r in selected)
(out/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
(out/'PASS').write_text('All processes passed; complete results equal; source and artifacts unchanged.\n')
print('COHORT PASS',len(rows))
