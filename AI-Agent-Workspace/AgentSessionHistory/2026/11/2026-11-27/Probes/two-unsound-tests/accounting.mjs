// What process.memoryUsage() counts for an ArrayBuffer, and when a forced collection gives it back.
const mib = (n) => (n / 1048576).toFixed(2);
const show = (label) => {
  const m = process.memoryUsage();
  console.log(`${label.padEnd(34)} arrayBuffers ${mib(m.arrayBuffers).padStart(8)}  external ${mib(m.external).padStart(8)}  sum ${mib(m.arrayBuffers + m.external).padStart(8)}`);
};
gc();
show("start");
let big = new Uint8Array(64 * 1048576);
big[0] = 1;
show("one 64 MiB Uint8Array held");
big = undefined;
show("dropped, no collection");
gc();
show("after one gc()");
gc();
show("after a second gc()");
let buf = Buffer.alloc(64 * 1048576);
show("one 64 MiB Buffer.alloc held");
buf = undefined;
gc();
show("dropped, one gc()");
gc();
show("dropped, two gc()");
