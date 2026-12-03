"""Mutate sections of valid files (re-hashing them, so the mutants reach the deep checks)
and mutate texts; any exception other than a refusal is a bug.  fuzz.py [iterations] [seed]"""
import os, sys, random, struct, zlib, hashlib, time, traceback
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
import reader as R
sys.path.insert(0, HERE)

N = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
rnd = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 1)


def sections_of(b):
    p = 8; out = []
    while p < len(b):
        k, c, r, s = struct.unpack_from('<BIII', b, p)
        out.append([k, c, zlib.decompressobj(-15).decompress(b[p + 45:p + 45 + s])]); p += 45 + s
    return out


def assemble(secs):
    out = [R.SIG]; hs = []
    for k, c, raw in secs:
        if k == 6:
            raw = hashlib.sha256(b''.join(hs)).digest()
        co = zlib.compressobj(1, zlib.DEFLATED, -15); st = co.compress(raw) + co.flush()
        h = hashlib.sha256(raw).digest()
        out.append(struct.pack('<BIII', k, c, len(raw), len(st)) + h + st)
        if k != 6:
            hs.append(h)
    return b''.join(out)


def mutate_bytes(b):
    b = bytearray(b)
    for _ in range(rnd.choice((1, 1, 1, 2, 3))):
        op = rnd.random()
        if not b:
            b += bytes([rnd.randrange(256)]); continue
        i = rnd.randrange(len(b))
        if op < 0.4:
            b[i] = rnd.randrange(256)
        elif op < 0.55:
            b[i] ^= 1 << rnd.randrange(8)
        elif op < 0.7:
            del b[i]
        elif op < 0.85:
            b.insert(i, rnd.choice((0, 1, 0x7f, 0x80, 0xff, rnd.randrange(256))))
        else:
            b[i] = (b[i] + rnd.choice((1, -1))) % 256
    return bytes(b)


bins = [open(os.path.join(ROOT, f), 'rb').read() for f in ('made-empty.fpk', 'made-every-fact.fpk', 'made-seeded-5-30.fpk')]
bins.append(open(os.path.join(HERE, 'cases', 'ok-many.fpk'), 'rb').read())
texts = [open(os.path.join(ROOT, f), 'rb').read() for f in ('made-empty.txt', 'made-every-fact.txt', 'made-seeded-5-30.txt')]
SECS = [sections_of(b) for b in bins]
stats = {}
bugs = 0
t0 = time.time()
slowest = 0
for it in range(N):
    kind = rnd.random()
    if kind < 0.6:
        secs = [list(s) for s in rnd.choice(SECS)]
        j = rnd.randrange(len(secs) - 1)
        secs[j][2] = mutate_bytes(secs[j][2])
        if rnd.random() < 0.1:
            secs[j][1] = max(0, secs[j][1] + rnd.choice((-1, 1)))
        data, mode = assemble(secs), rnd.choice(('read', 'graph'))
    elif kind < 0.75:
        data, mode = mutate_bytes(rnd.choice(bins)), rnd.choice(('read', 'graph'))
    else:
        data, mode = mutate_bytes(rnd.choice(texts)), 'name'
    t1 = time.time()
    try:
        out = R.run(mode, data)
        verdict = 'accepted'
        if mode == 'read':
            nm = R.name_of_text(out)
            if nm != R.load(data).name.hex():
                raise AssertionError('round trip names differ')
        elif mode == 'name':
            blob, _ = R.build_file(*R.parse_text(data))
            if R.run('read', blob) != data:
                raise AssertionError('text round trip differs')
    except R.Refuse as e:
        verdict = 'refused'
        key = str(e).split(':')[0][:60]
        stats[key] = stats.get(key, 0) + 1
    except Exception:
        bugs += 1
        verdict = 'BUG'
        if bugs <= 5:
            traceback.print_exc()
            open(os.path.join(os.environ.get('TMPDIR', '/tmp'), 'bug%d.%s' % (bugs, 'txt' if mode == 'name' else 'fpk')), 'wb').write(data)
    slowest = max(slowest, time.time() - t1)
    stats[verdict] = stats.get(verdict, 0) + 1
for k, v in sorted(stats.items(), key=lambda x: -x[1])[:45]:
    print('%6d  %s' % (v, k))
print('iterations', N, 'bugs', bugs, 'seconds', round(time.time() - t0, 1), 'slowest', round(slowest, 3))
