import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  addMinutes,
  formatDateDDMMYYYY,
  formatDateTimeDDMMYYYY,
  formatDuration,
  formatTimer,
  jakartaISODate,
  sumDurations,
  sumPrices,
} from "../utils/format.ts";
import { formatDateID, getMonthMatrix } from "../utils/availability.ts";
import { buildCSV, escapeCsvCell } from "../export.ts";
import { resolveImageUrl } from "../api.ts";

describe("format utilities (Asia/Jakarta)", () => {
  it("formats UTC timestamp in Asia/Jakarta without day drift", () => {
    // 2026-05-01T18:30:00Z = 2026-05-02 01:30 WIB
    const utcDate = new Date("2026-05-01T18:30:00Z");
    assert.equal(jakartaISODate(utcDate), "2026-05-02");
    assert.equal(formatDateDDMMYYYY(utcDate), "02-05-2026");
    assert.equal(formatDateTimeDDMMYYYY(utcDate), "02-05-2026 01:30");
  });

  it("formats date-only ISO strings safely", () => {
    assert.equal(formatDateDDMMYYYY("2026-05-01"), "01-05-2026");
    assert.equal(formatDateID("2026-05-01"), "01-05-2026");
  });

  it("computes durations, prices, timers, and addMinutes", () => {
    assert.equal(formatDuration(45), "45 min");
    assert.equal(formatDuration(60), "1 hour");
    assert.equal(formatDuration(90), "1h 30m");
    assert.equal(formatTimer(185), "03:05");
    assert.equal(addMinutes("11:30", 45), "12:15");
    assert.equal(sumDurations([{ duration_minutes: 30 }, { durationMinutes: 45 }]), 75);
    assert.equal(sumPrices([{ price: "50000" }, { price: 25000 }]), 75000);
  });
});

describe("availability utilities", () => {
  it("builds a complete 7-column calendar matrix", () => {
    const cells = getMonthMatrix(2026, 4); // May 2026 (31 days)
    assert.equal(cells.length % 7, 0);
    const nonNull = cells.filter((c) => c !== null);
    assert.equal(nonNull.length, 31);
  });
});

describe("CSV export security", () => {
  it("neutralizes formula injection characters", () => {
    assert.equal(escapeCsvCell("=cmd|' /C calc'!A0"), "'=cmd|' /C calc'!A0");
    assert.equal(escapeCsvCell("+1+1"), "'+1+1");
    assert.equal(escapeCsvCell("-100"), "'-100");
    assert.equal(escapeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  });

  it("quotes commas and internal quotes properly", () => {
    const csv = buildCSV(["Nama", "Catatan"], [['Budi, "Senior"', "=1+1"]]);
    assert.equal(csv, 'Nama,Catatan\n"Budi, ""Senior""",\'=1+1');
  });
});

describe("resolveImageUrl", () => {
  it("handles empty, absolute, and relative paths", () => {
    assert.equal(resolveImageUrl(""), "");
    assert.equal(resolveImageUrl(null), "");
    assert.equal(resolveImageUrl("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
    assert.equal(resolveImageUrl("/uploads/img.jpg"), "/uploads/img.jpg");
  });
});
