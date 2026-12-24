import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clampNumericValue,
  parseAndClampNumericString,
  sanitizeNumericString,
} from "../utils/numberInput.ts";

describe("NumberInput sanitize & clamp utilities", () => {
  it("strips non-digits for integer mode", () => {
    assert.equal(sanitizeNumericString("abc12.34-5", false), "12345");
    assert.equal(sanitizeNumericString("007", false), "007");
  });

  it("allows at most one decimal point in decimal mode", () => {
    assert.equal(sanitizeNumericString("1.2.3.4", true), "1.234");
    assert.equal(sanitizeNumericString("50.5", true), "50.5");
    assert.equal(sanitizeNumericString("abc..9", true), ".9");
  });

  it("enforces min and max clamping on blur/parse", () => {
    assert.equal(clampNumericValue(0, 1, 100), 1);
    assert.equal(clampNumericValue(150, 1, 100), 100);
    assert.equal(parseAndClampNumericString("0", { min: 1 }), 1);
    assert.equal(parseAndClampNumericString("999", { min: 1, max: 100 }), 100);
    assert.equal(parseAndClampNumericString("", { min: 1 }), null);
    assert.equal(parseAndClampNumericString(".", { allowDecimal: true, min: 1 }), null);
    assert.equal(parseAndClampNumericString("1.2.3", { allowDecimal: true, min: 1 }), 1.23);
  });
});
