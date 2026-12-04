// A script with its own `formatDate`: its use is of its own, whatever common.js declares.
function formatDate(date) {
  return String(date);
}

formatDate(new Date());
settings.theme = "dark";
