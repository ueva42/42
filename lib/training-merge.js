/**
 * Trainingsstand: prüfen, mischen, CORS, Thema → Was-Ziele.
 * Keine Datenbank, keine Namen. Adressen kommen aus trainingscenter-links.js.
 */
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import {
  TRAININGSCENTER_URL,
  TRAININGSCENTER_ORIGIN,
  TRAINING_ORIGIN_LEGACY,
  TRAININGSCENTER_LINKS,
  linkForName,
  linkForOrdnerHalt,
  linkForWz,
  rewriteOldExerciseUrl,
  trainingscenterArchivUrl,
  trainingscenterMapUrl,
  trainingscenterMissionUrl,
  trainingscenterTopicUrl,
  urlForTrainingscenterLink
} from "./trainingscenter-links.js";

export { rewriteOldExerciseUrl };

export const TRAINING_THEMA = "funktionen";
export const POTENZEN_THEMA = "potenzen";
export const QG_THEMA = "quadratische-gleichungen";
export const TRIG_THEMA = "trigonometrie";
export const PY_THEMA = "pythagoras";
export { TRAININGSCENTER_URL, TRAININGSCENTER_ORIGIN, TRAINING_ORIGIN_LEGACY };
export const TRAINING_ORIGIN = TRAININGSCENTER_ORIGIN;
export const TRAINING_BASE = `${TRAININGSCENTER_URL}/`;
export const SICHER_AB = 6;
export const TIERS = ["rookie", "operator", "streetLegend"];
export const TIER_GRADE_KEY = {
  rookie: "rookie",
  operator: "operator",
  streetLegend: "street_legend"
};
export const TIER_LABEL = {
  rookie: "Rookie",
  operator: "Operator",
  streetLegend: "Street Legend"
};

const GRADE_KEYS = ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6"];
const LEGACY_GRADES = {
  "1-": "1.5",
  "2+": "1.5",
  "2-": "2.5",
  "3+": "2.5",
  "3-": "3.5",
  "4+": "3.5",
  "4-": "4.5",
  "5+": "4.5",
  "5-": "5.5"
};
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const STATION_PATH_RE =
  /^(?:funktionen|potenzen|quadratische-gleichungen|trigonometrie|pythagoras)\/[a-z0-9-]+\/$/;
/** Gedankenstrich, Halbgeviert, Minus. Bindestrich bleibt und ist das Vergleichszeichen. */
export const GOAL_DASH_SQL_CLASS = "\u2010\u2011\u2012\u2013\u2014\u2015\u2212";
const GOAL_DASH_RE = new RegExp(`[${GOAL_DASH_SQL_CLASS}]`, "g");
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_RE =
  /^([0-9A-Z]+(?:-[0-9A-Z]+)*?)-?R(\d)(\d)-?OP(\d)(\d)-?SL(\d)(\d)-?K([01])-?I([0-3])([0-3])([0-3])-?([A-Z2-9]{2})$/;
const ICH_FROM_CODE = [null, "noch-nicht", "teilweise", "sicher"];

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../data");
const halteFiles = {
  [TRAINING_THEMA]: join(dataDir, "halte-funktionen.json"),
  [POTENZEN_THEMA]: join(dataDir, "halte-potenzen.json"),
  [QG_THEMA]: join(dataDir, "halte-quadratische-gleichungen.json"),
  [TRIG_THEMA]: join(dataDir, "halte-trigonometrie.json"),
  [PY_THEMA]: join(dataDir, "halte-pythagoras.json")
};

const halteCache = new Map();

function isKnownTrainingThema(thema) {
  return (
    thema === TRAINING_THEMA ||
    thema === POTENZEN_THEMA ||
    thema === QG_THEMA ||
    thema === TRIG_THEMA ||
    thema === PY_THEMA
  );
}

export function loadHalte(thema = TRAINING_THEMA) {
  if (!isKnownTrainingThema(thema)) return [];
  if (!halteCache.has(thema)) {
    const parsed = JSON.parse(readFileSync(halteFiles[thema], "utf8"));
    halteCache.set(
      thema,
      parsed.map((item) => ({
        n: item.n,
        name: item.name,
        wz: item.wz,
        url: item.url
      }))
    );
  }
  return halteCache.get(thema);
}

export function wzForThema(thema) {
  if (!isKnownTrainingThema(thema)) return new Set();
  return new Set(loadHalte(thema).map((item) => item.wz));
}

export function trainingAllowOrigin(origin) {
  if (origin === TRAININGSCENTER_ORIGIN || origin === TRAINING_ORIGIN_LEGACY) return origin;
  return "";
}

export function applyTrainingCors(req, res) {
  const origin = String(req.headers?.origin || "");
  res.setHeader("Vary", "Origin");
  const allow = trainingAllowOrigin(origin);
  if (allow) res.setHeader("Access-Control-Allow-Origin", allow);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Cache-Control", "no-store");
}

export function isTrainingToken(token) {
  return typeof token === "string" && TOKEN_RE.test(token);
}

function integerInRange(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 999;
}

export function normalizeIchKann(value) {
  if (value == null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, value: null };
  const key = value.trim().toLowerCase().replace(/\s+/g, "-");
  if (key === "sicher" || key === "teilweise" || key === "noch-nicht") {
    return { ok: true, value: key };
  }
  return { ok: false, value: null };
}

export function validatePayload(body, options = {}) {
  const requireToken = options.requireToken !== false;
  const allowedWz = options.allowedWz || wzForThema(TRAINING_THEMA);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "json" };
  }
  if (body.v !== 1) return { ok: false, error: "version" };
  if (requireToken) {
    if (!isTrainingToken(body.token)) return { ok: false, error: "token" };
  } else if (body.token != null && body.token !== "" && !isTrainingToken(body.token)) {
    return { ok: false, error: "token" };
  }
  if (typeof body.wz !== "string" || !allowedWz.has(body.wz)) {
    return { ok: false, error: "wz" };
  }
  if (typeof body.kontrolle !== "boolean" || typeof body.problem !== "boolean") {
    return { ok: false, error: "flags" };
  }
  if (body.pensumErfuellt != null && typeof body.pensumErfuellt !== "boolean") {
    return { ok: false, error: "pensum" };
  }
  if (!body.levels || typeof body.levels !== "object" || Array.isArray(body.levels)) {
    return { ok: false, error: "levels" };
  }
  if (!body.ichKann || typeof body.ichKann !== "object" || Array.isArray(body.ichKann)) {
    return { ok: false, error: "ichKann" };
  }

  const levels = {};
  const ichKann = {};
  for (const tier of TIERS) {
    const level = body.levels[tier];
    if (!level || typeof level !== "object" || Array.isArray(level)) {
      return { ok: false, error: "levels" };
    }
    if (!integerInRange(level.solved) || !integerInRange(level.first)) {
      return { ok: false, error: "zahl" };
    }
    if (typeof level.safe !== "boolean") return { ok: false, error: "safe" };
    levels[tier] = { solved: level.solved, first: level.first, safe: level.safe };
    const kann = normalizeIchKann(body.ichKann[tier]);
    if (!kann.ok) return { ok: false, error: "ichKann" };
    ichKann[tier] = kann.value;
  }

  return {
    ok: true,
    value: {
      v: 1,
      wz: body.wz,
      levels,
      kontrolle: body.kontrolle,
      problem: body.problem,
      ichKann
    }
  };
}

function storedTier(levels, tier) {
  const current = levels?.[tier] || {};
  return {
    solved: integerInRange(current.solved) ? current.solved : 0,
    first: integerInRange(current.first) ? current.first : 0,
    safe: current.safe === true
  };
}

function storedIchKann(value) {
  const kann = normalizeIchKann(value);
  return kann.ok ? kann.value : null;
}

/** solved/first bleiben das Maximum, Wahr-Flags bleiben wahr, ichKann der neueste Wert außer null. */
export function mergeTraining(previous, incoming) {
  const prior = previous && typeof previous === "object" ? previous : {};
  const levels = {};
  const ichKann = {};
  for (const tier of TIERS) {
    const oldTier = storedTier(prior.levels, tier);
    const nextTier = incoming.levels[tier];
    levels[tier] = {
      solved: Math.max(oldTier.solved, nextTier.solved),
      first: Math.max(oldTier.first, nextTier.first),
      safe: oldTier.safe || nextTier.safe
    };
    const previousKann = storedIchKann(prior.ichKann?.[tier]);
    ichKann[tier] = incoming.ichKann[tier] == null ? previousKann : incoming.ichKann[tier];
  }
  return {
    v: 1,
    wz: incoming.wz,
    levels,
    kontrolle: prior.kontrolle === true || incoming.kontrolle === true,
    problem: prior.problem === true || incoming.problem === true,
    ichKann
  };
}

export function publicHalt(merged) {
  const halt = { kontrolle: merged?.kontrolle === true };
  for (const tier of TIERS) {
    const level = storedTier(merged?.levels, tier);
    halt[tier] = { solved: level.solved, safe: level.safe };
  }
  return halt;
}

export function normalizeGoalName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Bekannte Trainings-ID für Thema + Unterthema (exakte Namen).
 * Sonst null — fremde Unterthemen bleiben ohne Kennung.
 */
const TRAINING_WZ_RE = /^[a-z0-9]{1,12}(?:-[a-z0-9]{1,12})+$/;

/**
 * Manueller Schlüssel aus dem Formular, sonst die feste Zuordnung zum Namen.
 * Leeres Feld lässt die Zuordnung gelten (z. B. „Fit für die Klassenarbeit?“ → qg-06).
 */
export function resolveTrainingWz(topicName, goalText, manual) {
  const typed = String(manual ?? "").trim().toLowerCase();
  if (typed) {
    if (!TRAINING_WZ_RE.test(typed)) return { ok: false, value: null };
    return { ok: true, value: typed };
  }
  return { ok: true, value: trainingWzForTopicGoal(topicName, goalText) };
}

export function trainingWzForTopicGoal(topicName, goalText) {
  const topic = normalizeGoalName(topicName);
  if (!topic) return null;
  const goal = normalizeGoalName(goalText);
  const goalDash = normalizeDashGoalName(goalText);
  if (!goal && !goalDash) return null;
  const tables = [
    [TRAINING_ASSIGN_TOPIC, TRAINING_GOAL_ASSIGNMENTS, false],
    [TRAINING_ASSIGN_TOPIC_ALIAS, TRAINING_GOAL_ASSIGNMENTS, false],
    [POTENZEN_ASSIGN_TOPIC, POTENZEN_GOAL_ASSIGNMENTS, false],
    [BINOM_ASSIGN_TOPIC, BINOM_GOAL_ASSIGNMENTS, false],
    [QG_ASSIGN_TOPIC, QG_GOAL_ASSIGNMENTS, false],
    [TRIG_ASSIGN_TOPIC, TRIG_GOAL_ASSIGNMENTS, true],
    [PY_ASSIGN_TOPIC, PY_GOAL_ASSIGNMENTS, false]
  ];
  for (const [topicKey, assignments, useDash] of tables) {
    if (topic !== topicKey) continue;
    const want = useDash ? goalDash : goal;
    for (const [wz, name] of assignments) {
      const have = useDash ? normalizeDashGoalName(name) : normalizeGoalName(name);
      if (want === have) return wz;
    }
  }
  return null;
}

/**
 * Trainings-ID nur aus Unterthema-Text (ohne Themenname).
 * Für Cockpit-Karten-Match, wenn training_wz in der DB noch fehlt.
 */
export function inferTrainingWzFromGoalText(goalText) {
  const goal = normalizeGoalName(goalText);
  const goalDash = normalizeDashGoalName(goalText);
  if (!goal && !goalDash) return null;
  const tables = [
    [TRAINING_GOAL_ASSIGNMENTS, false],
    [POTENZEN_GOAL_ASSIGNMENTS, false],
    [BINOM_GOAL_ASSIGNMENTS, false],
    [QG_GOAL_ASSIGNMENTS, false],
    [TRIG_GOAL_ASSIGNMENTS, true],
    [PY_GOAL_ASSIGNMENTS, false]
  ];
  for (const [assignments, useDash] of tables) {
    const want = useDash ? goalDash : goal;
    for (const [wz, name] of assignments) {
      const have = useDash ? normalizeDashGoalName(name) : normalizeGoalName(name);
      if (want === have) return wz;
    }
  }
  return null;
}

/**
 * Nur für den Namensvergleich bei Trigonometrie.
 * Bindestrich, Gedankenstrich und Minus gelten als dasselbe Zeichen.
 * „Einheitskreis“ allein bleibt ein anderer Name.
 */
export function normalizeDashGoalName(value) {
  return normalizeGoalName(String(value ?? "").replace(GOAL_DASH_RE, "-"));
}

export function matchHalteToGoals(halte, goals) {
  const byName = new Map();
  for (const goal of goals || []) {
    const key = normalizeGoalName(goal.text);
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(goal);
  }
  const matches = [];
  const abweichungen = [];
  const used = new Set();
  for (const halt of halte || []) {
    const found = byName.get(normalizeGoalName(halt.name)) || [];
    const free = found.filter((goal) => !used.has(String(goal.id)));
    if (found.length === 1 && free.length === 1) {
      used.add(String(free[0].id));
      matches.push({ goalId: free[0].id, halt });
    } else if (found.length === 0) {
      abweichungen.push({ name: halt.name, wz: halt.wz, grund: "kein Unterthema" });
    } else {
      abweichungen.push({ name: halt.name, wz: halt.wz, grund: "nicht eindeutig" });
    }
  }
  return { matches, abweichungen };
}

export function topicIsFunktionen(name, goals, halte = loadHalte()) {
  if (/funktionen/i.test(String(name || ""))) return true;
  const list = goals || [];
  if (!list.length) return false;
  const { matches } = matchHalteToGoals(halte, list);
  return matches.length * 2 > list.length;
}

export function formatZielnote(raw) {
  if (raw == null || raw === "") return null;
  let key = String(raw).trim().replace(",", ".").replace("−", "-");
  if (LEGACY_GRADES[key]) key = LEGACY_GRADES[key];
  if (!GRADE_KEYS.includes(key)) {
    const num = Number(key);
    if (!Number.isFinite(num)) return null;
    const half = Math.round(num * 2) / 2;
    if (Math.abs(half - num) > 0.001 || half < 1 || half > 6) return null;
    key = Number.isInteger(half) ? String(half) : half.toFixed(1);
  }
  if (!GRADE_KEYS.includes(key)) return null;
  return key.replace(".", ",");
}

export function gradeKeyFromLabel(label) {
  const formatted = formatZielnote(label);
  if (!formatted) return null;
  return formatted.replace(",", ".");
}

export function bandFromSolved(solved) {
  const count = integerInRange(solved) ? solved : 0;
  if (count >= SICHER_AB) return "sicher";
  if (count >= 3) return "teilweise";
  return "noch-nicht";
}

export function standLabel(solved) {
  const band = bandFromSolved(solved);
  return band === "noch-nicht" ? "noch nicht" : band;
}

/** Erst das Training, dann die Einschätzung. */
export function vergleich(solved, ichKann) {
  const kann = normalizeIchKann(ichKann);
  if (!kann.ok || kann.value == null) return null;
  const training = bandFromSolved(solved);
  const self = kann.value;
  if (training === self) return "passt";
  const rank = { "noch-nicht": 0, teilweise: 1, sicher: 2 };
  if (rank[self] > rank[training]) return "überschätzt";
  return "unterschätzt";
}

export function anzeigeAusTraining(level) {
  if (level?.safe === true) return "sicher";
  const solved = integerInRange(level?.solved) ? level.solved : 0;
  return `${solved} von ${SICHER_AB}`;
}

export function pensumText(entries, gradeKey, recommendedTierCounts) {
  const total = Array.isArray(entries) ? entries.length : 0;
  if (!gradeKey || !total || typeof recommendedTierCounts !== "function") return null;
  const need = recommendedTierCounts(total, gradeKey);
  if (!need) return null;
  const parts = [];
  for (const tier of TIERS) {
    const required = Number(need[TIER_GRADE_KEY[tier]]) || 0;
    if (required <= 0) continue;
    const done = entries.filter((entry) => entry?.levels?.[tier]?.safe === true).length;
    if (done < required) parts.push(`${TIER_LABEL[tier]}: ${done} von ${required}`);
  }
  return parts.length ? parts.join(", ") : "Pensum erfüllt";
}

/**
 * Stadtkarte. Ohne Zusatz bleibt k=10 und d=funktionen.
 * Potenzen und Quadratische Gleichungen übergeben k und d ausdrücklich.
 * Mit Halt-Nummer kommt h dazu.
 */
export const POTENZEN_CITY = { k: "9", d: "potenzen" };
export const QG_CITY = { k: "9", d: "quadratische-gleichungen" };
export const TRIG_CITY = { k: "10", d: "trigonometrie" };
export const PY_CITY = { k: "9", d: "pythagoras" };

/** Sichtbarer Knopf. Potenzen heißt Trainingscenter. Die anderen Stadtkarten bleiben Stadtkarte. */
export function cityMapLabel(thema) {
  return thema === POTENZEN_THEMA ? "Trainingscenter öffnen" : "Stadtkarte öffnen";
}

export function cityUrl(token, note, haltN, options) {
  if (!isTrainingToken(token) || !note) return null;
  const ordner = options?.d ?? "funktionen";
  if (haltN == null || haltN === "") {
    return trainingscenterTopicUrl(ordner, token, note);
  }
  const n = Number(haltN);
  if (!Number.isInteger(n) || n < 1) return null;
  const row = linkForOrdnerHalt(ordner, n);
  if (row) return urlForTrainingscenterLink(row, token, note);
  return trainingscenterTopicUrl(ordner, token, note);
}

export function stationUrl(urlPath, token, note) {
  if (!isTrainingToken(token) || !note) return null;
  const path = String(urlPath || "");
  if (!STATION_PATH_RE.test(path)) return null;
  const [ordner, mission] = path.replace(/\/+$/, "").split("/");
  const byPath = TRAINING_PATH_INDEX.get(`${ordner}/${mission}`);
  if (byPath) return urlForTrainingscenterLink(byPath, token, note);
  return trainingscenterMissionUrl(ordner, mission, token, note);
}

/**
 * Prüfungsarchiv. Nur die Startseite, mit Kennung und Zielnote.
 */
export function pruefungsarchivUrl(token, note, _options) {
  if (!isTrainingToken(token) || !note) return null;
  return trainingscenterArchivUrl(token, note);
}

/** Station aus der Was-Ziel-Tabelle. Fehlt die Mission, geht es auf die Themen-Startseite. */
export function trainingOpenUrl(halt, token, note) {
  if (!halt) return null;
  if (!isTrainingToken(token) || !note) return null;
  const row = linkForWz(halt.wz) || linkForName(halt.name);
  if (row) return urlForTrainingscenterLink(row, token, note);
  if (halt.url) {
    const built = stationUrl(halt.url, token, note);
    if (built) return built;
    const ordner = String(halt.url).split("/")[0];
    return trainingscenterTopicUrl(ordner, token, note) || trainingscenterMapUrl();
  }
  return trainingscenterMapUrl();
}

const TRAINING_PATH_INDEX = new Map();
for (const row of TRAININGSCENTER_LINKS) {
  if (row?.mission) TRAINING_PATH_INDEX.set(`${row.ordner}/${row.mission}`, row);
}

/** Thema, dessen Unterthemen beim Migrate eine Trainings-ID bekommen. Schon normalisiert. */
export const TRAINING_ASSIGN_TOPIC = "lineare und quadratische funktionen";
/** Kurzer Alias (viele Klassenpläne heißen nur so). */
export const TRAINING_ASSIGN_TOPIC_ALIAS = "funktionen";
export const POTENZEN_ASSIGN_TOPIC = "potenzen und wurzeln";
export const QG_ASSIGN_TOPIC = "quadratische gleichungen";
/** Legacy-Thema-Name, falls der Katalog Binomische Formeln noch als eigenes Thema führt. */
export const BINOM_ASSIGN_TOPIC = "binomische formeln";
export const TRIG_ASSIGN_TOPIC = "trigonometrie";
export const PY_ASSIGN_TOPIC = "satz des pythagoras";

/** Genau diese Themen, nicht jedes Thema, in dessen Namen ein Wort davon vorkommt. */
export function isCityMapTopic(name) {
  const key = normalizeGoalName(name);
  return (
    key === TRAINING_ASSIGN_TOPIC ||
    key === TRAINING_ASSIGN_TOPIC_ALIAS ||
    key === POTENZEN_ASSIGN_TOPIC ||
    key === QG_ASSIGN_TOPIC ||
    key === TRIG_ASSIGN_TOPIC ||
    key === PY_ASSIGN_TOPIC
  );
}

/**
 * Feste Zuordnung Name → Trainings-ID, nur unter „Lineare und quadratische Funktionen“.
 * Die Schreibregel legt kein Unterthema an. Sie setzt die Kennung nur, wenn Themenname
 * und Unterthema-Text schon da sind, und nur wenn die Kennung leer oder dieselbe ist.
 * fkt-25 und fkt-26 heißen „Typische Aufgaben“ und „Prüfungsaufgaben“.
 * Der Ordner kommt getrennt aus halte-funktionen.json über die wz.
 */
export const TRAINING_GOAL_ASSIGNMENTS = [
  ["fkt-01", "Geraden zeichnen"],
  ["fkt-02", "Geraden ablesen"],
  ["fkt-03", "m bestimmen, c ablesen"],
  ["fkt-04", "m gegeben, c berechnen"],
  ["fkt-05", "m und c berechnen"],
  ["fkt-06", "Die Scheitelform"],
  ["9-05b", "Scheitel auf der y-Achse"],
  ["fkt-08", "Scheitel auf der x-Achse"],
  ["fkt-09", "Scheitelform überall"],
  ["fkt-10", "Von der Scheitelform zur Normalform"],
  ["fkt-11", "Von der Normalform zur Scheitelform"],
  ["fkt-12", "Schnittpunkt mit der y-Achse"],
  ["fkt-13", "Schnittpunkt mit der x-Achse"],
  ["fkt-14", "Schnittpunkte zweier Graphen"],
  ["fkt-15", "Funktion grafisch bestimmen"],
  ["fkt-16", "b oder c bestimmen"],
  ["fkt-17", "b und c bestimmen"],
  ["fkt-18", "Die Produktform"],
  ["fkt-19", "Der Streckfaktor a"],
  ["fkt-20", "a grafisch bestimmen"],
  ["fkt-21", "a oder c bestimmen"],
  ["fkt-22", "Skizze erstellen"],
  ["fkt-23", "Gleichung bestimmen"],
  ["fkt-24", "Höhe oder Weite"],
  ["fkt-25", "Typische Aufgaben"],
  ["fkt-26", "Prüfungsaufgaben"]
];

/** Name → Trainings-ID nur unter „Potenzen und Wurzeln“. Nicht nach Listenplatz. */
export const POTENZEN_GOAL_ASSIGNMENTS = [
  ["pw-01", "Potenzen"],
  ["pw-02", "Zehnerpotenzen"],
  ["pw-03", "Quadratwurzeln"],
  ["pw-04", "Quadratwurzeln multiplizieren und dividieren"],
  ["pw-05", "Quadratwurzeln addieren und subtrahieren"],
  ["pw-06", "Teilweises Wurzelziehen"],
  ["pw-07", "Alle Rechenarten zusammen"]
];

/**
 * Legacy: qg-01 am Unterthema „Binomische Formeln“, wenn das Thema noch so heißt.
 * Neu üblich: dasselbe Unterthema unter „Quadratische Gleichungen“ (siehe QG_GOAL_ASSIGNMENTS).
 */
export const BINOM_GOAL_ASSIGNMENTS = [["qg-01", "Binomische Formeln"]];

/**
 * Unter „Quadratische Gleichungen“ inkl. Wiederholung Binomische Formeln → qg-01.
 * Nicht nach Listenplatz, sondern nach exaktem Unterthema-Namen.
 */
export const QG_GOAL_ASSIGNMENTS = [
  ["qg-01", "Binomische Formeln"],
  ["qg-02", "Rein quadratische Gleichungen"],
  ["qg-03", "Satz vom Nullprodukt"],
  ["qg-04", "Quadratische Ergänzung"],
  ["qg-05", "Lösungsformel"],
  ["qg-06", "Fit für die Klassenarbeit?"]
];

/** Sechstes Unterthema. Die drei Ich-kann-Sätze gelten nur hier. */
export const QG_MISSION6 = {
  wz: "qg-06",
  name: "Fit für die Klassenarbeit?",
  rookie:
    "Ich kann Gleichungen ohne Umstellen mit allen vier Verfahren lösen: Wurzel ziehen, quadratische Ergänzung, Satz vom Nullprodukt und Lösungsformel.",
  operator:
    "Ich kann eine Gleichung zuerst umstellen, durch die Zahl vor x² teilen und einfache Klammern auflösen, bevor ich sie löse.",
  streetLegend:
    "Ich kann Gleichungen mit Minusklammer und binomischer Formel ordnen und dann lösen."
};

/**
 * Neue Ich-kann-Sätze. Nur Operator und Street Legend, nur diese Unterthemen.
 * Rookie und alle anderen Unterthemen bleiben.
 */
export const POTENZEN_LEVEL_TEXTS = [
  {
    name: "Zehnerpotenzen",
    operator:
      "Ich schreibe auch sehr kleine Zahlen mit negativem Exponenten in wissenschaftlicher Schreibweise und wandle in beide Richtungen um.",
    streetLegend:
      "Ich vergleiche und ordne Zahlen in wissenschaftlicher Schreibweise, erkenne gleiche Werte und begründe, wann diese Schreibweise sinnvoll ist."
  },
  {
    name: "Quadratwurzeln multiplizieren und dividieren",
    operator:
      "Ich multipliziere und dividiere auch Wurzelterme mit Vorfaktoren und vereinfache das Ergebnis.",
    streetLegend:
      "Ich begründe die Produkt- und Quotientenregel, wende sie rückwärts an und rechne auch mit einfachen Variablen unter der Wurzel."
  }
];

/**
 * Rookie-Satz für „Binomische Formeln“ (Thema Quadratische Gleichungen oder Legacy-Thema).
 * Operator, Street Legend und Schülerstände bleiben.
 */
export const QG_LEVEL_TEXTS = [
  {
    name: "Binomische Formeln",
    rookie:
      "Ich kann (a + b)² und (a − b)² ausmultiplizieren und bilde dabei das mittlere Glied richtig."
  }
];

/** Name → Trainings-ID nur unter „Trigonometrie“. trig-07 hat keine Station und bekommt die ID trotzdem. */
export const TRIG_GOAL_ASSIGNMENTS = [
  ["trig-01", "Startklar? (Wiederholung)"],
  ["trig-02", "Sinus, Kosinus, Tangens"],
  ["trig-03", "Berechnungen am rechtwinkligen Dreieck"],
  ["trig-04", "Berechnungen am allgemeinen Dreieck"],
  ["trig-05", "Trigonometrie in der Ebene"],
  ["trig-06", "Einheitskreis \u2013 nur Sinus"],
  ["trig-07", "Prüfungsaufgaben"]
];

/**
 * Alle drei Stufen, nur bei „Startklar? (Wiederholung)“ im Thema Trigonometrie.
 * trig-02 bis trig-07 und Schülerstände bleiben.
 */
export const TRIG_LEVEL_TEXTS = [
  {
    name: "Startklar? (Wiederholung)",
    rookie:
      "Ich benenne im rechtwinkligen Dreieck die Seiten (Katheten, Hypotenuse) und wende den Satz des Pythagoras an, um eine fehlende Seite zu berechnen. Im gleichschenkligen Dreieck erkenne ich die gleich langen Schenkel und die gleich großen Basiswinkel.",
    operator:
      "Ich nutze die Winkelsumme im Dreieck (180°), um fehlende Winkel zu bestimmen, auch die Basiswinkel im gleichschenkligen Dreieck, und stelle meinen Taschenrechner sicher auf DEG (Grad) ein.",
    streetLegend:
      "Ich entscheide bei einer Aufgabe selbst, ob ich den Satz des Pythagoras oder die Winkelsumme brauche, und begründe meine Wahl. Im gleichschenkligen Dreieck zeichne ich die Höhe auf die Basis ein und berechne sie in einem der zwei gleich großen rechtwinkligen Dreiecke."
  }
];

/** Kein echter Link. Die Schüleradresse entsteht erst beim Anzeigen. */
export const TRIG_PRACTICE_MARKER = "sol-training";

/**
 * Name → Trainings-ID nur unter „Satz des Pythagoras“.
 * „startklar – Quadrieren und Wurzeln“ bleibt ohne Kennung (keine Station).
 */
export const PY_GOAL_ASSIGNMENTS = [
  ["py-01", "Satz des Pythagoras"],
  ["py-02", "Hypotenuse und Kathete"],
  ["py-03", "Pythagoras in Flächen"],
  ["py-04", "Pythagoras in Körpern"],
  ["py-05", "Fit für die Klassenarbeit"]
];

export const PY_MISSION5 = {
  wz: "py-05",
  name: "Fit für die Klassenarbeit",
  rookie:
    "Ich löse gemischte Pythagoras-Aufgaben und prüfe, ob ich den rechten Winkel und die Hypotenuse richtig erkannt habe.",
  operator:
    "Ich wähle selbst den passenden Rechenweg und kontrolliere das Ergebnis mit einer Probe.",
  streetLegend:
    "Ich übertrage den Satz des Pythagoras auf neue Sachaufgaben und begründe meine Lösung."
};

/** Street Legend nur bei py-04. Rookie, Operator und Schülerstände bleiben. */
export const PY_LEVEL_TEXTS = [
  {
    name: "Pythagoras in Körpern",
    streetLegend:
      "Ich übertrage Streckenzüge auf das Netz, berechne Flächeninhalte in Körpern und begründe meine Ergebnisse in Sachaufgaben."
  }
];

export function isForschendphaenomenalUrl(value) {
  const raw = String(value || "");
  return /forschendphaenomenal/i.test(raw);
}

export function trigPracticeNeedsTrainingLink(value) {
  const raw = String(value || "").trim();
  return raw === TRIG_PRACTICE_MARKER || isForschendphaenomenalUrl(raw);
}

export function storedTrainingWz(goal) {
  const wz = String(goal?.trainingWz ?? goal?.training_wz ?? "").trim();
  return wz || "";
}

/** Ordner und Halt nur über die gespeicherte wz, nicht über den Unterthema-Namen. */
export function haltForStoredWz(halte, wz) {
  const key = String(wz ?? "").trim();
  if (!key) return null;
  for (const halt of halte || []) {
    if (halt?.wz === key) return halt;
  }
  return null;
}

function codeChecksum(source) {
  let hash = 17;
  for (const ch of `SOL${source}`) {
    hash = (hash * 31 + ch.charCodeAt(0) + 7) % 1021;
  }
  return CODE_ALPHABET[hash % 32] + CODE_ALPHABET[Math.floor(hash / 32) % 32];
}

const ICH_TO_CODE = { "noch-nicht": "1", teilweise: "2", sicher: "3" };
const MARK_TIER_OF = { rookie: "rookie", operator: "operator", streetLegend: "street_legend" };

function proofDigit(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) return "0";
  return String(Math.min(9, n));
}

/** Dieselbe Zeichenfolge wie makeCode auf der Trainingsseite. */
export function makeProofCode(parts) {
  const solved = parts?.solved || [0, 0, 0];
  const first = parts?.first || [0, 0, 0];
  const ich = parts?.ichKann || [null, null, null];
  const wz = String(parts?.wz || "").toUpperCase();
  const body =
    `${wz}-R${proofDigit(solved[0])}${proofDigit(first[0])}` +
    `-OP${proofDigit(solved[1])}${proofDigit(first[1])}` +
    `-SL${proofDigit(solved[2])}${proofDigit(first[2])}` +
    `-K${parts?.kontrolle ? "1" : "0"}` +
    `-I${ICH_TO_CODE[ich[0]] || "0"}${ICH_TO_CODE[ich[1]] || "0"}${ICH_TO_CODE[ich[2]] || "0"}`;
  return `${body}-${codeChecksum(body.replace(/-/g, ""))}`;
}

export function markTierForTraining(tier) {
  return MARK_TIER_OF[tier] || null;
}

function markStatus(raw) {
  const key = String(raw || "offen")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (key === "in_arbeit" || key === "inarbeit") return "in_arbeit";
  if (key === "sicher") return "sicher";
  return "offen";
}

/**
 * Trainingsstand → Markierung. null heißt: bestehenden Status nicht anfassen.
 * 6 oder safe setzt sicher. 1–5 setzt in_arbeit nur von offen.
 * 0 ohne safe lässt alles stehen, auch sicher.
 */
export function statusFromTraining(currentStatus, level) {
  const current = markStatus(currentStatus);
  const solved = integerInRange(level?.solved) ? level.solved : 0;
  const done = level?.safe === true || solved >= SICHER_AB;
  if (done) return current === "sicher" ? null : "sicher";
  if (solved <= 0) return null;
  if (current !== "offen") return null;
  return "in_arbeit";
}

export function parseProofCode(raw) {
  const source = String(raw || "")
    .toUpperCase()
    .replace(/[\s·]/g, "");
  if (!source || source.length > 96) return { ok: false, error: "format" };
  const match = CODE_RE.exec(source);
  if (!match) return { ok: false, error: "format" };
  const body = source.slice(0, source.length - match[12].length).replace(/-/g, "");
  if (codeChecksum(body) !== match[12]) return { ok: false, error: "pruefzeichen" };
  const numbers = match.slice(2, 8).map(Number);
  if (numbers[1] > numbers[0] || numbers[3] > numbers[2] || numbers[5] > numbers[4]) {
    return { ok: false, error: "widerspruch" };
  }
  return {
    ok: true,
    wz: match[1].toLowerCase(),
    solved: [numbers[0], numbers[2], numbers[4]],
    first: [numbers[1], numbers[3], numbers[5]],
    kontrolle: match[8] === "1",
    ichKann: [match[9], match[10], match[11]].map((digit) => ICH_FROM_CODE[Number(digit)] ?? null)
  };
}

/**
 * Nur die Ziffern aus dem Code. solved bleibt einstellig (9 bleibt 9).
 * safe folgt aus der Ziffer: ab 6 ist die Stufe sicher, auch wenn die 9 gekappt ist.
 * Das Problem steht nicht im Code und wird nicht erfunden.
 */
export function proofToPayload(parsed) {
  const levels = {};
  const ichKann = {};
  TIERS.forEach((tier, index) => {
    const solved = parsed.solved[index];
    const first = parsed.first[index];
    levels[tier] = { solved, first, safe: solved >= SICHER_AB };
    ichKann[tier] = parsed.ichKann[index];
  });
  return {
    v: 1,
    wz: parsed.wz,
    levels,
    kontrolle: parsed.kontrolle === true,
    problem: false,
    ichKann
  };
}
