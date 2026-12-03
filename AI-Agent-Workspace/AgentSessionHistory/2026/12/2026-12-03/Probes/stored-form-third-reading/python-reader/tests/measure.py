"""measure.py mode file: run reader.py, print verdict head, seconds and peak memory."""
import sys, subprocess, resource, time, os
t = time.time()
p = subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'reader.py')] + sys.argv[1:3], capture_output=True)
dt = time.time() - t
rss = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss
print('%-6s %-28s %7.2fs %6d MB  out %9d bytes  %s' % (sys.argv[1], os.path.basename(sys.argv[2]), dt, rss // 1024, len(p.stdout), p.stdout[:90].decode('utf-8','replace').split('\n')[0]), p.stderr[-200:].decode())
