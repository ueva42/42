import assert from "node:assert/strict";
import { istTestkonto, rosterForClassView } from "../lib/test-account.js";
import { extractHelpFromCheck } from "../lib/teacher-matrix.js";
import { isExplicitHelpRequest } from "../lib/teacher-insights.js";

assert.equal(istTestkonto("Testschülerin"), true);
assert.equal(istTestkonto("Test Schueler"), true);
assert.equal(istTestkonto("t3"), true);
assert.equal(istTestkonto("Lina"), false);
assert.equal(istTestkonto("zeit1"), false);
assert.equal(istTestkonto("zeit1", [], true), true);

{
  const mixed = rosterForClassView([
    { id: 1, name: "Lina", istTestkonto: false },
    { id: 2, name: "zeit1", istTestkonto: true }
  ]);
  assert.equal(mixed.pureTestClass, false);
  assert.deepEqual(mixed.students.map((row) => row.name), ["Lina"]);
  assert.deepEqual(mixed.testStudents.map((row) => row.name), ["zeit1"]);
}

{
  const pure = rosterForClassView([
    { id: 2, name: "zeit1", istTestkonto: true },
    { id: 3, name: "zeit2", istTestkonto: true },
    { id: 4, name: "zeit3", istTestkonto: true }
  ]);
  assert.equal(pure.pureTestClass, true);
  assert.deepEqual(pure.students.map((row) => row.name), ["zeit1", "zeit2", "zeit3"]);
  assert.deepEqual(pure.testStudents, []);
}

assert.equal(isExplicitHelpRequest("Teilweise, ich brauche noch Hilfe."), false);
assert.equal(isExplicitHelpRequest("Ich frage gezielt nach Hilfe."), true);
assert.equal(
  extractHelpFromCheck({
    understands: "Teilweise, ich brauche noch Hilfe.",
    next_step_answer: "Ich nutze meinen Plan B.",
    created_at: "2026-12-22T10:00:00Z"
  }),
  null
);
assert.ok(
  extractHelpFromCheck({
    next_step_answer: "Ich frage gezielt nach Hilfe.",
    created_at: "2026-12-22T10:00:00Z"
  })
);

console.log("test-account ok");
