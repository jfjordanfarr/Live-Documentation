"""Turns one hand at a time in the trial and weighs all twenty goods on seven histories."""
import climb,sys,json
A=json.load(open(sys.argv[1])); names=list(A); rows=climb.run([{"g":A[n]} for n in names],"trial"); S=climb.table(None,names,rows); json.dump({n:s for n,s in zip(names,S)},open(sys.argv[1].replace(".json","-out.json"),"w"))
