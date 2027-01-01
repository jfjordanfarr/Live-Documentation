import subprocess,re
W='/workspaces/Live-Documentation/live-documentation-examples/work/'
for n in ['requests','libuv','bedtools','nvda','ripgrep','samtools','prometheus','grape','online-boutique']:
    a=subprocess.run(['git','-C',W+n,'ls-files'],capture_output=True,text=True).stdout.split('\n')
    r=[x for x in a if re.search(r'\.(rst|adoc|asciidoc)$',x,re.I)]; l=[x for x in a if re.search(r'(^|/)(package-lock.json|pnpm-lock.yaml|yarn.lock|Cargo.lock|uv.lock|go.sum|Gemfile.lock|poetry.lock|composer.lock)$',x)]
    print(n,'rst/adoc',len(r),'lock',len(l),r[:2])
