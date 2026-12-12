"""Count literal named client and listener addresses without using the Live Documentation scan."""
from collections import defaultdict, Counter
from pathlib import Path
import json
import subprocess
import sys
import xml.etree.ElementTree as ET


def counts(root):
    listeners = defaultdict(set)
    clients = []
    aliases = defaultdict(set)
    summary = Counter()
    for file in sorted(root.rglob('*')):
        if file.suffix.lower() != '.config' or not file.is_file():
            continue
        summary['configuration files'] += 1
        try:
            xml = ET.parse(file)
        except ET.ParseError:
            summary['XML parse errors'] += 1
            continue
        for entry in xml.findall('.//service/endpoint'):
            addr = entry.get('address', '')
            if '://' in addr:
                listeners[addr].add(file)
        for entry in xml.findall('.//client/endpoint'):
            summary['client entries'] += 1
            addr = entry.get('address', '')
            if '://' in addr:
                name = entry.get('name')
                clients.append((file, name, addr))
                if name:
                    aliases[(file, addr)].add(name)
    summary['absolute addresses'] = len(clients)
    summary['named with absolute address'] = sum(bool(n) for _, n, _ in clients)
    for file, name, addr in clients:
        others = listeners[addr] - {file}
        if not others:
            continue
        summary['client entries matching a listener in another file'] += 1
        if name:
            summary['named entries matching a listener in another file'] += 1
        if len(others) > 1:
            summary['client entries matching several listener files'] += 1
    return dict(counts=summary, shared=[
        dict(file=file.relative_to(root).as_posix(), names=sorted(names))
        for (file, address), names in aliases.items() if len(names) > 1
    ])


corpus = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / '.cache/live-documentation/real-repositories/wcf-samples'
revision = subprocess.check_output(['git', '-C', str(corpus), 'rev-parse', 'HEAD'], text=True).strip()
print(json.dumps(dict(estate=counts(Path('tests/integration/programs/csharp/estate')),
                      samples=counts(corpus), revision=revision), indent=2))
