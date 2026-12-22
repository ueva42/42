/**
 * Testmodus-Uhr pro Klasse: festes Datum/Uhrzeit oder Zeitraffer.
 * Nur Klassen mit Testkonten. Echte Klassen behalten die echte Uhr.
 */

import { berlinClock, parseTimeslot, schoolDateTime } from "./teacher-dashboard-signals.js";
import { addBerlinDays, berlinWeekdayJs } from "./berlin-date.js";
import { isSchoolDay, nextSchoolDayIso } from "./school-calendar-bw.js";
import { TEACHER_DASHBOARD_CONFIG } from "./teacher-dashboard-config.js";

const TIME_ZONE = TEACHER_DASHBOARD_CONFIG.schoolTimeZone || "Europe/Berlin";
const SPEEDS = new Set([1, 5, 10, 20]);

export async function migrateTestClockTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_test_clock (
      class_id INTEGER PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE,
      school_id INTEGER,
      enabled BOOLEAN NOT NULL DEFAULT FALSE,
      sim_date DATE,
      sim_time TEXT,
      running BOOLEAN NOT NULL DEFAULT FALSE,
      speed INTEGER NOT NULL DEFAULT 10,
      anchor_real TIMESTAMPTZ,
      updated_at TIMESTAMP DEFAULT NOW(),
      updated_by INTEGER
    )
  `);
}

function padTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseSimTime(raw) {
  const match = String(raw || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

function normalizeSpeed(value) {
  const n = Number(value);
  return SPEEDS.has(n) ? n : 10;
}

function isoDate(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(value);
  }
  const str = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : null;
}

export function resolveTestClock(row, realNow = new Date()) {
  if (!row || row.enabled !== true) {
    const clock = berlinClock(realNow, TIME_ZONE);
    return {
      enabled: false,
      running: false,
      speed: 10,
      date: clock.iso,
      time: padTime(clock.minutes),
      minutes: clock.minutes,
      now: realNow
    };
  }
  const speed = normalizeSpeed(row.speed);
  let date = isoDate(row.sim_date);
  let minutes = parseSimTime(row.sim_time);
  if (!date || minutes == null) {
    const clock = berlinClock(realNow, TIME_ZONE);
    date = date || clock.iso;
    minutes = minutes == null ? clock.minutes : minutes;
  }
  if (row.running === true && row.anchor_real) {
    const anchor = new Date(row.anchor_real);
    if (!Number.isNaN(anchor.getTime())) {
      const elapsedMin = Math.max(0, (realNow.getTime() - anchor.getTime()) / 60000) * speed;
      minutes += elapsedMin;
      while (minutes >= 24 * 60) {
        minutes -= 24 * 60;
        date = addBerlinDays(date, 1);
      }
    }
  }
  minutes = Math.floor(minutes);
  const now = schoolDateTime(date, minutes, TIME_ZONE) || realNow;
  return {
    enabled: true,
    running: row.running === true,
    speed,
    date,
    time: padTime(minutes),
    minutes,
    now
  };
}

export async function classAllowsTestClock(pool, classId) {
  const id = Number(classId);
  if (!id) return false;
  const r = await pool.query(
    `
    SELECT 1
    FROM users
    WHERE class_id = $1
      AND role = 'student'
      AND COALESCE(is_test_account, FALSE) = TRUE
    LIMIT 1
  `,
    [id]
  );
  if (r.rows.length) return true;
  const cls = await pool.query(`SELECT name FROM classes WHERE id = $1 LIMIT 1`, [id]);
  return /test/i.test(String(cls.rows[0]?.name || ""));
}

export async function loadClassTestClockRow(pool, classId) {
  const r = await pool.query(`SELECT * FROM class_test_clock WHERE class_id = $1 LIMIT 1`, [
    Number(classId)
  ]);
  return r.rows[0] || null;
}

export async function resolveClassClock(pool, classId, realNow = new Date()) {
  if (!classId) return resolveTestClock(null, realNow);
  if (!(await classAllowsTestClock(pool, classId))) return resolveTestClock(null, realNow);
  const row = await loadClassTestClockRow(pool, classId);
  return resolveTestClock(row, realNow);
}

export async function resolveStudentClock(pool, studentId, realNow = new Date()) {
  const r = await pool.query(`SELECT class_id FROM users WHERE id = $1 LIMIT 1`, [studentId]);
  return resolveClassClock(pool, r.rows[0]?.class_id, realNow);
}

async function upsertClock(pool, classId, schoolId, patch, userId) {
  const current = (await loadClassTestClockRow(pool, classId)) || {};
  const next = {
    enabled: patch.enabled ?? current.enabled ?? false,
    sim_date: patch.sim_date ?? isoDate(current.sim_date),
    sim_time: patch.sim_time ?? current.sim_time ?? null,
    running: patch.running ?? current.running ?? false,
    speed: normalizeSpeed(patch.speed ?? current.speed ?? 10),
    anchor_real: patch.anchor_real === undefined ? current.anchor_real || null : patch.anchor_real
  };
  await pool.query(
    `
    INSERT INTO class_test_clock (
      class_id, school_id, enabled, sim_date, sim_time, running, speed, anchor_real, updated_at, updated_by
    ) VALUES ($1,$2,$3,$4::date,$5,$6,$7,$8,NOW(),$9)
    ON CONFLICT (class_id) DO UPDATE SET
      school_id = EXCLUDED.school_id,
      enabled = EXCLUDED.enabled,
      sim_date = EXCLUDED.sim_date,
      sim_time = EXCLUDED.sim_time,
      running = EXCLUDED.running,
      speed = EXCLUDED.speed,
      anchor_real = EXCLUDED.anchor_real,
      updated_at = NOW(),
      updated_by = EXCLUDED.updated_by
  `,
    [
      Number(classId),
      schoolId || null,
      next.enabled === true,
      next.sim_date,
      next.sim_time,
      next.running === true,
      next.speed,
      next.anchor_real,
      userId || null
    ]
  );
  return resolveClassClock(pool, classId);
}

function freezeResolved(resolved, realNow = new Date()) {
  return {
    enabled: true,
    sim_date: resolved.date,
    sim_time: resolved.time,
    running: false,
    anchor_real: realNow
  };
}

async function loadDaySlots(pool, classId, iso) {
  const weekday = berlinWeekdayJs(iso);
  if (!weekday) return [];
  const r = await pool.query(
    `
    SELECT timeslot, subject
    FROM timetables
    WHERE class_id = $1 AND weekday = $2
    ORDER BY timeslot ASC
  `,
    [classId, weekday]
  );
  return r.rows.filter((row) => {
    const subject = String(row.subject || "").trim().toLowerCase();
    return subject && subject !== "frei";
  });
}

export function findNextLesson(slots, afterMinutes, { mathOnly = false } = {}) {
  const list = (slots || [])
    .map((slot) => {
      const parsed = parseTimeslot(slot.timeslot);
      return parsed
        ? { timeslot: slot.timeslot, subject: slot.subject, start: parsed.start }
        : null;
    })
    .filter(Boolean)
    .filter((slot) => !mathOnly || String(slot.subject || "").trim().toLowerCase() === "mathe")
    .sort((a, b) => a.start - b.start);
  return list.find((slot) => slot.start > afterMinutes) || null;
}

async function jumpToNextLesson(pool, classId, resolved, { mathOnly = false } = {}) {
  let date = resolved.date;
  let after = resolved.minutes;
  for (let i = 0; i < 10; i += 1) {
    const slots = await loadDaySlots(pool, classId, date);
    const next = findNextLesson(slots, after, { mathOnly });
    if (next) {
      return { date, time: padTime(next.start), subject: next.subject, timeslot: next.timeslot };
    }
    date = nextSchoolDayIso(date);
    after = -1;
    if (!isSchoolDay(date)) date = nextSchoolDayIso(date);
  }
  return null;
}

export async function applyTestClockAction(pool, { classId, schoolId, userId, body = {} }) {
  const action = String(body.action || "set").trim();
  const realNow = new Date();
  const current = await resolveClassClock(pool, classId, realNow);
  const speed = normalizeSpeed(body.speed ?? current.speed);

  if (action === "off") {
    return upsertClock(
      pool,
      classId,
      schoolId,
      { enabled: false, running: false, anchor_real: realNow },
      userId
    );
  }

  if (action === "set") {
    const date = isoDate(body.date) || current.date;
    const minutes = parseSimTime(body.time);
    if (minutes == null) {
      const err = new Error("Bitte eine Uhrzeit wählen.");
      err.status = 400;
      throw err;
    }
    return upsertClock(
      pool,
      classId,
      schoolId,
      {
        enabled: true,
        sim_date: date,
        sim_time: padTime(minutes),
        running: false,
        speed,
        anchor_real: realNow
      },
      userId
    );
  }

  if (action === "nextLesson" || action === "nextMath") {
    const jump = await jumpToNextLesson(pool, classId, current.enabled ? current : resolveTestClock(null, realNow), {
      mathOnly: action === "nextMath"
    });
    if (!jump) {
      const err = new Error(
        action === "nextMath" ? "Keine nächste Mathestunde im Plan." : "Keine nächste Stunde im Plan."
      );
      err.status = 400;
      throw err;
    }
    return upsertClock(
      pool,
      classId,
      schoolId,
      {
        enabled: true,
        sim_date: jump.date,
        sim_time: jump.time,
        running: false,
        speed,
        anchor_real: realNow
      },
      userId
    );
  }

  if (action === "start") {
    const frozen = current.enabled ? current : resolveTestClock(null, realNow);
    return upsertClock(
      pool,
      classId,
      schoolId,
      {
        enabled: true,
        sim_date: frozen.date,
        sim_time: frozen.time,
        running: true,
        speed,
        anchor_real: realNow
      },
      userId
    );
  }

  if (action === "stop") {
    const frozen = freezeResolved(current.enabled ? current : resolveTestClock(null, realNow), realNow);
    return upsertClock(pool, classId, schoolId, { ...frozen, speed }, userId);
  }

  const err = new Error("Unbekannte Aktion.");
  err.status = 400;
  throw err;
}

export function publicClockPayload(resolved, extra = {}) {
  return {
    enabled: resolved.enabled === true,
    running: resolved.running === true,
    speed: resolved.speed,
    date: resolved.date,
    time: resolved.time,
    minutes: resolved.minutes,
    ...extra
  };
}
