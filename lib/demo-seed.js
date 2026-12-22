/**
 * Demo-Schule für Streets of Logic — Seed & Reset.
 * Schul-Slug: demo · Passwort: demo2026
 * Öffentlich: Schülerin lina.demo · Lehrkraft demo.lehrer
 * (Kein öffentlicher Admin-Demozugang.)
 */

import {
  ensureDefaultRolesForSettings,
  DEFAULT_GROUP_HOW_GOALS,
  DEFAULT_PHYSICS_ROLES
} from "./group-mode.js";
import { assignPotenzenGoalIds } from "./training-api.js";
import {
  POTENZEN_ASSIGN_TOPIC,
  POTENZEN_GOAL_ASSIGNMENTS,
  normalizeGoalName
} from "./training-merge.js";
import { hashPasswordSync } from "./passwords.js";
import { defaultTopicStrategies } from "./topic-strategies.js";
import { serializeStrategien } from "./naechster-schritt.js";
import { trainingscenterMapUrl } from "./trainingscenter-links.js";

export const DEMO_SLUG = "demo";
export const DEMO_SCHOOL_NAME = "Streets of Logic Demo";
export const DEMO_PASSWORD = "demo2026";
const DEMO_PASSWORD_HASH = hashPasswordSync(DEMO_PASSWORD);
/** @deprecated Alias — früher Admin-Seed; öffentlich ist demo.lehrer jetzt Lehrkraft. */
export const DEMO_ADMIN = "demo.lehrer";
export const DEMO_TEACHER = "demo.lehrer";
export const DEMO_STUDENT = "lina.demo";
export const DEMO_CLASS_NAME = "9a Demo";

const DEMO_CHARACTER_SOURCE_SLUG = process.env.DEMO_CHARACTER_SOURCE || "adsz";

const DEMO_CHARACTERS_FALLBACK = [
  { name: "Logic Lynx", imageUrl: "/characters/logic-lynx.svg" },
  { name: "Neon Vibes", imageUrl: "/characters/neon-vibes.svg" },
  { name: "Pixel Rydah", imageUrl: "/characters/pixel-rydah.svg" },
  { name: "Nova Drift", imageUrl: "/characters/nova-drift.svg" }
];

const DEMO_STUDENTS = [
  { name: "lina.demo", xp: 85 },
  { name: "noah.demo", xp: 142 },
  { name: "mia.demo", xp: 56 },
  { name: "leo.demo", xp: 203 },
  { name: "zoe.demo", xp: 38 },
  { name: "finn.demo", xp: 97 },
  { name: "jana.demo", xp: 64 },
  { name: "ben.demo", xp: 118 }
];

const TIMETABLE_SLOTS = [
  { timeslot: "7.50-8.35", subject: "Mathe", room: "204" },
  { timeslot: "8.40-9.25", subject: "Deutsch", room: "112" },
  { timeslot: "9.30-10.15", subject: "Physik", room: "Lab 1" }
];

const DEMO_DEUTSCH_KA_TOPIC = "Erörterung schreiben";

/** Sichtbarer Themenname. Die Zuordnung vergleicht die normalisierte Form. */
export const DEMO_MATHE_TOPIC = "Potenzen und Wurzeln";
/** Was-Ziel unter Heute. Halt kommt aus der gespeicherten Kennung pw-01, nicht aus dem Namen. */
export const DEMO_MATHE_DAY_GOAL = "Potenzen";
/** Zielnote nur, wenn Lina an diesem Thema noch keine hat. */
export const DEMO_MATHE_TARGET_GRADE = "3";
const DEMO_MATHE_TIMESLOT = "7.50-8.35";
const DEMO_MATHE_HOW = "Ich starte mit Rookie-Aufgaben.";
const DEMO_MATHE_LEARNED = "Basen und Exponenten helfen beim Rechnen mit Potenzen.";

const DEMO_POTENZEN_LEVELS = {
  Potenzen: {
    rookie: "Ich kenne Basis und Exponent und rechne einfache Potenzen aus.",
    operator: "Ich rechne Potenzen mit gleichen Basen und einfachen Exponenten.",
    streetLegend: "Ich erkläre, wie Basis und Exponent das Ergebnis verändern."
  },
  Zehnerpotenzen: {
    rookie: "Ich schreibe Zehnerpotenzen und lese den Exponenten ab.",
    operator: "Ich wandle Zahlen zwischen Normalform und Zehnerpotenzen um.",
    streetLegend: "Ich vergleiche Zahlen in Zehnerpotenzschreibweise und begründe die Größe."
  },
  Quadratwurzeln: {
    rookie: "Ich erkenne Quadratzahlen und ziehe einfache Quadratwurzeln.",
    operator: "Ich berechne Quadratwurzeln und prüfe das Ergebnis durch Quadrieren.",
    streetLegend: "Ich entscheide, wann eine Wurzel exakt oder gerundet angegeben wird."
  },
  "Quadratwurzeln multiplizieren und dividieren": {
    rookie: "Ich multipliziere und dividiere einfache Quadratwurzeln.",
    operator: "Ich vereinfache Produkte und Quotienten von Quadratwurzeln.",
    streetLegend: "Ich begründe, warum ich Wurzeln vor dem Rechnen zusammenfasse."
  },
  "Quadratwurzeln addieren und subtrahieren": {
    rookie: "Ich addiere und subtrahiere gleiche Quadratwurzeln.",
    operator: "Ich fasse gleiche Wurzelterme zusammen und rechne mit Vorfaktoren.",
    streetLegend: "Ich erkläre, warum verschiedene Wurzeln nicht einfach addiert werden."
  },
  "Teilweises Wurzelziehen": {
    rookie: "Ich ziehe Quadratzahlen teilweise aus einer Wurzel.",
    operator: "Ich vereinfache Wurzeln durch teilweises Wurzelziehen.",
    streetLegend: "Ich wähle den größten Quadratfaktor und begründe den Schritt."
  },
  "Alle Rechenarten zusammen": {
    rookie: "Ich erkenne in einer Aufgabe, welche Rechenart zur Wurzel gehört.",
    operator: "Ich rechne gemischte Aufgaben mit Wurzeln in der richtigen Reihenfolge.",
    streetLegend: "Ich plane den Rechenweg und prüfe das Ergebnis."
  }
};

function buildDemoPotenzenRows() {
  if (normalizeGoalName(DEMO_MATHE_TOPIC) !== POTENZEN_ASSIGN_TOPIC) {
    throw new Error("Demo-Thema passt nicht zur Trainingszuordnung.");
  }
  return POTENZEN_GOAL_ASSIGNMENTS.map(([, name]) => {
    const levels = DEMO_POTENZEN_LEVELS[name];
    if (!levels) throw new Error(`Demo-Was-Ziel ohne Text: ${name}`);
    return {
      fach: "Mathe",
      thema: DEMO_MATHE_TOPIC,
      unterthema: name,
      rookie: levels.rookie,
      operator: levels.operator,
      streetLegend: levels.streetLegend,
      materialType: "none",
      practiceUrl: null,
      strategien: defaultTopicStrategies({ goalText: name })
    };
  });
}

const CATALOG_POTENZEN = {
  name: DEMO_MATHE_TOPIC,
  gradeLevel: "9",
  rows: buildDemoPotenzenRows()
};

/** Für Tests: exakte Was-Ziele, ohne Materiallink. */
export function demoMatheCatalogDefinition() {
  return {
    name: CATALOG_POTENZEN.name,
    gradeLevel: CATALOG_POTENZEN.gradeLevel,
    dayGoal: DEMO_MATHE_DAY_GOAL,
    targetGrade: DEMO_MATHE_TARGET_GRADE,
    rows: CATALOG_POTENZEN.rows.map((row) => ({ ...row }))
  };
}

/** Erste drei Ziele aus dem Optik-I-Kompetenzraster (Physik Klasse 7). */
const CATALOG_OPTIK = {
  name: "Optik I",
  gradeLevel: "7",
  rows: [
    {
      fach: "Physik",
      thema: "Optik I",
      unterthema: "Lichtquellen und Sehvorgang",
      rookie:
        "Ich kann Lichtsender (Sonne, Lampe) und Lichtempfänger (Auge) benennen und natürliche von künstlichen Lichtquellen unterscheiden.",
      operator:
        "Ich kann erklären, dass Licht vom Sender über den Gegenstand bis zum Auge gelangen muss, damit ich etwas sehe.",
      streetLegend:
        "Ich kann erklären, warum ich in einem völlig dunklen Raum nichts sehe, obwohl die Gegenstände ja da sind.",
      materialType: "url",
      practiceUrl: trainingscenterMapUrl(),
      strategien: defaultTopicStrategies({ goalText: "Lichtquellen und Sehvorgang" })
    },
    {
      fach: "Physik",
      thema: "Optik I",
      unterthema: "Ausbreitung von Licht I – in alle Richtungen",
      rookie: "Ich kann zeigen, dass sich Licht von einer Lampe in alle Richtungen ausbreitet.",
      operator:
        "Ich kann erklären, warum man eine eingeschaltete Lampe von jedem Platz im Raum aus sehen kann.",
      streetLegend: "Ich kann erklären, warum eine einzige Deckenlampe den ganzen Raum erhellt.",
      materialType: "url",
      practiceUrl: trainingscenterMapUrl(),
      strategien: defaultTopicStrategies({
        goalText: "Ausbreitung von Licht I – in alle Richtungen"
      })
    },
    {
      fach: "Physik",
      thema: "Optik I",
      unterthema: "Ausbreitung von Licht II – geradlinig",
      rookie:
        "Ich kann zeigen, dass sich Licht geradlinig ausbreitet, und es mit geraden Strahlen darstellen.",
      operator:
        "Ich kann mit der geradlinigen Ausbreitung erklären, warum man ohne Hilfsmittel nicht „um die Ecke“ leuchten kann.",
      streetLegend:
        "Ich kann erklären, wie man mit Spiegeln (z. B. einem Periskop) trotzdem um eine Ecke oder über eine Mauer sehen kann.",
      materialType: "url",
      practiceUrl: trainingscenterMapUrl(),
      strategien: defaultTopicStrategies({
        goalText: "Ausbreitung von Licht II – geradlinig"
      })
    }
  ]
};

function berlinDateString(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d);
}

function berlinDateAdd(dateStr, offsetDays) {
  const [y, m, day] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
  utc.setUTCDate(utc.getUTCDate() + offsetDays);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(utc);
}

/** Demo läuft Mo–Fr: Sa/So werden auf Freitag gemappt, damit Stundenplan & Logbuch nutzbar bleiben. */
export function demoEffectiveIsoDate(dateStr) {
  const base = dateStr || berlinDateString(0);
  const wd = berlinWeekday(base);
  if (wd <= 5) return base;
  return berlinDateAdd(base, wd === 6 ? -1 : -2);
}

function berlinWeekday(dateStr) {
  const [y, m, day] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    weekday: "short"
  }).format(utc);
  const map = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return map[wd] || 1;
}

async function ensureSystemCatalog(pool, schoolId) {
  const levels = [
    { name: "Rookie", minXp: 0 },
    { name: "Street Pro", minXp: 100 },
    { name: "Street Legend", minXp: 250 },
    { name: "Logic Legend", minXp: 500 }
  ];
  for (const lvl of levels) {
    await pool.query(
      `
      INSERT INTO levels (name, min_xp, school_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (school_id, min_xp) DO UPDATE SET name = EXCLUDED.name
    `,
      [lvl.name, lvl.minXp, schoolId]
    );
  }
}

async function seedSchoolDefaults(pool, schoolId) {
  await ensureSystemCatalog(pool, schoolId);

  const missionCount = (
    await pool.query("SELECT COUNT(*) FROM missions WHERE school_id=$1", [schoolId])
  ).rows[0];
  if (Number(missionCount.count) === 0) {
    await pool.query(
      `
      INSERT INTO missions (name, xp, image_url, require_upload, school_id)
      VALUES
        ('Warm-Up: Konzentrations-Drive', 10, NULL, FALSE, $1),
        ('Math Hustle: Gleichungsjagd', 20, NULL, TRUE, $1),
        ('Logic Run: Rätsel-Checkpoint', 30, NULL, TRUE, $1)
    `,
      [schoolId]
    );
  }

  const bonusCount = (
    await pool.query("SELECT COUNT(*) FROM bonuscards WHERE school_id=$1", [schoolId])
  ).rows[0];
  if (Number(bonusCount.count) === 0) {
    await pool.query(
      `
      INSERT INTO bonuscards (name, xp, image_url, school_id)
      VALUES
        ('5-Minuten Chill-Break', 30, NULL, $1),
        ('Hausaufgaben-Joker (1x)', 60, NULL, $1),
        ('Boss-Seat: Wunschplatz', 90, NULL, $1)
    `,
      [schoolId]
    );
  }

  await syncDemoCharacters(pool, schoolId);
}

function isPlaceholderCharacterImage(imageUrl) {
  const url = String(imageUrl || "");
  return url.startsWith("/characters/") && url.endsWith(".svg");
}

async function fetchSourceCharacters(pool, sourceSlug) {
  const sourceRes = await pool.query("SELECT id FROM schools WHERE slug = $1 LIMIT 1", [
    sourceSlug
  ]);
  if (!sourceRes.rows.length) return [];

  const r = await pool.query(
    `
    SELECT name, image_url
    FROM characters
    WHERE school_id = $1
      AND image_url IS NOT NULL
      AND trim(image_url) <> ''
    ORDER BY id ASC
    LIMIT 4
  `,
    [sourceRes.rows[0].id]
  );

  return r.rows.filter((row) => !isPlaceholderCharacterImage(row.image_url));
}

async function fetchBestSourceCharacters(pool) {
  const preferred = await fetchSourceCharacters(pool, DEMO_CHARACTER_SOURCE_SLUG);
  if (preferred.length >= 4) return preferred;

  const r = await pool.query(
    `
    SELECT c.name, c.image_url
    FROM characters c
    JOIN schools s ON s.id = c.school_id
    WHERE s.slug <> $1
      AND c.image_url IS NOT NULL
      AND trim(c.image_url) <> ''
    ORDER BY c.school_id ASC, c.id ASC
  `,
    [DEMO_SLUG]
  );

  const fromAnySchool = r.rows.filter((row) => !isPlaceholderCharacterImage(row.image_url));
  if (fromAnySchool.length >= 4) return fromAnySchool.slice(0, 4);
  if (preferred.length > 0) return preferred;
  return fromAnySchool;
}

async function insertDemoCharacters(pool, schoolId, characters) {
  await pool.query(
    "UPDATE users SET character_id = NULL WHERE school_id = $1 AND role = 'student'",
    [schoolId]
  );
  await pool.query("DELETE FROM characters WHERE school_id = $1", [schoolId]);

  for (const ch of characters) {
    await pool.query(
      `
      INSERT INTO characters (name, image_url, school_id)
      VALUES ($1, $2, $3)
    `,
      [ch.name, ch.image_url || ch.imageUrl, schoolId]
    );
  }
}

async function demoUsesPlaceholderCharacters(pool, schoolId) {
  const r = await pool.query(
    `
    SELECT image_url
    FROM characters
    WHERE school_id = $1
    ORDER BY id ASC
  `,
    [schoolId]
  );
  if (!r.rows.length) return true;
  return r.rows.every((row) => isPlaceholderCharacterImage(row.image_url));
}

export async function syncDemoCharacters(pool, schoolId) {
  const sourceChars = await fetchBestSourceCharacters(pool);
  const usesPlaceholders = await demoUsesPlaceholderCharacters(pool, schoolId);

  if (sourceChars.length >= 4) {
    await insertDemoCharacters(pool, schoolId, sourceChars.slice(0, 4));
    return { synced: true, source: DEMO_CHARACTER_SOURCE_SLUG, count: 4 };
  }
  if (sourceChars.length > 0 && usesPlaceholders) {
    await insertDemoCharacters(pool, schoolId, sourceChars);
    return { synced: true, source: DEMO_CHARACTER_SOURCE_SLUG, count: sourceChars.length };
  }

  if (!usesPlaceholders) {
    return { synced: false, keptExisting: true };
  }

  if (sourceChars.length > 0) {
    await insertDemoCharacters(pool, schoolId, sourceChars);
    return { synced: true, source: DEMO_CHARACTER_SOURCE_SLUG, count: sourceChars.length };
  }

  await insertDemoCharacters(
    pool,
    schoolId,
    DEMO_CHARACTERS_FALLBACK.map((ch) => ({ name: ch.name, image_url: ch.imageUrl }))
  );
  return { synced: false, fallback: true };
}

/** @deprecated alias */
async function seedDemoCharacters(pool, schoolId) {
  return syncDemoCharacters(pool, schoolId);
}

async function findOrCreateCatalogTopic(pool, catalogId, schoolId, fach, thema) {
  const existing = await pool.query(
    `
    SELECT id FROM level_checks
    WHERE catalog_id = $1 AND school_id = $2
      AND lower(trim(subject)) = lower(trim($3))
      AND lower(trim(name)) = lower(trim($4))
    LIMIT 1
  `,
    [catalogId, schoolId, fach, thema]
  );
  if (existing.rows.length) return existing.rows[0].id;

  const orderRes = await pool.query(
    `
    SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
    FROM level_checks WHERE catalog_id = $1 AND subject = $2
  `,
    [catalogId, fach]
  );

  const ins = await pool.query(
    `
    INSERT INTO level_checks (school_id, catalog_id, class_id, subject, name, sort_order)
    VALUES ($1, $2, NULL, $3, $4, $5)
    RETURNING id
  `,
    [schoolId, catalogId, fach, thema.slice(0, 120), orderRes.rows[0].next_order]
  );
  return ins.rows[0].id;
}

async function importCatalogRows(pool, catalogId, schoolId, rows) {
  const goalIds = [];
  for (const row of rows) {
    const levelCheckId = await findOrCreateCatalogTopic(
      pool,
      catalogId,
      schoolId,
      row.fach,
      row.thema
    );
    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM level_check_goals WHERE level_check_id = $1
    `,
      [levelCheckId]
    );
    const ins = await pool.query(
      `
      INSERT INTO level_check_goals (
        school_id, level_check_id, goal_text, sort_order,
        rookie_goal_text, operator_goal_text, street_legend_goal_text,
        material_type, practice_url, strategien, active, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, NOW())
      RETURNING id
    `,
      [
        schoolId,
        levelCheckId,
        row.unterthema.slice(0, 300),
        orderRes.rows[0].next_order,
        row.rookie.slice(0, 500),
        row.operator.slice(0, 500),
        row.streetLegend.slice(0, 500),
        row.materialType || "none",
        row.practiceUrl || null,
        serializeStrategien(row.strategien)
      ]
    );
    goalIds.push(ins.rows[0].id);
  }
  return goalIds;
}

async function createCatalog(pool, schoolId, catalogDef) {
  const ins = await pool.query(
    `
    INSERT INTO level_plan_catalogs (school_id, grade_level, name)
    VALUES ($1, $2, $3)
    RETURNING id
  `,
    [schoolId, catalogDef.gradeLevel, catalogDef.name.slice(0, 120)]
  );
  const catalogId = ins.rows[0].id;
  const goalIds = await importCatalogRows(pool, catalogId, schoolId, catalogDef.rows);
  const topics = await pool.query(
    `
    SELECT id, name, subject
    FROM level_checks
    WHERE catalog_id = $1 AND school_id = $2
    ORDER BY sort_order ASC, created_at ASC
  `,
    [catalogId, schoolId]
  );
  return { catalogId, goalIds, topics: topics.rows };
}

async function deleteLevelCheckCascade(pool, levelCheckId) {
  if (!levelCheckId) return;
  await pool.query(`DELETE FROM level_check_checkpoints WHERE level_check_id = $1`, [
    levelCheckId
  ]);
  await pool.query(`DELETE FROM level_check_goals WHERE level_check_id = $1`, [levelCheckId]);
  await pool.query(`DELETE FROM level_checks WHERE id = $1`, [levelCheckId]);
}

async function replaceTopicGoals(pool, schoolId, levelCheckId, rows) {
  await pool.query(`DELETE FROM level_check_goals WHERE level_check_id = $1`, [levelCheckId]);
  const goalIds = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const ins = await pool.query(
      `
      INSERT INTO level_check_goals (
        school_id, level_check_id, goal_text, sort_order,
        rookie_goal_text, operator_goal_text, street_legend_goal_text,
        material_type, practice_url, strategien, active, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, NOW())
      RETURNING id
    `,
      [
        schoolId,
        levelCheckId,
        row.unterthema.slice(0, 300),
        i + 1,
        row.rookie.slice(0, 500),
        row.operator.slice(0, 500),
        row.streetLegend.slice(0, 500),
        row.materialType || "url",
        row.practiceUrl || null,
        serializeStrategien(row.strategien)
      ]
    );
    goalIds.push(ins.rows[0].id);
  }
  return goalIds;
}

/**
 * Demo-Levelplan Mathe: Potenzen und Wurzeln mit den sieben verbundenen Was-Zielen.
 * Ein vorhandener Pythagoras-Katalog wird dabei umbenannt. Wahrscheinlichkeit fällt weg.
 */
async function syncDemoMatheCatalog(pool, schoolId, classId) {
  const assigned = await pool.query(
    `
    SELECT catalog_id
    FROM class_level_plan_assignments
    WHERE class_id = $1 AND lower(trim(subject)) = 'mathe'
    ORDER BY catalog_id ASC
  `,
    [classId]
  );

  let catalogId = null;
  let bestRank = 99;
  for (const row of assigned.rows) {
    const hasTopic = await pool.query(
      `
      SELECT
        CASE
          WHEN lower(regexp_replace(btrim(name), '\\s+', ' ', 'g')) = $2 THEN 0
          WHEN lower(trim(name)) LIKE '%pythagoras%' THEN 1
          ELSE 2
        END AS rank
      FROM level_checks
      WHERE catalog_id = $1
        AND (
          lower(regexp_replace(btrim(name), '\\s+', ' ', 'g')) = $2
          OR lower(trim(name)) LIKE '%pythagoras%'
        )
      ORDER BY rank ASC
      LIMIT 1
    `,
      [row.catalog_id, POTENZEN_ASSIGN_TOPIC]
    );
    if (!hasTopic.rows.length) continue;
    const rank = Number(hasTopic.rows[0].rank);
    if (rank < bestRank) {
      bestRank = rank;
      catalogId = row.catalog_id;
    }
  }
  if (!catalogId) catalogId = assigned.rows[0]?.catalog_id || null;
  if (!catalogId) {
    const byName = await pool.query(
      `
      SELECT id FROM level_plan_catalogs
      WHERE school_id = $1
        AND (
          lower(regexp_replace(btrim(name), '\\s+', ' ', 'g')) = $2
          OR lower(trim(name)) LIKE '%pythagoras%'
        )
      ORDER BY
        CASE
          WHEN lower(regexp_replace(btrim(name), '\\s+', ' ', 'g')) = $2 THEN 0
          ELSE 1
        END,
        created_at ASC
      LIMIT 1
    `,
      [schoolId, POTENZEN_ASSIGN_TOPIC]
    );
    catalogId = byName.rows[0]?.id || null;
  }

  if (!catalogId) {
    const created = await createCatalog(pool, schoolId, CATALOG_POTENZEN);
    catalogId = created.catalogId;
    await pool.query(
      `
      INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
      VALUES ($1, 'Mathe', $2)
      ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
    `,
      [classId, catalogId]
    );
    return {
      catalogId,
      goalIds: created.goalIds,
      topicId: created.topics?.[0]?.id || null
    };
  }

  await pool.query(
    `
    UPDATE level_plan_catalogs
    SET name = $2, grade_level = $3
    WHERE id = $1
  `,
    [catalogId, CATALOG_POTENZEN.name.slice(0, 120), CATALOG_POTENZEN.gradeLevel]
  );

  await pool.query(
    `
    DELETE FROM class_level_plan_assignments
    WHERE class_id = $1
      AND lower(trim(subject)) = 'mathe'
      AND catalog_id <> $2
  `,
    [classId, catalogId]
  );
  await pool.query(
    `
    INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
    VALUES ($1, 'Mathe', $2)
    ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
  `,
    [classId, catalogId]
  );

  const topics = await pool.query(
    `
    SELECT id, name
    FROM level_checks
    WHERE catalog_id = $1 AND school_id = $2
    ORDER BY sort_order ASC, created_at ASC
  `,
    [catalogId, schoolId]
  );

  let topicId =
    topics.rows.find((t) => normalizeGoalName(t.name) === POTENZEN_ASSIGN_TOPIC)?.id ||
    topics.rows.find((t) => /pythagoras/i.test(String(t.name || "")))?.id ||
    null;

  for (const topic of topics.rows) {
    if (topicId && topic.id === topicId) continue;
    if (!topicId && /pythagoras/i.test(String(topic.name || ""))) {
      topicId = topic.id;
      continue;
    }
    if (!topicId && normalizeGoalName(topic.name) === POTENZEN_ASSIGN_TOPIC) {
      topicId = topic.id;
      continue;
    }
    await deleteLevelCheckCascade(pool, topic.id);
  }

  const wahrsche = await pool.query(
    `
    SELECT lc.id
    FROM level_checks lc
    WHERE lc.school_id = $1
      AND lower(trim(lc.subject)) = 'mathe'
      AND lower(trim(lc.name)) LIKE '%wahrscheinlichkeit%'
  `,
    [schoolId]
  );
  for (const row of wahrsche.rows) {
    await deleteLevelCheckCascade(pool, row.id);
  }

  if (!topicId) {
    topicId = await findOrCreateCatalogTopic(
      pool,
      catalogId,
      schoolId,
      "Mathe",
      CATALOG_POTENZEN.name
    );
  } else {
    await pool.query(
      `
      UPDATE level_checks
      SET name = $2, subject = 'Mathe', sort_order = 1
      WHERE id = $1
    `,
      [topicId, CATALOG_POTENZEN.name.slice(0, 120)]
    );
  }

  const leftoverPythagoras = await pool.query(
    `
    SELECT id
    FROM level_checks
    WHERE school_id = $1
      AND lower(trim(subject)) = 'mathe'
      AND id <> $2
      AND lower(trim(name)) LIKE '%pythagoras%'
  `,
    [schoolId, topicId]
  );
  for (const row of leftoverPythagoras.rows) {
    await deleteLevelCheckCascade(pool, row.id);
  }

  const goalIds = await replaceTopicGoals(pool, schoolId, topicId, CATALOG_POTENZEN.rows);
  return { catalogId, goalIds, topicId };
}

/**
 * Demo-Levelplan Physik: Optik I mit den ersten drei Kompetenzzielen.
 */
async function syncDemoOptikCatalog(pool, schoolId, classId) {
  const assigned = await pool.query(
    `
    SELECT catalog_id
    FROM class_level_plan_assignments
    WHERE class_id = $1 AND lower(trim(subject)) = 'physik'
    ORDER BY catalog_id ASC
  `,
    [classId]
  );

  let catalogId = null;
  for (const row of assigned.rows) {
    const hasOptik = await pool.query(
      `
      SELECT 1 FROM level_checks
      WHERE catalog_id = $1 AND lower(trim(name)) LIKE '%optik%'
      LIMIT 1
    `,
      [row.catalog_id]
    );
    if (hasOptik.rows.length) {
      catalogId = row.catalog_id;
      break;
    }
  }
  if (!catalogId) catalogId = assigned.rows[0]?.catalog_id || null;
  if (!catalogId) {
    const byName = await pool.query(
      `
      SELECT id FROM level_plan_catalogs
      WHERE school_id = $1 AND lower(trim(name)) LIKE '%optik%'
      ORDER BY created_at ASC
      LIMIT 1
    `,
      [schoolId]
    );
    catalogId = byName.rows[0]?.id || null;
  }

  if (!catalogId) {
    const created = await createCatalog(pool, schoolId, CATALOG_OPTIK);
    catalogId = created.catalogId;
    await pool.query(
      `
      INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
      VALUES ($1, 'Physik', $2)
      ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
    `,
      [classId, catalogId]
    );
    return {
      catalogId,
      goalIds: created.goalIds,
      topicId: created.topics?.[0]?.id || null
    };
  }

  await pool.query(
    `
    UPDATE level_plan_catalogs
    SET name = $2, grade_level = $3
    WHERE id = $1
  `,
    [catalogId, CATALOG_OPTIK.name.slice(0, 120), CATALOG_OPTIK.gradeLevel]
  );

  await pool.query(
    `
    DELETE FROM class_level_plan_assignments
    WHERE class_id = $1
      AND lower(trim(subject)) = 'physik'
      AND catalog_id <> $2
  `,
    [classId, catalogId]
  );
  await pool.query(
    `
    INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
    VALUES ($1, 'Physik', $2)
    ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
  `,
    [classId, catalogId]
  );

  const topics = await pool.query(
    `
    SELECT id, name
    FROM level_checks
    WHERE catalog_id = $1 AND school_id = $2
    ORDER BY sort_order ASC, created_at ASC
  `,
    [catalogId, schoolId]
  );

  let optikTopicId =
    topics.rows.find((t) => /optik/i.test(String(t.name || "")))?.id || null;

  for (const topic of topics.rows) {
    if (optikTopicId && topic.id === optikTopicId) continue;
    if (!optikTopicId && /optik/i.test(String(topic.name || ""))) {
      optikTopicId = topic.id;
      continue;
    }
    await deleteLevelCheckCascade(pool, topic.id);
  }

  if (!optikTopicId) {
    optikTopicId = await findOrCreateCatalogTopic(
      pool,
      catalogId,
      schoolId,
      "Physik",
      CATALOG_OPTIK.name
    );
  } else {
    await pool.query(
      `
      UPDATE level_checks
      SET name = $2, subject = 'Physik', sort_order = 1
      WHERE id = $1
    `,
      [optikTopicId, CATALOG_OPTIK.name.slice(0, 120)]
    );
  }

  const goalIds = await replaceTopicGoals(pool, schoolId, optikTopicId, CATALOG_OPTIK.rows);
  return { catalogId, goalIds, topicId: optikTopicId };
}

async function replaceDemoPhysikRoles(pool, schoolId, settingsId) {
  const classRes = await pool.query(
    `SELECT class_id FROM group_mode_settings WHERE id = $1`,
    [settingsId]
  );
  const classId = classRes.rows[0]?.class_id;
  if (classId) {
    await pool.query(
      `
      DELETE FROM group_session_member_roles
      WHERE member_id IN (
        SELECT m.id FROM group_session_members m
        JOIN group_sessions gs ON gs.id = m.session_id
        WHERE gs.class_id = $1 AND lower(trim(gs.subject)) = 'physik'
      )
    `,
      [classId]
    );
  }

  await pool.query(
    `
    DELETE FROM group_mode_role_goals
    WHERE role_id IN (SELECT id FROM group_mode_roles WHERE settings_id = $1)
  `,
    [settingsId]
  );
  await pool.query(`DELETE FROM group_mode_roles WHERE settings_id = $1`, [settingsId]);
  await ensureDefaultRolesForSettings(pool, schoolId, settingsId, DEFAULT_PHYSICS_ROLES);
}

async function seedDemoPhysikGroupMode(pool, schoolId, classId) {
  const existing = await pool.query(
    `
    SELECT id FROM group_mode_settings
    WHERE class_id = $1 AND lower(trim(subject)) = 'physik'
    LIMIT 1
  `,
    [classId]
  );

  let settingsId = existing.rows[0]?.id || null;
  if (settingsId) {
    await pool.query(
      `
      UPDATE group_mode_settings SET
        enabled = TRUE,
        min_members = 2,
        max_members = 4,
        allow_multi_roles = TRUE,
        allow_role_switch = TRUE,
        enable_shared_goal = TRUE,
        enable_what_goals = TRUE,
        max_what_goals = 3,
        max_how_goals = 3,
        enable_how_goals = TRUE,
        enable_mid_check = FALSE,
        enable_reflection = TRUE,
        allow_free_what_goal = FALSE,
        allow_free_how_goal = TRUE,
        how_goal_options = $2::jsonb,
        updated_at = NOW()
      WHERE id = $1
    `,
      [settingsId, JSON.stringify(DEFAULT_GROUP_HOW_GOALS)]
    );
  } else {
    const ins = await pool.query(
      `
      INSERT INTO group_mode_settings (
        school_id, class_id, subject, enabled,
        min_members, max_members, allow_multi_roles, allow_role_switch,
        enable_shared_goal, enable_what_goals, max_what_goals, max_how_goals,
        enable_how_goals, enable_mid_check, enable_reflection,
        allow_free_what_goal, allow_free_how_goal, how_goal_options
      )
      VALUES (
        $1, $2, 'Physik', TRUE,
        2, 4, TRUE, TRUE,
        TRUE, TRUE, 3, 3,
        TRUE, FALSE, TRUE,
        FALSE, TRUE, $3::jsonb
      )
      RETURNING id
    `,
      [schoolId, classId, JSON.stringify(DEFAULT_GROUP_HOW_GOALS)]
    );
    settingsId = ins.rows[0].id;
  }

  await replaceDemoPhysikRoles(pool, schoolId, settingsId);
  return { settingsId };
}

async function demoStudentId(pool, schoolId, classId, name = DEMO_STUDENT) {
  const found = await pool.query(
    `
    SELECT id FROM users
    WHERE school_id = $1 AND class_id = $2 AND name = $3 AND role = 'student'
    LIMIT 1
  `,
    [schoolId, classId, name]
  );
  return found.rows[0]?.id || null;
}

/**
 * Serverstart setzt training_wz nur bei exaktem Text. Die Demo löscht die Ziele
 * beim Anmelden und schreibt sie neu, deshalb denselben Weg danach noch einmal.
 */
async function assignDemoPotenzenTrainingWz(pool, goalIds) {
  await assignPotenzenGoalIds(pool);
  const expected = new Map(POTENZEN_GOAL_ASSIGNMENTS.map(([wz, name]) => [name, wz]));
  const found = await pool.query(
    `
    SELECT btrim(goal_text) AS goal_text, btrim(COALESCE(training_wz, '')) AS training_wz
    FROM level_check_goals
    WHERE id = ANY($1::uuid[])
  `,
    [goalIds]
  );
  if (found.rows.length !== POTENZEN_GOAL_ASSIGNMENTS.length) {
    throw new Error("Demo-Potenzen: nicht alle Was-Ziele gespeichert.");
  }
  for (const row of found.rows) {
    const wz = expected.get(row.goal_text);
    if (!wz || row.training_wz !== wz) {
      throw new Error(`Demo-Potenzen ohne Kennung: ${row.goal_text || "?"}`);
    }
  }
}

async function seedDemoLinaTargetGrade(pool, schoolId, classId, topicId) {
  if (!topicId) return;
  const linaId = await demoStudentId(pool, schoolId, classId);
  if (!linaId) return;
  await pool.query(
    `
    INSERT INTO level_check_targets (
      school_id, level_check_id, user_id, target_grade, target_grade_key, updated_at
    )
    VALUES ($1, $2, $3, $4::int, $5, NOW())
    ON CONFLICT (level_check_id, user_id) DO UPDATE SET
      target_grade = COALESCE(level_check_targets.target_grade, EXCLUDED.target_grade),
      target_grade_key = COALESCE(
        NULLIF(btrim(level_check_targets.target_grade_key), ''),
        EXCLUDED.target_grade_key
      ),
      updated_at = NOW()
  `,
    [schoolId, topicId, linaId, Number(DEMO_MATHE_TARGET_GRADE), DEMO_MATHE_TARGET_GRADE]
  );
}

async function ensureDemoLinaMatheDay(pool, schoolId, classId, goalIds) {
  const linaId = await demoStudentId(pool, schoolId, classId);
  if (!linaId) return;
  const day = await pool.query(
    `
    SELECT id
    FROM level_check_goals
    WHERE id = ANY($1::uuid[]) AND btrim(goal_text) = $2
    LIMIT 1
  `,
    [goalIds, DEMO_MATHE_DAY_GOAL]
  );
  const dayGoalId = day.rows[0]?.id || null;
  if (!dayGoalId) throw new Error("Demo-Tagesziel Potenzen fehlt.");

  const today = demoEffectiveIsoDate(berlinDateString(0));
  const existing = await pool.query(
    `
    SELECT id
    FROM log_entries
    WHERE user_id = $1
      AND date = $2
      AND lower(trim(subject)) = 'mathe'
      AND COALESCE(entry_kind, 'lesson') = 'lesson'
    ORDER BY created_at ASC
  `,
    [linaId, today]
  );

  let entryId = existing.rows[0]?.id || null;
  if (existing.rows.length) {
    await pool.query(
      `
      UPDATE log_entries
      SET goal = $2,
          what_goal_id = $3,
          what_goal_text = $2,
          how_goal_text = $4,
          level_goal_text = NULL,
          selected_level = NULL,
          timeslot = $5
      WHERE id = ANY($1::uuid[])
    `,
      [
        existing.rows.map((row) => row.id),
        DEMO_MATHE_DAY_GOAL,
        dayGoalId,
        DEMO_MATHE_HOW,
        DEMO_MATHE_TIMESLOT
      ]
    );
  } else {
    const ins = await pool.query(
      `
      INSERT INTO log_entries (
        user_id, school_id, date, timeslot, subject, goal,
        work_goals, confidence_before, how_goal_text,
        what_goal_id, what_goal_text
      )
      VALUES ($1, $2, $3, $4, 'Mathe', $5, '[]'::jsonb, 4, $6, $7, $5)
      RETURNING id
    `,
      [
        linaId,
        schoolId,
        today,
        DEMO_MATHE_TIMESLOT,
        DEMO_MATHE_DAY_GOAL,
        DEMO_MATHE_HOW,
        dayGoalId
      ]
    );
    entryId = ins.rows[0].id;
    await pool.query(
      `
      INSERT INTO log_checks (log_entry_id, on_track, understands, progress)
      VALUES ($1, 'ja', 'ja', 'teilweise')
      ON CONFLICT (log_entry_id) DO NOTHING
    `,
      [entryId]
    );
    await pool.query(
      `
      INSERT INTO log_reflections (
        log_entry_id, goal_achieved, how_worked, next_step,
        confidence_after, learned_today
      )
      VALUES ($1, 'ja', 'Gruppenarbeit', 'Operator-Stufe üben', 4, $2)
      ON CONFLICT (log_entry_id) DO NOTHING
    `,
      [entryId, DEMO_MATHE_LEARNED]
    );
  }

  await pool.query(
    `
    UPDATE log_reflections
    SET learned_today = $2
    WHERE log_entry_id = ANY($1::uuid[])
      AND (
        learned_today IS NULL
        OR learned_today ILIKE '%pythagoras%'
      )
  `,
    [existing.rows.length ? existing.rows.map((row) => row.id) : [entryId], DEMO_MATHE_LEARNED]
  );

  await pool.query(
    `
    UPDATE log_entries
    SET goal = 'Wiederholung: Zehnerpotenzen',
        how_goal_text = 'Wiederholung: Zehnerpotenzen',
        what_goal_id = NULL,
        what_goal_text = NULL,
        level_goal_text = NULL
    WHERE user_id = $1
      AND lower(trim(subject)) = 'mathe'
      AND COALESCE(entry_kind, 'lesson') = 'lesson'
      AND date <> $2::date
      AND (
        goal ILIKE '%pythagoras%'
        OR goal ILIKE '%kathete%'
        OR goal ILIKE '%hypotenuse%'
        OR COALESCE(what_goal_text, '') ILIKE '%pythagoras%'
      )
  `,
    [linaId, today]
  );
}

async function bindDemoPotenzenTraining(pool, schoolId, classId, mathe) {
  if (!mathe?.topicId || !(mathe.goalIds || []).length) return;
  await assignDemoPotenzenTrainingWz(pool, mathe.goalIds);
  await seedDemoLinaPotenzenMarks(pool, schoolId, classId, mathe.goalIds);
  await seedDemoLinaTargetGrade(pool, schoolId, classId, mathe.topicId);
  await ensureDemoLinaMatheDay(pool, schoolId, classId, mathe.goalIds);
}

async function seedDemoLinaPotenzenMarks(pool, schoolId, classId, goalIds) {
  if (!(goalIds || []).length) return;
  const linaId = await demoStudentId(pool, schoolId, classId);
  if (!linaId) return;

  await pool.query(
    `
    INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, updated_at)
    VALUES ($1, $2, $3, 'rookie', NOW())
    ON CONFLICT (goal_id, user_id, tier) DO NOTHING
  `,
    [schoolId, goalIds[0], linaId]
  );
  if (goalIds[1]) {
    await pool.query(
      `
      INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, updated_at)
      VALUES ($1, $2, $3, 'operator', NOW())
      ON CONFLICT (goal_id, user_id, tier) DO NOTHING
    `,
      [schoolId, goalIds[1], linaId]
    );
  }
}

function nextWeekdayIso(dateStr) {
  let cursor = berlinDateAdd(dateStr, 1);
  for (let i = 0; i < 7; i++) {
    if (berlinWeekday(cursor) <= 5) return cursor;
    cursor = berlinDateAdd(cursor, 1);
  }
  return cursor;
}

/** Beispiel-Hausaufgaben für Lina (fällig nächster Schultag). */
async function seedDemoHomework(pool, schoolId, classId) {
  const lina = await pool.query(
    `
    SELECT id FROM users
    WHERE school_id = $1 AND class_id = $2 AND name = $3 AND role = 'student'
    LIMIT 1
  `,
    [schoolId, classId, DEMO_STUDENT]
  );
  const linaId = lina.rows[0]?.id;
  if (!linaId) return;

  const today = demoEffectiveIsoDate(berlinDateString(0));
  const due = nextWeekdayIso(today);

  await pool.query(`DELETE FROM student_homework WHERE user_id = $1`, [linaId]);
  await pool.query(
    `
    INSERT INTO student_homework
      (school_id, user_id, subject, title, class_done_note, assigned_date, due_date, remind, partner_ids, created_by)
    VALUES
      ($1, $2, 'Mathe', 'Potenzen: 3 Übungsaufgaben aus dem Materialschrank',
       'In der Stunde Potenzen geübt', $3, $4, TRUE, '[]'::jsonb, 'teacher'),
      ($1, $2, 'Deutsch', 'Erörterung: Einleitung entwerfen (ca. 8 Sätze)',
       NULL, $3, $4, TRUE, '[]'::jsonb, 'teacher')
  `,
    [schoolId, linaId, today, due]
  );
}

async function seedDemoTimetable(pool, schoolId, classId) {
  await pool.query("DELETE FROM timetables WHERE class_id = $1", [classId]);
  for (let weekday = 1; weekday <= 5; weekday++) {
    for (const slot of TIMETABLE_SLOTS) {
      await pool.query(
        `
        INSERT INTO timetables (class_id, school_id, weekday, timeslot, subject, room)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
        [classId, schoolId, weekday, slot.timeslot, slot.subject, slot.room || ""]
      );
    }
  }
}

async function ensureDemoDeutschTopic(pool, schoolId, classId) {
  const existing = await pool.query(
    `
    SELECT id FROM level_checks
    WHERE class_id = $1 AND school_id = $2
      AND lower(trim(subject)) = 'deutsch'
      AND catalog_id IS NULL
    LIMIT 1
  `,
    [classId, schoolId]
  );
  if (existing.rows.length) return existing.rows[0].id;

  const ins = await pool.query(
    `
    INSERT INTO level_checks (school_id, class_id, subject, name, sort_order)
    VALUES ($1, $2, 'Deutsch', $3, 1)
    RETURNING id
  `,
    [schoolId, classId, DEMO_DEUTSCH_KA_TOPIC]
  );
  return ins.rows[0].id;
}

async function seedDemoMatheCheckpoints(pool, schoolId, classId, topicId, goalIds) {
  if (!topicId) return;

  await pool.query(
    `
    DELETE FROM level_check_checkpoints
    WHERE level_check_id = $1
  `,
    [topicId]
  );

  const linked = goalIds || [];
  const levelcheckDate = berlinDateString(5);
  const klassenarbeitDate = berlinDateString(12);

  await pool.query(
    `
    INSERT INTO level_check_checkpoints (
      school_id, level_check_id, class_id, checkpoint_date, checkpoint_type,
      checkpoint_type_label, linked_subtopic_ids
    )
    VALUES
      ($1, $2, $3, $4, 'levelcheck', NULL, $5::jsonb),
      ($1, $2, $3, $6, 'klassenarbeit', NULL, $7::jsonb)
  `,
    [
      schoolId,
      topicId,
      classId,
      levelcheckDate,
      JSON.stringify(linked),
      klassenarbeitDate,
      JSON.stringify(linked)
    ]
  );
}

async function seedDemoDeutschCheckpoint(pool, schoolId, classId, topicId) {
  if (!topicId) return;

  await pool.query(
    `
    DELETE FROM level_check_checkpoints
    WHERE level_check_id = $1
  `,
    [topicId]
  );

  const klassenarbeitDate = berlinDateString(14);

  await pool.query(
    `
    INSERT INTO level_check_checkpoints (
      school_id, level_check_id, class_id, checkpoint_date, checkpoint_type,
      checkpoint_type_label, linked_subtopic_ids
    )
    VALUES ($1, $2, $3, $4, 'klassenarbeit', NULL, '[]'::jsonb)
  `,
    [schoolId, topicId, classId, klassenarbeitDate]
  );
}

async function resetDemoBriefingFlags(pool, schoolId) {
  await pool.query(
    `
    UPDATE users
    SET has_seen_start_briefing = FALSE
    WHERE school_id = $1 AND role = 'student'
  `,
    [schoolId]
  );
}

export async function prepareDemoStudentSession(pool, userId) {
  // Start-Briefing bleibt gespeichert: nach „Verstanden“ nicht bei jedem Login zurücksetzen.
  if (!userId) return;
}

async function getDemoClassId(pool, schoolId) {
  const r = await pool.query(
    `
    SELECT id FROM classes
    WHERE school_id = $1 AND name = $2
    LIMIT 1
  `,
    [schoolId, DEMO_CLASS_NAME]
  );
  return r.rows[0]?.id ?? null;
}

/** Lehrkraft demo.lehrer + Zuweisung zur Demo-Klasse (auch wenn früher als Admin angelegt). */
export async function ensureDemoTeacher(pool, schoolId, classId = null) {
  if (!schoolId) return null;
  const resolvedClassId = classId || (await getDemoClassId(pool, schoolId));
  const ins = await pool.query(
    `
    INSERT INTO users (name, password, role, school_id, first_login, is_active, temp_password)
    VALUES ($1, $2, 'teacher', $3, FALSE, TRUE, NULL)
    ON CONFLICT (name, school_id) DO UPDATE
      SET password = EXCLUDED.password,
          role = 'teacher',
          first_login = FALSE,
          is_active = TRUE,
          temp_password = NULL
    RETURNING id
  `,
    [DEMO_TEACHER, DEMO_PASSWORD_HASH, schoolId]
  );
  const teacherId = ins.rows[0]?.id;
  if (!teacherId || !resolvedClassId) return teacherId || null;

  await pool.query(
    `
    INSERT INTO teacher_class_assignments (teacher_id, class_id)
    VALUES ($1, $2)
    ON CONFLICT (teacher_id, class_id) DO NOTHING
  `,
    [teacherId, resolvedClassId]
  );
  return teacherId;
}

/** Aktualisiert Stundenplan + Lernnachweise für bestehende Demo-Schulen */
export async function refreshDemoLearningSetup(pool, schoolId) {
  const classId = await getDemoClassId(pool, schoolId);
  if (!classId) return { refreshed: false };

  await ensureDemoTeacher(pool, schoolId, classId);
  await seedDemoTimetable(pool, schoolId, classId);
  await resetDemoBriefingFlags(pool, schoolId);

  const mathe = await syncDemoMatheCatalog(pool, schoolId, classId);
  if (mathe.topicId) {
    await seedDemoMatheCheckpoints(pool, schoolId, classId, mathe.topicId, mathe.goalIds);
  }
  await bindDemoPotenzenTraining(pool, schoolId, classId, mathe);
  await syncDemoOptikCatalog(pool, schoolId, classId);
  await seedDemoPhysikGroupMode(pool, schoolId, classId);

  const deutschTopicId = await ensureDemoDeutschTopic(pool, schoolId, classId);
  await seedDemoDeutschCheckpoint(pool, schoolId, classId, deutschTopicId);
  await seedDemoHomework(pool, schoolId, classId);

  return { refreshed: true, classId };
}

export async function getDemoSchoolId(pool) {
  const r = await pool.query("SELECT id FROM schools WHERE slug = $1 LIMIT 1", [DEMO_SLUG]);
  return r.rows[0]?.id ?? null;
}

export async function isDemoSchoolId(pool, schoolId) {
  if (!schoolId) return false;
  const r = await pool.query("SELECT 1 FROM schools WHERE id = $1 AND slug = $2 LIMIT 1", [
    schoolId,
    DEMO_SLUG
  ]);
  return r.rows.length > 0;
}

export async function resetDemoSchool(pool) {
  const schoolId = await getDemoSchoolId(pool);
  if (!schoolId) return { success: false, message: "Demo-Schule nicht gefunden." };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `
      DELETE FROM log_checks
      WHERE log_entry_id IN (
        SELECT id FROM log_entries WHERE school_id = $1
          OR user_id IN (SELECT id FROM users WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM log_reflections
      WHERE log_entry_id IN (
        SELECT id FROM log_entries WHERE school_id = $1
          OR user_id IN (SELECT id FROM users WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM log_entries
      WHERE school_id = $1
        OR user_id IN (SELECT id FROM users WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query("DELETE FROM log_week_reflections WHERE school_id = $1", [schoolId]);
    await client.query(
      `
      DELETE FROM level_check_marks
      WHERE user_id IN (SELECT id FROM users WHERE school_id = $1 AND role = 'student')
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM level_check_proofs
      WHERE user_id IN (SELECT id FROM users WHERE school_id = $1 AND role = 'student')
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM level_check_checkpoints
      WHERE level_check_id IN (
        SELECT id FROM level_checks WHERE school_id = $1
          OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM level_check_goals
      WHERE school_id = $1
        OR level_check_id IN (
          SELECT id FROM level_checks WHERE school_id = $1
            OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
        )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM level_checks
      WHERE school_id = $1
        OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM class_level_plan_assignments
      WHERE class_id IN (SELECT id FROM classes WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query("DELETE FROM level_plan_catalogs WHERE school_id = $1", [schoolId]);
    await client.query(
      `
      DELETE FROM timetables
      WHERE school_id = $1
        OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query("DELETE FROM subject_lesson_goals WHERE school_id = $1", [schoolId]);
    await client.query(
      `
      DELETE FROM group_session_member_roles
      WHERE member_id IN (
        SELECT m.id FROM group_session_members m
        JOIN group_sessions gs ON gs.id = m.session_id
        WHERE gs.school_id = $1
          OR gs.class_id IN (SELECT id FROM classes WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_session_docs
      WHERE session_id IN (
        SELECT id FROM group_sessions
        WHERE school_id = $1
          OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_competency_activity
      WHERE session_id IN (
        SELECT id FROM group_sessions
        WHERE school_id = $1
          OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_session_members
      WHERE session_id IN (
        SELECT id FROM group_sessions
        WHERE school_id = $1
          OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
      )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_sessions
      WHERE school_id = $1
        OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_mode_role_goals
      WHERE school_id = $1
        OR role_id IN (SELECT id FROM group_mode_roles WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_mode_roles
      WHERE school_id = $1
        OR settings_id IN (
          SELECT id FROM group_mode_settings
          WHERE school_id = $1
            OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
        )
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM group_mode_settings
      WHERE school_id = $1
        OR class_id IN (SELECT id FROM classes WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query("DELETE FROM xp_transactions WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM student_uploads WHERE school_id = $1", [schoolId]);
    await client.query(
      `
      DELETE FROM student_homework
      WHERE school_id = $1
        OR user_id IN (SELECT id FROM users WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM class_reward_votes
      WHERE round_id IN (SELECT id FROM class_reward_rounds WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query(
      `
      DELETE FROM class_reward_options
      WHERE round_id IN (SELECT id FROM class_reward_rounds WHERE school_id = $1)
    `,
      [schoolId]
    );
    await client.query("DELETE FROM class_reward_rounds WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM class_challenges WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM users WHERE school_id = $1 AND role = 'student'", [schoolId]);
    await client.query("DELETE FROM classes WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM missions WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM bonuscards WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM characters WHERE school_id = $1", [schoolId]);
    await client.query("DELETE FROM class_rewards WHERE school_id = $1", [schoolId]);

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  await seedDemoSchool(pool, { force: true });
  return { success: true, message: "Demo-Schule zurückgesetzt." };
}

export async function seedDemoSchool(pool, options = {}) {
  let schoolId = await getDemoSchoolId(pool);

  if (!schoolId) {
    const ins = await pool.query(
      `
      INSERT INTO schools (name, slug)
      VALUES ($1, $2)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `,
      [DEMO_SCHOOL_NAME, DEMO_SLUG]
    );
    schoolId = ins.rows[0].id;
  }

  const classCount = (
    await pool.query("SELECT COUNT(*) FROM classes WHERE school_id = $1", [schoolId])
  ).rows[0];
  if (!options.force && Number(classCount.count) > 0) {
    return { success: true, schoolId, skipped: true };
  }

  await seedSchoolDefaults(pool, schoolId);

  const classIns = await pool.query(
    `
    INSERT INTO classes (name, school_id)
    VALUES ($1, $2)
    ON CONFLICT (name, school_id) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `,
    [DEMO_CLASS_NAME, schoolId]
  );
  const classId = classIns.rows[0].id;

  await ensureDemoTeacher(pool, schoolId, classId);

  const studentIds = {};
  for (const student of DEMO_STUDENTS) {
    const ins = await pool.query(
      `
      INSERT INTO users (name, password, role, class_id, school_id, xp, first_login, has_seen_start_briefing, temp_password)
      VALUES ($1, $2, 'student', $3, $4, $5, FALSE, FALSE, NULL)
      ON CONFLICT (name, school_id) DO UPDATE
        SET class_id = EXCLUDED.class_id,
            xp = EXCLUDED.xp,
            password = EXCLUDED.password,
            first_login = FALSE,
            has_seen_start_briefing = FALSE,
            temp_password = NULL
      RETURNING id
    `,
      [student.name, DEMO_PASSWORD_HASH, classId, schoolId, student.xp]
    );
    studentIds[student.name] = ins.rows[0].id;
  }

  await seedDemoTimetable(pool, schoolId, classId);

  const mathe = await syncDemoMatheCatalog(pool, schoolId, classId);
  await seedDemoMatheCheckpoints(pool, schoolId, classId, mathe.topicId, mathe.goalIds);
  await bindDemoPotenzenTraining(pool, schoolId, classId, mathe);
  await syncDemoOptikCatalog(pool, schoolId, classId);
  await seedDemoPhysikGroupMode(pool, schoolId, classId);

  const deutschTopicId = await ensureDemoDeutschTopic(pool, schoolId, classId);
  await seedDemoDeutschCheckpoint(pool, schoolId, classId, deutschTopicId);

  await seedDemoHomework(pool, schoolId, classId);

  const today = demoEffectiveIsoDate(berlinDateString(0));
  const yesterday = demoEffectiveIsoDate(berlinDateAdd(today, -1));
  const sampleLogs = [
    {
      studentName: "noah.demo",
      date: today,
      timeslot: "8.40-9.25",
      subject: "Deutsch",
      goal: "Erörterung: Einleitung für die Klassenarbeit formulieren",
      confidence: 3
    },
    {
      studentName: DEMO_STUDENT,
      date: yesterday,
      timeslot: "7.50-8.35",
      subject: "Mathe",
      goal: "Wiederholung: Zehnerpotenzen",
      confidence: 3,
      check: { on_track: "ja", understands: "nein", progress: "nein" }
    },
    {
      studentName: DEMO_STUDENT,
      date: yesterday,
      timeslot: "8.40-9.25",
      subject: "Deutsch",
      goal: "Argumente sammeln für die Erörterung",
      confidence: 4
    }
  ];

  for (const log of sampleLogs) {
    const userId = studentIds[log.studentName];
    if (!userId) continue;

    const entryRes = await pool.query(
      `
      INSERT INTO log_entries (
        user_id, school_id, date, timeslot, subject, goal,
        work_goals, confidence_before, how_goal_text
      )
      VALUES ($1, $2, $3, $4, $5, $6, '[]'::jsonb, $7, $6)
      RETURNING id
    `,
      [userId, schoolId, log.date, log.timeslot, log.subject, log.goal, log.confidence ?? 3]
    );
    const entryId = entryRes.rows[0].id;

    if (log.check) {
      await pool.query(
        `
        INSERT INTO log_checks (log_entry_id, on_track, understands, progress)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (log_entry_id) DO NOTHING
      `,
        [entryId, log.check.on_track, log.check.understands, log.check.progress]
      );
    }

    if (log.reflect) {
      await pool.query(
        `
        INSERT INTO log_reflections (
          log_entry_id, goal_achieved, how_worked, next_step,
          confidence_after, learned_today
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (log_entry_id) DO NOTHING
      `,
        [
          entryId,
          log.reflect.goal_achieved,
          log.reflect.how_worked,
          log.reflect.next_step,
          log.reflect.confidence_after,
          log.reflect.learned_today || null
        ]
      );
    }
  }

  return {
    success: true,
    schoolId,
    classId,
    skipped: false,
    weekday: berlinWeekday(today)
  };
}

export async function ensureDemoSchool(pool) {
  const schoolId = await getDemoSchoolId(pool);
  if (!schoolId) {
    return seedDemoSchool(pool);
  }
  const classCount = (
    await pool.query("SELECT COUNT(*) FROM classes WHERE school_id = $1", [schoolId])
  ).rows[0];
  if (Number(classCount.count) === 0) {
    return seedDemoSchool(pool);
  }
  await syncDemoCharacters(pool, schoolId);
  await refreshDemoLearningSetup(pool, schoolId);
  return { success: true, schoolId, skipped: true };
}

export async function findDemoUser(pool, role = "student") {
  const schoolId = await getDemoSchoolId(pool);
  if (!schoolId) return null;

  if (role === "teacher") {
    await ensureDemoTeacher(pool, schoolId);
    const r = await pool.query(
      `
      SELECT id, name, password, role, class_id, school_id, first_login
      FROM users
      WHERE school_id = $1 AND role = 'teacher' AND name = $2
      LIMIT 1
    `,
      [schoolId, DEMO_TEACHER]
    );
    return r.rows[0] || null;
  }

  if (role && role !== "student") return null;

  const r = await pool.query(
    `
    SELECT id, name, password, role, class_id, school_id, first_login
    FROM users
    WHERE school_id = $1 AND role = 'student' AND name = $2
    LIMIT 1
  `,
    [schoolId, DEMO_STUDENT]
  );
  return r.rows[0] || null;
}

export function isDemoEnabled() {
  return process.env.DEMO_MODE === "true" || process.env.DEMO_ENABLED !== "false";
}
