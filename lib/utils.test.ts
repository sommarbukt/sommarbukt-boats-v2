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

import { dayOf, addDays, formatDay, formatDeadline } from "./utils";

describe("day helpers", () => {
  it("reads local days from datetime-local values", () => {
    expect(dayOf("2026-12-05T10:00")).toBe("2026-12-05");
  });
  it("adds days across a month end", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("formats a day and a deadline", () => {
    expect(formatDay("2026-12-05")).toBe("Sa 05.12.");
    expect(formatDeadline("2026-12-05T10:00")).toBe("Sa 05.12.2026, bis 10 Uhr");
    expect(formatDeadline("2026-12-05T09:30")).toBe("Sa 05.12.2026, bis 9:30 Uhr");
  });
});
