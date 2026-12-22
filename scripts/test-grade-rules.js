import assert from "node:assert/strict";
import {
  TARGET_GRADE_RULES,
  achievedGradeFromCounts,
  istPflichtMission,
  recommendedCounts
} from "../lib/grade-rules.js";
import { naechsterSchritt } from "../lib/naechster-schritt.js";
import { isSchoolDay, nextSchoolDayIso, schoolDaysBetween, schoolDaysLeft, isPrepPhase } from "../lib/school-calendar-bw.js";

assert.deepEqual(TARGET_GRADE_RULES["3"], { rookie: 1, operator: 0.8, street_legend: 0 });
assert.deepEqual(recommendedCounts(5, "3"), { rookie: 5, operator: 4, street_legend: 0 });
assert.equal(istPflichtMission({ text: "startklar – Quadrieren und Wurzeln" }), false);
assert.equal(istPflichtMission({ text: "Fit für die Klassenarbeit", trainingWz: "py-05" }), false);
assert.equal(istPflichtMission({ text: "Pythagoras in Flächen", trainingWz: "py-03" }), true);

assert.equal(isSchoolDay("2026-12-22"), true);
assert.equal(isSchoolDay("2026-12-25"), false);
assert.equal(isSchoolDay("2027-01-01"), false);
assert.equal(nextSchoolDayIso("2026-12-22"), "2027-01-11");
assert.equal(schoolDaysBetween("2026-12-22", "2027-01-07"), 0);
assert.equal(schoolDaysLeft("2026-12-16", "2027-01-07"), 5);
assert.equal(schoolDaysLeft("2026-12-15", "2027-01-07"), 6);
assert.equal(isPrepPhase("2026-12-16", "2027-01-07", 5), true);
assert.equal(isPrepPhase("2026-12-15", "2027-01-07", 5), false);

function goal(id, text, marks = {}, extra = {}) {
  return {
    id,
    text,
    ...extra,
    mark: {
      tiers: Object.fromEntries(Object.entries(marks).map(([tier, status]) => [tier, { status }]))
    }
  };
}

const afterRookie = naechsterSchritt(
  { targetGrade: "3" },
  {
    id: "py",
    name: "Satz des Pythagoras",
    subject: "Mathe",
    goals: [
      goal("py1", "Satz des Pythagoras", { rookie: "sicher" }, { trainingWz: "py-01" }),
      goal("py2", "Hypotenuse und Kathete", { rookie: "sicher" }, { trainingWz: "py-02" }),
      goal("py3", "Pythagoras in Flächen", { rookie: "sicher" }, { trainingWz: "py-03" }),
      goal("py4", "Pythagoras in Körpern", { rookie: "sicher" }, { trainingWz: "py-04" }),
      goal("py5", "Fit für die Klassenarbeit", {}, { trainingWz: "py-05", kind: "vorbereitung" })
    ]
  }
);
assert.equal(afterRookie.done, false);
assert.equal(afterRookie.tier, "operator");
assert.match(afterRookie.reason, /Operator/);
assert.equal(afterRookie.currentGrade, "4");
assert.equal(achievedGradeFromCounts(4, { rookie: 4, operator: 0, street_legend: 0 }), "4");
assert.equal(achievedGradeFromCounts(4, { rookie: 4, operator: 4, street_legend: 0 }), "3");

const prepReady = naechsterSchritt(
  { targetGrade: "3", today: "2026-12-16" },
  {
    id: "py",
    name: "Satz des Pythagoras",
    subject: "Mathe",
    prepSchoolDays: 5,
    checkpoints: [{ checkpointDate: "2027-01-07", checkpointType: "klassenarbeit" }],
    goals: [
      goal("py1", "Satz des Pythagoras", { rookie: "sicher", operator: "sicher" }, { trainingWz: "py-01" }),
      goal("py2", "Hypotenuse und Kathete", { rookie: "sicher", operator: "sicher" }, { trainingWz: "py-02" }),
      goal("py3", "Pythagoras in Flächen", { rookie: "sicher", operator: "sicher" }, { trainingWz: "py-03" }),
      goal("py4", "Pythagoras in Körpern", { rookie: "sicher", operator: "sicher" }, { trainingWz: "py-04" }),
      goal("py5", "Fit für die Klassenarbeit", {}, { trainingWz: "py-05", kind: "vorbereitung" })
    ]
  }
);
assert.equal(prepReady.goalText, "Fit für die Klassenarbeit");
assert.equal(prepReady.prepPhase, true);

const pyPrepGoals = [
  goal("py1", "Satz des Pythagoras", { rookie: "sicher" }, { trainingWz: "py-01" }),
  goal("py2", "Hypotenuse und Kathete", {}, { trainingWz: "py-02" }),
  goal("py3", "Pythagoras in Flächen", {}, { trainingWz: "py-03" }),
  goal("py4", "Pythagoras in Körpern", {}, { trainingWz: "py-04" }),
  goal("py5", "Fit für die Klassenarbeit", {}, { trainingWz: "py-05", kind: "vorbereitung" })
];
const prepStart = naechsterSchritt(
  { targetGrade: "3.5", today: "2027-01-11" },
  {
    id: "py",
    name: "Satz des Pythagoras",
    subject: "Mathe",
    prepSchoolDays: 5,
    checkpoints: [{ checkpointDate: "2027-01-18", checkpointType: "klassenarbeit" }],
    goals: pyPrepGoals
  }
);
assert.equal(schoolDaysLeft("2027-01-11", "2027-01-18"), 5);
assert.equal(prepStart.goalText, "Hypotenuse und Kathete");
assert.equal(prepStart.fitCard?.text, "Fit-Check: Wo stehst du vor der Klassenarbeit?");

const lastDay = naechsterSchritt(
  { targetGrade: "3.5", today: "2027-01-15" },
  {
    id: "py",
    name: "Satz des Pythagoras",
    subject: "Mathe",
    prepSchoolDays: 5,
    checkpoints: [{ checkpointDate: "2027-01-18", checkpointType: "klassenarbeit" }],
    goals: pyPrepGoals
  }
);
assert.equal(schoolDaysLeft("2027-01-15", "2027-01-18"), 1);
assert.equal(lastDay.goalText, "Fit für die Klassenarbeit");

const threeDays = naechsterSchritt(
  { targetGrade: "3.5", today: "2027-01-13", fitCheckDone: false },
  {
    id: "py",
    name: "Satz des Pythagoras",
    subject: "Mathe",
    prepSchoolDays: 5,
    checkpoints: [{ checkpointDate: "2027-01-18", checkpointType: "klassenarbeit" }],
    goals: pyPrepGoals
  }
);
assert.equal(schoolDaysLeft("2027-01-13", "2027-01-18"), 3);
assert.equal(threeDays.goalText, "Fit für die Klassenarbeit");

console.log("grade-rules ok");
