/**
 * Ferien und Feiertage Baden-Württemberg.
 * Schultage sind Werktage außerhalb dieser Spannen.
 */

import { addBerlinDays, berlinWeekdayJs } from "./berlin-date.js";

const HOLIDAY_RANGES = [
  ["2026-03-30", "2026-04-11"],
  ["2026-05-26", "2026-06-06"],
  ["2026-07-30", "2026-09-12"],
  ["2026-10-26", "2026-10-31"],
  ["2026-12-23", "2027-01-09"],
  ["2027-03-25", "2027-04-03"],
  ["2027-05-18", "2027-05-29"],
  ["2027-07-29", "2027-09-11"],
  ["2027-11-02", "2027-11-06"],
  ["2027-12-23", "2028-01-08"]
];

const PUBLIC_HOLIDAYS = new Set([
  "2026-01-01",
  "2026-01-06",
  "2026-04-03",
  "2026-04-06",
  "2026-05-01",
  "2026-05-14",
  "2026-05-25",
  "2026-06-04",
  "2026-10-03",
  "2026-11-01",
  "2026-12-25",
  "2026-12-26",
  "2027-01-01",
  "2027-01-06",
  "2027-03-26",
  "2027-03-29",
  "2027-05-01",
  "2027-05-06",
  "2027-05-17",
  "2027-05-27",
  "2027-10-03",
  "2027-11-01",
  "2027-12-25",
  "2027-12-26"
]);

function inRange(iso, start, end) {
  return iso >= start && iso <= end;
}

export function isWeekend(iso) {
  const wd = berlinWeekdayJs(iso);
  return wd === 0 || wd === 6;
}

export function isHolidayOrBreak(iso) {
  const day = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  if (PUBLIC_HOLIDAYS.has(day)) return true;
  return HOLIDAY_RANGES.some(([start, end]) => inRange(day, start, end));
}

export function isSchoolDay(iso) {
  return !isWeekend(iso) && !isHolidayOrBreak(iso);
}

export function nextSchoolDayIso(iso) {
  let next = addBerlinDays(String(iso || "").slice(0, 10), 1);
  for (let i = 0; i < 21; i += 1) {
    if (isSchoolDay(next)) return next;
    next = addBerlinDays(next, 1);
  }
  return next;
}

export function previousSchoolDayIso(iso) {
  let prev = addBerlinDays(String(iso || "").slice(0, 10), -1);
  for (let i = 0; i < 21; i += 1) {
    if (isSchoolDay(prev)) return prev;
    prev = addBerlinDays(prev, -1);
  }
  return prev;
}

/** Schultage nach `from` (exklusiv) bis `to` (exklusiv). */
export function schoolDaysBetween(fromIso, toIso) {
  const from = String(fromIso || "").slice(0, 10);
  const to = String(toIso || "").slice(0, 10);
  if (!from || !to || from >= to) return 0;
  let count = 0;
  let cursor = addBerlinDays(from, 1);
  while (cursor < to) {
    if (isSchoolDay(cursor)) count += 1;
    cursor = addBerlinDays(cursor, 1);
  }
  return count;
}

/** Schultage von heute (inkl., falls Schultag) bis zum Tag vor der Klassenarbeit. */
export function schoolDaysLeft(todayIso, examIso) {
  const today = String(todayIso || "").slice(0, 10);
  const exam = String(examIso || "").slice(0, 10);
  if (!today || !exam || today > exam) return 0;
  let count = 0;
  let cursor = today;
  while (cursor < exam) {
    if (isSchoolDay(cursor)) count += 1;
    cursor = addBerlinDays(cursor, 1);
  }
  return count;
}

export function addSchoolDays(iso, days) {
  let cursor = String(iso || "").slice(0, 10);
  const n = Number(days) || 0;
  if (n === 0) return cursor;
  const step = n > 0 ? 1 : -1;
  let left = Math.abs(n);
  while (left > 0) {
    cursor = addBerlinDays(cursor, step);
    if (isSchoolDay(cursor)) left -= 1;
  }
  return cursor;
}

export function isPrepPhase(todayIso, examIso, prepSchoolDays = 5) {
  const today = String(todayIso || "").slice(0, 10);
  const exam = String(examIso || "").slice(0, 10);
  if (!today || !exam || today > exam) return false;
  const days = schoolDaysLeft(today, exam);
  return days <= Math.max(0, Number(prepSchoolDays) || 5);
}
