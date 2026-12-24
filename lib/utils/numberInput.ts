export function sanitizeNumericString(input: string, allowDecimal: boolean): string {
  if (!allowDecimal) {
    return input.replace(/[^\d]/g, "");
  }
  const stripped = input.replace(/[^\d.]/g, "");
  const firstDot = stripped.indexOf(".");
  if (firstDot === -1) {
    return stripped;
  }
  const intPart = stripped.slice(0, firstDot);
  const fracPart = stripped.slice(firstDot + 1).replace(/\./g, "");
  return `${intPart}.${fracPart}`;
}

export function clampNumericValue(value: number, min?: number, max?: number): number {
  let out = value;
  if (min !== undefined && out < min) out = min;
  if (max !== undefined && out > max) out = max;
  return out;
}

export function parseAndClampNumericString(
  raw: string,
  opts: { allowDecimal?: boolean; min?: number; max?: number } = {},
): number | null {
  const cleaned = sanitizeNumericString(raw, Boolean(opts.allowDecimal));
  if (cleaned === "" || cleaned === ".") {
    return null;
  }
  const parsed = opts.allowDecimal ? parseFloat(cleaned) : parseInt(cleaned, 10);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return clampNumericValue(parsed, opts.min, opts.max);
}
