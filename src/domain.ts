export const eventTypes = ["points", "wmkc", "practice", "non_points", "special", "closed", "rain_date"] as const;
export type EventType = (typeof eventTypes)[number];
export type RaceEvent = { id: string; date: string; title: string; type: EventType; start_time: string | null; end_time: string | null; notes: string; status: "scheduled" | "cancelled"; points_multiplier: number };
export const eventLabels: Record<EventType, string> = { points: "ELKT points race", wmkc: "WMKC race", practice: "Open practice", non_points: "Non-points race", special: "Special event", closed: "Track closed", rain_date: "Rain date" };
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function validateEvent(input: unknown): Omit<RaceEvent, "id"> | null {
  if (!input || typeof input !== "object") return null;
  const x = input as Record<string, unknown>;
  const time = (v: unknown): v is string | null => v === null || (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
  if (!validDate(x.date) || typeof x.title !== "string" || !x.title.trim() || x.title.length > 160 || !eventTypes.includes(x.type as EventType) || !time(x.start_time) || !time(x.end_time) || typeof x.notes !== "string" || x.notes.length > 2000 || (x.status !== "scheduled" && x.status !== "cancelled") || (x.points_multiplier !== 1 && x.points_multiplier !== 2)) return null;
  if (x.start_time && x.end_time && x.end_time <= x.start_time) return null;
  if (x.type !== "points" && x.points_multiplier !== 1) return null;
  return { date: x.date, title: x.title.trim(), type: x.type as EventType, start_time: x.start_time, end_time: x.end_time, notes: x.notes.trim(), status: x.status, points_multiplier: x.points_multiplier };
}
export function championshipTotal(scores: readonly (number | null)[], count: number): number {
  if (!Number.isInteger(count) || count < 0 || scores.some(s => s !== null && (!Number.isSafeInteger(s) || s < 0))) throw new Error("Invalid scoring input");
  return scores.filter((s): s is number => s !== null).sort((a,b) => b-a).slice(0,count).reduce((a,b) => a+b,0);
}
