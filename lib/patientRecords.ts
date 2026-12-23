import type { DecodedIdToken } from "firebase-admin/auth";

export const VISIT_STATUSES = [
  "Waiting",
  "Completed",
  "Cancelled",
] as const;

export const LEGACY_VISIT_STATUSES = [
  ...VISIT_STATUSES,
  "In Consultation",
] as const;

export const FOLLOW_UP_STATUSES = [
  "Scheduled",
  "Visited",
  "Missed",
  "Cancelled",
] as const;

export const GENDERS = ["Female", "Male", "Other", "Prefer not to say"] as const;

export function normalizeMobileNumber(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function clinicTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function auditName(user: DecodedIdToken): string {
  return user.name || user.email || user.uid;
}

export function serializeTimestamp(value: unknown): string | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate().toISOString();
  }
  return typeof value === "string" ? value : null;
}
