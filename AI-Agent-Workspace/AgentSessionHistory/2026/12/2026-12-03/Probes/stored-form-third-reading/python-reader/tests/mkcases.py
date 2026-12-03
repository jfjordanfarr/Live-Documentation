"""Make files a reader must refuse (and some it must accept) into tests/cases/.
NAME.fpk is binary (for read and graph); NAME.txt is a text form (for name).
The expected verdict is in the name: ok-* must be accepted, bad-* refused."""
import os, sys, struct, zlib, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import reader as R

OUT = os.path.join(HERE, 'cases')
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    os.remove(os.path.join(OUT, f))
ROOT = os.path.dirname(HERE)


def sections_of(path):
    b = open(path, 'rb').read()
    p = 8; out = []
    while p < len(b):
        k, c, r, s = struct.unpack_from('<BIII', b, p)
        raw = zlib.decompressobj(-15).decompress(b[p + 45:p + 45 + s])
        out.append([k, c, raw]); p += 45 + s
    return out


def frame(k, c, raw, stored=None, h=None, rawlen=None):
    if stored is None:
        co = zlib.compressobj(9, zlib.DEFLATED, -15); stored = co.compress(raw) + co.flush()
    if h is None:
        h = hashlib.sha256(raw).digest()
    return struct.pack('<BIII', k, c, len(raw) if rawlen is None else rawlen, len(stored)) + h + stored


def assemble(secs, fix_end=True):
    body = [s for s in secs if s[0] != 6] if fix_end else secs
    out = [R.SIG]; hs = []
    for k, c, raw in body:
        out.append(frame(k, c, raw))
        if k != 6:
            hs.append(hashlib.sha256(raw).digest())
    if fix_end:
        out.append(frame(6, len(hs), hashlib.sha256(b''.join(hs)).digest()))
    return b''.join(out)


def put(name, data):
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data)


EF = sections_of(os.path.join(ROOT, 'made-every-fact.fpk'))
EMPTY = sections_of(os.path.join(ROOT, 'made-empty.fpk'))
EFT = open(os.path.join(ROOT, 'made-every-fact.txt'), 'rb').read()
good = open(os.path.join(ROOT, 'made-every-fact.fpk'), 'rb').read()
HEAD_END = 8 + 45 + 83          # where the head frame of made-every-fact ends


def mut(name, idx, fn, base=EF):
    secs = [list(s) for s in base]
    secs[idx][2] = bytes(fn(bytes(secs[idx][2])))
    put(name + '.fpk', assemble(secs))


def setcount(name, idx, c, base=EF):
    secs = [list(s) for s in base]
    secs[idx][1] = c
    put(name + '.fpk', assemble(secs))


put('ok-reassembled.fpk', assemble([list(s) for s in EF]))
# --- sections 3.1 to 3.5: the frames
put('bad-signature.fpk', b'\x89FPL' + good[4:])
put('bad-signature-crlf-changed.fpk', good[:4] + b'\n' + good[6:])
put('bad-empty-input.fpk', b'')
put('bad-only-signature.fpk', R.SIG)
put('bad-unfinished-cut-header.fpk', good[:8 + 30])
put('bad-unfinished-cut-stored.fpk', good[:-10])
put('bad-unfinished-no-end.fpk', assemble([list(s) for s in EF[:-1]], fix_end=False))
put('bad-byte-after-end.fpk', good + b'\x00')
put('bad-kind-7.fpk', good[:8] + bytes([7]) + good[9:])
put('bad-kind-0.fpk', good[:8] + bytes([0]) + good[9:])
setcount('bad-head-count-1', 0, 1)
setcount('bad-strings-count-off', 1, 54)
setcount('bad-strings-count-0', 1, 0)
setcount('bad-records-count-2', 2, 2)
setcount('bad-records-count-0', 2, 0)
setcount('bad-records-count-257', 2, 257)
setcount('bad-paths-count', 3, 2)
setcount('bad-wires-count', 4, 4)
s = [list(x) for x in EF]; s[0], s[1] = s[1], s[0]
put('bad-order-strings-first.fpk', assemble(s))
s = [list(x) for x in EF]; s[3], s[4] = s[4], s[3]
put('bad-order-wires-before-paths.fpk', assemble(s))
s = [list(x) for x in EF]; s.insert(3, list(EF[1]))
put('bad-order-strings-before-paths.fpk', assemble(s))
s = [list(x) for x in EF]; s.insert(1, list(EF[0]))
put('bad-order-two-heads.fpk', assemble(s))
s = [list(x) for x in EF]; del s[3]
put('bad-order-no-paths.fpk', assemble(s))
s = [list(x) for x in EF]; s.insert(2, [2, 1, b'\x01y'])
put('bad-order-two-strings-frames.fpk', assemble(s))
s = [list(x) for x in EF]
put('bad-end-count.fpk', assemble(s[:-1], fix_end=False) + frame(6, 4, EF[-1][2]))
put('bad-end-wrong-name.fpk', assemble(s[:-1], fix_end=False) + frame(6, 5, b'\x00' * 32))
put('bad-end-raw-33.fpk', assemble(s[:-1], fix_end=False) + frame(6, 5, EF[-1][2] + b'\x00'))
put('bad-end-header-hash-wrong.fpk', assemble(s[:-1], fix_end=False) + frame(6, 5, EF[-1][2], h=b'\x11' * 32))
put('bad-limit-max-section.fpk', R.SIG + frame(1, 0, EF[0][2], rawlen=67108865))
put('bad-limit-ratio.fpk', R.SIG + frame(1, 0, EF[0][2], rawlen=1032 * 83 + 1025))
put('bad-limit-inflation.fpk', R.SIG + struct.pack('<BIII', 1, 0, 2000000, 3000) + b'\0' * 32 + b'\0' * 3000)
put('bad-stored-past-end.fpk', R.SIG + struct.pack('<BIII', 1, 0, 85, 10 ** 6) + b'\0' * 32 + b'\0' * 100)
co = zlib.compressobj(9, zlib.DEFLATED, -15); st = co.compress(EF[0][2]) + co.flush()
rest = good[HEAD_END:]
put('bad-deflate-garbage.fpk', R.SIG + frame(1, 0, EF[0][2], stored=b'\xff' * 83) + rest)
put('bad-deflate-trailing-byte.fpk', R.SIG + frame(1, 0, EF[0][2], stored=st + b'\x00') + rest)
put('bad-deflate-cut.fpk', R.SIG + frame(1, 0, EF[0][2], stored=st[:-3]) + rest)
put('bad-deflate-zlib-wrapped.fpk', R.SIG + frame(1, 0, EF[0][2], stored=zlib.compress(EF[0][2])) + rest)
put('bad-raw-length-too-long.fpk', R.SIG + frame(1, 0, EF[0][2], stored=st, rawlen=86) + rest)
put('bad-raw-length-too-short.fpk', R.SIG + frame(1, 0, EF[0][2], stored=st, rawlen=84) + rest)
put('bad-hash.fpk', R.SIG + frame(1, 0, EF[0][2], h=b'\x22' * 32) + rest)
# a deflate bomb: 60 MiB of zeros in a tiny frame, which the inflation bound refuses
co = zlib.compressobj(9, zlib.DEFLATED, -15); bomb = co.compress(b'\0' * (60 << 20)) + co.flush()
put('bad-limit-inflation-bomb.fpk', R.SIG + frame(1, 0, b'', stored=bomb, h=b'\0' * 32, rawlen=60 << 20) + rest)
# --- the head (section 4.1)
mut('bad-head-version-2', 0, lambda b: bytes([2]) + b[1:])
mut('bad-head-trailing-byte', 0, lambda b: b + b'\x00')
mut('bad-head-empty', 0, lambda b: b'')
mut('bad-head-utf8-overlong', 0, lambda b: b.replace(b'\na test 1.0', b'\na test 1\xc0\xae'))
mut('bad-head-utf8-surrogate', 0, lambda b: b.replace(b'\na test 1.0', b'\na test\xed\xa0\x80.'))
mut('bad-head-utf8-cut-sequence', 0, lambda b: b.replace(b'\na test 1.0', b'\na test 1\xe2\x82'))
mut('bad-head-utf8-above-10ffff', 0, lambda b: b.replace(b'\na test 1.0', b'\na tes\xf4\x90\x80\x80'))
mut('bad-head-utf8-lone-continuation', 0, lambda b: b.replace(b'\na test 1.0', b'\na test 1.\x80'))
mut('ok-head-bom-kept', 0, lambda b: b.replace(b'\na test 1.0', b'\n\xef\xbb\xbftest 1.'))
mut('bad-head-leftout-count', 0, lambda b: b.replace(b'\x01\x19excl', b'\x09\x19excl'))
mut('bad-head-root-dotdot', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05../md'))
mut('bad-head-root-absolute', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05/mdmd'))
mut('bad-head-root-backslash', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05.m\\md'))
mut('bad-head-root-drive', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05c:mdm'))
mut('bad-head-root-file', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05FiLe:'))
mut('bad-head-root-trailing-slash', 0, lambda b: b.replace(b'\x05.mdmd', b'\x05.mdm/'))
mut('bad-head-base-bidi', 0, lambda b: b.replace(b'\x07layer-4', b'\x07lay\xe2\x80\xaer'))
mut('bad-head-base-nul', 0, lambda b: b.replace(b'\x07layer-4', b'\x07layer\x00-'))
mut('bad-head-ext-colon', 0, lambda b: b.replace(b'\x08.mdmd.md', b'\x08.mdmd:md'))
mut('bad-head-ext-slash', 0, lambda b: b.replace(b'\x08.mdmd.md', b'\x08.mdmd/md'))
mut('bad-head-ext-backslash', 0, lambda b: b.replace(b'\x08.mdmd.md', b'\x08.mdmd\\md'))
mut('bad-head-ext-bidi', 0, lambda b: b.replace(b'\x08.mdmd.md', b'\x08.m\xe2\x81\xa6.md'))
mut('bad-head-all-empty', 0, lambda b: b.replace(b'\x05.mdmd\x07layer-4\x08.mdmd.md', b'\x00\x00\x00'), base=EMPTY)
mut('ok-head-ext-empty', 0, lambda b: b.replace(b'\x08.mdmd.md', b'\x00'), base=EMPTY)
mut('bad-head-varint-not-shortest', 0, lambda b: b.replace(b'\x02\x15AI', b'\x82\x00\x15AI'))
mut('bad-head-varint-sixth-byte', 0, lambda b: b.replace(b'\x02\x15AI', b'\x82\x80\x80\x80\x80\x00\x15AI'))
mut('bad-head-varint-above-u32', 0, lambda b: b.replace(b'\x02\x15AI', b'\xff\xff\xff\xff\x1f\x15AI'))
mut('ok-head-varint-u32-max', 0, lambda b: b.replace(b'\x02\x15AI', b'\xff\xff\xff\xff\x0f\x15AI'))
mut('bad-head-string-runs-past', 0, lambda b: b[:-3])
mut('bad-head-varint-runs-past', 0, lambda b: b[:-23] + b'\x82')
# --- strings (section 4.2)
mut('bad-strings-duplicate', 1, lambda b: b.replace(b'\x05build', b'\x04main'))
mut('bad-strings-trailing-byte', 1, lambda b: b + b'\x00')
mut('bad-strings-bad-utf8', 1, lambda b: b.replace(b'\x05build', b'\x05bu\xffld'))
s = [list(x) for x in EF]; s[1][2] = bytes(s[1][2]) + b'\x05never'; s[1][1] += 1
put('bad-strings-never-met.fpk', assemble(s))
# --- records (section 4.3)
mut('bad-records-trailing-byte', 2, lambda b: b + b'\x00')
mut('bad-records-filemark-bit4', 2, lambda b: b'\x00\x04\x17' + b[3:])
mut('bad-records-sid-ahead', 2, lambda b: b'\x00\x04\x07\x02' + b[4:])
mut('bad-records-sid-unknown', 2, lambda b: b'\x37' + b[1:])
mut('bad-records-layer-not-shortest', 2, lambda b: b'\x00\x84\x00\x07' + b[3:])
mut('bad-records-reason-6', 2, lambda b: b[:5] + b'\x06' + b[6:])
mut('bad-records-entry-link-without-name', 2, lambda b: b[:6] + b'\x02' + b[7:])
mut('bad-records-entry-mark-bit4', 2, lambda b: b[:6] + b'\x13' + b[7:])
mut('bad-records-count-too-big', 2, lambda b: b[:4] + b'\xff\x7f' + b[5:])


def at(pattern, off, new):
    def f(b):
        i = b.index(pattern)
        return b[:i + off] + new + b[i + off + 1:]
    return f
mut('bad-records-role-5', 2, at(b'\x0b\x03\x02\x00\x01', 3, b'\x05'))
mut('bad-records-typemark-bit1', 2, at(b'\x0c\x11\r', 1, b'\x13'))
mut('bad-records-typemark-bit2', 2, at(b'\x0c\x11\r', 1, b'\x15'))
# --- paths (section 4.4) and wires (section 4.5)
mut('bad-paths-not-records-path', 3, lambda b: b.replace(b'\x04\x04c.ts', b'\x04\x04c.tt'))
mut('bad-paths-first-shared', 3, lambda b: b'\x01' + b[1:])
mut('bad-paths-not-longest-shared', 3, lambda b: b.replace(b'\x04\x04b.ts', b'\x03\x05/b.ts'))
mut('bad-paths-shared-too-long', 3, lambda b: b.replace(b'\x04\x04b.ts', b'\x09\x04b.ts'))
mut('bad-paths-trailing-byte', 3, lambda b: b + b'\x00')
mut('bad-paths-out-of-order', 3, lambda b: b.replace(b'\x04\x04b.ts\x04\x04c.ts', b'\x04\x04c.ts\x04\x04b.ts'))
mut('bad-wires-wrong', 4, lambda b: b'\x01\x02\x01\x00\x00')
mut('bad-wires-missing', 4, lambda b: b'\x00\x01\x00\x00')
mut('bad-wires-extra', 4, lambda b: b'\x02\x01\x00\x01\x00\x00')
mut('bad-wires-self', 4, lambda b: b'\x01\x00\x01\x00\x00')
mut('bad-wires-out-of-range', 4, lambda b: b'\x01\x05\x01\x00\x00')
mut('bad-wires-trailing-byte', 4, lambda b: b + b'\x00')
mut('bad-wires-count-past-end', 4, lambda b: b'\x01\x01\x01\x00\x09')


# --- facts, through texts: name must refuse the text, and read must refuse its
# binary, laid out without any check
def text_case(name, old, new):
    t = EFT.replace(old, new, 1)
    assert t != EFT, name
    put(name + '.txt', t)
    try:
        blob, _ = R.build_file(*R.parse_text(t))
        put(name + '.fpk', blob)
    except R.Refuse:
        pass

DEP = b'"link":"b.ts.mdmd.md","qualifiers"'
text_case('bad-link-empty', DEP, b'"link":"","qualifiers"')
text_case('bad-link-absolute', DEP, b'"link":"/b.ts.mdmd.md","qualifiers"')
text_case('bad-link-backslash', DEP, b'"link":"\\\\b.ts.mdmd.md","qualifiers"')
text_case('bad-link-https', DEP, b'"link":"https://x.example/b","qualifiers"')
text_case('bad-link-scheme-plus', DEP, b'"link":"a+b.c-d:x","qualifiers"')
text_case('bad-link-javascript', b'"link":"#main"', b'"link":"javascript:alert(1)"')
text_case('bad-link-drive', b'"link":"../package.json.mdmd.md"', b'"link":"C:package.json.mdmd.md"')
text_case('bad-link-bidi', b'"link":"../../README.md"', '"link":"../../READ‮ME.md"'.encode())
text_case('bad-link-alm', b'"link":"../../README.md"', '"link":"../../READ؜ME.md"'.encode())
text_case('bad-link-nul', b'"link":"../../README.md"', b'"link":"../../READ\\u0000ME.md"')
text_case('bad-link-source-scheme', b'"path":"../../src/a.ts"', b'"path":"file:../../src/a.ts"')
text_case('bad-link-from-empty', b'"from":{"label":"src/a.ts","link":"a.ts.mdmd.md"}', b'"from":{"label":"src/a.ts","link":""}')
text_case('bad-link-doc-absolute', b'"element":"exception","link":"gone.ts.mdmd.md"', b'"element":"exception","link":"/gone.ts.mdmd.md"')
text_case('bad-link-type-scheme', b'"link":"b.ts.mdmd.md","array":true', b'"link":"data:x","array":true')
text_case('bad-link-symbol-scheme', b'"symbol":{"name":"main","link":"#main"}', b'"symbol":{"name":"main","link":"mailto:x"}')
text_case('ok-link-percent-scheme', DEP, b'"link":"https%3A//x","qualifiers"')
for nm, new in (('dotdot', b'"src/../a.ts"'), ('dot-segment', b'"src/./a.ts"'), ('empty-segment', b'"src//a.ts"'), ('dotdot-only', b'".."'), ('dot-only', b'"."'),
                ('trailing-slash', b'"src/c.ts/"'), ('backslash', b'"src\\\\c.ts"'), ('absolute', b'"/src/a.ts"'),
                ('drive', b'"x:src/c.ts"'), ('file-scheme', b'"FILE:src/a.ts"'), ('file-scheme-lower', b'"file:a"'), ('bidi', '"src/c⁦.ts"'.encode()),
                ('nul', b'"src/c\\u0000.ts"'), ('empty', b'""'), ('leading-slash-deep', b'"/"'), ('order', b'"src/a.tr"'), ('repeated', b'"src/b.ts"')):
    t = EFT.replace(b'["src/a.ts"', b'[' + new) if nm not in ('order', 'repeated', 'trailing-slash', 'drive', 'bidi', 'nul', 'backslash') else EFT.replace(b'["src/c.ts"', b'[' + new)
    put('bad-path-%s.txt' % nm, t)
    blob, _ = R.build_file(*R.parse_text(t))
    put('bad-path-%s.fpk' % nm, blob)
text_case('bad-ext-colon', b'".mdmd.md"]', b'".mdmd:md"]')
text_case('bad-location-all-empty', b'[null,"location",".mdmd","layer-4",".mdmd.md"]', b'[null,"location","","",""]')
t = EFT.replace(b'["src/c.ts"', b'["src/c:x.ts"')
put('ok-path-colon-later.txt', t)


# --- texts not in the one form (sections 8 and 8.1)
def tcase(name, old, new, base=None):
    b = EFT if base is None else base
    t = b.replace(old, new, 1)
    assert t != b, name
    put(name + '.txt', t)
    return t
tcase('bad-text-space', b'[null,"scanner","a test 1.0"]', b'[null, "scanner","a test 1.0"]')
tcase('bad-text-member-twice', b'{"reason":"tooling"}', b'{"reason":"tooling","reason":"tooling"}')
tcase('bad-text-unknown-member', b'{"reason":"tooling"}', b'{"reason":"tooling","target":"x"}')
tcase('bad-text-swapped-members', b'{"label":"README.md","link":"../../README.md"}', b'{"link":"../../README.md","label":"README.md"}')
tcase('bad-text-number-float', b'"file",4,"implementation"', b'"file",4.0,"implementation"')
tcase('bad-text-number-exp', b'"file",4,"implementation"', b'"file",4e0,"implementation"')
tcase('bad-text-number-leading-zero', b'"file",4,"implementation"', b'"file",04,"implementation"')
tcase('bad-text-number-negative', b'"file",4,"implementation"', b'"file",-4,"implementation"')
tcase('bad-text-number-minus-zero', b'"line":3', b'"line":-0')
tcase('bad-text-number-too-big', b'"file",4,"implementation"', b'"file",4294967296,"implementation"')
tcase('ok-text-number-u32-max', b'"file",4,"implementation"', b'"file",4294967295,"implementation"')
tcase('bad-text-number-string', b'"file",4,"implementation"', b'"file","4","implementation"')
tcase('bad-text-number-true', b'"file",4,"implementation"', b'"file",true,"implementation"')
tcase('bad-text-nan', b'"file",4,"implementation"', b'"file",NaN,"implementation"')
tcase('bad-text-infinity', b'"line":3', b'"line":Infinity')
tcase('bad-text-letter-escaped', b'"a test 1.0"', b'"a test \\u0031.0"')
tcase('bad-text-slash-escaped', b'"src/a.ts","file"', b'"src\\/a.ts","file"')
tcase('bad-text-uppercase-hex', b'"a test 1.0"', b'"a test\\u001F1.0"')
tcase('bad-text-lone-surrogate', b'"a test 1.0"', b'"a test \\ud800"')
tcase('bad-text-surrogate-pair-escape', 'ünïcödé 😀'.encode(), b'\\u00fcn\\u00efc\\u00f6d\\u00e9 \\ud83d\\ude00')
tcase('bad-text-tab-as-u0009', b'tab\\tand', b'tab\\u0009and')
tcase('bad-text-u2028-escaped', b'"a test 1.0"', b'"a test\\u2028"')
tcase('bad-text-false-mark', b'"array":true', b'"array":true,"promise":false')
tcase('bad-text-array-false', b'"array":true', b'"array":false')
tcase('bad-text-null-for-absent-slug', b'{"name":"Thing (interface)","kind"', b'{"name":"Thing (interface)","slug":null,"kind"')
tcase('bad-text-missing-flags', b',"flags":[],"references":[{"role":"Extends"', b',"references":[{"role":"Extends"')
tcase('bad-text-reason-word', b'"reason":"tooling"', b'"reason":"Tooling"')
tcase('bad-text-role-word', b'"role":"Extends"', b'"role":"extends"')
tcase('bad-text-parameters-as-types', b'{"role":"Parameters","parameters":[{"name":"items","types":[{"name":"Item","link":"b.ts.mdmd.md","array":true},{"name":"string"}]}]}', b'{"role":"Parameters","types":[]}')
tcase('bad-text-returns-with-parameters', b'{"role":"Returns","types":[{"name":"Widget","link":"b.ts.mdmd.md#widget","promise":true}]}', b'{"role":"Returns","parameters":[]}')
tcase('bad-text-entry-link-without-name', b'"symbol":{"name":"main","link":"#main"}', b'"symbol":{"link":"#main"}')
tcase('bad-text-end-count', b'[null,"end",3]', b'[null,"end",2]')
tcase('bad-text-line-after-end', b'[null,"end",3]\n', b'[null,"end",3]\n[null,"end",3]\n')
tcase('bad-text-no-end', b'[null,"end",3]\n', b'')
tcase('bad-text-no-final-lf', b'[null,"end",3]\n', b'[null,"end",3]')
tcase('bad-text-crlf', b'[null,"end",3]\n', b'[null,"end",3]\r\n')
tcase('bad-text-bom', b'[null,"format"', b'\xef\xbb\xbf[null,"format"')
tcase('bad-text-format-version', b'"fact-pack",1]', b'"fact-pack",2]')
tcase('bad-text-format-name', b'"fact-pack",1]', b'"fact-pak",1]')
tcase('bad-text-head-not-null', b'[null,"scanner"', b'["","scanner"')
tcase('bad-text-end-not-null', b'[null,"end",3]', b'["src/c.ts","end",3]')
t = EFT.replace(b'["src/a.ts","entry",{"reason":"tooling"}]\n', b'').replace(
    b'["src/a.ts","dependency",{"label":"src/b.ts"', b'["src/a.ts","entry",{"reason":"tooling"}]\n["src/a.ts","dependency",{"label":"src/b.ts"')
put('bad-text-entry-after-symbol.txt', t)
tcase('bad-text-authored-missing', b'["src/c.ts","authored",""]\n', b'')
tcase('bad-text-authored-twice', b'["src/c.ts","authored",""]\n', b'["src/c.ts","authored",""]\n["src/c.ts","authored",""]\n')
tcase('bad-text-file-twice', b'["src/c.ts","authored",""]\n', b'["src/c.ts","authored",""]\n["src/c.ts","file",4,null,null]\n')
tcase('bad-text-cited-twice', b'["src/c.ts","cited-by",[]]\n', b'["src/c.ts","cited-by",[]]\n["src/c.ts","cited-by",[]]\n')
tcase('bad-text-reexports-before-cited', b'["src/c.ts","cited-by",[]]\n["src/c.ts","re-exports",[]]\n', b'["src/c.ts","re-exports",[]]\n["src/c.ts","cited-by",[]]\n')
tcase('bad-text-unknown-kind', b'["src/c.ts","cited-by",[]]\n', b'["src/c.ts","cited-by",[]]\n["src/c.ts","target","x"]\n')
tcase('bad-text-line-of-other-path', b'["src/c.ts","cited-by",[]]\n', b'["src/b.ts","cited-by",[]]\n')
tcase('bad-text-left-out-after-file', b'["src/c.ts","cited-by",[]]\n', b'["src/c.ts","cited-by",[]]\n[null,"left-out","x",1,"y"]\n')
tcase('bad-text-bad-utf8', b'Says hello.', b'Says h\xc3\x28llo.')
tcase('bad-text-raw-control-char', b'Says hello.', b'Says\x01hello.')
tcase('bad-text-deep-nesting', b'"flags":["default"]', b'"flags":' + b'[' * 100000 + b']' * 100000)
tcase('bad-text-empty-line', b'[null,"end",3]\n', b'\n[null,"end",3]\n')
tcase('bad-text-trailing-space', b'[null,"end",3]\n', b'[null,"end",3] \n')
tcase('bad-text-file-line-short', b'["src/c.ts","file",4,null,null]', b'["src/c.ts","file",4,null]')
put('bad-text-empty.txt', b'')
put('bad-text-only-format.txt', b'[null,"format","fact-pack",1]\n')
put('ok-text-ext-empty.txt', b'[null,"format","fact-pack",1]\n[null,"location","docs","",""]\n[null,"scanner","s"]\n'
    b'["a","file",0,null,null]\n["a","authored",""]\n["a","dependency",{"label":"b","link":"b","qualifiers":[]}]\n'
    b'["b","file",0,null,null]\n["b","authored",""]\n[null,"end",2]\n')
put('ok-text-controls.txt', EFT.replace(b'"a test 1.0"', '"\\u0000\\u001f\\b\\f\\r\\n\\t\\"\\\\/\x7f\u0085  ﻿😀"'.encode()))

# --- many files: more than one records frame
lines = [b'[null,"format","fact-pack",1]', b'[null,"location",".mdmd","layer-4",".mdmd.md"]', b'[null,"scanner","many"]']
N = 600
for i in range(N):
    p = ('d/f%04d.ts' % i).encode()
    lines.append(b'["' + p + b'","file",1,null,null]')
    lines.append(b'["' + p + b'","authored","a%d"]' % (i % 7))
    lines.append(b'["' + p + b'","dependency",{"label":"x","link":"f%04d.ts.mdmd.md","qualifiers":[]}]' % ((i * 7) % N))
lines.append(b'[null,"end",%d]' % N)
MANY = b'\n'.join(lines) + b'\n'
put('ok-text-many.txt', MANY)
blob, _ = R.build_file(*R.parse_text(MANY))
put('ok-many.fpk', blob)
MS = sections_of(os.path.join(OUT, 'ok-many.fpk'))
si = [i for i, x in enumerate(MS) if x[0] == 2]
ri = [i for i, x in enumerate(MS) if x[0] == 3]
s = [list(x) for x in MS]; s[ri[0]][1] = 255
put('bad-records-short-not-last.fpk', assemble(s))
s = [list(x) for x in MS]
s[si[0]][2] = s[si[0]][2] + b''.join(s[i][2] for i in si[1:])
s[si[0]][1] = sum(s[i][1] for i in si)
for i in reversed(si[1:]):
    del s[i]
put('bad-strings-set-down-early.fpk', assemble(s))
s = [list(x) for x in MS]
s[si[2]][2] = s[si[1]][2] + s[si[2]][2]
s[si[2]][1] += s[si[1]][1]
del s[si[1]]
put('bad-strings-set-down-late.fpk', assemble(s))
s = [list(x) for x in MS]; del s[si[1]]
put('bad-records-new-string-without-strings-frame.fpk', assemble(s))
# a paths section whose shared beginnings outgrow the strings frames (section 4.4)
s = [list(x) for x in EF]
s[3][2] = b'\x00\x90\x03' + b'a' * 400 + b'\x90\x03\x01b' + b'\x91\x03\x01c'
put('bad-paths-outgrow-strings.fpk', assemble(s))
# the text bound (section 3.5): a small valid file whose text is long.
# Its text and graph are refused, but it is a valid file.
big = b'L' * 30000
lines = [b'[null,"format","fact-pack",1]', b'[null,"location",".mdmd","layer-4",".mdmd.md"]',
         b'[null,"scanner","bound"]', b'["a","file",0,null,null]', b'["a","authored",""]']
lines += [b'["a","dependency",{"label":"' + big + b'","qualifiers":[]}]'] * 3000
lines.append(b'[null,"end",1]')
T = b'\n'.join(lines) + b'\n'
put('ok-text-long.txt', T)
blob, _ = R.build_file(*R.parse_text(T))
import io
def sections_of_bytes(b):
    p = 8; out = []
    while p < len(b):
        k, c, r, n = struct.unpack_from('<BIII', b, p)
        out.append([k, c, zlib.decompressobj(-15).decompress(b[p + 45:p + 45 + n])]); p += 45 + n
    return out
put('textbound-long-text.fpk', assemble(sections_of_bytes(blob)))

hs = []
out = [R.SIG]
for k, c, raw in EF[:-1]:
    h = hashlib.sha256(raw).digest() if k != 2 else b'\x33' * 32
    out.append(frame(k, c, raw, h=h)); hs.append(h)
nm = hashlib.sha256(b''.join(hs)).digest()
out.append(frame(6, len(hs), nm))
put('bad-section-hash.fpk', b''.join(out))
# the end's stored bytes differ from the name, while its header hash is the name's hash
good_frames = [frame(k, c, raw) for k, c, raw in EF[:-1]]
nm = hashlib.sha256(b''.join(hashlib.sha256(raw).digest() for k, c, raw in EF[:-1])).digest()
put('bad-end-stored-not-name.fpk', R.SIG + b''.join(good_frames) + frame(6, 5, b'\x00' * 32, h=hashlib.sha256(nm).digest()))
print('made', len(os.listdir(OUT)), 'cases')
