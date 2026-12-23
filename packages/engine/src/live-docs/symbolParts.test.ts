/** The rule every reader shares for a type it could not spell whole. */
import { describe, expect, it } from "vitest";

import { spelled } from "./symbolParts";

describe("a type to show", () => {
  it("keeps a name with an underscore in it", () => {
    for (const type of ["uint8_t", "__s32", "Dictionary<Order_Id,Line_>", "_C_int*", "$_"]) expect(spelled(type)).toEqual({ type });
  });

  it("is absent where the reader could not spell some of it", () => {
    for (const type of ["_", "Pick<_,string>", "_|string", "List<_>", "_[]"]) expect(spelled(type)).toEqual({});
  });
});
