/**
 * Themenstrategien: Defaults und Vorrang gespeicherter Sätze.
 * Ausführen: node scripts/test-topic-strategies.js
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  defaultTopicStrategies,
  resolveGoalStrategien
} from "../lib/topic-strategies.js";
import { demoMatheCatalogDefinition } from "../lib/demo-seed.js";

const zehner = defaultTopicStrategies({ trainingWz: "pw-02" });
assert.equal(zehner.length, 3);
assert.match(zehner[0], /Komma wandert/);

assert.deepEqual(
  defaultTopicStrategies({ goalText: "Zehnerpotenzen" }),
  zehner
);
assert.deepEqual(defaultTopicStrategies({ goalText: "Unbekanntes Ziel" }), []);

assert.deepEqual(
  resolveGoalStrategien(["Eigene Strategie"], { trainingWz: "pw-02" }),
  ["Eigene Strategie"]
);
assert.deepEqual(resolveGoalStrategien("", { trainingWz: "pw-01" }).length, 3);
assert.deepEqual(
  resolveGoalStrategien(null, { goalText: "Lichtquellen und Sehvorgang" }).length,
  3
);

const demo = demoMatheCatalogDefinition();
for (const row of demo.rows) {
  assert.equal(Array.isArray(row.strategien), true, row.unterthema);
  assert.equal(row.strategien.length >= 2, true, row.unterthema);
}

const client = readFileSync(new URL("../public/js/topic-strategies.js", import.meta.url), "utf8");
for (const sentence of zehner) {
  assert.equal(client.includes(sentence), true, sentence);
}

console.log("topic-strategies ok");
