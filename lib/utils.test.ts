import { describe, it, expect } from "vitest";
import { parseNok, formatNok, isValidBirthYear } from "./utils";

describe("deposit math helpers", () => {
  it("parses the stored formats", () => {
    expect(parseNok("5000 NOK")).toBe(5000);
    expect(parseNok("10.000 NOK")).toBe(10000);
    expect(parseNok("1 200")).toBe(1200);
    expect(parseNok("")).toBe(0);
  });
  it("formats with German grouping", () => {
    expect(formatNok(3800)).toBe("3.800 NOK");
  });
  it("validates birth years", () => {
    expect(isValidBirthYear("1972")).toBe(true);
    expect(isValidBirthYear("72")).toBe(false);
    expect(isValidBirthYear("1899")).toBe(false);
    expect(isValidBirthYear("3000")).toBe(false);
  });
});
