#!/bin/bash
R=/workspaces/Live-Documentation; W=$R/live-documentation-examples/work; n=$1; g=$([ $n = OWN ] && echo $R || echo $W/$n); ref=$([ $n = OWN ] && echo main || echo HEAD)
GIT_OPTIONAL_LOCKS=0 timeout 110 git -C $g -c core.quotepath=off -c diff.renameLimit=400 log --no-merges --no-ext-diff --no-textconv -M --numstat --format='%x1e%H%x1f%at%x1f%ct%x1f%ae%x1f%(trailers:key=Co-authored-by,valueonly,separator=%x2C)%x1f%an%x1f%s' $ref > $n.log 2> $n.err; echo "$n $? $(wc -c < $n.log)"
