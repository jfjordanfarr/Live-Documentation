// An ES module: what it declares stays in the module, exported or not.
function moduleLocal() {
  return 1;
}

export function exported() {
  return moduleLocal();
}
