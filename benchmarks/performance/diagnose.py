"""Node sampling and Promise-resource counts, outside timing cohorts."""
import collections, json, os, pathlib, subprocess, sys
root=pathlib.Path(__file__).resolve().parents[2]
out=root/'_build'/sys.argv[1]
out.mkdir(exist_ok=False)
summary={}
for mode in ['vendored','release','adaptive']:
 for task in ['check','render']:
  env=dict(os.environ,WITNESS_RUNTIME=mode,WITNESS_CAPTURE_OUTPUT='1',
    WITNESS_RELEASE_ROOT=str(root/'_build/release-consumer/node_modules/shen-script'),
    WITNESS_ADAPTIVE_KERNEL=str(root/'_build/adaptive-kernel.mjs'))
  for kind in ['sampling','promises']:
   name=mode+'-'+task+'-'+kind
   cmd=['node','--require','./benchmarks/performance/runtime.cjs']
   if kind=='sampling': cmd+=['--cpu-prof','--cpu-prof-dir='+str(out),'--cpu-prof-name='+name+'.cpuprofile']
   else: env['WITNESS_DIAGNOSTIC']='1'
   r=subprocess.run(cmd+['benchmarks/performance/worker.cjs',task],cwd=root,env=env,capture_output=True,timeout=150)
   env.pop('WITNESS_DIAGNOSTIC',None)
   (out/(name+'.stdout')).write_bytes(r.stdout)
   (out/(name+'.stderr')).write_bytes(r.stderr)
   assert r.returncode==0, (name,r.stderr[-2000:])
   if kind=='sampling':
    profile=json.loads((out/(name+'.cpuprofile')).read_text())
    nodes={n['id']:n for n in profile['nodes']}
    times=collections.Counter()
    for ident,delta in zip(profile.get('samples',[]),profile.get('timeDeltas',[])):
     frame=nodes[ident]['callFrame']
     key=(frame['functionName'],frame['url'].replace(str(root),'$WITNESS'),frame['lineNumber']+1)
     times[key]+=delta
    total=sum(times.values())
    summary[name]=[dict(function=k[0],url=k[1],line=k[2],selfPercent=100*v/total) for k,v in times.most_common(25)]
   print(name,'PASS',flush=True)
(out/'hotspots.json').write_text(json.dumps(summary,indent=2)+'\n')
