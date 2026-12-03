import sys, zlib
b = open(sys.argv[1], 'rb').read()
# the end frame is the last frame: find it by hopping headers
import struct
p = 8
while p < len(b):
    k, c, r, s = struct.unpack_from('<BIII', b, p)
    st = b[p+45:p+45+s]; p += 45 + s
    if k == 6:
        print(zlib.decompressobj(-15).decompress(st).hex())
