import { describe, expect, it } from "vitest";

import { formatAmount } from "./currency";

describe("formatAmount", () => {
  it("formats valid numbers using Intl currency", () => {
    expect(formatAmount(1250, "USD")).toBe("$1,250.00");
  });

  it("falls back to plain amount when Intl fails", () => {
    expect(formatAmount(Number.NaN, "USD")).toBe("NaN USD");
  });

  it("handles non-USD currencies", () => {
    expect(formatAmount(199.5, "EUR")).toBe("€199.50");
  });
});
