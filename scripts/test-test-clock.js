import assert from "node:assert/strict";
import { findNextLesson, resolveTestClock } from "../lib/test-clock.js";
import { schoolDateTime } from "../lib/teacher-dashboard-signals.js";

{
  const real = schoolDateTime("2026-12-22", 17 * 60 + 40, "Europe/Berlin");
  const off = resolveTestClock(null, real);
  assert.equal(off.enabled, false);
  assert.equal(off.date, "2026-12-22");
}

{
  const real = schoolDateTime("2026-12-22", 17 * 60 + 40, "Europe/Berlin");
  const frozen = resolveTestClock(
    {
      enabled: true,
      running: false,
      sim_date: "2026-12-22",
      sim_time: "08:40",
      speed: 10
    },
    real
  );
  assert.equal(frozen.enabled, true);
  assert.equal(frozen.date, "2026-12-22");
  assert.equal(frozen.time, "08:40");
}

{
  const anchor = schoolDateTime("2026-12-22", 17 * 60 + 40, "Europe/Berlin");
  const later = new Date(anchor.getTime() + 2 * 60 * 1000);
  const running = resolveTestClock(
    {
      enabled: true,
      running: true,
      sim_date: "2026-12-22",
      sim_time: "08:40",
      speed: 10,
      anchor_real: anchor.toISOString()
    },
    later
  );
  assert.equal(running.time, "09:00");
}

{
  const next = findNextLesson(
    [
      { timeslot: "7.50-8.35", subject: "Mathe" },
      { timeslot: "8.40-9.25", subject: "Deutsch" },
      { timeslot: "9.30-10.15", subject: "Mathe" }
    ],
    8 * 60 + 40,
    { mathOnly: true }
  );
  assert.equal(next.timeslot, "9.30-10.15");
}

console.log("test-clock ok");
