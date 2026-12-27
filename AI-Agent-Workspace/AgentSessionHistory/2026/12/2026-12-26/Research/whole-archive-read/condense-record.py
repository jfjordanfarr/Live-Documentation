#!/usr/bin/env python3
"""Condense a 2026-09-30 → 2026-12-19 `.record.md` for a linear read.

Owner messages and turn-closing replies are kept whole. Status lines between tool calls and the
root's own work notes are cut to their opening words. Prints a ledger so that the number of owner
messages in and out can be compared, and so that every label's class can be checked by eye.
"""
import re, sys, collections

SHORT, NOTE = 220, 520

def classify(label):
    l = label.lower().replace('**', '').strip('# ').strip()
    if re.match(r"(the )?owner'?s? (message|answer|export|saved|two|read|review|see|sees)", l): return 'note'
    if re.match(r'(owner|user)\b', l) or re.match(r'follow-up|steering', l): return 'owner'
    if re.match(r'(work|outcome|verification|implementation|resumption|coverage|interpretation|findings|diagnostic|browser review|reading|october reading|design synthesis|changes|assessment|follow-up —|validation|whitespace|final documentation|final verification|primary references|note|state|landing|integrated|the gate|post-turn|slice|full quiet|provenance|wave|root review|root playtest|root reflection|root interpretation|harness notice|harness|source|root.s (reading|note|review|look|decision|weigh|own|correction|normal|verification|design)|root (review|motion)|what root|the close, written)', l): return 'note'
    if re.match(r'turns? ', l) and re.search(r'work notes|outcome|checkpoint', l): return 'note'
    if re.match(r'turns? ', l) and re.search(r'commentary|progress', l): return 'status'
    if re.match(r'(turn|turns) ', l): return 'turn'
    if re.search(r'commentary|interim|progress|short messages|short lines|status|opening|lines (of|during|between)|update', l) and re.match(r'(root|assistant|agent|claude|codex|delivered|further|visible|turn)', l): return 'status'
    if re.match(r'(root|assistant|agent|claude|codex|delivered|final reply|reply|the (closing )?reply|further)', l): return 'reply'
    if re.match(r'\d{4}-\d\d-\d\dt', l) or re.match(r'\d\d:\d\d(:\d\d)? utc', l): return 'reply'
    if re.search(r'backfilled', l): return 'turn'
    return None

BOLD = re.compile(r'^\*\*((?:Owner|User|Root|Assistant|Agent|Codex root|Claude|Work|Outcome|Verification checkpoint|Follow-up|Assessment|Final|Coverage endpoint|Changes|Validation|Whitespace|Design synthesis|Primary references|The owner|The gate|\d{4}-\d\d-\d\dT|\d\d:\d\d)[^*]*)\*\*(.*)$')
HEAD = re.compile(r'^(#{1,5}) (.*)$')

def main(path, out):
    lines = open(path, encoding='utf-8').read().split('\n')
    blocks, cur, fence = [], {'label': '(start)', 'cls': 'note', 'line': 1, 'text': []}, None
    for i, line in enumerate(lines, 1):
        m = re.match(r'^(`{3,}|~{3,})', line)
        if m:
            if fence is None: fence = m.group(1)
            elif line.strip() == fence or (line.startswith(fence) and line.strip('`~ ') == ''): fence = None
        label = None
        if fence is None and not m:
            h, b = HEAD.match(line), BOLD.match(line)
            if h: label = h.group(2); rest = ''
            elif b: label = b.group(1); rest = b.group(2)
            cls = classify(label) if label else None
            if label and b and cls is None: cls = 'note'
            if label and cls:
                blocks.append(cur)
                cur = {'label': (label + ('' if h else ' |' + rest)).strip(), 'cls': cls, 'line': i, 'text': []}
                continue
        cur['text'].append(line)
    blocks.append(cur)

    seen, led, res = set(), collections.Counter(), [f'# {path}\n']
    sizes = collections.Counter()
    for k, b in enumerate(blocks):
        nxt = next((x['cls'] for x in blocks[k+1:] if x['cls'] in ('owner','turn','reply')), None)
        t = '\n'.join(b['text']).strip()
        t = re.sub(r'(?m)^(`{3,}|~{3,})(markdown|text|md)?\s*$', '', t).strip()
        n = len(re.findall(r'# Context from my IDE setup:', t))
        t = re.sub(r'(?s)# Context from my IDE setup:.*?## My request[^\n]*\n', '', t)
        t = t.replace('&#x20;', '').strip()
        c = b['cls']
        led[c] += 1; sizes[c] += len(t)
        head = f"[L{b['line']} {c.upper()}] {b['label'][:170]}"
        if c == 'turn':
            res.append(f"\n===== L{b['line']} {b['label'][:200]}" + (('\n<<<' + t + '>>>') if t else '')); continue
        if not t: 
            if c == 'owner': res.append(head + ' (no text under this label)')
            continue
        key = re.sub(r'\W+', '', re.sub(r'(?m)^_[^\n]*_$', '', t))[:200]
        if c != 'owner' and len(key) > 60 and key in seen:
            res.append(f"{head} (already shown)"); continue
        seen.add(key)
        flat = re.sub(r'\s*\n\s*', ' ', t)
        if c == 'owner': res.append(f"\n{head}\n<<<{t}>>>")
        elif c == 'reply':
            if len(t) < 420: res.append(f"{head}: {flat}")
            elif nxt == 'reply' and len(t) < 1500: res.append(f"{head}: {flat[:480]}{'…' if len(flat) > 480 else ''}")
            else: res.append(f"\n{head}\n{t}")
        elif c == 'status':
            keep = SHORT if len(t) < 6000 else SHORT * 3
            res.append(f"{head}: {flat[:keep]}{'…' if len(flat) > keep else ''}")
        else:
            res.append(f"{head}: {flat[:NOTE]}{'…' if len(flat) > NOTE else ''}")
    body = re.sub(r'\n{3,}', '\n\n', '\n'.join(res))
    open(out, 'w', encoding='utf-8').write(body)
    src = sum(map(len, lines)) + len(lines)
    print(f"{path.split('/')[-1]}: {src} -> {len(body)} chars; blocks {dict(led)}; sizes {dict(sizes)}")

main(sys.argv[1], sys.argv[2])
