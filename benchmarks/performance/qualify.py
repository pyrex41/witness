"""Serial existing-product qualification; preserve every attempt's output."""
import json, os, pathlib, subprocess, sys, time
root = pathlib.Path(__file__).resolve().parents[2]
out = root / '_build' / sys.argv[1]
out.mkdir(exist_ok=False)
tests = ['test/smoke.js', *['test/'+n+'.test.js' for n in
    ['cli', 'layout', 'proofs', 'tc-enforcement', 'trust', 'responsive',
     'astro-runtime', 'boot', 'errors', 'figma', 'tailwind', 'tea', 'dom']]]
rows = []
for engine in ['node', 'bun']:
    for mode in sys.argv[2:] or ['vendored', 'release', 'adaptive']:
        for test in tests:
            env = dict(os.environ, WITNESS_RUNTIME=mode,
                WITNESS_RELEASE_ROOT=str(root/'_build/release-consumer/node_modules/shen-script'),
                WITNESS_ADAPTIVE_KERNEL=str(root/'_build/adaptive-kernel.mjs'),
                NODE_OPTIONS='--require='+str(root/'benchmarks/performance/runtime.cjs'))
            start = time.monotonic()
            cmd = [engine, '--require', './benchmarks/performance/runtime.cjs', test]
            try:
                r = subprocess.run(cmd, cwd=root, env=env, capture_output=True, timeout=150)
                status, stdout, stderr = r.returncode, r.stdout, r.stderr
                if status==0 and (b'Assertion failed:' in stderr or b'\xe2\x9c\x97' in stdout):
                    status='REPORTED_FAILURE'
            except subprocess.TimeoutExpired as e:
                status, stdout, stderr = 'TIMEOUT', e.stdout or b'', e.stderr or b''
            name = engine+'-'+mode+'-'+pathlib.Path(test).stem
            (out/(name+'.stdout')).write_bytes(stdout)
            (out/(name+'.stderr')).write_bytes(stderr)
            row = dict(engine=engine, mode=mode, test=test, status=status,
                       wall=time.monotonic()-start)
            rows.append(row)
            (out/'results.json').write_text(json.dumps(rows, indent=2)+'\n')
            print(engine, mode, test, status, round(row['wall'], 2), flush=True)
print('QUALIFICATION', 'PASS' if all(r['status']==0 for r in rows) else 'FAIL')
sys.exit(0 if all(r['status']==0 for r in rows) else 1)
