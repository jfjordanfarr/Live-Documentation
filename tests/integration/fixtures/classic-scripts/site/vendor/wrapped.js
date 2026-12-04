// A library inside its own wrapper: it declares nothing at its own level, and hands the page `exposed` by assignment.
(function (root) {
  function hidden() {
    return 3;
  }
  root.exposed = hidden;
})(this);
