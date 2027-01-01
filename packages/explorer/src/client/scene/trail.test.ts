import { describe, expect, it } from "vitest";

import { dimmed, DIMMED, EARLIER, hopsOf, pressOn, REST, wayLight, type Subject } from "./trail";

/** A shop: the page asks the cart and the till, the till asks the bank, and the mailer stands by itself. */
const all = ["page", "cart", "till", "bank", "mailer"], hops = hopsOf([{ from: "page", to: "cart" }, { from: "page", to: "till" }, { from: "till", to: "bank" }, { from: "cart", to: "cart" }]), one = (name: string): Subject => ({ key: name, names: [name] });

describe("going from building to building on the board", () => {
  it("leaves everything as it is where nothing is pointed at or pressed", () => { expect(dimmed(all, { lead: null, trail: [] }, hops).size).toBe(0); expect(wayLight({ from: "page", to: "cart" }, { lead: null, trail: [] }, false)).toBe(0); });
  it("keeps in full light what is one step away, whichever way, and quiets the rest", () => { expect(Object.fromEntries(dimmed(all, { lead: one("till"), trail: [] }, hops))).toEqual({ cart: REST, mailer: REST }); });
  it("draws the ways of what one is at brightly, those of earlier presses quietly, and no others", () => {
    const looked = { lead: one("till"), trail: [one("cart"), one("till")] }; expect([["page", "till"], ["page", "cart"], ["mailer", "bank"]].map(([from, to]) => wayLight({ from, to }, looked, false))).toEqual([1, DIMMED, 0]); expect(wayLight({ from: "mailer", to: "bank" }, looked, true)).toBe(DIMMED);
  });
  it("leaves more light to what was pressed before than to what never was", () => { const less = dimmed(all, { lead: one("bank"), trail: [one("page"), one("bank")] }, hops); expect(less.get("page")).toBe(EARLIER); expect(less.get("cart")).toBe(REST); });
  it("shows all that was pressed side by side once no panel is open", () => { const looked = { lead: null, trail: [one("cart"), one("bank")] }; expect([...dimmed(all, looked, hops).keys()]).toEqual(["mailer"]); expect(wayLight({ from: "page", to: "till" }, looked, false)).toBe(0); expect(wayLight({ from: "till", to: "bank" }, looked, false)).toBe(1); });
  it("takes the two ends of a wire alone, without whoever else they are joined to", () => { const wire: Subject = { key: "wire", names: ["page", "till"], alone: true }; expect([...dimmed(all, { lead: wire, trail: [] }, hops).keys()]).toEqual(["cart", "bank", "mailer"]); expect(wayLight({ from: "till", to: "bank" }, { lead: wire, trail: [] }, false)).toBe(0); });
  it("adds each press, brings an earlier one to the front, and lets go by the same press while its panel is open", () => {
    let now = pressOn([], one("page"), false); now = pressOn(now.trail, one("till"), false); expect(now.trail.map(({ key }) => key)).toEqual(["page", "till"]); now = pressOn(now.trail, one("page"), false); expect(now).toEqual({ trail: [one("till"), one("page")], open: true }); expect(pressOn(now.trail, one("page"), true)).toEqual({ trail: [one("till")], open: false });
  });
});
