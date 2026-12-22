import assert from "node:assert/strict";
import { istTestkonto } from "../lib/test-account.js";
import { extractHelpFromCheck } from "../lib/teacher-matrix.js";
import { isExplicitHelpRequest } from "../lib/teacher-insights.js";

assert.equal(istTestkonto("Testschülerin"), true);
assert.equal(istTestkonto("Test Schueler"), true);
assert.equal(istTestkonto("t3"), true);
assert.equal(istTestkonto("Lina"), false);
assert.equal(istTestkonto("zeit1"), false);
assert.equal(istTestkonto("zeit1", [], true), true);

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
