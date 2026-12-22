/**
 * Eine Adresse fürs Trainingscenter. Alle Übungs-, Tafel- und Kartenlinks kommen von hier.
 */
export const TRAININGSCENTER_URL = "https://streetsoflogic.de/trainingscenter";
export const TRAININGSCENTER_ORIGIN = "https://streetsoflogic.de";
export const TRAINING_ORIGIN_LEGACY = "https://trainingscenter.streetsoflogic.de";

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const OLD_TRAINING_HOSTS = new Set([
  "trainingscenter.streetsoflogic.de",
  "www.trainingscenter.streetsoflogic.de"
]);

/**
 * Was-Ziel → Ordner/Mission.
 * Potenzen und Quadratische Gleichungen folgen der Schlüsselreihenfolge.
 * Die anderen Themen sind über den Missionsnamen zugeordnet.
 * archiv: nur die Startseite des Prüfungsarchivs.
 */
export const TRAININGSCENTER_LINKS = [
  { wz: "pw-01", n: 1, name: "Potenzen", ordner: "potenzen", mission: "potenzen" },
  { wz: "pw-02", n: 2, name: "Zehnerpotenzen", ordner: "potenzen", mission: "zehnerpotenzen" },
  { wz: "pw-03", n: 3, name: "Quadratwurzeln", ordner: "potenzen", mission: "quadratwurzeln" },
  {
    wz: "pw-04",
    n: 4,
    name: "Quadratwurzeln multiplizieren und dividieren",
    ordner: "potenzen",
    mission: "wurzeln-multiplizieren-dividieren"
  },
  {
    wz: "pw-05",
    n: 5,
    name: "Quadratwurzeln addieren und subtrahieren",
    ordner: "potenzen",
    mission: "wurzeln-addieren-subtrahieren"
  },
  { wz: "pw-06", n: 6, name: "Teilweises Wurzelziehen", ordner: "potenzen", mission: "teilweises-wurzelziehen" },
  { wz: "pw-07", n: 7, name: "Alle Rechenarten zusammen", ordner: "potenzen", mission: "alle-rechenarten" },

  { wz: "qg-01", n: 1, name: "Binomische Formeln", ordner: "quadratische-gleichungen", mission: "binomische-formeln" },
  {
    wz: "qg-02",
    n: 2,
    name: "Rein quadratische Gleichungen",
    ordner: "quadratische-gleichungen",
    mission: "rein-quadratische-gleichungen"
  },
  { wz: "qg-03", n: 3, name: "Satz vom Nullprodukt", ordner: "quadratische-gleichungen", mission: "satz-vom-nullprodukt" },
  {
    wz: "qg-04",
    n: 4,
    name: "Quadratische Ergänzung",
    ordner: "quadratische-gleichungen",
    mission: "quadratische-ergaenzung"
  },
  { wz: "qg-05", n: 5, name: "Lösungsformel", ordner: "quadratische-gleichungen", mission: "loesungsformel" },
  {
    wz: "qg-06",
    n: 6,
    name: "Fit für die Klassenarbeit?",
    ordner: "quadratische-gleichungen",
    mission: "ueben-klassenarbeit"
  },

  { wz: "py-01", n: 1, name: "Satz des Pythagoras", ordner: "pythagoras", mission: "satz-des-pythagoras" },
  { wz: "py-02", n: 2, name: "Hypotenuse und Kathete", ordner: "pythagoras", mission: "hypotenuse-und-kathete" },
  { wz: "py-03", n: 3, name: "Pythagoras in Flächen", ordner: "pythagoras", mission: "pythagoras-in-flaechen" },
  { wz: "py-04", n: 4, name: "Pythagoras in Körpern", ordner: "pythagoras", mission: "pythagoras-in-koerpern" },
  {
    wz: "py-05",
    n: 5,
    name: "Fit für die Klassenarbeit",
    ordner: "pythagoras",
    mission: "ueben-klassenarbeit"
  },

  { wz: "trig-01", n: 1, name: "Startklar? (Wiederholung)", ordner: "trigonometrie", mission: "startklar" },
  { wz: "trig-02", n: 2, name: "Sinus, Kosinus, Tangens", ordner: "trigonometrie", mission: "sinus-kosinus-tangens" },
  {
    wz: "trig-03",
    n: 3,
    name: "Berechnungen am rechtwinkligen Dreieck",
    ordner: "trigonometrie",
    mission: "rechtwinkliges-dreieck"
  },
  {
    wz: "trig-04",
    n: 4,
    name: "Berechnungen am allgemeinen Dreieck",
    ordner: "trigonometrie",
    mission: "allgemeines-dreieck"
  },
  { wz: "trig-05", n: 5, name: "Trigonometrie in der Ebene", ordner: "trigonometrie", mission: "trigonometrie-ebene" },
  { wz: "trig-06", n: 6, name: "Einheitskreis – nur Sinus", ordner: "trigonometrie", mission: "einheitskreis" },
  { wz: "trig-07", n: 7, name: "Prüfungsaufgaben", ordner: "trigonometrie", mission: null, archiv: true },

  { wz: "fkt-01", n: 1, name: "Geraden zeichnen", ordner: "funktionen", mission: "geraden-zeichnen" },
  { wz: "fkt-02", n: 2, name: "Geraden ablesen", ordner: "funktionen", mission: "geraden-ablesen" },
  { wz: "fkt-03", n: 3, name: "m bestimmen, c ablesen", ordner: "funktionen", mission: "m-bestimmen-c-ablesen" },
  { wz: "fkt-04", n: 4, name: "m gegeben, c berechnen", ordner: "funktionen", mission: "m-gegeben-c-berechnen" },
  { wz: "fkt-05", n: 5, name: "m und c berechnen", ordner: "funktionen", mission: "m-und-c-berechnen" },
  { wz: "fkt-06", n: 6, name: "Die Scheitelform", ordner: "funktionen", mission: "die-scheitelform" },
  { wz: "9-05b", n: 7, name: "Scheitel auf der y-Achse", ordner: "funktionen", mission: "scheitel-auf-der-y-achse" },
  { wz: "fkt-08", n: 8, name: "Scheitel auf der x-Achse", ordner: "funktionen", mission: "scheitel-auf-der-x-achse" },
  { wz: "fkt-09", n: 9, name: "Scheitelform überall", ordner: "funktionen", mission: "scheitelform-ueberall" },
  {
    wz: "fkt-10",
    n: 10,
    name: "Von der Scheitelform zur Normalform",
    ordner: "funktionen",
    mission: "von-der-scheitelform-zur-normalform"
  },
  {
    wz: "fkt-11",
    n: 11,
    name: "Von der Normalform zur Scheitelform",
    ordner: "funktionen",
    mission: "von-der-normalform-zur-scheitelform"
  },
  { wz: "fkt-12", n: 12, name: "Schnittpunkt mit der y-Achse", ordner: "funktionen", mission: "schnittpunkt-mit-der-y-achse" },
  { wz: "fkt-13", n: 13, name: "Schnittpunkt mit der x-Achse", ordner: "funktionen", mission: "schnittpunkt-mit-der-x-achse" },
  { wz: "fkt-14", n: 14, name: "Schnittpunkte zweier Graphen", ordner: "funktionen", mission: "schnittpunkte-zweier-graphen" },
  { wz: "fkt-15", n: 15, name: "Funktion grafisch bestimmen", ordner: "funktionen", mission: "funktion-grafisch-bestimmen" },
  { wz: "fkt-16", n: 16, name: "b oder c bestimmen", ordner: "funktionen", mission: "b-oder-c-bestimmen" },
  { wz: "fkt-17", n: 17, name: "b und c bestimmen", ordner: "funktionen", mission: "b-und-c-bestimmen" },
  { wz: "fkt-18", n: 18, name: "Die Produktform", ordner: "funktionen", mission: "die-produktform" },
  { wz: "fkt-19", n: 19, name: "Der Streckfaktor a", ordner: "funktionen", mission: "der-streckfaktor-a" },
  { wz: "fkt-20", n: 20, name: "a grafisch bestimmen", ordner: "funktionen", mission: "a-grafisch-bestimmen" },
  { wz: "fkt-21", n: 21, name: "a oder c bestimmen", ordner: "funktionen", mission: "a-oder-c-bestimmen" },
  { wz: "fkt-22", n: 22, name: "Skizze erstellen", ordner: "funktionen", mission: "skizze-erstellen" },
  { wz: "fkt-23", n: 23, name: "Gleichung bestimmen", ordner: "funktionen", mission: "gleichung-bestimmen" },
  { wz: "fkt-24", n: 24, name: "Höhe oder Weite", ordner: "funktionen", mission: "hoehe-oder-weite" },
  { wz: "fkt-25", n: 25, name: "Typische Aufgaben", ordner: "funktionen", mission: "typische-aufgaben" },
  { wz: "fkt-26", n: 26, name: "Prüfungsaufgaben", ordner: "funktionen", mission: null, archiv: true }
];

const LINKS_BY_WZ = new Map(TRAININGSCENTER_LINKS.map((row) => [row.wz, row]));
const LINKS_BY_ORDNER_N = new Map(
  TRAININGSCENTER_LINKS.map((row) => [`${row.ordner}:${row.n}`, row])
);

function normalizeLinkName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+/g, " ");
}

export function isTrainingscenterToken(token) {
  return typeof token === "string" && TOKEN_RE.test(token);
}

export function trainingscenterMapUrl() {
  return `${TRAININGSCENTER_URL}/`;
}

function withQuery(path, params) {
  const clean = String(path || "").replace(/^\/+|\/+$/g, "");
  const base = clean ? `${TRAININGSCENTER_URL}/${clean}/` : `${TRAININGSCENTER_URL}/`;
  const query = params instanceof URLSearchParams ? params.toString() : "";
  return query ? `${base}?${query}` : base;
}

function tokenNoteParams(token, note) {
  if (!isTrainingscenterToken(token) || note == null || note === "") return null;
  return new URLSearchParams({ t: token, note: String(note) });
}

export function trainingscenterTopicUrl(ordner, token, note) {
  const params = tokenNoteParams(token, note);
  if (!params) return null;
  const folder = String(ordner || "").trim();
  if (!folder) return trainingscenterMapUrl();
  return withQuery(folder, params);
}

export function trainingscenterMissionUrl(ordner, mission, token, note) {
  const params = tokenNoteParams(token, note);
  if (!params) return null;
  const folder = String(ordner || "").trim();
  const page = String(mission || "").trim();
  if (!folder) return trainingscenterMapUrl();
  if (!page) return trainingscenterTopicUrl(folder, token, note);
  return withQuery(`${folder}/${page}`, params);
}

export function trainingscenterArchivUrl(token, note) {
  const params = tokenNoteParams(token, note);
  if (!params) return withQuery("pruefungsarchiv");
  return withQuery("pruefungsarchiv", params);
}

export function trainingscenterMagnetoxUrl(nummer) {
  const n = Number(nummer);
  if (!Number.isInteger(n) || n < 1) return withQuery("physik7/magnetox");
  return `${TRAININGSCENTER_URL}/physik7/magnetox/?m=${n}`;
}

export function trainingscenterTafelUrl(code, key) {
  const params = new URLSearchParams();
  if (code) params.set("code", String(code));
  if (key) params.set("k", String(key));
  return withQuery("einstieg/tafel", params);
}

export function trainingscenterLehrerUrl() {
  return withQuery("einstieg/lehrer");
}

export function linkForWz(wz) {
  return LINKS_BY_WZ.get(String(wz || "").trim()) || null;
}

export function linkForOrdnerHalt(ordner, haltN) {
  const n = Number(haltN);
  if (!Number.isInteger(n) || n < 1) return null;
  return LINKS_BY_ORDNER_N.get(`${String(ordner || "").trim()}:${n}`) || null;
}

export function linkForName(name, ordner) {
  const key = normalizeLinkName(name);
  if (!key) return null;
  const folder = String(ordner || "").trim();
  for (const row of TRAININGSCENTER_LINKS) {
    if (folder && row.ordner !== folder) continue;
    if (normalizeLinkName(row.name) === key) return row;
  }
  return null;
}

export function urlForTrainingscenterLink(row, token, note) {
  if (!isTrainingscenterToken(token) || note == null || note === "") return null;
  if (!row) return trainingscenterMapUrl();
  if (row.archiv) return trainingscenterArchivUrl(token, note);
  if (row.mission) {
    return (
      trainingscenterMissionUrl(row.ordner, row.mission, token, note) ||
      trainingscenterTopicUrl(row.ordner, token, note) ||
      trainingscenterMapUrl()
    );
  }
  return trainingscenterTopicUrl(row.ordner, token, note) || trainingscenterMapUrl();
}

export function trainingscenterOpenUrl({ wz, name, ordner, haltN, token, note } = {}) {
  const row =
    linkForWz(wz) ||
    linkForOrdnerHalt(ordner, haltN) ||
    linkForName(name, ordner) ||
    null;
  if (row) return urlForTrainingscenterLink(row, token, note);
  if (ordner) return trainingscenterTopicUrl(ordner, token, note) || trainingscenterMapUrl();
  return trainingscenterMapUrl();
}

function parsedUrl(value) {
  try {
    return new URL(String(value || "").trim());
  } catch {
    return null;
  }
}

function hostName(url) {
  return String(url?.hostname || "")
    .trim()
    .toLowerCase()
    .replace(/^www\./, "");
}

export function isOldExerciseUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return false;
  if (/forschendphaenomenal/i.test(raw)) return true;
  const parsed = parsedUrl(raw);
  if (!parsed) return false;
  return OLD_TRAINING_HOSTS.has(hostName(parsed));
}

function slashBeforeQuery(url) {
  return String(url || "").replace(/([^/])\?/, "$1/?");
}

/**
 * Alte Übungsadresse auf das neue Trainingscenter legen.
 * Unbekannte Themen landen auf der Landkarte, nie auf der alten Seite.
 */
export function rewriteOldExerciseUrl(value, hint = {}) {
  const raw = String(value || "").trim();
  if (!raw) return raw;
  if (raw.startsWith(TRAININGSCENTER_URL)) return slashBeforeQuery(raw);

  const parsed = parsedUrl(raw);
  const oldHost = parsed && OLD_TRAINING_HOSTS.has(hostName(parsed));
  const oldLernpfad = /forschendphaenomenal/i.test(raw);
  if (!oldHost && !oldLernpfad) return raw;

  if (hint.wz || hint.name || hint.ordner || hint.haltN) {
    return trainingscenterOpenUrl({
      wz: hint.wz,
      name: hint.name,
      ordner: hint.ordner,
      haltN: hint.haltN,
      token: hint.token || parsed?.searchParams.get("t"),
      note: hint.note || parsed?.searchParams.get("note")
    });
  }

  if (oldHost && parsed) {
    const token = parsed.searchParams.get("t");
    const note = parsed.searchParams.get("note");
    const ordner = parsed.searchParams.get("d");
    const haltN = parsed.searchParams.get("h");
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (path === "pruefungsarchiv" || path.endsWith("/pruefungsarchiv")) {
      return trainingscenterArchivUrl(token, note);
    }
    if (path === "einstieg/tafel") {
      return trainingscenterTafelUrl(parsed.searchParams.get("code"), parsed.searchParams.get("k"));
    }
    if (path === "einstieg/lehrer") return trainingscenterLehrerUrl();
    if (path.startsWith("physik7/magnetox")) {
      return trainingscenterMagnetoxUrl(parsed.searchParams.get("m"));
    }
    if (path) {
      const parts = path.split("/").filter(Boolean);
      if (parts.length >= 2) {
        return (
          trainingscenterMissionUrl(parts[0], parts[1], token, note) ||
          `${TRAININGSCENTER_URL}/${parts[0]}/${parts[1]}/`
        );
      }
      if (parts.length === 1) {
        return trainingscenterTopicUrl(parts[0], token, note) || `${TRAININGSCENTER_URL}/${parts[0]}/`;
      }
    }
    if (ordner && haltN) {
      return trainingscenterOpenUrl({ ordner, haltN, token, note });
    }
    if (ordner) return trainingscenterTopicUrl(ordner, token, note) || `${TRAININGSCENTER_URL}/${ordner}/`;
    return trainingscenterMapUrl();
  }

  return trainingscenterMapUrl();
}

export function rewriteGoalExerciseUrls(goal, hint = {}) {
  if (!goal || typeof goal !== "object") return goal;
  const current = goal.practiceUrl || goal.material?.url || "";
  if (!isOldExerciseUrl(current)) return goal;
  const next = rewriteOldExerciseUrl(current, {
    wz: hint.wz || goal.trainingWz || goal.training_wz,
    name: hint.name || goal.text,
    ordner: hint.ordner,
    haltN: hint.haltN,
    token: hint.token,
    note: hint.note
  });
  goal.practiceUrl = next;
  if (goal.material && typeof goal.material === "object") goal.material.url = next;
  return goal;
}
