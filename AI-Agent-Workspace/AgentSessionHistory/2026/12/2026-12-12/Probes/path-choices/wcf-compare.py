"""Compare named WCF client references against XML in dotnet/samples @ 381055880."""
import json
import sys
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urljoin, urlsplit


def endpoints(root):
    """Read the XML independently. In this checkout every relative endpoint with a host has one matching base."""
    listeners = defaultdict(set)
    clients = set()
    literal = set()
    for path in sorted(root.rglob("*")):
        if not path.is_file() or path.suffix.lower() != ".config":
            continue
        try:
            tree = ET.parse(path)
        except ET.ParseError:
            continue
        file = path.relative_to(root).as_posix()
        for service in tree.findall(".//service"):
            bases = [b.attrib["baseAddress"] for b in service.findall("host/baseAddresses/add")]
            for endpoint in service.findall("endpoint"):
                address = endpoint.get("address")
                if address is None:
                    continue
                if "://" in address:
                    literal.add((address, file))
                elif bases:
                    binding = endpoint.get("binding")
                    if binding == "customBinding":
                        name = endpoint.get("bindingConfiguration")
                        config = [b for b in tree.findall(".//bindings/customBinding/binding") if b.get("name") == name]
                        [transport] = [e.tag for e in config[0] if e.tag.endswith("Transport")]
                        scheme = {"httpTransport": "http", "namedPipeTransport": "net.pipe", "tcpTransport": "net.tcp"}[transport]
                    elif binding in {"netTcpBinding", "mexTcpBinding"}:
                        scheme = "net.tcp"
                    else:
                        assert binding in {"mexHttpBinding", "basicHttpBinding", "wsHttpBinding", "wsFederationHttpBinding",
                                           "ws2007HttpBinding", "ws2007FederationHttpBinding", "wsDualHttpBinding"}
                        scheme = "http"
                    [base] = [b for b in bases if urlsplit(b).scheme == scheme]
                    # urljoin supports HTTP. Substitute its scheme for other hierarchical URLs, then put theirs back.
                    uri = urljoin("http" + base[base.index(":"):].rstrip("/") + "/", address)
                    address = scheme + uri[4:].rstrip("/")
                else:
                    continue
                listeners[address].add(file)
        names = Counter(e.get("name") for e in tree.findall(".//client/endpoint"))
        for endpoint in tree.findall(".//client/endpoint"):
            address = endpoint.get("address", "")
            name = endpoint.get("name")
            if name and "://" in address:
                assert names[name] == 1
                clients.add((file, name, address))
    matches = {(f, n, a, t) for f, n, a in clients for t in listeners[a] - {f}}
    print("XML", len(clients), "named clients", len(matches), "links",
          sum((a, t) in literal for f, n, a, t in matches), "to literal addresses")
    return clients, matches


def compare(path, clients, expected, previous):
    scan = json.loads(path.read_text())
    actual = [tuple(e) for e in scan["endpoints"] if e[1]]
    names = {e[:3] for e in actual}
    linked = {e for e in actual if e[3]}
    pairs = set(map(tuple, scan["pairs"]))
    edges = Counter(json.dumps(e, sort_keys=True) for e in scan["edges"])
    print(path.name, scan["files"], "files", len(pairs), "pairs", edges.total(), "edges")
    print(len(names), "named clients", len(linked), "links", len(actual)-len(linked), "unresolved references")
    print(len(names-clients), "unproved names", len(clients-names), "missing names",
          len(linked-expected), "unproved links", len(expected-linked), "missing links")
    if previous:
        before, original = previous
        print("pairs", len(pairs-before), "added", len(before-pairs), "removed")
        for label, changes in [("added", edges-original), ("removed", original-edges)]:
            kinds = Counter((json.loads(e)[1].get("basis"), json.loads(e)[1]["kind"]) for e in changes.elements())
            print("edges", changes.total(), label, dict(kinds))
    return pairs, edges


if __name__ == "__main__":
    clients, matches = endpoints(Path(sys.argv[1]))
    previous = None
    for name in sys.argv[2:]:
        previous = compare(Path(name), clients, matches, previous)
