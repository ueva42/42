/**
 * Themenbezogene Lernstrategien je Unterthema.
 * 2–3 kurze Ich-Sätze. Greifen, wenn am Ziel noch keine eigenen Strategien stehen.
 */
import { parseStrategien } from "./naechster-schritt.js";

const BY_WZ = {
  "pw-01": [
    "Ich schreibe zuerst Basis und Exponent getrennt auf.",
    "Ich rechne die Potenz als wiederholte Multiplikation.",
    "Ich prüfe das Ergebnis mit einer zweiten Darstellung."
  ],
  "pw-02": [
    "Ich zähle die Stellen, um die das Komma wandert.",
    "Ich schreibe die Zahl zuerst als Produkt mit einer Zehnerpotenz.",
    "Ich prüfe, ob Normalform und Zehnerpotenz denselben Wert haben."
  ],
  "pw-03": [
    "Ich suche die Quadratzahl, die zur Wurzel passt.",
    "Ich prüfe das Ergebnis durch Quadrieren.",
    "Ich entscheide, ob ich die Wurzel exakt oder gerundet angebe."
  ],
  "pw-04": [
    "Ich schreibe Produkt oder Quotient zuerst unter eine gemeinsame Wurzel.",
    "Ich vereinfache die Zahlen unter der Wurzel, bevor ich weiterrechne.",
    "Ich prüfe das Ergebnis, indem ich die vereinfachte Wurzel wieder quadriere."
  ],
  "pw-05": [
    "Ich prüfe zuerst, ob die Wurzeln gleich sind.",
    "Ich fasse nur gleiche Wurzelterme zusammen.",
    "Ich rechne mit den Vorfaktoren und lasse die Wurzel stehen."
  ],
  "pw-06": [
    "Ich zerlege die Zahl unter der Wurzel in einen Quadratfaktor und einen Rest.",
    "Ich ziehe den Quadratfaktor als Zahl vor die Wurzel.",
    "Ich prüfe, ob unter der Wurzel noch ein Quadratfaktor steckt."
  ],
  "pw-07": [
    "Ich erkenne zuerst, welche Rechenart die Aufgabe verlangt.",
    "Ich rechne in der richtigen Reihenfolge und vereinfache zwischendurch.",
    "Ich prüfe das Ergebnis mit einer Gegenrechnung."
  ],
  "py-01": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "py-02": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "py-03": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "py-04": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "py-05": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ]
};

const BY_NAME = {
  potenzen: BY_WZ["pw-01"],
  zehnerpotenzen: BY_WZ["pw-02"],
  quadratwurzeln: BY_WZ["pw-03"],
  "quadratwurzeln multiplizieren und dividieren": BY_WZ["pw-04"],
  "quadratwurzeln addieren und subtrahieren": BY_WZ["pw-05"],
  "teilweises wurzelziehen": BY_WZ["pw-06"],
  "alle rechenarten zusammen": BY_WZ["pw-07"],
  "lichtquellen und sehvorgang": [
    "Ich unterscheide zuerst Lichtsender und Lichtempfänger.",
    "Ich prüfe, ob die Lichtquelle natürlich oder künstlich ist.",
    "Ich erkläre den Sehvorgang: Sender, Gegenstand, Auge."
  ],
  "ausbreitung von licht i – in alle richtungen": [
    "Ich zeichne von der Lampe Strahlen in mehrere Richtungen.",
    "Ich prüfe, von welchen Plätzen die Lampe sichtbar ist.",
    "Ich erkläre mit den Strahlen, warum der Raum hell wird."
  ],
  "ausbreitung von licht ii – geradlinig": [
    "Ich zeichne das Licht als gerade Strahlen.",
    "Ich prüfe, ob ein Hindernis den Strahl stoppt.",
    "Ich erkläre Schatten mit dem geraden Strahlenverlauf."
  ],
  "satz des pythagoras": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "hypotenuse und kathete": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "pythagoras in flächen": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ],
  "pythagoras in körpern": [
    "Ich markiere den rechten Winkel und die Hypotenuse gegenüber.",
    "Ich zeichne eine Skizze mit Hilfslinie.",
    "Ich quadriere zuerst und addiere dann."
  ]
};

function normalizeName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function defaultTopicStrategies({ trainingWz, goalText, text } = {}) {
  const wz = String(trainingWz || "").trim();
  if (wz && BY_WZ[wz]) return [...BY_WZ[wz]];
  const name = normalizeName(goalText || text);
  if (name && BY_NAME[name]) return [...BY_NAME[name]];
  return [];
}

export function resolveGoalStrategien(stored, goal = {}) {
  const parsed = parseStrategien(stored);
  if (parsed.length) return parsed;
  return defaultTopicStrategies(goal);
}

export { BY_WZ as TOPIC_STRATEGIES_BY_WZ, BY_NAME as TOPIC_STRATEGIES_BY_NAME };
