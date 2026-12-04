// CommonJS: what it declares stays in the module.
function cjsHelper() {
  return 2;
}

module.exports = { cjsHelper: cjsHelper };
