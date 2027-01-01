"""
What docutils and Sphinx read in a folder's reStructuredText, for the record that holds our reader to them
(`documents.ts` beside this file writes and compares it). Run at development time only; no test starts Python.

For each `.rst` file: its section titles with their levels, in order, and the files of the folder it leads to, as Sphinx
finds them: what it includes and shows, its pictures and downloads, its `toctree` entries and `:doc:` names, and the
hyperlinks whose address is a relative path.

A folder with a `conf.py` is read as a Sphinx project of its own, and everything else as one from the top. No `conf.py`
is ever run: the settings are Sphinx's defaults, so a role or a directive that only a project's own extension knows is
unknown here too, as it is to our reader.

    python3 -m venv venv && venv/bin/pip install sphinx==9.1.1 docutils==0.21.2
    venv/bin/python scripts/oracle/documents-sphinx.py <folder>
"""

import io
import json
import os
import re
import sys
import tempfile
from urllib.parse import unquote

import docutils
import sphinx
from docutils import nodes
from sphinx import addnodes
from sphinx.application import Sphinx
from sphinx.directives.other import Include
from sphinx.util import docname_join

SCHEME = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:|^//|^/|^#")


class IncludeUnread(Include):
    """An include that names its file and takes nothing in: what the file holds is the file's own, and is read there."""

    def run(self):
        path = self.arguments[0]
        if not (path.startswith("<") and path.endswith(">")):
            self.env.note_dependency(self.env.relfn2path(path)[1])
        return []


def read_project(root, top, others):
    """The documents of one project: `top` its folder, `others` the folders in it that are projects of their own."""
    names = sorted(
        os.path.relpath(os.path.join(folder, name), top)[: -len(".rst")]
        for folder, _, files in os.walk(top)
        for name in files
        if name.endswith(".rst") and not any(os.path.join(folder, "").startswith(os.path.join(other, "")) for other in others)
    )
    if not names:
        return {}
    with tempfile.TemporaryDirectory() as out:
        app = Sphinx(
            top, None, out, out, "dummy", freshenv=True, status=io.StringIO(), warning=io.StringIO(),
            confoverrides={
                "root_doc": names[0],
                "smartquotes": False,
                "exclude_patterns": [os.path.relpath(other, top) + "/**" for other in others],
            },
        )
        app.add_directive("include", IncludeUnread, override=True)
        app.builder.read()
        env = app.env
        found = {}
        for name in names:
            doctree = env.get_doctree(name)
            files = set()

            def leads_to(path):
                absolute = os.path.normpath(os.path.join(top, path))
                if os.path.isfile(absolute) and absolute.startswith(os.path.join(root, "")):
                    files.add(os.path.relpath(absolute, root))

            for path in env.dependencies.get(name, ()):
                leads_to(path)
            for other in env.toctree_includes.get(name, ()):
                leads_to(env.doc2path(other, False))
            for node in doctree.findall(addnodes.pending_xref):
                if node["reftype"] == "doc":
                    target = docname_join(name, node["reftarget"])
                    if target in env.all_docs:
                        leads_to(env.doc2path(target, False))
            for node in doctree.findall(lambda each: isinstance(each, (nodes.reference, nodes.target)) and "refuri" in each):
                address = node["refuri"]
                if not SCHEME.match(address):
                    leads_to(os.path.join(os.path.dirname(name), unquote(re.sub(r"[?#].*$", "", address))))

            titles = []

            def titles_of(parent, level):
                for child in parent.children:
                    if isinstance(child, nodes.section):
                        # The number that `sectnum` puts before a title is not in the title's text.
                        words = "".join(each.astext() for each in child[0].children if not isinstance(each, nodes.generated))
                        titles.append({"level": level, "title": " ".join(words.split())})
                        titles_of(child, level + 1)
                    elif isinstance(child, nodes.Element):
                        titles_of(child, level)

            titles_of(doctree, 1)
            path = os.path.relpath(os.path.join(top, name + ".rst"), root)
            files.discard(path)
            found[path] = {"titles": titles, "files": sorted(files)}
        return found


def main():
    root = os.path.abspath(sys.argv[1])
    projects = sorted({folder for folder, _, files in os.walk(root) if "conf.py" in files} | {root})
    found = {}
    for top in projects:
        others = [each for each in projects if each != top and each.startswith(os.path.join(top, ""))]
        found.update(read_project(root, top, others))
    json.dump(
        {"tool": f"docutils {docutils.__version__}, Sphinx {sphinx.__version__}", "files": dict(sorted(found.items()))},
        sys.stdout, indent=2, ensure_ascii=False,
    )
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
