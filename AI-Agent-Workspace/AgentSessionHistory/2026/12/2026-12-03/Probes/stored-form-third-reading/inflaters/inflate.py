import glob, os, sys, zlib
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.deflate"))):
    name = os.path.basename(f)[:-8]
    data = open(f, "rb").read()
    d = zlib.decompressobj(-15)
    try:
        out = d.decompress(data) + d.flush()
        print(f"{name}\tpython-zlib-{zlib.ZLIB_RUNTIME_VERSION}\t" + ("ok " + out.hex() if d.eof else "refused (no end of stream)"))
    except zlib.error as e:
        print(f"{name}\tpython-zlib-{zlib.ZLIB_RUNTIME_VERSION}\trefused ({e})")
