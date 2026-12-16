export function formatPrice(value: number): string {
  return `Rp ${value.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  return `${hours}h ${rest}m`;
}

export function formatDurationShort(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function sumDurations(services: { durationMinutes?: number; duration_minutes?: number }[]): number {
  return services.reduce((total, service) => total + (service.duration_minutes ?? service.durationMinutes ?? 0), 0);
}

export function sumPrices(services: { price: number | string }[]): number {
  return services.reduce((total, service) => {
    const p = typeof service.price === 'string' ? parseFloat(service.price) : service.price;
    return total + (isNaN(p) ? 0 : p);
  }, 0);
}

export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const total = hours * 60 + mins + minutes;
  const nextHours = Math.floor(total / 60) % 24;
  const nextMins = total % 60;
  return `${String(nextHours).padStart(2, "0")}:${String(nextMins).padStart(2, "0")}`;
}

export const JAKARTA_TIMEZONE = "Asia/Jakarta";

export function jakartaISODate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function todayJakartaISO(): string {
  return jakartaISODate(new Date());
}

function parseDateInput(dateInput: string | Date): Date {
  if (typeof dateInput !== "string") return dateInput;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return new Date(`${dateInput}T00:00:00+07:00`);
  }
  return new Date(dateInput);
}

export function formatDateDDMMYYYY(dateInput: string | Date): string {
  if (typeof dateInput === "string") {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput.trim());
    if (dateOnly) {
      return `${dateOnly[3]}-${dateOnly[2]}-${dateOnly[1]}`;
    }
  }
  const date = parseDateInput(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const dd = parts.find((p) => p.type === "day")?.value ?? "01";
  const mm = parts.find((p) => p.type === "month")?.value ?? "01";
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "1970";
  return `${dd}-${mm}-${yyyy}`;
}

export function formatDateTimeDDMMYYYY(dateInput: string | Date): string {
  const date = parseDateInput(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const dd = parts.find((p) => p.type === "day")?.value ?? "01";
  const mm = parts.find((p) => p.type === "month")?.value ?? "01";
  const yyyy = parts.find((p) => p.type === "year")?.value ?? "1970";
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mi = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${dd}-${mm}-${yyyy} ${hh}:${mi}`;
}
