/**
 * Einstieg-API: Beitritt, XP-Idempotenz, Tafel ohne Namen, Frage ab 3.
 * Nutzt einen In-Memory-Mock-Pool (kein echtes Postgres).
 */
import assert from "assert";
import express from "express";
import {
  captureEinstiegBody,
  registerEinstiegRoutes,
  EINSTIEG_CONST
} from "../lib/einstieg-api.js";
import { applyTrainingCors, TRAINING_ORIGIN } from "../lib/training-merge.js";

const store = {
  rounds: [],
  teilnahme: [],
  events: [],
  xp: [],
  tokens: new Map(),
  users: new Map(),
  classes: new Map(),
  nextRound: 1,
  nextXp: 1
};

function reset() {
  store.rounds = [];
  store.teilnahme = [];
  store.events = [];
  store.xp = [];
  store.tokens.clear();
  store.users.clear();
  store.classes.clear();
  store.nextRound = 1;
  store.nextXp = 1;
}

function seed() {
  store.classes.set(9, { id: 9, name: "9a" });
  store.users.set(1, { id: 1, name: "Ali", class_id: 9, school_id: 1, role: "student" });
  store.users.set(2, { id: 2, name: "Ben", class_id: 9, school_id: 1, role: "student" });
  store.users.set(3, { id: 3, name: "Clara", class_id: 9, school_id: 1, role: "student" });
  store.users.set(4, { id: 4, name: "Dana", class_id: 10, school_id: 1, role: "student" });
  store.tokens.set("tok-ali-qg-abcdefghijkl", { token: "tok-ali-qg-abcdefghijkl", student_id: 1, thema: "quadratische-gleichungen", revoked_at: null });
  store.tokens.set("tok-ben-qg-abcdefghijkl", { token: "tok-ben-qg-abcdefghijkl", student_id: 2, thema: "quadratische-gleichungen", revoked_at: null });
  store.tokens.set("tok-clara-qg-abcdefghi", { token: "tok-clara-qg-abcdefghi", student_id: 3, thema: "quadratische-gleichungen", revoked_at: null });
  store.tokens.set("tok-dana-qg-abcdefghi", { token: "tok-dana-qg-abcdefghi", student_id: 4, thema: "quadratische-gleichungen", revoked_at: null });
}

function mockPool() {
  return {
    async query(sql, params = []) {
      const q = String(sql).replace(/\s+/g, " ").trim();

      if (q.startsWith("SELECT token, student_id, thema, revoked_at FROM training_tokens")) {
        const row = store.tokens.get(params[0]);
        return { rows: row ? [row] : [] };
      }
      if (q.startsWith("SELECT id, name, class_id, school_id FROM users")) {
        const u = store.users.get(params[0]);
        return { rows: u ? [u] : [] };
      }
      if (q.startsWith("SELECT name FROM classes")) {
        const c = store.classes.get(params[0]);
        return { rows: c ? [{ name: c.name }] : [] };
      }
      if (q.includes("FROM einstieg_runde") && q.includes("WHERE code =") && q.includes("beendet = FALSE")) {
        const rows = store.rounds
          .filter((r) => r.code === params[0] && !r.beendet)
          .sort((a, b) => b.id - a.id);
        return { rows };
      }
      if (q.includes("FROM einstieg_runde") && q.includes("WHERE code =") && q.includes("ORDER BY erstellt_am DESC")) {
        const rows = store.rounds.filter((r) => r.code === params[0]).sort((a, b) => b.id - a.id);
        return { rows };
      }
      if (q.includes("FROM einstieg_runde WHERE id =")) {
        const row = store.rounds.find((r) => r.id === params[0]);
        return { rows: row ? [row] : [] };
      }
      if (q.startsWith("INSERT INTO einstieg_runde")) {
        const row = {
          id: store.nextRound++,
          code: params[0],
          tafel_key: params[1],
          klasse_id: params[2],
          wz: params[3],
          freigabe: false,
          frage_wert: null,
          beendet: false,
          erstellt_am: new Date()
        };
        store.rounds.push(row);
        return { rows: [row] };
      }
      if (q.startsWith("INSERT INTO einstieg_teilnahme")) {
        const key = `${params[0]}:${params[1]}`;
        if (!store.teilnahme.some((t) => `${t.runde_id}:${t.schueler_id}` === key)) {
          store.teilnahme.push({ runde_id: params[0], schueler_id: params[1], name: store.users.get(params[1])?.name });
        }
        return { rows: [] };
      }
      if (q.startsWith("SELECT t.schueler_id, u.name FROM einstieg_teilnahme")) {
        return {
          rows: store.teilnahme
            .filter((t) => t.runde_id === params[0])
            .map((t) => ({ schueler_id: t.schueler_id, name: store.users.get(t.schueler_id)?.name || "?" }))
        };
      }
      if (q.startsWith("SELECT id, runde_id FROM einstieg_ereignis WHERE id =")) {
        const ev = store.events.find((e) => e.id === params[0]);
        return { rows: ev ? [{ id: ev.id, runde_id: ev.runde_id }] : [] };
      }
      if (q.startsWith("INSERT INTO einstieg_ereignis")) {
        if (store.events.some((e) => e.id === params[0])) {
          const err = new Error("duplicate");
          err.code = "23505";
          throw err;
        }
        store.events.push({
          id: params[0],
          runde_id: params[1],
          schueler_id: params[2],
          art: params[3],
          daten: typeof params[4] === "string" ? JSON.parse(params[4]) : params[4],
          zeit: new Date(params[5] || Date.now()),
          name: store.users.get(params[2])?.name
        });
        return { rows: [] };
      }
      if (q.startsWith("SELECT e.id, e.schueler_id, e.art, e.daten, e.zeit, u.name FROM einstieg_ereignis")) {
        return {
          rows: store.events
            .filter((e) => e.runde_id === params[0])
            .map((e) => ({ ...e, name: store.users.get(e.schueler_id)?.name || "?" }))
        };
      }
      if (q.startsWith("INSERT INTO xp_buchung")) {
        const exists = store.xp.some(
          (x) => x.schueler_id === params[0] && x.runde_id === params[2] && x.grund === params[3]
        );
        if (exists) return { rows: [] };
        const row = {
          id: store.nextXp++,
          schueler_id: params[0],
          klasse_id: params[1],
          runde_id: params[2],
          grund: params[3],
          xp: params[4]
        };
        store.xp.push(row);
        return { rows: [row] };
      }
      if (q.includes("FROM xp_buchung") && q.includes("schueler_id = $1 AND runde_id = $2")) {
        const total = store.xp
          .filter((x) => x.schueler_id === params[0] && x.runde_id === params[1])
          .reduce((s, x) => s + x.xp, 0);
        return { rows: [{ total }] };
      }
      if (q.includes("FROM xp_buchung") && q.includes("WHERE runde_id = $1")) {
        const total = store.xp.filter((x) => x.runde_id === params[0]).reduce((s, x) => s + x.xp, 0);
        return { rows: [{ total }] };
      }
      if (q.includes("FROM xp_buchung") && q.includes("WHERE klasse_id = $1")) {
        const total = store.xp.filter((x) => x.klasse_id === params[0]).reduce((s, x) => s + x.xp, 0);
        return { rows: [{ total }] };
      }
      if (q.includes("FROM xp_buchung") && q.includes("WHERE schueler_id = $1")) {
        const total = store.xp.filter((x) => x.schueler_id === params[0]).reduce((s, x) => s + x.xp, 0);
        return { rows: [{ total }] };
      }
      if (q.includes("COUNT(DISTINCT schueler_id)") && q.includes("daten->>'wert'")) {
        const ids = new Set(
          store.events
            .filter(
              (e) =>
                e.runde_id === params[0] &&
                e.art === "antwort" &&
                e.daten.kern === true &&
                e.daten.richtig === false &&
                e.daten.wert === params[1]
            )
            .map((e) => e.schueler_id)
        );
        return { rows: [{ n: ids.size }] };
      }
      if (q.includes("COUNT(DISTINCT schueler_id)") && q.includes("richtig") && q.includes("TRUE")) {
        const ids = new Set(
          store.events
            .filter(
              (e) =>
                e.runde_id === params[0] &&
                e.art === "antwort" &&
                e.daten.kern === true &&
                e.daten.richtig === true
            )
            .map((e) => e.schueler_id)
        );
        return { rows: [{ n: ids.size }] };
      }
      if (q.includes("SELECT id, art, daten, zeit FROM einstieg_ereignis")) {
        const rows = store.events
          .filter((e) => {
            if (e.runde_id !== params[0]) return false;
            if (e.art === "antwort" && e.daten.kern && e.daten.richtig) return true;
            if (e.art === "problem") return true;
            if (e.art === "zweit" && e.daten.richtig && !e.daten.gezeigt) return true;
            return false;
          })
          .sort((a, b) => b.zeit - a.zeit)
          .slice(0, 10);
        return { rows };
      }
      if (q.startsWith("UPDATE einstieg_runde SET freigabe")) {
        const row = store.rounds.find((r) => r.id === params[0]);
        if (row) row.freigabe = true;
        return { rows: [] };
      }
      if (q.startsWith("UPDATE einstieg_runde SET frage_wert = NULL")) {
        const row = store.rounds.find((r) => r.id === params[0]);
        if (row) row.frage_wert = null;
        return { rows: [] };
      }
      if (q.startsWith("UPDATE einstieg_runde SET frage_wert = $1")) {
        const row = store.rounds.find((r) => r.id === params[1]);
        if (row) row.frage_wert = params[0];
        return { rows: [] };
      }
      if (q.startsWith("UPDATE einstieg_runde SET beendet")) {
        const row = store.rounds.find((r) => r.id === params[0]);
        if (row) row.beendet = true;
        return { rows: [] };
      }
      throw new Error("Unhandled SQL in mock: " + q.slice(0, 120));
    }
  };
}

function isTeacher(req, res, next) {
  req.session = { user: { id: 99, role: "teacher", school_id: 1 } };
  next();
}

async function teacherCanAccessClass(_pool, _user, classId) {
  return classId === 9 || classId === 10;
}

async function postJson(app, path, body, headers = {}) {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        Origin: TRAINING_ORIGIN,
        ...headers
      },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, headers: res.headers };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function getJson(app, path) {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      headers: { Origin: TRAINING_ORIGIN }
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json, headers: res.headers };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function buildApp() {
  const app = express();
  app.use(captureEinstiegBody);
  app.use(express.json());
  const awards = [];
  registerEinstiegRoutes(app, {
    pool: mockPool(),
    isTeacher,
    teacherCanAccessClass,
    awardXp: async (studentId, amount, source) => {
      awards.push({ studentId, amount, source });
    }
  });
  return { app, awards };
}

reset();
seed();
const { app, awards } = buildApp();

// Lehrer startet Runde
{
  const server = app.listen(0);
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/api/einstieg/lehrer/runde`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ klasse: 9, wz: "qg-04" })
  });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.ok(/^\d{4}$/.test(data.code) && data.code !== "0000");
  assert.ok(data.tafelKey?.length >= 20);
  assert.ok(String(data.tafelUrl).includes("code="));
  globalThis.__code = data.code;
  globalThis.__key = data.tafelKey;
  globalThis.__runde = data.runde;
  await new Promise((resolve) => server.close(resolve));
}

// Falscher Code
{
  const r = await postJson(app, "/api/einstieg/beitreten", {
    t: "tok-ali-qg-abcdefghijkl",
    code: "1111",
    wz: "qg-04"
  });
  assert.equal(r.status, 404);
}

// Andere Klasse
{
  const r = await postJson(app, "/api/einstieg/beitreten", {
    t: "tok-dana-qg-abcdefghi",
    code: globalThis.__code,
    wz: "qg-04"
  });
  assert.equal(r.status, 404);
}

// Andere Mission
{
  const r = await postJson(app, "/api/einstieg/beitreten", {
    t: "tok-ali-qg-abcdefghijkl",
    code: globalThis.__code,
    wz: "qg-01"
  });
  assert.equal(r.status, 409);
  assert.equal(r.json.wz, "qg-04");
}

// Beitritt ok + CORS
{
  const r = await postJson(app, "/api/einstieg/beitreten", {
    t: "tok-ali-qg-abcdefghijkl",
    code: globalThis.__code,
    wz: "qg-04"
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.wz, "qg-04");
  assert.equal(r.headers.get("access-control-allow-origin"), TRAINING_ORIGIN);
  globalThis.__runde = r.json.runde;
}

await postJson(app, "/api/einstieg/beitreten", {
  t: "tok-ben-qg-abcdefghijkl",
  code: globalThis.__code,
  wz: "qg-04"
});
await postJson(app, "/api/einstieg/beitreten", {
  t: "tok-clara-qg-abcdefghi",
  code: globalThis.__code,
  wz: "qg-04"
});

async function sendEvent(token, id, extra) {
  return postJson(app, "/api/einstieg/ereignis", {
    id,
    t: token,
    runde: globalThis.__runde,
    code: globalThis.__code,
    wz: "qg-04",
    zeit: new Date().toISOString(),
    ...extra
  });
}

// XP einmal, Duplikat ohne neue Buchung
{
  const a = await sendEvent("tok-ali-qg-abcdefghijkl", "ev-ali-1", {
    art: "antwort",
    aufgabe: "p3",
    kern: true,
    wert: "9; −15",
    richtig: true,
    fehlerbild: "",
    hilfen: 0,
    versuch: 1
  });
  assert.equal(a.status, 200);
  assert.equal(a.json.xp.ich, EINSTIEG_CONST.XP_RULES.kern_eingabe + EINSTIEG_CONST.XP_RULES.kern_richtig);
  const dup = await sendEvent("tok-ali-qg-abcdefghijkl", "ev-ali-1", {
    art: "antwort",
    aufgabe: "p3",
    kern: true,
    wert: "9; −15",
    richtig: true,
    hilfen: 0,
    versuch: 1
  });
  assert.equal(dup.status, 200);
  assert.equal(dup.json.xp.ich, a.json.xp.ich);
  assert.equal(awards.length, 2); // nur erste Buchungen
}

// Drei gleiche Fehler → Frage ok; Tafel ohne Namen
{
  await sendEvent("tok-ali-qg-abcdefghijkl", "ev-ali-w", {
    art: "antwort",
    aufgabe: "p3",
    kern: true,
    wert: "9",
    richtig: false,
    fehlerbild: "Denkt an ±",
    hilfen: 0,
    versuch: 1
  });
  await sendEvent("tok-ben-qg-abcdefghijkl", "ev-ben-w", {
    art: "antwort",
    aufgabe: "p3",
    kern: true,
    wert: "9",
    richtig: false,
    fehlerbild: "Denkt an ±",
    hilfen: 0,
    versuch: 1
  });
  // erst 2 → 400
  {
    const server = app.listen(0);
    const { port } = server.address();
    const res = await fetch(
      `http://127.0.0.1:${port}/api/einstieg/lehrer/runde/${globalThis.__code}/frage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wert: "9" })
      }
    );
    assert.equal(res.status, 400);
    await new Promise((resolve) => server.close(resolve));
  }
  await sendEvent("tok-clara-qg-abcdefghi", "ev-clara-w", {
    art: "antwort",
    aufgabe: "p3",
    kern: true,
    wert: "9",
    richtig: false,
    fehlerbild: "Denkt an ±",
    hilfen: 0,
    versuch: 1
  });
  {
    const server = app.listen(0);
    const { port } = server.address();
    const res = await fetch(
      `http://127.0.0.1:${port}/api/einstieg/lehrer/runde/${globalThis.__code}/frage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wert: "9" })
      }
    );
    assert.equal(res.status, 200);
    await new Promise((resolve) => server.close(resolve));
  }

  const tafel = await getJson(
    app,
    `/api/einstieg/tafel/${globalThis.__code}?k=${encodeURIComponent(globalThis.__key)}`
  );
  assert.equal(tafel.status, 200);
  assert.equal(tafel.json.frage.wert, "9");
  assert.ok(String(tafel.json.frage.text).includes("nur 9"));
  const blob = JSON.stringify(tafel.json);
  assert.ok(!blob.includes("Ali"));
  assert.ok(!blob.includes("Ben"));
  assert.ok(!blob.includes("Clara"));
  assert.ok(!("von" in (tafel.json || {})));
  assert.equal(tafel.headers.get("access-control-allow-origin"), TRAINING_ORIGIN);
}

// Poll freigabe
{
  const server = app.listen(0);
  const { port } = server.address();
  await fetch(`http://127.0.0.1:${port}/api/einstieg/lehrer/runde/${globalThis.__code}/freigabe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  await new Promise((resolve) => server.close(resolve));
  const poll = await getJson(
    app,
    `/api/einstieg/runde/${globalThis.__code}?t=tok-ali-qg-abcdefghijkl`
  );
  assert.equal(poll.status, 200);
  assert.equal(poll.json.freigabe, true);
  assert.equal(poll.json.beendet, false);
}

console.log("✓ einstieg-api");
void applyTrainingCors;
