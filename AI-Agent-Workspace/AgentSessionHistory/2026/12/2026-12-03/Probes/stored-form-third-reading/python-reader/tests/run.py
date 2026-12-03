"""Run reader.py on every case in tests/cases and on the samples; report any wrong verdict."""
import os, sys, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
READER = os.path.join(ROOT, 'reader.py')
CASES = os.path.join(HERE, 'cases')
fails = 0
shown = '-v' in sys.argv


def run(mode, path):
    p = subprocess.run([sys.executable, '-I', READER, mode, path], capture_output=True, timeout=300)
    return p.stdout, p.stderr


def check(name, mode, path, want):
    global fails
    out, err = run(mode, path)
    refused = out.startswith(b'refused:')
    one_line = out.count(b'\n') == 1 and out.endswith(b'\n')
    ok = True
    if err:
        ok = False
    if refused and (not one_line or b'internal error' in out):
        ok = False
    if want == 'refuse' and not refused:
        ok = False
    if want == 'accept' and refused:
        ok = False
    if want == 'textbound' and not (refused and b'not the file' in out):
        ok = False
    if not ok:
        fails += 1
        print('FAIL %-6s %-50s want %-8s got %r %r' % (mode, name, want, out[:200], err[-300:]))
    elif shown:
        print('ok   %-6s %-50s %s' % (mode, name, out[:110].decode('utf-8', 'replace').rstrip()))
    return out


for f in ('made-empty', 'made-every-fact', 'made-seeded-5-30'):
    t = run('read', os.path.join(ROOT, f + '.fpk'))[0]
    if t != open(os.path.join(ROOT, f + '.txt'), 'rb').read():
        fails += 1; print('FAIL read sample', f)
    check(f, 'graph', os.path.join(ROOT, f + '.fpk'), 'accept')
    check(f, 'name', os.path.join(ROOT, f + '.txt'), 'accept')

n = 0
for f in sorted(os.listdir(CASES)):
    path = os.path.join(CASES, f)
    want = 'accept' if f.startswith('ok-') else 'textbound' if f.startswith('textbound-') else 'refuse'
    n += 1
    if f.endswith('.fpk'):
        out = check(f, 'read', path, want)
        check(f, 'graph', path, want)
        if want == 'accept':
            # the text read back must name the same content as the file's end
            tmp = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'rt.txt')
            open(tmp, 'wb').write(out)
            nm = run('name', tmp)[0]
            if nm.startswith(b'refused'):
                fails += 1; print('FAIL round trip', f, nm)
    else:
        check(f, 'name', path, want)
print('%d cases, %d failures' % (n, fails))
sys.exit(1 if fails else 0)
