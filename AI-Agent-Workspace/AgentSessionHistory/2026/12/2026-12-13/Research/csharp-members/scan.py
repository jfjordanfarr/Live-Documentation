"""Time one project using the proof corpus’s exact exclusions, no cache. Linux records peak RSS in KiB."""
import sys,subprocess,time,pathlib,resource
out=pathlib.Path(sys.argv[1]).resolve()
name=sys.argv[2]
repos=pathlib.Path.home()/".cache/live-documentation/real-repositories"
target=out/name
target.mkdir(parents=True,exist_ok=True)
start=time.monotonic()
with (target/"scan.log").open("w") as log:
    subprocess.run(["npm","run","-s","live-documentation:generate","--","--workspace",repos/name/("WebsitePanel/Trunk" if name=="websitepanel-trunk" else "."),"--leave-out",repos/"runs"/name/"leave-out.txt","--stored-form",target/"scan.fpk","--no-cache"], stdout=log,check=True)
print(name, round(time.monotonic()-start,2), resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,(target/"scan.fpk").stat().st_size,sep="\t")
