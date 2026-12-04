/* eslint-disable -- a made site of scope traps that the classic-scripts oracle test reads; never run */
/** Formats a date the way every page of the site shows one. */
function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

var settings = { theme: "light" };
const VERSION = "1.0";
let counter = 0;

class Widget {
  constructor(name) {
    this.name = name;
  }
}

var { apiRoot, retries: [firstRetry] } = { apiRoot: "/api", retries: [1, 2] };

var greeting = "Hello";

function helper() {}

function bumpCounter() {
  counter += 1;
  return counter;
}
