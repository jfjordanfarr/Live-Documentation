"""How often a repository keeps its SQL scripts outside every solution's folder.

For each corpus folder given: the solutions (.sln, .slnx) it holds, its .sql files, and how many of those stand under no
solution's folder, so that a rule bounding a database by "the solution that holds both caller and script" could never
reach them. Paths and counts only.

    python3 -I outside-solutions.py <corpus folder>...

2026-12-04, builder sql.
"""
import os
import sys

for root in sys.argv[1:]:
    solutions, scripts = [], []
    for folder, dirs, names in os.walk(root):
        dirs[:] = [name for name in dirs if name != ".git"]
        relative = os.path.relpath(folder, root).replace(os.sep, "/")
        relative = "" if relative == "." else relative
        for name in names:
            if name.lower().endswith((".sln", ".slnx")):
                solutions.append(relative)
            elif name.lower().endswith(".sql"):
                scripts.append(f"{relative}/{name}" if relative else name)
    def under(script):
        return any(solution == "" or script.startswith(solution + "/") for solution in solutions)
    outside = [script for script in scripts if not under(script)]
    print(f"{os.path.basename(root.rstrip('/'))}: {len(set(solutions))} solution folders, {len(scripts)} .sql files, {len(outside)} under no solution's folder")
