/* eslint-disable -- a made site of scope traps that the classic-scripts oracle test reads; never run */
// One of two scripts that declare `log`: a page loads one or the other, so a use of `log` is drawn to neither.
function log(message) {
  console.log(message);
}
