/* eslint-disable -- a made site of scope traps that the classic-scripts oracle test reads; never run */
// The page's own script: it uses what common.js declares, by name, with no import.
// A comment that names formatDate() or Widget is no use of either.
var title = "Orders, " + "formatDate(today)";

function showOrders(orders) {
  var widget = new Widget("orders");
  orders.forEach(function (order) {
    order.label = formatDate(order.date) + " " + settings.theme;
  });
  bumpCounter();
  return { widget: widget, VERSION, root: apiRoot, first: firstRetry };
}

function shadowed(formatDate) {
  // The parameter, not common.js's function.
  return formatDate();
}

function hoisted() {
  // The `var` below is hoisted to this function: `helper` is its own, not common.js's.
  helper();
  var helper = function () {};
}

var labels = {
  formatDate: "a property's name is no use",
  counter: 1
};
labels.settings = labels.formatDate;

try {
  showOrders([]);
} catch (Widget) {
  Widget.message;
}

{
  let settings = "a block's own";
  settings.length;
}

var named = function apiRoot() {
  return apiRoot;
};

for (let VERSION = 0; VERSION < 1; VERSION += 1) {
  VERSION;
}

if (typeof onlyHere === "undefined") {
  window.formatDate(new Date());
}

with (labels) {
  // Inside `with`, a name may be the object's property: `greeting` is not read.
  greeting;
}

log("page ready");
exported();
moduleLocal();
cjsHelper();
hidden();
exposed();
JSON.stringify(settings);
