import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  formatHourLabel,
  getCalendarBounds,
  getReservationBlockMetrics,
  getReservationTimeRangeMinutes,
  parseTimeToMinutes,
} from "../utils/calendar.ts";

describe("calendar layout utilities", () => {
  it("parses HH:MM and HH:MM:SS into minutes since midnight", () => {
    assert.equal(parseTimeToMinutes("09:00"), 540);
    assert.equal(parseTimeToMinutes("10:30"), 630);
    assert.equal(parseTimeToMinutes("21:45:00"), 1305);
    assert.equal(parseTimeToMinutes(""), null);
  });

  it("expands calendar bounds before 10:00 and renders full 1-hour height", () => {
    const res = { start_time: "09:00", end_time: "10:00", duration_minutes: 60, reservation_status: "BOOKED" };
    const bounds = getCalendarBounds([res]);
    assert.equal(bounds.startHour, 9);
    assert.equal(bounds.endHour, 22);
    assert.equal(bounds.hourCount, 13);

    const metrics = getReservationBlockMetrics(res, bounds.startHour, 140);
    assert.equal(metrics.top, 0);
    assert.equal(metrics.height, 140);
    assert.equal(formatHourLabel(9), "09:00");
  });

  it("falls back to duration_minutes when end_time is missing or not after start_time", () => {
    const missingEnd = { start_time: "10:00", end_time: "", duration_minutes: 60 };
    assert.deepEqual(getReservationTimeRangeMinutes(missingEnd), { startMin: 600, endMin: 660 });
    assert.equal(getReservationBlockMetrics(missingEnd, 10, 140).height, 140);

    const sameEnd = { start_time: "10:00", end_time: "10:00", duration_minutes: 45 };
    assert.equal(getReservationBlockMetrics(sameEnd, 10, 140).height, 105);
  });

  it("ignores CANCELLED reservations when computing calendar bounds", () => {
    const bounds = getCalendarBounds([
      { start_time: "07:00", end_time: "08:00", duration_minutes: 60, reservation_status: "CANCELLED" },
      { start_time: "11:00", end_time: "12:00", duration_minutes: 60, reservation_status: "BOOKED" },
    ]);
    assert.equal(bounds.startHour, 10);
    assert.equal(bounds.endHour, 22);
  });
});
