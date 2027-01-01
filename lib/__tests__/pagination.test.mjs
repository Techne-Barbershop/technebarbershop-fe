import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getPaginationItems } from "../utils/pagination.ts";

describe("pagination utilities", () => {
  it("returns all pages when totalPages <= 7", () => {
    assert.deepEqual(getPaginationItems(1, 1), [1]);
    assert.deepEqual(getPaginationItems(3, 5), [1, 2, 3, 4, 5]);
    assert.deepEqual(getPaginationItems(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  });

  it("inserts trailing ellipsis near the start", () => {
    assert.deepEqual(getPaginationItems(1, 12), [1, 2, 3, 4, 5, "...", 12]);
    assert.deepEqual(getPaginationItems(4, 12), [1, 2, 3, 4, 5, "...", 12]);
  });

  it("inserts leading ellipsis near the end", () => {
    assert.deepEqual(getPaginationItems(9, 12), [1, "...", 8, 9, 10, 11, 12]);
    assert.deepEqual(getPaginationItems(12, 12), [1, "...", 8, 9, 10, 11, 12]);
  });

  it("inserts both ellipses in the middle", () => {
    assert.deepEqual(getPaginationItems(6, 12), [1, "...", 5, 6, 7, "...", 12]);
  });
});
