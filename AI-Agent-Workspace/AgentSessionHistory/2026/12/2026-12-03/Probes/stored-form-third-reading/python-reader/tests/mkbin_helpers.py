import os, sys, struct, zlib, hashlib
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import reader as R

def recompress(blob, level=9):
    p = 8; secs = []
    while p < len(blob):
        k, c, r, s = struct.unpack_from('<BIII', blob, p)
        secs.append((k, c, zlib.decompressobj(-15).decompress(blob[p + 45:p + 45 + s]))); p += 45 + s
    out = [R.SIG]
    for k, c, raw in secs:
        co = zlib.compressobj(level, zlib.DEFLATED, -15); st = co.compress(raw) + co.flush()
        out.append(struct.pack('<BIII', k, c, len(raw), len(st)) + hashlib.sha256(raw).digest() + st)
    return b''.join(out)

def write_text_and_bin(name, lines, outdir):
    T = ('\n'.join(lines) + '\n').encode()
    open(os.path.join(outdir, name + '.txt'), 'wb').write(T)
    blob, nm = R.build_file(*R.parse_text(T))
    open(os.path.join(outdir, name + '.fpk'), 'wb').write(recompress(blob))
