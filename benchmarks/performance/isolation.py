"""Exercise the actual checker across hostile predecessor files."""
import json, os, pathlib, subprocess, sys
root=pathlib.Path(__file__).resolve().parents[2]
out=root/'_build'/sys.argv[1]
out.mkdir(exist_ok=False)
cases={
 'disabled':('(tc -)\n','(define isolation-bad { --> number } -> "wrong")\n','type'),
 'partial':('(define witness-prior { --> number } -> 1)\n(define isolation-bad { --> number } -> "wrong")\n',
            '(define witness-dependent { --> number } -> (witness-prior))\n','type')}
rows=[]
for name,(first,second,expected) in cases.items():
 for i,source in enumerate([first,second]): (out/f'{name}-{i}.shen').write_text(source)
for engine in ['node','bun']:
 for mode in ['vendored','release','adaptive']:
  for name,(_,_,expected) in cases.items():
   env=dict(os.environ,WITNESS_RUNTIME=mode,
    WITNESS_RELEASE_ROOT=str(root/'_build/release-consumer/node_modules/shen-script'),
    WITNESS_ADAPTIVE_KERNEL=str(root/'_build/adaptive-kernel.mjs'))
   cmd=[engine,'--require','./benchmarks/performance/runtime.cjs','cli/shen-check.js',
        str(out/f'{name}-0.shen'),str(out/f'{name}-1.shen')]
   r=subprocess.run(cmd,cwd=root,env=env,capture_output=True,timeout=150)
   stem=engine+'-'+mode+'-'+name
   (out/(stem+'.stdout')).write_bytes(r.stdout); (out/(stem+'.stderr')).write_bytes(r.stderr)
   assert r.returncode==1 and expected in r.stderr.decode().lower(), (stem,r.stderr[-1500:])
   assert f'{name}-1.shen:' in r.stderr.decode(), stem
   rows.append(dict(engine=engine,mode=mode,case=name,status='PASS'))
   print(stem,'PASS',flush=True)
(out/'results.json').write_text(json.dumps(rows,indent=2)+'\n')
