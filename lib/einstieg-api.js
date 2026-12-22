/**
 * Gemeinsamer Einstieg: Runden, Ereignisse, XP, Tafel, Lehrer-Dashboard.
 * Öffentliche Endpunkte unter /api/einstieg/* mit CORS fürs Trainingscenter.
 */
import { randomBytes, randomInt } from "crypto";
import {
  QG_THEMA,
  applyTrainingCors,
  isTrainingToken,
  loadHalte
} from "./training-merge.js";
import { trainingscenterTafelUrl } from "./trainingscenter-links.js";

const ROUND_MAX_MS = 3 * 60 * 60 * 1000;
const MIN_FRAGE = 3;
const STUDENT_LEVEL_XP = 150;
const CLASS_LEVEL_XP = 1000;
const BODY_LIMIT = 8192;
const EINSTIEG_WZ = new Set(["qg-01", "qg-02", "qg-03", "qg-04", "qg-05"]);
const TAFEL_URL_BASE = trainingscenterTafelUrl();

const XP_RULES = {
  kern_eingabe: 5,
  kern_richtig: 10,
  problem: 10,
  zweit: 15
};

export function captureEinstiegBody(req, res, next) {
  // Nur Trainingscenter-POSTs (text/plain). Lehrer-Routen nutzen JSON + Session.
  const path = String(req.path || "");
  const publicPost =
    path === "/api/einstieg/beitreten" || path === "/api/einstieg/ereignis";
  if (!publicPost || req.method !== "POST") return next();
  const chunks = [];
  let size = 0;
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    req._body = true;
    if (size > BODY_LIMIT) {
      req.einstiegBodyError = "too-large";
      req.einstiegRaw = "";
    } else {
      req.einstiegRaw = Buffer.concat(chunks).toString("utf8");
    }
    next();
  };
  req.on("data", (chunk) => {
    size += chunk.length;
    if (size <= BODY_LIMIT) chunks.push(chunk);
  });
  req.on("end", finish);
  req.on("error", finish);
}

export async function migrateEinstiegTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS einstieg_runde (
      id SERIAL PRIMARY KEY,
      code CHAR(4) NOT NULL,
      tafel_key TEXT NOT NULL,
      klasse_id INTEGER NOT NULL,
      wz TEXT NOT NULL,
      freigabe BOOLEAN NOT NULL DEFAULT FALSE,
      frage_wert TEXT NULL,
      beendet BOOLEAN NOT NULL DEFAULT FALSE,
      erstellt_am TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS einstieg_runde_code_open_idx
    ON einstieg_runde (code)
    WHERE beendet = FALSE
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS einstieg_teilnahme (
      runde_id INTEGER NOT NULL REFERENCES einstieg_runde(id) ON DELETE CASCADE,
      schueler_id INTEGER NOT NULL,
      joined_at TIMESTAMP NOT NULL DEFAULT NOW(),
      PRIMARY KEY (runde_id, schueler_id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS einstieg_ereignis (
      id TEXT PRIMARY KEY,
      runde_id INTEGER NOT NULL REFERENCES einstieg_runde(id) ON DELETE CASCADE,
      schueler_id INTEGER NOT NULL,
      art TEXT NOT NULL,
      daten JSONB NOT NULL DEFAULT '{}'::jsonb,
      zeit TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS einstieg_ereignis_runde_idx
    ON einstieg_ereignis (runde_id, zeit DESC)
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS xp_buchung (
      id SERIAL PRIMARY KEY,
      schueler_id INTEGER NOT NULL,
      klasse_id INTEGER NOT NULL,
      runde_id INTEGER NOT NULL REFERENCES einstieg_runde(id) ON DELETE CASCADE,
      grund TEXT NOT NULL,
      xp INTEGER NOT NULL,
      zeit TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (schueler_id, runde_id, grund)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS xp_buchung_klasse_idx
    ON xp_buchung (klasse_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS xp_buchung_schueler_idx
    ON xp_buchung (schueler_id)
  `);
}

function parseJsonObject(raw) {
  try {
    const value = JSON.parse(String(raw || ""));
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, value: null };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, value: null };
  }
}

function haltTitle(wz) {
  const halte = loadHalte(QG_THEMA);
  const hit = halte.find((h) => h.wz === wz);
  if (!hit) return wz;
  return `Mission ${hit.n} · ${hit.name}`;
}

function levelFromXp(xp, step) {
  const total = Math.max(0, Number(xp) || 0);
  const level = Math.floor(total / step) + 1;
  const xpLevelStart = (level - 1) * step;
  const xpNextLevel = level * step;
  return { level, xpLevelStart, xpNextLevel, xp: total };
}

function isOpenRound(row) {
  if (!row || row.beendet) return false;
  const created = new Date(row.erstellt_am).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created <= ROUND_MAX_MS;
}

function makeCode() {
  let code = "0000";
  while (code === "0000") {
    code = String(randomInt(0, 10000)).padStart(4, "0");
  }
  return code;
}

function makeTafelKey() {
  return randomBytes(18).toString("base64url").slice(0, 24);
}

function frageText(wert) {
  const v = String(wert || "").trim();
  if (!v) return "";
  if (!v.includes(";")) return `Wie kommt man auf „nur ${v}“?`;
  return `Wie kommt man auf „${v}“?`;
}

async function readToken(pool, token) {
  const found = await pool.query(
    `
    SELECT token, student_id, thema, revoked_at
    FROM training_tokens
    WHERE token = $1
    LIMIT 1
  `,
    [token]
  );
  return found.rows[0] || null;
}

async function studentForToken(pool, token) {
  if (!isTrainingToken(token)) return null;
  const row = await readToken(pool, token);
  if (!row || row.revoked_at) return null;
  const user = await pool.query(
    `
    SELECT id, name, class_id, school_id
    FROM users
    WHERE id = $1 AND role = 'student'
    LIMIT 1
  `,
    [row.student_id]
  );
  return user.rows[0] || null;
}

async function findOpenRoundByCode(pool, code) {
  const found = await pool.query(
    `
    SELECT *
    FROM einstieg_runde
    WHERE code = $1 AND beendet = FALSE
    ORDER BY erstellt_am DESC
    LIMIT 5
  `,
    [code]
  );
  return found.rows.find(isOpenRound) || null;
}

async function roundById(pool, id) {
  const found = await pool.query(`SELECT * FROM einstieg_runde WHERE id = $1`, [id]);
  return found.rows[0] || null;
}

async function sumXpForStudentRound(pool, schuelerId, rundeId) {
  const r = await pool.query(
    `
    SELECT COALESCE(SUM(xp), 0) AS total
    FROM xp_buchung
    WHERE schueler_id = $1 AND runde_id = $2
  `,
    [schuelerId, rundeId]
  );
  return Number(r.rows[0]?.total) || 0;
}

async function sumXpForStudent(pool, schuelerId) {
  const r = await pool.query(
    `
    SELECT COALESCE(SUM(xp), 0) AS total
    FROM xp_buchung
    WHERE schueler_id = $1
  `,
    [schuelerId]
  );
  return Number(r.rows[0]?.total) || 0;
}

async function sumXpForClass(pool, klasseId) {
  const r = await pool.query(
    `
    SELECT COALESCE(SUM(xp), 0) AS total
    FROM xp_buchung
    WHERE klasse_id = $1
  `,
    [klasseId]
  );
  return Number(r.rows[0]?.total) || 0;
}

async function sumXpForRound(pool, rundeId) {
  const r = await pool.query(
    `
    SELECT COALESCE(SUM(xp), 0) AS total
    FROM xp_buchung
    WHERE runde_id = $1
  `,
    [rundeId]
  );
  return Number(r.rows[0]?.total) || 0;
}

async function awardEinstiegXp(pool, { schuelerId, klasseId, rundeId, grund, amount, schoolId, awardXp }) {
  try {
    const inserted = await pool.query(
      `
      INSERT INTO xp_buchung (schueler_id, klasse_id, runde_id, grund, xp)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (schueler_id, runde_id, grund) DO NOTHING
      RETURNING id
    `,
      [schuelerId, klasseId, rundeId, grund, amount]
    );
    if (!inserted.rows.length) return false;
    if (typeof awardXp === "function" && amount > 0) {
      await awardXp(schuelerId, amount, `einstieg_${grund}:r${rundeId}`, schoolId);
    }
    return true;
  } catch (err) {
    console.warn("einstieg xp", err.message || err);
    return false;
  }
}

async function applyXpForEvent(pool, { row, student, art, daten, awardXp }) {
  const schuelerId = student.id;
  const klasseId = row.klasse_id;
  const rundeId = row.id;
  const schoolId = student.school_id;

  if (art === "antwort" && daten.kern === true) {
    await awardEinstiegXp(pool, {
      schuelerId,
      klasseId,
      rundeId,
      grund: "kern_eingabe",
      amount: XP_RULES.kern_eingabe,
      schoolId,
      awardXp
    });
    if (daten.richtig === true) {
      await awardEinstiegXp(pool, {
        schuelerId,
        klasseId,
        rundeId,
        grund: "kern_richtig",
        amount: XP_RULES.kern_richtig,
        schoolId,
        awardXp
      });
    }
  }
  if (art === "problem") {
    await awardEinstiegXp(pool, {
      schuelerId,
      klasseId,
      rundeId,
      grund: "problem",
      amount: XP_RULES.problem,
      schoolId,
      awardXp
    });
  }
  if (art === "zweit" && daten.richtig === true && daten.gezeigt !== true) {
    await awardEinstiegXp(pool, {
      schuelerId,
      klasseId,
      rundeId,
      grund: "zweit",
      amount: XP_RULES.zweit,
      schoolId,
      awardXp
    });
  }
}

function asBool(value) {
  return value === true || value === "true" || value === 1 || value === "1";
}

function normalizeEventPayload(body) {
  const art = String(body.art || "").trim();
  const id = String(body.id || "").trim().slice(0, 80);
  if (!id || !art) return null;
  const base = {
    id,
    art,
    aufgabe: body.aufgabe != null ? String(body.aufgabe).slice(0, 40) : null,
    kern: asBool(body.kern),
    wert: body.wert != null ? String(body.wert).slice(0, 80) : null,
    richtig: asBool(body.richtig),
    fehlerbild: body.fehlerbild != null ? String(body.fehlerbild).slice(0, 400) : "",
    hilfen: Number.isFinite(Number(body.hilfen)) ? Math.max(0, Math.min(99, Number(body.hilfen))) : 0,
    versuch: Number.isFinite(Number(body.versuch)) ? Math.max(0, Math.min(99, Number(body.versuch))) : 0,
    nr: body.nr != null ? Number(body.nr) || 0 : null,
    gezeigt: asBool(body.gezeigt)
  };
  return base;
}

async function className(pool, klasseId) {
  const r = await pool.query(`SELECT name FROM classes WHERE id = $1`, [klasseId]);
  return r.rows[0]?.name || "Klasse";
}

async function buildTafelPayload(pool, row) {
  const klasseXp = await sumXpForClass(pool, row.klasse_id);
  const klasseLevel = levelFromXp(klasseXp, CLASS_LEVEL_XP);
  const xpRunde = await sumXpForRound(pool, row.id);
  const name = await className(pool, row.klasse_id);

  const loesungenR = await pool.query(
    `
    SELECT COUNT(DISTINCT schueler_id)::int AS n
    FROM einstieg_ereignis
    WHERE runde_id = $1
      AND art = 'antwort'
      AND COALESCE((daten->>'kern')::boolean, FALSE) = TRUE
      AND COALESCE((daten->>'richtig')::boolean, FALSE) = TRUE
  `,
    [row.id]
  );

  const meldungenR = await pool.query(
    `
    SELECT id, art, daten, zeit
    FROM einstieg_ereignis
    WHERE runde_id = $1
      AND (
        (art = 'antwort'
          AND COALESCE((daten->>'kern')::boolean, FALSE) = TRUE
          AND COALESCE((daten->>'richtig')::boolean, FALSE) = TRUE)
        OR art = 'problem'
        OR (art = 'zweit'
          AND COALESCE((daten->>'richtig')::boolean, FALSE) = TRUE
          AND COALESCE((daten->>'gezeigt')::boolean, FALSE) = FALSE)
      )
    ORDER BY zeit DESC
    LIMIT 10
  `,
    [row.id]
  );

  const meldungen = meldungenR.rows.map((ev) => {
    if (ev.art === "antwort") return { id: ev.id, text: "Aufgabe gelöst!", xp: 10 };
    if (ev.art === "problem") return { id: ev.id, text: "Problem komplett gelöst!", xp: 10 };
    return { id: ev.id, text: "Zweitbeispiel geknackt!", xp: 15 };
  });

  let frage = null;
  if (row.frage_wert) {
    frage = { wert: row.frage_wert, text: frageText(row.frage_wert) };
  }

  return {
    code: row.code,
    wz: row.wz,
    titel: haltTitle(row.wz),
    loesungen: loesungenR.rows[0]?.n || 0,
    xpRunde,
    klasse: {
      name,
      xp: klasseLevel.xp,
      level: klasseLevel.level,
      xpLevelStart: klasseLevel.xpLevelStart,
      xpNextLevel: klasseLevel.xpNextLevel
    },
    meldungen,
    frage,
    freigabe: !!row.freigabe,
    beendet: !!row.beendet || !isOpenRound(row)
  };
}

async function loadRoundEvents(pool, rundeId) {
  const r = await pool.query(
    `
    SELECT e.id, e.schueler_id, e.art, e.daten, e.zeit, u.name
    FROM einstieg_ereignis e
    JOIN users u ON u.id = e.schueler_id
    WHERE e.runde_id = $1
    ORDER BY e.zeit ASC
  `,
    [rundeId]
  );
  return r.rows;
}

async function loadTeilnahme(pool, rundeId) {
  const r = await pool.query(
    `
    SELECT t.schueler_id, u.name
    FROM einstieg_teilnahme t
    JOIN users u ON u.id = t.schueler_id
    WHERE t.runde_id = $1
    ORDER BY u.name ASC
  `,
    [rundeId]
  );
  return r.rows;
}

function buildLehrerDashboard(row, students, events, xpRunde, klasseName) {
  const byStudent = new Map();
  for (const s of students) {
    byStudent.set(s.schueler_id, {
      id: s.schueler_id,
      name: s.name,
      kernAttempts: 0,
      kernSolved: false,
      kernHintsAtSolve: null,
      answers: new Map(),
      zweitTries: 0,
      zweitSolved: false,
      zweitFails: 0
    });
  }

  let kernId = "p3";
  const weitereMap = new Map();

  for (const ev of events) {
    const st = byStudent.get(ev.schueler_id);
    if (!st) continue;
    const d = ev.daten || {};
    if (ev.art === "antwort") {
      const aufgabe = String(d.aufgabe || "");
      if (d.kern) {
        kernId = aufgabe || kernId;
        st.kernAttempts += 1;
        if (d.richtig) {
          st.kernSolved = true;
          if (st.kernHintsAtSolve == null) st.kernHintsAtSolve = Number(d.hilfen) || 0;
        }
      } else if (aufgabe) {
        if (!weitereMap.has(aufgabe)) {
          weitereMap.set(aufgabe, {
            id: aufgabe,
            nr: Number(String(aufgabe).replace(/\D/g, "")) || weitereMap.size + 1,
            prompt: `Aufgabe ${aufgabe}`,
            richtigIds: new Set(),
            versuchtIds: new Set()
          });
        }
        const w = weitereMap.get(aufgabe);
        w.versuchtIds.add(st.id);
        if (d.richtig) w.richtigIds.add(st.id);
      }
      if (!d.richtig && d.wert) {
        const key = String(d.wert);
        if (!st.answers.has(key)) {
          st.answers.set(key, {
            wert: key,
            fehlerbild: String(d.fehlerbild || ""),
            kern: !!d.kern
          });
        }
      }
    }
    if (ev.art === "zweit") {
      st.zweitTries += 1;
      if (d.richtig) st.zweitSolved = true;
      else st.zweitFails += 1;
    }
  }

  const ohneHilfe = [];
  const mitHilfe = [];
  const nochNicht = [];
  const keineEingabe = [];
  for (const st of byStudent.values()) {
    if (st.kernSolved && (st.kernHintsAtSolve || 0) === 0) ohneHilfe.push(st.name);
    else if (st.kernSolved) mitHilfe.push(st.name);
    else if (st.kernAttempts > 0) nochNicht.push(st.name);
    else keineEingabe.push(st.name);
  }

  const falschMap = new Map();
  for (const st of byStudent.values()) {
    for (const a of st.answers.values()) {
      if (!a.kern) continue;
      if (!falschMap.has(a.wert)) {
        falschMap.set(a.wert, { wert: a.wert, fehlerbild: a.fehlerbild, namen: [] });
      }
      const f = falschMap.get(a.wert);
      if (!f.fehlerbild && a.fehlerbild) f.fehlerbild = a.fehlerbild;
      f.namen.push(st.name);
    }
  }

  const zweit = {
    versucht: [],
    geschafft: [],
    beiDir: []
  };
  for (const st of byStudent.values()) {
    if (st.zweitTries > 0) zweit.versucht.push(st.name);
    if (st.zweitSolved) zweit.geschafft.push(st.name);
    if (!st.zweitSolved && st.zweitFails >= 2) zweit.beiDir.push(st.name);
  }

  const weitere = [...weitereMap.values()]
    .sort((a, b) => a.nr - b.nr)
    .map((w) => ({
      id: w.id,
      nr: w.nr,
      prompt: w.prompt,
      richtig: w.richtigIds.size,
      versucht: w.versuchtIds.size
    }));

  return {
    code: row.code,
    klasse: klasseName,
    wz: row.wz,
    titel: haltTitle(row.wz),
    kern: {
      id: kernId,
      nr: Number(String(kernId).replace(/\D/g, "")) || 1,
      prompt: "Aufgabe für die Tafel"
    },
    tafelUrl: `${TAFEL_URL_BASE}?code=${encodeURIComponent(row.code)}&k=${encodeURIComponent(row.tafel_key)}`,
    tafelKey: row.tafel_key,
    freigabe: !!row.freigabe,
    frage: row.frage_wert ? { wert: row.frage_wert } : null,
    beendet: !!row.beendet || !isOpenRound(row),
    xpRunde,
    gruppen: { ohneHilfe, mitHilfe, nochNicht, keineEingabe },
    falsch: [...falschMap.values()].sort((a, b) => b.namen.length - a.namen.length),
    weitere,
    zweit
  };
}

export async function einstiegXpSummary(pool, studentId, classId) {
  const ichXp = await sumXpForStudent(pool, studentId);
  const ich = levelFromXp(ichXp, STUDENT_LEVEL_XP);
  let klasse = null;
  if (classId) {
    const kXp = await sumXpForClass(pool, classId);
    const k = levelFromXp(kXp, CLASS_LEVEL_XP);
    klasse = {
      xp: k.xp,
      level: k.level,
      xpLevelStart: k.xpLevelStart,
      xpNextLevel: k.xpNextLevel
    };
  }
  return {
    xp: ich.xp,
    level: ich.level,
    xpLevelStart: ich.xpLevelStart,
    xpNextLevel: ich.xpNextLevel,
    klasse
  };
}

export function registerEinstiegRoutes(app, deps) {
  const { pool, isTeacher, teacherCanAccessClass, awardXp } = deps;

  const cors = (req, res) => applyTrainingCors(req, res);

  app.options("/api/einstieg/beitreten", (req, res) => {
    cors(req, res);
    res.status(204).end();
  });
  app.options("/api/einstieg/ereignis", (req, res) => {
    cors(req, res);
    res.status(204).end();
  });
  app.options("/api/einstieg/runde/:code", (req, res) => {
    cors(req, res);
    res.status(204).end();
  });
  app.options("/api/einstieg/tafel/:code", (req, res) => {
    cors(req, res);
    res.status(204).end();
  });

  app.post("/api/einstieg/beitreten", async (req, res) => {
    cors(req, res);
    try {
      if (req.einstiegBodyError) return res.status(400).json({ ok: false });
      const parsed = parseJsonObject(req.einstiegRaw || JSON.stringify(req.body || {}));
      if (!parsed.ok) return res.status(400).json({ ok: false });
      const code = String(parsed.value.code || "").replace(/\D/g, "");
      const token = String(parsed.value.t || "");
      const wz = String(parsed.value.wz || "").trim();
      if (!/^\d{4}$/.test(code) || code === "0000") return res.status(404).json({ ok: false });
      if (!EINSTIEG_WZ.has(wz)) return res.status(400).json({ ok: false });

      const student = await studentForToken(pool, token);
      if (!student?.class_id) return res.status(404).json({ ok: false });

      const row = await findOpenRoundByCode(pool, code);
      if (!row) return res.status(404).json({ ok: false });
      if (Number(row.klasse_id) !== Number(student.class_id)) {
        return res.status(404).json({ ok: false });
      }
      if (row.wz !== wz) {
        return res.status(409).json({ wz: row.wz, titel: haltTitle(row.wz) });
      }

      await pool.query(
        `
        INSERT INTO einstieg_teilnahme (runde_id, schueler_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING
      `,
        [row.id, student.id]
      );

      return res.json({
        runde: String(row.id),
        wz: row.wz,
        titel: haltTitle(row.wz)
      });
    } catch (err) {
      console.error("einstieg beitreten", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.post("/api/einstieg/ereignis", async (req, res) => {
    cors(req, res);
    try {
      if (req.einstiegBodyError) return res.status(400).json({ ok: false });
      const parsed = parseJsonObject(req.einstiegRaw || JSON.stringify(req.body || {}));
      if (!parsed.ok) return res.status(400).json({ ok: false });
      const body = parsed.value;
      const token = String(body.t || "");
      const code = String(body.code || "").replace(/\D/g, "");
      const wz = String(body.wz || "").trim();
      const rundeId = Number(body.runde);
      const payload = normalizeEventPayload(body);
      if (!payload) return res.status(400).json({ ok: false });

      const student = await studentForToken(pool, token);
      if (!student?.class_id) return res.status(404).json({ ok: false });

      const existing = await pool.query(
        `SELECT id, runde_id FROM einstieg_ereignis WHERE id = $1 LIMIT 1`,
        [payload.id]
      );
      if (existing.rows[0]) {
        const xp = await sumXpForStudentRound(pool, student.id, existing.rows[0].runde_id);
        return res.json({ ok: true, xp: { ich: xp } });
      }

      const row = Number.isFinite(rundeId)
        ? await roundById(pool, rundeId)
        : await findOpenRoundByCode(pool, code);
      if (!row || !isOpenRound(row) || row.beendet) return res.status(404).json({ ok: false });
      if (code && row.code !== code) return res.status(404).json({ ok: false });
      if (wz && row.wz !== wz) return res.status(409).json({ wz: row.wz, titel: haltTitle(row.wz) });
      if (Number(row.klasse_id) !== Number(student.class_id)) {
        return res.status(404).json({ ok: false });
      }

      await pool.query(
        `
        INSERT INTO einstieg_teilnahme (runde_id, schueler_id)
        VALUES ($1, $2)
        ON CONFLICT DO NOTHING
      `,
        [row.id, student.id]
      );

      const zeit = body.zeit ? new Date(body.zeit) : new Date();
      const zeitOk = Number.isNaN(zeit.getTime()) ? new Date() : zeit;

      try {
        await pool.query(
          `
          INSERT INTO einstieg_ereignis (id, runde_id, schueler_id, art, daten, zeit)
          VALUES ($1, $2, $3, $4, $5::jsonb, $6)
        `,
          [
            payload.id,
            row.id,
            student.id,
            payload.art,
            JSON.stringify(payload),
            zeitOk.toISOString()
          ]
        );
      } catch (err) {
        if (String(err.code) === "23505") {
          const xp = await sumXpForStudentRound(pool, student.id, row.id);
          return res.json({ ok: true, xp: { ich: xp } });
        }
        throw err;
      }

      await applyXpForEvent(pool, {
        row,
        student,
        art: payload.art,
        daten: payload,
        awardXp
      });

      const xp = await sumXpForStudentRound(pool, student.id, row.id);
      return res.json({ ok: true, xp: { ich: xp } });
    } catch (err) {
      console.error("einstieg ereignis", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.get("/api/einstieg/runde/:code", async (req, res) => {
    cors(req, res);
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const token = String(req.query.t || "");
      if (!/^\d{4}$/.test(code)) return res.status(404).json({ ok: false });
      const student = await studentForToken(pool, token);
      if (!student?.class_id) return res.status(404).json({ ok: false });
      const row = await findOpenRoundByCode(pool, code);
      if (!row || Number(row.klasse_id) !== Number(student.class_id)) {
        // Auch beendete Runde melden, damit Clients stoppen
        const any = await pool.query(
          `
          SELECT freigabe, beendet, klasse_id, erstellt_am
          FROM einstieg_runde
          WHERE code = $1
          ORDER BY erstellt_am DESC
          LIMIT 1
        `,
          [code]
        );
        const last = any.rows[0];
        if (!last || Number(last.klasse_id) !== Number(student.class_id)) {
          return res.status(404).json({ ok: false });
        }
        return res.json({
          freigabe: !!last.freigabe,
          beendet: true
        });
      }
      return res.json({
        freigabe: !!row.freigabe,
        beendet: !!row.beendet || !isOpenRound(row)
      });
    } catch (err) {
      console.error("einstieg runde", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.get("/api/einstieg/tafel/:code", async (req, res) => {
    cors(req, res);
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const key = String(req.query.k || "");
      if (!/^\d{4}$/.test(code) || !key) return res.status(404).json({ ok: false });
      const found = await pool.query(
        `
        SELECT *
        FROM einstieg_runde
        WHERE code = $1
        ORDER BY erstellt_am DESC
        LIMIT 5
      `,
        [code]
      );
      const row = found.rows.find((r) => r.tafel_key === key);
      if (!row) return res.status(404).json({ ok: false });
      const payload = await buildTafelPayload(pool, row);
      // Datenschutz: niemals Namen o. ä. im Tafel-JSON
      return res.json(payload);
    } catch (err) {
      console.error("einstieg tafel", err);
      return res.status(500).json({ ok: false });
    }
  });

  // ---- Lehrer (Session) ----

  app.post("/api/einstieg/lehrer/runde", isTeacher, async (req, res) => {
    try {
      const klasse = Number(req.body?.klasse ?? req.body?.classId);
      const wz = String(req.body?.wz || "").trim();
      if (!Number.isFinite(klasse) || !EINSTIEG_WZ.has(wz)) {
        return res.status(400).json({ ok: false, message: "Klasse und Mission nötig." });
      }
      const allowed = await teacherCanAccessClass(pool, req.session.user, klasse);
      if (!allowed) return res.status(403).json({ ok: false });

      let code = makeCode();
      for (let i = 0; i < 12; i++) {
        const clash = await findOpenRoundByCode(pool, code);
        if (!clash) break;
        code = makeCode();
      }
      const tafelKey = makeTafelKey();
      const inserted = await pool.query(
        `
        INSERT INTO einstieg_runde (code, tafel_key, klasse_id, wz)
        VALUES ($1, $2, $3, $4)
        RETURNING id, code, tafel_key
      `,
        [code, tafelKey, klasse, wz]
      );
      const row = inserted.rows[0];
      const tafelUrl = `${TAFEL_URL_BASE}?code=${encodeURIComponent(row.code)}&k=${encodeURIComponent(row.tafel_key)}`;
      return res.json({
        ok: true,
        code: row.code,
        tafelKey: row.tafel_key,
        tafelUrl,
        runde: String(row.id),
        wz,
        titel: haltTitle(wz)
      });
    } catch (err) {
      console.error("einstieg lehrer runde", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.get("/api/einstieg/lehrer/runde/:code", isTeacher, async (req, res) => {
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const found = await pool.query(
        `
        SELECT *
        FROM einstieg_runde
        WHERE code = $1
        ORDER BY erstellt_am DESC
        LIMIT 5
      `,
        [code]
      );
      const row = found.rows[0];
      if (!row) return res.status(404).json({ ok: false });
      const allowed = await teacherCanAccessClass(pool, req.session.user, row.klasse_id);
      if (!allowed) return res.status(403).json({ ok: false });

      const [students, events, xpRunde, name] = await Promise.all([
        loadTeilnahme(pool, row.id),
        loadRoundEvents(pool, row.id),
        sumXpForRound(pool, row.id),
        className(pool, row.klasse_id)
      ]);
      return res.json(buildLehrerDashboard(row, students, events, xpRunde, name));
    } catch (err) {
      console.error("einstieg lehrer get", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.post("/api/einstieg/lehrer/runde/:code/freigabe", isTeacher, async (req, res) => {
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const row = await findOpenRoundByCode(pool, code);
      if (!row) return res.status(404).json({ ok: false });
      const allowed = await teacherCanAccessClass(pool, req.session.user, row.klasse_id);
      if (!allowed) return res.status(403).json({ ok: false });
      await pool.query(`UPDATE einstieg_runde SET freigabe = TRUE WHERE id = $1`, [row.id]);
      return res.json({ ok: true, freigabe: true });
    } catch (err) {
      console.error("einstieg freigabe", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.post("/api/einstieg/lehrer/runde/:code/frage", isTeacher, async (req, res) => {
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const row = await findOpenRoundByCode(pool, code);
      if (!row) return res.status(404).json({ ok: false });
      const allowed = await teacherCanAccessClass(pool, req.session.user, row.klasse_id);
      if (!allowed) return res.status(403).json({ ok: false });

      const wertRaw = req.body?.wert;
      if (wertRaw == null || wertRaw === "") {
        await pool.query(`UPDATE einstieg_runde SET frage_wert = NULL WHERE id = $1`, [row.id]);
        return res.json({ ok: true, frage: null });
      }
      const wert = String(wertRaw).trim().slice(0, 80);
      const countR = await pool.query(
        `
        SELECT COUNT(DISTINCT schueler_id)::int AS n
        FROM einstieg_ereignis
        WHERE runde_id = $1
          AND art = 'antwort'
          AND COALESCE((daten->>'kern')::boolean, FALSE) = TRUE
          AND COALESCE((daten->>'richtig')::boolean, FALSE) = FALSE
          AND daten->>'wert' = $2
      `,
        [row.id, wert]
      );
      const n = countR.rows[0]?.n || 0;
      if (n < MIN_FRAGE) {
        return res.status(400).json({
          ok: false,
          message: `Erst ab ${MIN_FRAGE} gleichen Ergebnissen.`,
          count: n
        });
      }
      await pool.query(`UPDATE einstieg_runde SET frage_wert = $1 WHERE id = $2`, [wert, row.id]);
      return res.json({ ok: true, frage: { wert, text: frageText(wert) } });
    } catch (err) {
      console.error("einstieg frage", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.post("/api/einstieg/lehrer/runde/:code/beenden", isTeacher, async (req, res) => {
    try {
      const code = String(req.params.code || "").replace(/\D/g, "");
      const found = await pool.query(
        `
        SELECT *
        FROM einstieg_runde
        WHERE code = $1
        ORDER BY erstellt_am DESC
        LIMIT 1
      `,
        [code]
      );
      const row = found.rows[0];
      if (!row) return res.status(404).json({ ok: false });
      const allowed = await teacherCanAccessClass(pool, req.session.user, row.klasse_id);
      if (!allowed) return res.status(403).json({ ok: false });
      await pool.query(`UPDATE einstieg_runde SET beendet = TRUE WHERE id = $1`, [row.id]);
      return res.json({ ok: true, beendet: true });
    } catch (err) {
      console.error("einstieg beenden", err);
      return res.status(500).json({ ok: false });
    }
  });

  app.get("/api/einstieg/lehrer/missionen", isTeacher, async (_req, res) => {
    const halte = loadHalte(QG_THEMA).filter((h) => EINSTIEG_WZ.has(h.wz));
    res.json({
      ok: true,
      missionen: halte.map((h) => ({
        wz: h.wz,
        n: h.n,
        name: h.name,
        titel: `Mission ${h.n} · ${h.name}`
      }))
    });
  });
}

export const EINSTIEG_CONST = {
  ROUND_MAX_MS,
  MIN_FRAGE,
  STUDENT_LEVEL_XP,
  CLASS_LEVEL_XP,
  XP_RULES,
  EINSTIEG_WZ,
  TAFEL_URL_BASE
};
