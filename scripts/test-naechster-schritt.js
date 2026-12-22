import assert from "node:assert/strict";
import { naechsterSchritt } from "../lib/naechster-schritt.js";

function goal(id, text, marks = {}) {
  return {
    id,
    text,
    mark: {
      tiers: Object.fromEntries(
        Object.entries(marks).map(([tier, status]) => [tier, { status }])
      )
    }
  };
}

const linaThema = {
  id: "potenzen",
  name: "Potenzen und Wurzeln",
  subject: "Mathe",
  goals: [
    goal("g1", "Potenzen", { rookie: "sicher" }),
    goal("g2", "Zehnerpotenzen", { operator: "sicher" }),
    goal("g3", "Quadratwurzeln")
  ]
};

const lina = naechsterSchritt({ targetGrade: "3" }, linaThema);
assert.equal(lina.done, false);
assert.equal(lina.goalText, "Zehnerpotenzen");
assert.equal(lina.tier, "rookie");
assert.match(lina.reason, /Rookie/);

const kaddiThema = {
  id: "quadrat",
  name: "Quadratische Gleichungen",
  subject: "Mathe",
  goals: [
    goal("b1", "Binomische Formeln"),
    goal("b2", "Quadratische Ergänzung")
  ]
};
const kaddi = naechsterSchritt({ targetGrade: "3" }, kaddiThema);
assert.equal(kaddi.goalText, "Binomische Formeln");
assert.equal(kaddi.tier, "rookie");

const empty = naechsterSchritt({ targetGrade: "3" }, { id: "d", subject: "Deutsch", goals: [] });
assert.equal(empty, null);

const pyThema = {
  id: "pythagoras",
  name: "Satz des Pythagoras",
  subject: "Mathe",
  goals: [
    { ...goal("py-start", "startklar – Quadrieren und Wurzeln"), trainingWz: null },
    { ...goal("py1", "Satz des Pythagoras"), trainingWz: "py-01" },
    { ...goal("py2", "Hypotenuse und Kathete"), trainingWz: "py-02" }
  ]
};
const py = naechsterSchritt({ targetGrade: "3" }, pyThema);
assert.equal(py.goalText, "Satz des Pythagoras");
assert.equal(py.trainingWz, "py-01");

console.log("test-naechster-schritt: ok");
