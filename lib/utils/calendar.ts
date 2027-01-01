export interface CalendarTimeItem {
  start_time: string;
  end_time?: string;
  duration_minutes?: number;
  reservation_status?: string;
  status?: string;
}

export function parseTimeToMinutes(time?: string): number | null {
  if (!time) return null;
  const parts = time.trim().split(":");
  if (parts.length < 2) return null;
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 24 || mm < 0 || mm >= 60) return null;
  return hh * 60 + mm;
}

export function getReservationTimeRangeMinutes(item: CalendarTimeItem): { startMin: number; endMin: number } | null {
  const startMin = parseTimeToMinutes(item.start_time);
  if (startMin === null) return null;
  const parsedEnd = parseTimeToMinutes(item.end_time);
  const fallbackDuration =
    typeof item.duration_minutes === "number" && item.duration_minutes > 0
      ? item.duration_minutes
      : 15;
  const endMin = parsedEnd !== null && parsedEnd > startMin ? parsedEnd : startMin + fallbackDuration;
  return { startMin, endMin };
}

export function getCalendarBounds(
  items: CalendarTimeItem[],
  defaultStartHour = 10,
  defaultEndHour = 22,
): { startHour: number; endHour: number; hourCount: number } {
  let startHour = defaultStartHour;
  let endHour = defaultEndHour;

  for (const item of items) {
    if (item.reservation_status === "CANCELLED" || item.status === "CANCELLED") continue;
    const range = getReservationTimeRangeMinutes(item);
    if (!range) continue;
    startHour = Math.min(startHour, Math.max(0, Math.floor(range.startMin / 60)));
    endHour = Math.max(endHour, Math.min(24, Math.ceil(range.endMin / 60)));
  }

  return {
    startHour,
    endHour,
    hourCount: Math.max(1, endHour - startHour),
  };
}

export function getReservationBlockMetrics(
  item: CalendarTimeItem,
  startHour: number,
  hourHeight: number,
  minHeight = 20,
): { top: number; height: number } {
  const range = getReservationTimeRangeMinutes(item);
  if (!range) {
    return { top: 0, height: minHeight };
  }
  const durationMinutes = Math.max(range.endMin - range.startMin, 1);
  const top = Math.max(0, ((range.startMin - startHour * 60) / 60) * hourHeight);
  const height = Math.max((durationMinutes / 60) * hourHeight, minHeight);
  return { top, height };
}

export function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}
