import { describe, expect, it } from "vitest";
import { pageNumbers } from "./pagination";

describe("bounded pagination", () => {
  it("keeps first, last and nearby pages with gaps on long result sets", () => {
    expect(pageNumbers(49, 1000)).toEqual([0, "gap", 48, 49, 50, "gap", 99]);
    expect(pageNumbers(0, 21)).toEqual([0, 1, 2]);
    expect(pageNumbers(99, 1000)).toEqual([0, "gap", 98, 99]);
  });
});
