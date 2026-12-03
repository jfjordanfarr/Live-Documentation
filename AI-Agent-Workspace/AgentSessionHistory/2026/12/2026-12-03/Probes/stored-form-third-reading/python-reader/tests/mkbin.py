"""Lay out a text form as a binary file (stored deflate), for tests: mkbin.py in.txt out.fpk"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import reader as R
blob, name = R.build_file(*R.parse_text(open(sys.argv[1], 'rb').read()))
open(sys.argv[2], 'wb').write(blob)
