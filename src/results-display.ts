// Historical spreadsheets may export whole numbers as strings such as "125.0".
 // Keep the source values and scoring arithmetic unchanged.
export function displayPoints(value: string | number | null | undefined, fallback = "—"): string {
  if (value == null || value === "") return fallback;
  if (typeof value === "number") return Number.isFinite(value) ? String(Math.round(value)) : fallback;
  const trimmed = value.trim();
  if (/^[+-]?\d+(?:\.\d+)?$/.test(trimmed) && Number.isFinite(Number(trimmed))) return String(Math.round(Number(trimmed)));
  return value;
}

// Kart numbers are identifiers: preserve leading zeroes, suffixes and nonnumeric values.
export function displayKart(value: string): string {
  return value.replace(/^(\d+)\.0+$/, "$1");
}
