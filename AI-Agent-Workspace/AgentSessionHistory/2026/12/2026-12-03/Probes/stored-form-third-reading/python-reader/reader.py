#!/usr/bin/env python3
"""reader.py - a reader of the stored form of a scan's facts (fact pack, .fpk).

Modes:
  read  <file>   print the text form (section 8) of a binary file, or "refused: ..."
  name  <file>   print the content's name (section 3.4) of the file a text form describes
  graph <file>   print the graph (section 5) of a binary file as JSON

Standard library only.  Written from specification.md alone; see questions.md.
"""
import sys
import struct
import zlib
import hashlib
import json
import re
from array import array

SIG = bytes.fromhex('89 46 50 4B 0D 0A 1A 0A')
MAX_SECTION = 67108864          # 64 MiB, section 3.5
MIB = 1048576
U32 = 0xFFFFFFFF
HEADER = 45
K_HEAD, K_STRINGS, K_RECORDS, K_PATHS, K_WIRES, K_END = 1, 2, 3, 4, 5, 6
KIND_NAMES = {1: 'head', 2: 'strings', 3: 'records', 4: 'paths', 5: 'wires', 6: 'end'}

REASONS = ('program', 'command', 'module', 'opening', 'tooling', 'declared')
ROLES = ('Returns', 'Extends', 'Implements', 'Constraints', 'Parameters')
EDGE_KINDS = ('returns', 'extends', 'implements', 'constraint', 'parameter')
INF = float('inf')
LINK_CACHE_CAP = 1 << 20


class Refuse(Exception):
    """The input is refused; the message is the reason."""


class TextBound(Exception):
    """The printed output would pass the text export's bound (section 3.5)."""


# ---------------------------------------------------------------------------
# Section 2.4: paths, links, folders, the extension

_BAD_CHARS = re.compile('[\u0000؜‎‏‪-‮⁦-⁩]')
_URI_OR_DRIVE = re.compile(r'[A-Za-z][A-Za-z0-9+.\-]*:')
_ASCII_LOWER = {c: c + 32 for c in range(65, 91)}


def _is_ascii_letter(ch):
    return ('A' <= ch <= 'Z') or ('a' <= ch <= 'z')


def path_problem(p):
    """None if p is a path by section 2.4, else what is wrong with it."""
    if p == '':
        return 'is empty'
    if p[0] == '/':
        return 'begins with /'
    if '\\' in p:
        return 'holds a backslash'
    if len(p) >= 2 and _is_ascii_letter(p[0]) and p[1] == ':':
        return 'begins with a drive'
    if p[:5].translate(_ASCII_LOWER) == 'file:':
        return 'begins with file:'
    if _BAD_CHARS.search(p):
        return 'holds U+0000 or a Unicode bidirectional control'
    for seg in p.split('/'):
        if seg == '' or seg == '.' or seg == '..':
            return 'has an empty, . or .. segment'
    return None


def link_problem(t):
    """None if t is a link by section 2.4, else what is wrong with it."""
    if t == '':
        return 'is empty'
    if _BAD_CHARS.search(t):
        return 'holds U+0000 or a Unicode bidirectional control'
    if t[0] == '/' or t[0] == '\\':
        return 'begins with / or \\'
    if _URI_OR_DRIVE.match(t):
        return 'begins with a URI scheme or a drive'
    return None


def folder_problem(f):
    if f == '':
        return None
    return path_problem(f)


def extension_problem(x):
    if '/' in x or '\\' in x or ':' in x:
        return 'holds /, \\ or :'
    if _BAD_CHARS.search(x):
        return 'holds U+0000 or a Unicode bidirectional control'
    return None


def check_location(root, base, ext):
    p = folder_problem(root)
    if p:
        raise Refuse('the location\'s root is not a folder: it ' + p + ' (section 2.4)')
    p = folder_problem(base)
    if p:
        raise Refuse('the location\'s baseLayer is not a folder: it ' + p + ' (section 2.4)')
    p = extension_problem(ext)
    if p:
        raise Refuse('the location\'s extension ' + p + ' (section 4.1)')
    if root == '' and base == '' and ext == '':
        raise Refuse('the location is empty: root, baseLayer and extension are all empty (section 4.1)')


def docs_prefix(root, base):
    """Section 4.1 / 4.3.1 step 7: the non-empty folders joined, followed by '/', or ''."""
    parts = [x for x in (root, base) if x != '']
    return '/'.join(parts) + '/' if parts else ''


# ---------------------------------------------------------------------------
# Section 4.3.1: the link rule

_HEX = frozenset(b'0123456789abcdefABCDEF')
_LETTERS_SLASHES = re.compile(r'[A-Za-z]+://')


def percent_decode(s):
    if '%' not in s:
        return s
    b = s.encode('utf-8')
    out = bytearray()
    i = 0
    n = len(b)
    while i < n:
        c = b[i]
        if c == 0x25:
            if i + 2 >= n or b[i + 1] not in _HEX or b[i + 2] not in _HEX:
                return s
            out.append(int(b[i + 1:i + 3], 16))
            i += 3
        else:
            out.append(c)
            i += 1
    try:
        return out.decode('utf-8')
    except UnicodeDecodeError:
        return s


def normalize(p):
    lead = p.startswith('/')
    out = []
    for seg in p.split('/'):
        if seg == '' or seg == '.':
            continue
        if seg == '..':
            if out and out[-1] != '..':
                out.pop()
            else:
                out.append('..')
        else:
            out.append(seg)
    s = '/'.join(out)
    return '/' + s if lead else s


class Linker:
    """Derives what a link names (section 4.3.1), cached by a document's folder and the link."""

    def __init__(self, prefix, ext, pindex, get):
        self.prefix = prefix
        self.ext = ext
        self.ext_lower = ext.lower()
        self.pindex = pindex      # path string -> file number
        self.get = get            # ref -> link text
        self.parsed = {}
        self.cache = {}

    def parse(self, ref):
        r = self.parsed.get(ref)
        if r is None:
            t = self.get(ref)
            i = t.find('#')
            frag = None
            if i >= 0:
                j = t.find('#', i + 1)
                f = t[i + 1:] if j < 0 else t[i + 1:j]
                frag = f if f != '' else None
                p = t[:i]
            else:
                p = t
            q = p.find('?')
            if q >= 0:
                p = p[:q]
            p = percent_decode(p)
            if _LETTERS_SLASHES.match(p):
                p = None
            r = (frag, p)
            self.parsed[ref] = r
        return r

    def named(self, resolved):
        if resolved.startswith('../') or resolved.startswith('/'):
            return None
        if not resolved.startswith(self.prefix):
            return None
        rest = resolved[len(self.prefix):]
        if not rest.lower().endswith(self.ext_lower):
            return None
        name = rest[:len(rest) - len(self.ext)]
        return name if name != '' else None

    def resolve(self, d, dfolder, ref):
        """(file number or -1, anchor or None) for the link `ref` held by the file whose
        document path is d (folder dfolder)."""
        frag, p = self.parse(ref)
        if p is None:
            return (-1, None)
        key = (dfolder if p != '' else d, ref)
        r = self.cache.get(key)
        if r is None:
            if len(self.cache) >= LINK_CACHE_CAP:
                self.cache.clear()
            resolved = d if p == '' else normalize(dfolder + '/' + p)
            nm = self.named(resolved)
            j = self.pindex.get(nm, -1) if nm is not None else -1
            r = (j, frag if j >= 0 else None)
            self.cache[key] = r
        return r


def doc_paths(prefix, ext, path, folders):
    """A file's document path (section 4.1) and its folder (interned through `folders`)."""
    d = prefix + path + ext
    k = d.rfind('/')
    f = d[:k] if k >= 0 else '.'
    f = folders.setdefault(f, f)
    return d, f


# ---------------------------------------------------------------------------
# JSON strings and the output buffer (section 8.1)

_ESC_RE = re.compile(rb'[\x00-\x1f"\\]')
_ESC = {0x22: b'\\"', 0x5c: b'\\\\', 0x08: b'\\b', 0x09: b'\\t', 0x0a: b'\\n',
        0x0c: b'\\f', 0x0d: b'\\r'}


def _esc(m):
    c = m.group()[0]
    e = _ESC.get(c)
    return e if e is not None else b'\\u%04x' % c


def jbytes(bs):
    """Well-formed UTF-8 bytes written as a JSON string by section 8.1."""
    if _ESC_RE.search(bs) is None:
        return b'"' + bs + b'"'
    return b'"' + _ESC_RE.sub(_esc, bs) + b'"'


class Out:
    """Collects output bytes, counting them against a bound as they are written."""

    def __init__(self, bound, table=None):
        self.buf = bytearray()
        self.bound = bound
        self.table = table

    def lit(self, b):
        if len(self.buf) + len(b) > self.bound:
            raise TextBound()
        self.buf += b

    def b(self, bs):
        if len(self.buf) + len(bs) + 2 > self.bound:
            raise TextBound()
        self.lit(jbytes(bs))

    def s(self, sid):
        t = self.table
        if len(self.buf) + (t.starts[sid + 1] - t.starts[sid]) + 2 > self.bound:
            raise TextBound()
        self.lit(jbytes(t.raw(sid)))

    def slist(self, sids):
        self.lit(b'[')
        first = True
        for x in sids:
            if not first:
                self.lit(b',')
            first = False
            self.s(x)
        self.lit(b']')

    def num(self, n):
        self.lit(str(n).encode('ascii'))

    def value(self):
        return bytes(self.buf)


# ---------------------------------------------------------------------------
# The string table (section 4.2)

class Table:
    def __init__(self):
        self.blob = bytearray()
        self.starts = array('Q', [0])
        self.slots = array('q', [-1]) * 1024
        self.count = 0
        self.met = 0
        self.link_ok = bytearray()

    def raw(self, i):
        return bytes(self.blob[self.starts[i]:self.starts[i + 1]])

    def get(self, i):
        return self.blob[self.starts[i]:self.starts[i + 1]].decode('utf-8')

    def eq(self, i, b):
        a = self.starts[i]
        return self.starts[i + 1] - a == len(b) and self.blob[a:a + len(b)] == b

    def _grow(self):
        size = len(self.slots) * 2
        slots = array('q', [-1]) * size
        mask = size - 1
        for k in range(self.count):
            j = hash(self.raw(k)) & mask
            while slots[j] >= 0:
                j = (j + 1) & mask
            slots[j] = k
        self.slots = slots

    def add(self, bs):
        if (self.count + 1) * 2 > len(self.slots):
            self._grow()
        slots = self.slots
        mask = len(slots) - 1
        j = hash(bs) & mask
        while True:
            k = slots[j]
            if k < 0:
                break
            if self.starts[k + 1] - self.starts[k] == len(bs) and self.raw(k) == bs:
                raise Refuse('a string appears twice in the string table (section 4.2)')
            j = (j + 1) & mask
        slots[j] = self.count
        self.blob += bs
        self.starts.append(len(self.blob))
        self.link_ok.append(0)
        self.count += 1


# ---------------------------------------------------------------------------
# Byte cursor (sections 2.1, 2.2)

class Cur:
    __slots__ = ('b', 'p', 'e', 't')

    def __init__(self, b, p, e, t=None):
        self.b = b
        self.p = p
        self.e = e
        self.t = t

    def v(self):
        b = self.b
        p = self.p
        if p >= self.e:
            raise Refuse('a number runs past the end of its section (section 2.1)')
        x = b[p]
        p += 1
        if x < 0x80:
            self.p = p
            return x
        r = x & 0x7f
        sh = 7
        while True:
            if p >= self.e:
                raise Refuse('a number runs past the end of its section (section 2.1)')
            x = b[p]
            p += 1
            r |= (x & 0x7f) << sh
            if x < 0x80:
                if x == 0:
                    raise Refuse('a varint is not written in its shortest form (section 2.1)')
                if r > U32:
                    raise Refuse('a varint is above 2^32 - 1 (section 2.1)')
                self.p = p
                return r
            sh += 7
            if sh >= 35:
                raise Refuse('a varint has a sixth byte (section 2.1)')

    def n(self, least=1):
        c = self.v()
        if c * least > self.e - self.p:
            raise Refuse('a count is larger than the bytes left in its section (section 2.1)')
        return c

    def text(self):
        ln = self.v()
        if ln > self.e - self.p:
            raise Refuse('a string\'s length runs past the end of its section (section 2.2)')
        bs = self.b[self.p:self.p + ln]
        self.p += ln
        try:
            return bs.decode('utf-8')
        except UnicodeDecodeError:
            raise Refuse('a string is not well-formed UTF-8 (section 2.2)')

    def mark(self, allowed):
        m = self.v()
        if m & ~allowed:
            raise Refuse('a mark sets a bit the layout does not define (section 2.1)')
        return m

    def sid(self):
        x = self.v()
        t = self.t
        if x < t.met:
            return x
        if x == t.met and x < t.count:
            t.met = x + 1
            return x
        raise Refuse('a string number is neither one already met nor the next one (section 4.2)')

    def sids(self):
        a = array('L')
        for _ in range(self.n()):
            a.append(self.sid())
        return a


# ---------------------------------------------------------------------------
# The record grammar (section 4.3), decoded by one set of functions for every use,
# which hand what they decode to a visitor.  (A count is checked against the
# fewest bytes its item can take: section 2.1 says this refuses only what would
# run out of bytes anyway.)

class Null:
    def entry(self, r, nm, lk, cmd, dl, dk): pass
    def sym_begin(self, nm, slug, kind, flags, src): pass
    def refs_begin(self): pass
    def ref_begin(self, role): pass
    def param_begin(self, nm): pass
    def type(self, nm, lk, tm, role, pname, slug): pass
    def param_end(self): pass
    def ref_end(self): pass
    def refs_end(self): pass
    def sections_begin(self): pass
    def section(self, title, lines): pass
    def sections_end(self): pass
    def docs_begin(self): pass
    def doc(self, nm, el, lk, slug): pass
    def docs_end(self): pass
    def sym_end(self): pass
    def dep(self, label, lk, syms, quals): pass
    def cited_begin(self): pass
    def cited(self, label, lk): pass
    def cited_end(self): pass
    def rex_begin(self): pass
    def rex(self, nm, slug, frm, flags): pass
    def rex_end(self): pass


NULL = Null()


def dec_entry(c, V):
    r = c.v()
    if r > 5:
        raise Refuse('an entry\'s reason is out of range (section 4.3)')
    m = c.mark(0xF)
    if (m & 2) and not (m & 1):
        raise Refuse('an entry has a symbol link without a symbol name (section 4.3)')
    nm = c.sid() if m & 1 else None
    lk = c.sid() if m & 2 else None
    cmd = c.sid() if m & 4 else None
    if m & 8:
        dl = c.sid()
        dk = c.sid()
    else:
        dl = dk = None
    V.entry(r, nm, lk, cmd, dl, dk)


def dec_types(c, V, role, pname, slug):
    for _ in range(c.n(2)):
        nm = c.sid()
        tm = c.mark(0x19)
        lk = c.sid() if tm & 1 else None
        V.type(nm, lk, tm, role, pname, slug)


def dec_symbol(c, V):
    nm = c.sid()
    m = c.mark(3)
    slug = c.sid() if m & 1 else None
    kind = c.sid()
    flags = c.sids()
    if m & 2:
        sp = c.sid()
        src = (sp, c.v())
    else:
        src = None
    V.sym_begin(nm, slug, kind, flags, src)
    V.refs_begin()
    for _ in range(c.n(2)):
        role = c.v()
        if role > 4:
            raise Refuse('a reference\'s role is out of range (section 4.3)')
        V.ref_begin(role)
        if role == 4:
            for _ in range(c.n(2)):
                pn = c.sid()
                V.param_begin(pn)
                dec_types(c, V, role, pn, slug)
                V.param_end()
        else:
            dec_types(c, V, role, None, slug)
        V.ref_end()
    V.refs_end()
    V.sections_begin()
    for _ in range(c.n(2)):
        title = c.sid()
        V.section(title, c.sids())
    V.sections_end()
    V.docs_begin()
    for _ in range(c.n(2)):
        dn = c.sid()
        dm = c.mark(0x9)
        el = c.sid() if dm & 8 else None
        lk = c.sid() if dm & 1 else None
        V.doc(dn, el, lk, slug)
    V.docs_end()
    V.sym_end()


def dec_dep(c, V):
    label = c.sid()
    m = c.mark(0x9)
    lk = c.sid() if m & 1 else None
    syms = c.sids() if m & 8 else None
    quals = c.sids()
    V.dep(label, lk, syms, quals)


def dec_front(c, V):
    """path, layer, mark, archetype; the entries (to V); generatedAt, authored.
    Returns (path, layer, mark, archetype, entries' position, generatedAt, authored)."""
    path = c.sid()
    layer = c.v()
    m = c.mark(0xF)
    arch = c.sid() if m & 1 else None
    epos = c.p
    for _ in range(c.n(2)):
        dec_entry(c, V)
    gen = c.sid() if m & 2 else None
    auth = c.sid()
    return path, layer, m, arch, epos, gen, auth


def dec_symbols(c, V):
    for _ in range(c.n(7)):
        dec_symbol(c, V)


def dec_rest(c, V, m):
    dec_symbols(c, V)
    for _ in range(c.n(3)):
        dec_dep(c, V)
    if m & 4:
        V.cited_begin()
        for _ in range(c.n(2)):
            label = c.sid()
            V.cited(label, c.sid())
        V.cited_end()
    if m & 8:
        V.rex_begin()
        for _ in range(c.n(3)):
            nm = c.sid()
            rm = c.mark(3)
            slug = c.sid() if rm & 1 else None
            if rm & 2:
                fl = c.sid()
                frm = (fl, c.sid())
            else:
                frm = None
            V.rex(nm, slug, frm, c.sids())
        V.rex_end()


# ---------------------------------------------------------------------------
# Reading a binary file (sections 3, 4, 6)

class Frame:
    __slots__ = ('kind', 'count', 'raw', 'off', 'stored', 'hash')

    def __init__(self, kind, count, raw, off, stored, h):
        self.kind, self.count, self.raw, self.off, self.stored, self.hash = kind, count, raw, off, stored, h


def inflate(data, f):
    what = KIND_NAMES[f.kind]
    d = zlib.decompressobj(-15)
    try:
        out = d.decompress(data[f.off:f.off + f.stored], f.raw + 1)
    except zlib.error:
        raise Refuse('the %s section is not a raw deflate stream the inflater accepts (section 3.2)' % what)
    if len(out) > f.raw:
        raise Refuse('the %s section inflates past its rawLength (section 3.5)' % what)
    if not d.eof:
        raise Refuse('the %s section\'s deflate stream does not end (section 3.2)' % what)
    if d.unused_data:
        raise Refuse('the %s section has bytes after its deflate stream (section 3.2)' % what)
    if len(out) != f.raw:
        raise Refuse('the %s section inflates to fewer bytes than its rawLength (section 3.2)' % what)
    if hashlib.sha256(out).digest() != f.hash:
        raise Refuse('the %s section does not match its hash (section 3.2)' % what)
    return out


_NEXT = {0: (K_HEAD,), 1: (K_STRINGS, K_RECORDS, K_PATHS), 2: (K_RECORDS,), 3: (K_WIRES,), 4: (K_END,)}
_STATE_AFTER = {K_HEAD: 1, K_STRINGS: 2, K_RECORDS: 1, K_PATHS: 3, K_WIRES: 4, K_END: 5}


class Scan:
    pass


def hop_headers(data, inflation_bound):
    """Steps 1 to 3 of section 6: the signature; the headers, each checked for its kind
    and the limits of section 3.5 before reading on, up to the end frame; then the order."""
    L = len(data)
    if L < 8 or data[:8] != SIG:
        raise Refuse('the signature is not 89 46 50 4B 0D 0A 1A 0A (section 3.1)')
    bound = 64 * L + MIB
    frames = []
    pos = 8
    total = 0
    while True:
        left = L - pos
        if left == 0:
            raise Refuse('unfinished file: it stops before an end frame (section 3.3)')
        if left < HEADER:
            raise Refuse('unfinished file: a frame header is cut short (section 3.5)')
        kind = data[pos]
        count, raw, stored = struct.unpack_from('<III', data, pos + 1)
        h = data[pos + 13:pos + 45]
        if kind < 1 or kind > 6:
            raise Refuse('a frame has kind %d, which is not 1 to 6 (section 3.2)' % kind)
        if raw > MAX_SECTION:
            raise Refuse('limit MAX_SECTION: a section\'s rawLength is above 67,108,864 bytes (section 3.5)')
        if raw > 1032 * stored + 1024:
            raise Refuse('limit of deflate: a section\'s rawLength is above 1032 x storedLength + 1024 (section 3.5)')
        total += raw
        if inflation_bound and total > bound:
            raise Refuse('limit of inflation: the sections together inflate past '
                         '64 x file length + 1,048,576 bytes (section 3.5)')
        if stored > left - HEADER:
            raise Refuse('unfinished file: a frame\'s storedLength runs past the file\'s end (section 3.5)')
        frames.append(Frame(kind, count, raw, pos + HEADER, stored, h))
        pos += HEADER + stored
        if kind == K_END:
            break
    if pos != L:
        raise Refuse('there are bytes after the end frame (section 3.3)')
    # step 3: the order of frames, and their counts
    state = 0
    files = 0
    short_seen = False
    for idx, f in enumerate(frames):
        kind, count, raw = f.kind, f.count, f.raw
        if kind not in _NEXT[state]:
            raise Refuse('a %s frame is out of order (section 3.3)' % KIND_NAMES[kind])
        if kind == K_HEAD:
            if count != 0:
                raise Refuse('the head frame\'s count is not 0 (section 3.2)')
        elif kind == K_STRINGS:
            if count < 1:
                raise Refuse('a strings frame holds no string (section 3.3)')
            if count > raw:
                raise Refuse('a strings frame\'s count is more than its rawLength can hold (section 2.1)')
        elif kind == K_RECORDS:
            if short_seen:
                raise Refuse('a records frame of fewer than 256 files is not the last (section 3.3)')
            if count < 1 or count > 256:
                raise Refuse('a records frame holds %d files, not 1 to 256 (section 3.3)' % count)
            if count * 7 > raw:
                raise Refuse('a records frame\'s count is more than its rawLength can hold (section 2.1)')
            short_seen = count < 256
            files += count
        elif kind == K_PATHS:
            if count != files:
                raise Refuse('the paths frame\'s count is not the number of files the records hold (section 3.3)')
            if count * 2 > raw:
                raise Refuse('the paths frame\'s count is more than its rawLength can hold (section 2.1)')
        elif kind == K_WIRES:
            if count != files:
                raise Refuse('the wires frame\'s count is not the number of files the records hold (section 3.3)')
            if count > raw:
                raise Refuse('the wires frame\'s count is more than its rawLength can hold (section 2.1)')
        else:
            if count != idx:
                raise Refuse('the end frame\'s count is not the number of frames before it (section 3.3)')
            if raw != 32:
                raise Refuse('the end frame\'s rawLength is not 32 (section 3.3)')
        state = _STATE_AFTER[kind]
    return frames, files


def read_head(raw, s):
    c = Cur(raw, 0, len(raw))
    if len(raw) < 1:
        raise Refuse('the head is empty (section 4.1)')
    if raw[0] != 1:
        raise Refuse('the head\'s version is %d; this reader reads version 1 (section 4.1)' % raw[0])
    c.p = 1
    s.root = c.text()
    s.base = c.text()
    s.ext = c.text()
    s.scanner = c.text()
    left = []
    for _ in range(c.n(3)):
        reason = c.text()
        number = c.v()
        detail = c.text()
        left.append((reason, number, detail))
    if c.p != c.e:
        raise Refuse('the head has bytes after its last item (section 3.2)')
    s.left_out = left
    check_location(s.root, s.base, s.ext)


def read_paths(raw, s, limit):
    c = Cur(raw, 0, len(raw))
    paths = []
    pindex = {}
    prev = b''
    total = 0
    for i in range(s.nfiles):
        shared = c.v()
        restlen = c.v()
        if i == 0 and shared != 0:
            raise Refuse('the first path shares a beginning with nothing (section 4.4)')
        if shared > len(prev):
            raise Refuse('a path shares more bytes than the path before it has (section 4.4)')
        if restlen > c.e - c.p:
            raise Refuse('a path runs past the end of the paths section (section 4.4)')
        total += shared + restlen
        if total > limit:
            raise Refuse('the paths\' bytes together pass the strings frames\' rawLength (section 4.4)')
        rest = raw[c.p:c.p + restlen]
        c.p += restlen
        if rest and shared < len(prev) and rest[0] == prev[shared]:
            raise Refuse('a path\'s shared beginning is not the longest (section 4.4)')
        cur = prev[:shared] + rest
        if i > 0 and not cur > prev:
            raise Refuse('the paths are not in strict path order (section 2.3, section 4.4)')
        try:
            p = cur.decode('utf-8')
        except UnicodeDecodeError:
            raise Refuse('a path is not well-formed UTF-8 (section 2.2)')
        prob = path_problem(p)
        if prob:
            raise Refuse('a path ' + prob + ' (section 2.4)')
        paths.append(p)
        pindex[p] = i
        prev = cur
    if c.p != c.e:
        raise Refuse('the paths section has bytes after its last path (section 3.2)')
    s.paths = paths
    s.pindex = pindex


def read_wires(raw, s):
    n = s.nfiles
    c = Cur(raw, 0, len(raw))
    wstart = array('Q', [0])
    wl = array('L')
    for i in range(n):
        k = c.n()
        x = -1
        for q in range(k):
            x = c.v() if q == 0 else x + c.v() + 1
            if x >= n:
                raise Refuse('a wire names a file number past the last file (section 4.5)')
            if x == i:
                raise Refuse('a file is wired to itself (section 4.5)')
            wl.append(x)
        wstart.append(len(wl))
    if c.p != c.e:
        raise Refuse('the wires section has bytes after its last file (section 3.2)')
    # inbound: the outbound wires turned around, in path order (section 4.5)
    istart = array('Q', [0]) * (n + 1)
    for x in wl:
        istart[x + 1] += 1
    for j in range(n):
        istart[j + 1] += istart[j]
    il = array('L', [0]) * len(wl)
    fill = array('Q', istart)
    for i in range(n):
        for k in range(wstart[i], wstart[i + 1]):
            j = wl[k]
            il[fill[j]] = i
            fill[j] += 1
    s.wstart, s.wl, s.istart, s.il = wstart, wl, istart, il


class CheckV(Null):
    """The whole read's checks of one record (section 6, step 6)."""

    def __init__(self, s):
        self.t = s.table
        self.linker = s.linker

    def start(self, i, d, dfolder):
        self.i = i
        self.d = d
        self.dfolder = dfolder
        self.targets = set()
        self.docts = set()

    def chk(self, sid):
        t = self.t
        if t.link_ok[sid]:
            return
        p = link_problem(t.get(sid))
        if p:
            raise Refuse('a link ' + p + ' (section 2.4)')
        t.link_ok[sid] = 1

    def _target(self, lk, into):
        self.chk(lk)
        j = self.linker.resolve(self.d, self.dfolder, lk)[0]
        if j >= 0 and j != self.i:
            into.add(j)

    def entry(self, r, nm, lk, cmd, dl, dk):
        if lk is not None:
            self.chk(lk)
        if dk is not None:
            self.chk(dk)

    def sym_begin(self, nm, slug, kind, flags, src):
        if src is not None:
            self.chk(src[0])

    def type(self, nm, lk, tm, role, pname, slug):
        if lk is not None:
            self._target(lk, self.targets)

    def doc(self, nm, el, lk, slug):
        if lk is not None:
            self._target(lk, self.docts)

    def dep(self, label, lk, syms, quals):
        if lk is not None:
            self._target(lk, self.targets)

    def cited(self, label, lk):
        self.chk(lk)

    def rex(self, nm, slug, frm, flags):
        if frm is not None:
            self.chk(frm[1])


def load(data, inflation_bound=True):
    """Read a binary file whole (section 6, steps 1 to 6).  Returns a Scan."""
    frames, nfiles = hop_headers(data, inflation_bound)
    s = Scan()
    s.nfiles = nfiles
    # step 4: the end
    name = hashlib.sha256(b''.join(f.hash for f in frames[:-1])).digest()
    end = frames[-1]
    if hashlib.sha256(name).digest() != end.hash:
        raise Refuse('the end frame\'s hash is not the hash of the content\'s name (section 3.4)')
    if inflate(data, end) != name:
        raise Refuse('the end is not the content\'s name (section 3.4)')
    s.name = name
    # step 5: the head, the paths, the wires
    read_head(inflate(data, frames[0]), s)
    strings_raw = sum(f.raw for f in frames if f.kind == K_STRINGS)
    read_paths(inflate(data, frames[-3]), s, strings_raw)
    read_wires(inflate(data, frames[-2]), s)
    s.prefix = docs_prefix(s.root, s.base)
    s.folders = {}
    # step 6: the strings and the records, in order
    t = Table()
    s.table = t
    s.linker = Linker(s.prefix, s.ext, s.pindex, t.get)
    s.rsec = []
    s.roff = array('Q')
    s.docby = {}
    V = CheckV(s)
    fileno = 0
    for f in frames[1:-3]:
        raw = inflate(data, f)
        if f.kind == K_STRINGS:
            c = Cur(raw, 0, len(raw))
            for _ in range(f.count):
                ln = c.v()
                if ln > c.e - c.p:
                    raise Refuse('a string\'s length runs past the end of the strings section (section 2.2)')
                bs = raw[c.p:c.p + ln]
                c.p += ln
                try:
                    bs.decode('utf-8')
                except UnicodeDecodeError:
                    raise Refuse('a string is not well-formed UTF-8 (section 2.2)')
                t.add(bs)
            if c.p != c.e:
                raise Refuse('a strings section has bytes after its last string (section 3.2)')
            continue
        s.rsec.append(raw)
        c = Cur(raw, 0, len(raw), t)
        for _ in range(f.count):
            i = fileno
            s.roff.append(c.p)
            front = c.p
            path = c.sid()
            if not t.eq(path, s.paths[i].encode('utf-8')):
                raise Refuse('a record\'s path is not the paths section\'s path at its place (section 4.4)')
            c.p = front
            d, dfolder = doc_paths(s.prefix, s.ext, s.paths[i], s.folders)
            V.start(i, d, dfolder)
            m = dec_front(c, V)[2]
            dec_rest(c, V, m)
            if sorted(V.targets) != list(s.wl[s.wstart[i]:s.wstart[i + 1]]):
                raise Refuse('a file\'s wires are not what its records give (section 4.5)')
            for j in V.docts:
                s.docby.setdefault(j, []).append(i)
            fileno += 1
        if c.p != c.e:
            raise Refuse('a records section has bytes after its last record (section 3.2)')
        if t.met != t.count:
            raise Refuse('a string set down is never met (section 4.2)')
    if fileno != nfiles:
        raise Refuse('the records do not hold the number of files counted (section 3.3)')
    return s


def record_cursor(s, i):
    raw = s.rsec[i // 256]
    return Cur(raw, s.roff[i], len(raw), s.table)


# ---------------------------------------------------------------------------
# The text form (section 8), written from the records as they are decoded

class TextV(Null):
    def __init__(self, o, path):
        self.o = o
        self.path = path

    def _line(self, kind):
        o = self.o
        o.lit(b'[')
        o.s(self.path)
        o.lit(kind)

    def entry(self, r, nm, lk, cmd, dl, dk):
        o = self.o
        self._line(b',"entry",{"reason":"' + REASONS[r].encode() + b'"')
        if nm is not None:
            o.lit(b',"symbol":{"name":')
            o.s(nm)
            if lk is not None:
                o.lit(b',"link":')
                o.s(lk)
            o.lit(b'}')
        if cmd is not None:
            o.lit(b',"command":')
            o.s(cmd)
        if dl is not None:
            o.lit(b',"declarer":{"label":')
            o.s(dl)
            o.lit(b',"link":')
            o.s(dk)
            o.lit(b'}')
        o.lit(b'}]\n')

    def sym_begin(self, nm, slug, kind, flags, src):
        o = self.o
        self._line(b',"symbol",{"name":')
        o.s(nm)
        if slug is not None:
            o.lit(b',"slug":')
            o.s(slug)
        o.lit(b',"kind":')
        o.s(kind)
        o.lit(b',"flags":')
        o.slist(flags)
        if src is not None:
            o.lit(b',"source":{"path":')
            o.s(src[0])
            o.lit(b',"line":')
            o.num(src[1])
            o.lit(b'}')

    def refs_begin(self):
        self.o.lit(b',"references":[')
        self.nref = 0

    def ref_begin(self, role):
        o = self.o
        if self.nref:
            o.lit(b',')
        self.nref += 1
        o.lit(b'{"role":"' + ROLES[role].encode() + b'",')
        if role == 4:
            o.lit(b'"parameters":[')
            self.npar = 0
        else:
            o.lit(b'"types":[')
            self.nt = 0

    def param_begin(self, nm):
        o = self.o
        if self.npar:
            o.lit(b',')
        self.npar += 1
        o.lit(b'{"name":')
        o.s(nm)
        o.lit(b',"types":[')
        self.nt = 0

    def type(self, nm, lk, tm, role, pname, slug):
        o = self.o
        if self.nt:
            o.lit(b',')
        self.nt += 1
        o.lit(b'{"name":')
        o.s(nm)
        if lk is not None:
            o.lit(b',"link":')
            o.s(lk)
        if tm & 8:
            o.lit(b',"array":true')
        if tm & 16:
            o.lit(b',"promise":true')
        o.lit(b'}')

    def param_end(self):
        self.o.lit(b']}')

    def ref_end(self):
        self.o.lit(b']}')

    def refs_end(self):
        self.o.lit(b']')

    def sections_begin(self):
        self.o.lit(b',"sections":[')
        self.nsec = 0

    def section(self, title, lines):
        o = self.o
        if self.nsec:
            o.lit(b',')
        self.nsec += 1
        o.lit(b'{"title":')
        o.s(title)
        o.lit(b',"body":')
        o.slist(lines)
        o.lit(b'}')

    def sections_end(self):
        self.o.lit(b']')

    def docs_begin(self):
        self.o.lit(b',"documentation":[')
        self.ndoc = 0

    def doc(self, nm, el, lk, slug):
        o = self.o
        if self.ndoc:
            o.lit(b',')
        self.ndoc += 1
        o.lit(b'{"name":')
        o.s(nm)
        if el is not None:
            o.lit(b',"element":')
            o.s(el)
        if lk is not None:
            o.lit(b',"link":')
            o.s(lk)
        o.lit(b'}')

    def docs_end(self):
        self.o.lit(b']')

    def sym_end(self):
        self.o.lit(b'}]\n')

    def dep(self, label, lk, syms, quals):
        o = self.o
        self._line(b',"dependency",{"label":')
        o.s(label)
        if lk is not None:
            o.lit(b',"link":')
            o.s(lk)
        if syms is not None:
            o.lit(b',"symbols":')
            o.slist(syms)
        o.lit(b',"qualifiers":')
        o.slist(quals)
        o.lit(b'}]\n')

    def cited_begin(self):
        self._line(b',"cited-by",[')
        self.nc = 0

    def cited(self, label, lk):
        o = self.o
        if self.nc:
            o.lit(b',')
        self.nc += 1
        o.lit(b'{"label":')
        o.s(label)
        o.lit(b',"link":')
        o.s(lk)
        o.lit(b'}')

    def cited_end(self):
        self.o.lit(b']]\n')

    def rex_begin(self):
        self._line(b',"re-exports",[')
        self.nr = 0

    def rex(self, nm, slug, frm, flags):
        o = self.o
        if self.nr:
            o.lit(b',')
        self.nr += 1
        o.lit(b'{"name":')
        o.s(nm)
        if slug is not None:
            o.lit(b',"slug":')
            o.s(slug)
        if frm is not None:
            o.lit(b',"from":{"label":')
            o.s(frm[0])
            o.lit(b',"link":')
            o.s(frm[1])
            o.lit(b'}')
        o.lit(b',"flags":')
        o.slist(flags)
        o.lit(b'}')

    def rex_end(self):
        self.o.lit(b']]\n')


def _u(x):
    return x.encode('utf-8')


def text_of(s, bound):
    o = Out(bound, s.table)
    o.lit(b'[null,"format","fact-pack",1]\n[null,"location",')
    o.b(_u(s.root))
    o.lit(b',')
    o.b(_u(s.base))
    o.lit(b',')
    o.b(_u(s.ext))
    o.lit(b']\n[null,"scanner",')
    o.b(_u(s.scanner))
    o.lit(b']\n')
    for reason, number, detail in s.left_out:
        o.lit(b'[null,"left-out",')
        o.b(_u(reason))
        o.lit(b',')
        o.num(number)
        o.lit(b',')
        o.b(_u(detail))
        o.lit(b']\n')
    for i in range(s.nfiles):
        c = record_cursor(s, i)
        path, layer, m, arch, epos, gen, auth = dec_front(c, NULL)
        o.lit(b'[')
        o.s(path)
        o.lit(b',"file",')
        o.num(layer)
        o.lit(b',')
        if arch is None:
            o.lit(b'null')
        else:
            o.s(arch)
        o.lit(b',')
        if gen is None:
            o.lit(b'null')
        else:
            o.s(gen)
        o.lit(b']\n[')
        o.s(path)
        o.lit(b',"authored",')
        o.s(auth)
        o.lit(b']\n')
        V = TextV(o, path)
        ce = Cur(c.b, epos, c.e, c.t)
        for _ in range(ce.n(2)):
            dec_entry(ce, V)
        dec_rest(c, V, m)
    o.lit(b'[null,"end",')
    o.num(s.nfiles)
    o.lit(b']\n')
    return o.value()


# ---------------------------------------------------------------------------
# The graph (section 5)

class GraphV(Null):
    def __init__(self, s, o, i, d, dfolder):
        self.s = s
        self.t = s.table
        self.o = o
        self.i = i
        self.d = d
        self.dfolder = dfolder
        self.ne = 0
        self.ndoc = 0
        self.mode = 0       # 0 the dependencies' edges, 1 the types' edges, 2 documentation

    def _edge_start(self, kind, label, lk):
        o = self.o
        if self.ne:
            o.lit(b',')
        self.ne += 1
        o.lit(b'{"kind":"' + kind + b'","label":')
        o.s(label)
        if lk is not None:
            o.lit(b',"link":')
            o.s(lk)
            j, frag = self.s.linker.resolve(self.d, self.dfolder, lk)
            if j >= 0:
                o.lit(b',"to":')
                o.b(_u(self.s.paths[j]))
                if frag is not None:
                    o.lit(b',"toSymbol":')
                    o.b(_u(frag))

    def dep(self, label, lk, syms, quals):
        if self.mode != 0:
            return
        t = self.t
        rexp = False
        type_only = False
        basis = None
        for q in quals:
            if t.eq(q, b're-export'):
                rexp = True
            elif t.eq(q, b'type-only'):
                type_only = True
            elif basis is None and (t.eq(q, b'contract') or t.eq(q, b'configuration')):
                basis = q
        self._edge_start(b're-export' if rexp else b'import', label, lk)
        o = self.o
        if type_only:
            o.lit(b',"typeOnly":true')
        if basis is not None:
            o.lit(b',"basis":')
            o.s(basis)
        o.lit(b'}')

    def type(self, nm, lk, tm, role, pname, slug):
        if self.mode != 1 or lk is None:
            return
        self._edge_start(EDGE_KINDS[role].encode(), nm, lk)
        o = self.o
        if slug is not None:
            o.lit(b',"from":')
            o.s(slug)
        if pname is not None:
            o.lit(b',"parameter":')
            o.s(pname)
        o.lit(b'}')

    def doc(self, nm, el, lk, slug):
        if self.mode != 2 or lk is None:
            return
        j, frag = self.s.linker.resolve(self.d, self.dfolder, lk)
        if j < 0:
            return
        o = self.o
        o.lit(b',' if self.ndoc else b',"documentation":[')
        self.ndoc += 1
        o.lit(b'{"label":')
        o.s(nm)
        o.lit(b',"link":')
        o.s(lk)
        o.lit(b',"to":')
        o.b(_u(self.s.paths[j]))
        if el is not None:
            o.lit(b',"element":')
            o.s(el)
        if frag is not None:
            o.lit(b',"toSymbol":')
            o.b(_u(frag))
        if slug is not None:
            o.lit(b',"from":')
            o.s(slug)
        o.lit(b'}')


def _path_list(o, s, arr, a, b):
    for k in range(a, b):
        if k > a:
            o.lit(b',')
        o.b(_u(s.paths[arr[k]]))


def graph_of(s, bound):
    o = Out(bound, s.table)
    o.lit(b'{"files":[')
    for i in range(s.nfiles):
        if i:
            o.lit(b',')
        d, dfolder = doc_paths(s.prefix, s.ext, s.paths[i], s.folders)
        o.lit(b'{"path":')
        o.b(_u(s.paths[i]))
        o.lit(b',"document":')
        o.b(_u(d))
        o.lit(b',"edges":[')
        V = GraphV(s, o, i, d, dfolder)
        c = record_cursor(s, i)
        m = dec_front(c, NULL)[2]
        sym_at = c.p
        V.mode = 0
        dec_rest(c, V, m)
        V.mode = 1
        dec_symbols(Cur(c.b, sym_at, c.e, c.t), V)
        o.lit(b'],"outbound":[')
        _path_list(o, s, s.wl, s.wstart[i], s.wstart[i + 1])
        o.lit(b'],"inbound":[')
        _path_list(o, s, s.il, s.istart[i], s.istart[i + 1])
        o.lit(b']')
        V.mode = 2
        dec_symbols(Cur(c.b, sym_at, c.e, c.t), V)
        if V.ndoc:
            o.lit(b']')
        by = s.docby.get(i)
        if by:
            o.lit(b',"documentedBy":[')
            _path_list(o, s, by, 0, len(by))
            o.lit(b']')
        o.lit(b'}')
    o.lit(b']}\n')
    return o.value()


# ---------------------------------------------------------------------------
# From a text form to the file it describes (sections 8, 7 and 3.4).
#
# The text is read leniently into facts; the facts are laid out as a writer lays
# them out; that file is read back with every check of section 6 (all but the
# inflation bound, which section 8 leaves out); and its text, written again, must
# equal the text given, byte for byte.  So the one form of section 8.1, the order
# of lines and of members, and every check on the facts are all made once, by
# the code that reads binary files.

def J_str(x):
    if type(x) is not str:
        raise Refuse('a value that must be a string is not one')
    return x


def J_opt_str(x):
    return None if x is None else J_str(x)


def J_int(x):
    if type(x) is not int or x < 0 or x > U32:
        raise Refuse('a value that must be a whole number from 0 to 2^32 - 1 is not one')
    return x


def J_list(x):
    if type(x) is not list:
        raise Refuse('a value that must be a list is not one')
    return x


def J_obj(x):
    if type(x) is not dict:
        raise Refuse('a value that must be an object is not one')
    return x


def J_strs(x):
    return [J_str(y) for y in J_list(x)]


def _pairs(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            raise Refuse('an object has a member written twice')
        d[k] = v
    return d


def _no_constant(name):
    raise Refuse('it holds %s, which is not JSON' % name)


def parse_line(line):
    try:
        return json.loads(line, object_pairs_hook=_pairs, parse_constant=_no_constant)
    except Refuse:
        raise
    except RecursionError:
        raise Refuse('it nests too deeply')
    except (ValueError, TypeError):
        raise Refuse('it is not one JSON value')


def j_entry(o):
    J_obj(o)
    r = J_str(o['reason'])
    if r not in REASONS:
        raise Refuse('an entry\'s reason is not one of the words of section 4.3')
    sym = o.get('symbol')
    nm = lk = None
    if sym is not None:
        J_obj(sym)
        nm = J_str(sym['name'])
        lk = J_opt_str(sym.get('link'))
    cmd = J_opt_str(o.get('command'))
    dec = o.get('declarer')
    dl = dk = None
    if dec is not None:
        J_obj(dec)
        dl = J_str(dec['label'])
        dk = J_str(dec['link'])
    return (REASONS.index(r), nm, lk, cmd, dl, dk)


def j_type(o):
    J_obj(o)
    m = 0
    lk = J_opt_str(o.get('link'))
    if lk is not None:
        m |= 1
    if o.get('array') is True:
        m |= 8
    if o.get('promise') is True:
        m |= 16
    return (J_str(o['name']), m, lk)


def j_symbol(o):
    J_obj(o)
    nm = J_str(o['name'])
    slug = J_opt_str(o.get('slug'))
    kind = J_str(o['kind'])
    flags = J_strs(o['flags'])
    src = o.get('source')
    if src is not None:
        J_obj(src)
        src = (J_str(src['path']), J_int(src['line']))
    refs = []
    for r in J_list(o['references']):
        J_obj(r)
        role = J_str(r['role'])
        if role not in ROLES:
            raise Refuse('a reference\'s role is not one of the words of section 4.3')
        ri = ROLES.index(role)
        if ri == 4:
            params = []
            for p in J_list(r['parameters']):
                J_obj(p)
                params.append((J_str(p['name']), [j_type(t) for t in J_list(p['types'])]))
            refs.append((ri, params))
        else:
            refs.append((ri, [j_type(t) for t in J_list(r['types'])]))
    secs = []
    for sc in J_list(o['sections']):
        J_obj(sc)
        secs.append((J_str(sc['title']), J_strs(sc['body'])))
    docs = []
    for dr in J_list(o['documentation']):
        J_obj(dr)
        docs.append((J_str(dr['name']), J_opt_str(dr.get('element')), J_opt_str(dr.get('link'))))
    return (nm, slug, kind, flags, src, refs, secs, docs)


def j_dep(o):
    J_obj(o)
    syms = o.get('symbols')
    return (J_str(o['label']), J_opt_str(o.get('link')),
            None if syms is None else J_strs(syms), J_strs(o['qualifiers']))


def j_cited(x):
    out = []
    for o in J_list(x):
        J_obj(o)
        out.append((J_str(o['label']), J_str(o['link'])))
    return out


def j_rex(x):
    out = []
    for o in J_list(x):
        J_obj(o)
        frm = o.get('from')
        if frm is not None:
            J_obj(frm)
            frm = (J_str(frm['label']), J_str(frm['link']))
        out.append((J_str(o['name']), J_opt_str(o.get('slug')), frm, J_strs(o['flags'])))
    return out


FORMAT_LINE = '[null,"format","fact-pack",1]'


def _one_line(k, a, st):
    """Take one parsed line `a` (the k-th) into the state `st`; True at the end line."""
    if type(a) is not list or len(a) < 2:
        raise Refuse('it is not a line of the text form')
    kind = a[1]
    files = st['files']
    if a[0] is None:
        if kind == 'left-out' and len(a) == 5 and not files:
            st['left'].append((J_str(a[2]), J_int(a[3]), J_str(a[4])))
            return False
        if kind == 'end' and len(a) == 3:
            st['end'] = J_int(a[2])
            return True
        raise Refuse('it is not a head line or the end line in its place')
    if type(a[0]) is not str:
        raise Refuse('its first element is neither null nor a path')
    path = a[0]
    cur = files[-1] if files else None
    if kind == 'file':
        if len(a) != 5:
            raise Refuse('a file line does not have five elements')
        files.append({'path': path, 'layer': J_int(a[2]), 'arch': J_opt_str(a[3]),
                      'gen': J_opt_str(a[4]), 'auth': None, 'entries': [], 'symbols': [],
                      'deps': [], 'cited': None, 'rex': None})
        return False
    if cur is None or path != cur['path']:
        raise Refuse('its path is not the path of the file line before it')
    if len(a) != 3:
        raise Refuse('it does not have three elements')
    v = a[2]
    if kind == 'authored':
        cur['auth'] = J_str(v)
    elif kind == 'entry':
        cur['entries'].append(j_entry(v))
    elif kind == 'symbol':
        cur['symbols'].append(j_symbol(v))
    elif kind == 'dependency':
        cur['deps'].append(j_dep(v))
    elif kind == 'cited-by':
        cur['cited'] = j_cited(v)
    elif kind == 're-exports':
        cur['rex'] = j_rex(v)
    else:
        raise Refuse('it is of no kind the text form has')
    return False


def parse_text(data):
    if data.startswith(b'\xef\xbb\xbf'):
        raise Refuse('the text begins with a byte-order mark (section 8)')
    try:
        text = data.decode('utf-8')
    except UnicodeDecodeError:
        raise Refuse('the text is not well-formed UTF-8 (section 8)')
    if '\r' in text:
        raise Refuse('the text holds a CR (section 8)')
    if not text.endswith('\n'):
        raise Refuse('the text is empty or its last line does not end with LF (section 8)')
    lines = text[:-1].split('\n')
    if lines[0] != FORMAT_LINE:
        raise Refuse('the first line is not exactly [null,"format","fact-pack",1] (section 8)')
    n = len(lines)
    heads = []
    for k, kind, size in ((1, 'location', 5), (2, 'scanner', 3)):
        if k >= n:
            raise Refuse('the text ends before its %s line (section 8)' % kind)
        try:
            a = parse_line(lines[k])
            if type(a) is not list or len(a) != size or a[0] is not None or a[1] != kind:
                raise Refuse('it is not the %s line' % kind)
            heads.append([J_str(x) for x in a[2:]])
        except Refuse as e:
            raise Refuse('line %d: %s (section 8)' % (k + 1, e))
    root, base, ext = heads[0]
    scanner = heads[1][0]
    st = {'left': [], 'files': [], 'end': None}
    k = 3
    while k < n:
        try:
            done = _one_line(k, parse_line(lines[k]), st)
        except (KeyError, IndexError, TypeError, AttributeError):
            raise Refuse('line %d lacks a member or element it must have (section 8)' % (k + 1))
        except Refuse as e:
            raise Refuse('line %d: %s (section 8)' % (k + 1, e))
        k += 1
        if done:
            break
    files = st['files']
    if st['end'] is None:
        raise Refuse('the text has no end line (section 8)')
    if k != n:
        raise Refuse('there is a line after the end line (section 8)')
    if st['end'] != len(files):
        raise Refuse('the end line\'s count is not the number of files (section 8)')
    for f in files:
        if f['auth'] is None:
            raise Refuse('a file has no authored line (section 8)')
    return root, base, ext, scanner, st['left'], files


def venc(n, out):
    if type(n) is not int or n < 0 or n > U32:
        raise Refuse('a number is out of the range 0 to 2^32 - 1 (section 2.1)')
    while n >= 0x80:
        out.append((n & 0x7f) | 0x80)
        n >>= 7
    out.append(n)


def u8(s):
    try:
        return s.encode('utf-8')
    except UnicodeEncodeError:
        raise Refuse('a string holds an unpaired surrogate and cannot be stored as UTF-8 (section 2.2)')


class Enc:
    """Numbers strings in the order they are first met (section 4.2)."""

    def __init__(self):
        self.sids = {}
        self.new = []

    def sid(self, s, out):
        x = self.sids.get(s)
        if x is None:
            x = len(self.sids)
            self.sids[s] = x
            self.new.append(s)
        venc(x, out)

    def sids_list(self, xs, out):
        venc(len(xs), out)
        for x in xs:
            self.sid(x, out)


def enc_types(types, E, b):
    venc(len(types), b)
    for nm, m, lk in types:
        E.sid(nm, b)
        venc(m, b)
        if lk is not None:
            E.sid(lk, b)


def enc_record(f, E, b):
    """One record, by the grammar of section 4.3."""
    E.sid(f['path'], b)
    venc(f['layer'], b)
    m = ((1 if f['arch'] is not None else 0) | (2 if f['gen'] is not None else 0) |
         (4 if f['cited'] is not None else 0) | (8 if f['rex'] is not None else 0))
    venc(m, b)
    if f['arch'] is not None:
        E.sid(f['arch'], b)
    venc(len(f['entries']), b)
    for r, nm, lk, cmd, dl, dk in f['entries']:
        venc(r, b)
        venc((1 if nm is not None else 0) | (2 if lk is not None else 0) |
             (4 if cmd is not None else 0) | (8 if dl is not None else 0), b)
        for x in (nm, lk, cmd, dl, dk):
            if x is not None:
                E.sid(x, b)
    if f['gen'] is not None:
        E.sid(f['gen'], b)
    E.sid(f['auth'], b)
    venc(len(f['symbols']), b)
    for nm, slug, kind, flags, src, refs, secs, docs in f['symbols']:
        E.sid(nm, b)
        venc((1 if slug is not None else 0) | (2 if src is not None else 0), b)
        if slug is not None:
            E.sid(slug, b)
        E.sid(kind, b)
        E.sids_list(flags, b)
        if src is not None:
            E.sid(src[0], b)
            venc(src[1], b)
        venc(len(refs), b)
        for role, payload in refs:
            venc(role, b)
            if role == 4:
                venc(len(payload), b)
                for pn, types in payload:
                    E.sid(pn, b)
                    enc_types(types, E, b)
            else:
                enc_types(payload, E, b)
        venc(len(secs), b)
        for title, body in secs:
            E.sid(title, b)
            E.sids_list(body, b)
        venc(len(docs), b)
        for dn, el, lk in docs:
            E.sid(dn, b)
            venc((8 if el is not None else 0) | (1 if lk is not None else 0), b)
            if el is not None:
                E.sid(el, b)
            if lk is not None:
                E.sid(lk, b)
    venc(len(f['deps']), b)
    for label, lk, syms, quals in f['deps']:
        E.sid(label, b)
        venc((1 if lk is not None else 0) | (8 if syms is not None else 0), b)
        if lk is not None:
            E.sid(lk, b)
        if syms is not None:
            E.sids_list(syms, b)
        E.sids_list(quals, b)
    if f['cited'] is not None:
        venc(len(f['cited']), b)
        for label, lk in f['cited']:
            E.sid(label, b)
            E.sid(lk, b)
    if f['rex'] is not None:
        venc(len(f['rex']), b)
        for nm, slug, frm, flags in f['rex']:
            E.sid(nm, b)
            venc((1 if slug is not None else 0) | (2 if frm is not None else 0), b)
            if slug is not None:
                E.sid(slug, b)
            if frm is not None:
                E.sid(frm[0], b)
                E.sid(frm[1], b)
            E.sids_list(flags, b)


def file_targets(f, i, linker, prefix, ext, folders):
    """The file numbers a file's edges land on, other than its own (sections 4.5, 5)."""
    d, dfolder = doc_paths(prefix, ext, f['path'], folders)
    out = set()

    def add(lk):
        j = linker.resolve(d, dfolder, lk)[0]
        if j >= 0 and j != i:
            out.add(j)
    for _, lk, _, _ in f['deps']:
        if lk is not None:
            add(lk)
    for sym in f['symbols']:
        for role, payload in sym[5]:
            groups = [types for _, types in payload] if role == 4 else [payload]
            for types in groups:
                for _, _, lk in types:
                    if lk is not None:
                        add(lk)
    return sorted(out)


def frame_bytes(kind, count, raw):
    if len(raw) > MAX_SECTION:
        raise Refuse('limit MAX_SECTION: the %s section these facts need is above 67,108,864 bytes '
                     '(section 8, section 3.5)' % KIND_NAMES[kind])
    co = zlib.compressobj(0, zlib.DEFLATED, -15)
    stored = co.compress(raw) + co.flush()
    h = hashlib.sha256(raw).digest()
    return struct.pack('<BIII', kind, count, len(raw), len(stored)) + h + stored, h


def build_file(root, base, ext, scanner, left, files):
    """The file a writer sets down for these facts (section 7), its sections compressed
    as stored deflate blocks; the content's name does not depend on that (section 3.4)."""
    for f in files:
        u8(f['path'])
    pieces = [SIG]
    hashes = []

    def put(kind, count, raw):
        fb, h = frame_bytes(kind, count, raw)
        pieces.append(fb)
        hashes.append(h)

    def text(x, out):
        bs = u8(x)
        venc(len(bs), out)
        out += bs

    head = bytearray([1])
    for x in (root, base, ext, scanner):
        text(x, head)
    venc(len(left), head)
    for reason, number, detail in left:
        text(reason, head)
        venc(number, head)
        text(detail, head)
    put(K_HEAD, 0, bytes(head))
    E = Enc()
    for g in range(0, len(files), 256):
        group = files[g:g + 256]
        E.new = []
        rec = bytearray()
        for f in group:
            enc_record(f, E, rec)
        if E.new:
            sb = bytearray()
            for x in E.new:
                text(x, sb)
            put(K_STRINGS, len(E.new), bytes(sb))
        put(K_RECORDS, len(group), bytes(rec))
    pb = bytearray()
    prev = b''
    for f in files:
        cur = u8(f['path'])
        sh = 0
        lim = min(len(prev), len(cur))
        while sh < lim and prev[sh] == cur[sh]:
            sh += 1
        venc(sh, pb)
        venc(len(cur) - sh, pb)
        pb += cur[sh:]
        prev = cur
    put(K_PATHS, len(files), bytes(pb))
    pindex = {}
    for i, f in enumerate(files):
        pindex.setdefault(f['path'], i)
    prefix = docs_prefix(root, base)
    linker = Linker(prefix, ext, pindex, lambda x: x)
    folders = {}
    wb = bytearray()
    for i, f in enumerate(files):
        ws = file_targets(f, i, linker, prefix, ext, folders)
        venc(len(ws), wb)
        prev = -1
        for x in ws:
            venc(x if prev < 0 else x - prev - 1, wb)
            prev = x
    put(K_WIRES, len(files), bytes(wb))
    name = hashlib.sha256(b''.join(hashes)).digest()
    put(K_END, len(hashes), name)
    return b''.join(pieces), name


def name_of_text(data):
    facts = parse_text(data)
    root, base, ext = facts[0], facts[1], facts[2]
    for x in (root, base, ext):
        u8(x)
    check_location(root, base, ext)
    blob, name = build_file(*facts)
    try:
        s = load(blob, inflation_bound=False)
    except Refuse as e:
        raise Refuse('the facts cannot be stored: %s' % e)
    again = text_of(s, INF)
    if again != data:
        a = again.split(b'\n')
        b = data.split(b'\n')
        k = 0
        while k < len(a) and k < len(b) and a[k] == b[k]:
            k += 1
        raise Refuse('line %d is not written in the one form of section 8 and 8.1 '
                     '(an order, a member, a number or a string written another way)' % (k + 1))
    if s.name != name:
        raise Refuse('internal error: the name read back differs')
    return name.hex()


# ---------------------------------------------------------------------------

def run(mode, data):
    if mode == 'name':
        return (name_of_text(data) + '\n').encode('ascii')
    s = load(data)
    bound = 64 * len(data) + MIB
    if mode == 'read':
        try:
            return text_of(s, bound)
        except TextBound:
            raise Refuse('the text export is refused, not the file: the file is valid, but its text '
                         'would be longer than 64 x file length + 1,048,576 bytes (section 3.5)')
    try:
        return graph_of(s, bound)
    except TextBound:
        raise Refuse('the printed graph is refused, not the file: the file is valid, but its graph '
                     'printed as JSON would be longer than 64 x file length + 1,048,576 bytes '
                     '(section 3.5, section 6)')


def main(argv):
    if len(argv) != 3 or argv[1] not in ('read', 'name', 'graph'):
        sys.stdout.write('refused: usage: reader.py read|name|graph <file>\n')
        return 2
    try:
        with open(argv[2], 'rb') as fh:
            data = fh.read()
    except OSError:
        sys.stdout.write('refused: the file cannot be opened\n')
        return 1
    try:
        out = run(argv[1], data)
    except Refuse as e:
        sys.stdout.write('refused: %s\n' % ' '.join(str(e).split()))
        return 1
    except MemoryError:
        sys.stdout.write('refused: the reader ran out of memory\n')
        return 1
    except RecursionError:
        sys.stdout.write('refused: the input nests too deeply\n')
        return 1
    except Exception as e:  # a safety net, so that no input gives a traceback
        sys.stdout.write('refused: internal error (%s)\n' % type(e).__name__)
        return 1
    sys.stdout.buffer.write(out)
    sys.stdout.flush()
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
