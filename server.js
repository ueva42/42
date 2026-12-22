// =======================================================
// Temple of Logic – SERVER.JS (MULTI-SCHOOL + SUPERADMIN,
// Klassen-XP + Klassenbelohnungen, ADMIN-PASSWORTWECHSEL + DEFAULT-SEED)
// =======================================================

import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import path from "path";
import { fileURLToPath } from "url";
import bodyParser from "body-parser";
import multer from "multer";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand
} from "@aws-sdk/client-s3";
import pkg from "pg";
const { Pool } = pkg;
import {
  ensureDemoSchool,
  resetDemoSchool,
  findDemoUser,
  syncDemoCharacters,
  prepareDemoStudentSession,
  refreshDemoLearningSetup,
  isDemoEnabled,
  isDemoSchoolId,
  getDemoSchoolId,
  demoEffectiveIsoDate,
  DEMO_ADMIN,
  DEMO_TEACHER,
  DEMO_STUDENT,
  DEMO_PASSWORD
} from "./lib/demo-seed.js";
import { migrateGroupModeTables, displayNameFromUser } from "./lib/group-mode.js";
import { registerGroupModeRoutes } from "./lib/group-mode-api.js";
import {
  migrateTeacherAreaTables,
  teacherCanAccessClass,
  teacherCanAccessStudent,
  userCanAccessAdminArea,
  userCanAccessTeacherArea,
  userCanAccessTeacherShell,
  getAccessibleClassIds,
  listAccessibleClasses,
  defaultPostLoginPath
} from "./lib/teacher-auth.js";
import {
  parseAllSessionIds,
  sessionCookieClearVariants,
  SESSION_COOKIE_NAME
} from "./lib/session-logout.js";
import {
  SESSION_ROLES,
  LAST_ROLE_COOKIE,
  isSessionRole,
  sessionCookieNameFor,
  logoutMarkerNameFor,
  parseScopedSessionIds,
  rolesWithSessionCookie,
  hasScopedLogoutMarker,
  lastRoleFromCookies,
  orderRolesByPreference,
  pickRequestScope,
  cookieClearVariants
} from "./lib/session-scope.js";
import { registerTeacherCoachingRoutes } from "./lib/teacher-coaching-api.js";
import { registerTeacherDashboardRoutes } from "./lib/teacher-dashboard-api.js";
import { migrateCockpitTables, registerTeacherCockpitRoutes } from "./lib/teacher-cockpit-api.js";
import {
  migrateTeacherSetupColumns,
  registerTeacherSetupRoutes
} from "./lib/teacher-setup-api.js";
import { migrateCoachTables, registerCoachRoutes } from "./lib/coach-api.js";
import {
  hashPassword,
  verifyPassword,
  generateTempPassword,
  otpForDisplay
} from "./lib/passwords.js";
import {
  clientIp,
  checkLoginAllowed,
  recordLoginFailure,
  recordLoginSuccess
} from "./lib/login-rate-limit.js";
import {
  applyTrigPracticeLinks,
  assignPotenzenGoalIds,
  assignPythagorasGoalIds,
  assignQuadratischeGoalIds,
  ensureQuadratischeMission6,
  ensurePythagorasMission5,
  deactivatePythagorasStartklar,
  ensureVorbereitungMissions,
  assignTrainingGoalIds,
  assignTrigonometrieGoalIds,
  captureTrainingResultBody,
  cityMapsForGoals,
  migrateTrainingTables,
  registerTrainingRoutes
} from "./lib/training-api.js";
import {
  captureEinstiegBody,
  migrateEinstiegTables,
  registerEinstiegRoutes,
  einstiegXpSummary
} from "./lib/einstieg-api.js";
import {
  migrateLevelcheckDigital,
  loadResultsForCheckpoints,
  personDisplayStatus,
  upsertStudentResult,
  releaseLevelcheck,
  isTestAccountName,
  normalizeCheckLevel,
  levelToApi,
  DEFAULT_AUFGABEN,
  DEFAULT_SCHWELLE
} from "./lib/levelcheck-digital.js";
import { resolveTrainingWz } from "./lib/training-merge.js";
import { rewriteOldExerciseUrl } from "./lib/trainingscenter-links.js";
import { rewriteLeftoverExerciseLinks } from "./lib/training-api.js";
import { istTestkontoRow } from "./lib/test-account.js";
import {
  parseLevelplanImportText as parseLevelplanImportTextBase,
  normalizeLevelplanImportRows as normalizeLevelplanImportRowsBase
} from "./lib/levelplan-import.js";
import {
  FREEDOM_RANKS,
  FREEDOM_RANK_DEFAULT,
  FREEDOM_RANK_IDS,
  isValidFreedomRank,
  serializeFreedomRank
} from "./lib/freedom-ranks.js";
import {
  featureModuleCatalog,
  mergeFeatureModules,
  normalizeFeatureModules
} from "./lib/student-feature-modules.js";
import {
  LEVELCHECK_EVAL_STATUSES,
  LEVELCHECK_EVAL_STATUS_LABELS,
  LEVELCHECK_PASS_PERCENT,
  parseLevelcheckPercent,
  resolveLevelcheckEvalStatus,
  isLevelcheckPassPercent,
  applyLevelcheckTopicUnlocks,
  splitZielsetzungTopics
} from "./lib/levelcheck-evaluation.js";
import {
  TIMETABLE_FREE_SUBJECT,
  isTimetableFreeSubject,
  countTimetableSlotsBySubject,
  countLessonGroupsBySubject,
  maxConsecutiveSlotsBySubject,
  subjectNeedsMidCheck,
  midCheckFlagsForTimetable,
  normalizeSubjectKey
} from "./lib/logbuch-day.js";
import {
  onPlanSaved,
  onCheckSaved,
  onReflectSaved,
  onLevelConfirmed
} from "./lib/cockpit-event-hooks.js";
import { berlinIsoDate, berlinTodayIso, addBerlinDays, berlinWeekdayJs } from "./lib/berlin-date.js";
import {
  TARGET_GRADE_RULES,
  getGradeRequirements as gradeRequirementsFromRules,
  gradeRequirementsMet as gradeRequirementsMetFromRules,
  achievedGradeFromCounts,
  pflichtGoals,
  gradeLabel as gradeLabelFromRules,
  openPflichtStufen
} from "./lib/grade-rules.js";
import {
  isSchoolDay,
  nextSchoolDayIso as nextBwSchoolDayIso,
  previousSchoolDayIso,
  schoolDaysLeft
} from "./lib/school-calendar-bw.js";
import {
  migrateTestClockTable,
  resolveClassClock,
  resolveStudentClock,
  classAllowsTestClock,
  applyTestClockAction,
  publicClockPayload
} from "./lib/test-clock.js";
import {
  naechsterSchritt,
  aktuellesThemaDerKlasse,
  parseStrategien,
  serializeStrategien
} from "./lib/naechster-schritt.js";
import { resolveGoalStrategien } from "./lib/topic-strategies.js";
console.log("🚨 SERVER.JS – DIESE VERSION WIRD VERWENDET – MARKER A1");

// -------------------------------------------------------
// SRL-Logbuch – XP-Werte (zentral anpassbar)
// -------------------------------------------------------
const LOGBUCH_XP = {
  plan: 2,
  check: 3,
  reflect: 3,
  weekReflection: 10
};

const ZIELSETZUNG_XP = {
  targetGrade: 5,
  achievedGrade: 5,
  grow: 4,
  glow: 4,
  nextGoal: 5
};

const ZIELSETZUNG_FEEDBACK_OPTIONS = {
  grow: [
    "Mehr im Levelplan üben",
    "Operator-Stufe bei schwachen Themen anstreben",
    "Street Legend gezielt ausbauen",
    "Aufgaben genauer lesen",
    "Regelmäßiger wiederholen",
    "Bei Unsicherheit nachfragen"
  ],
  glow: [
    "Konsequent im Levelplan gearbeitet",
    "Gute Vorbereitung gezeigt",
    "Am Ball geblieben",
    "Strategien angewendet",
    "Zielnote erreicht oder übertroffen",
    "Stärken beibehalten"
  ],
  nextGoal: [
    "Zielnote verbessern",
    "Operator in allen Themen",
    "Street Legend ausbauen",
    "Schwachstellen gezielt trainieren",
    "Regelmäßiger üben",
    "Nächste Stufe im Levelplan anstreben"
  ]
};

const LEVEL_CHECK_TIERS = ["rookie", "operator", "street_legend"];
const LEVEL_CHECK_TIER_LABELS = {
  rookie: "Rookie",
  operator: "Operator",
  street_legend: "Street Legend"
};
/** Klassen-Einstellung: welche Spalten Schüler:innen sehen (Unterthema = Lernstand am Unterthema). */
const ACTIVE_LEVEL_OPTIONS = ["unterthema", "rookie", "operator", "street_legend"];
const ACTIVE_LEVEL_LABELS = {
  unterthema: "Unterthema",
  ...LEVEL_CHECK_TIER_LABELS
};
const LEVEL_STATUS_VALUES = ["offen", "in_arbeit", "sicher"];
const LEVEL_STATUS_LABELS = {
  offen: "offen",
  in_arbeit: "in Arbeit",
  sicher: "sicher"
};
const MATERIAL_TYPES = ["none", "url", "reference", "note"];
const DEFAULT_ACTIVE_LEVELS = ["rookie", "operator", "street_legend"];
const LEVEL_CHECK_XP = {
  rookie: 5,
  operator: 8,
  street_legend: 12
};

/** Liefert immer { rookie, operator, street_legend } als Anteile 0–1. */
function getGradeRequirements(targetGrade) {
  return gradeRequirementsFromRules(targetGrade);
}

const TARGET_GRADE_ORDER = [];
for (let i = 2; i <= 12; i++) {
  const num = i / 2;
  TARGET_GRADE_ORDER.push(Number.isInteger(num) ? String(num) : num.toFixed(1));
}

/** Erreichte Endnote: 1,0 … 6,0 in Zehntelschritten (nur Eintragen, nicht Zielnote). */
const ACHIEVED_GRADE_ORDER = [];
for (let i = 10; i <= 60; i++) {
  const num = i / 10;
  ACHIEVED_GRADE_ORDER.push(Number.isInteger(num) ? String(num) : num.toFixed(1));
}
const ACHIEVED_GRADE_SET = new Set(ACHIEVED_GRADE_ORDER);

const LEGACY_TARGET_GRADE_MAP = {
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

const CHECKPOINT_TYPES = {
  klassenarbeit: "Klassenarbeit",
  test: "Test",
  projektabgabe: "Projektabgabe",
  levelcheck: "Levelcheck",
  praesentation: "Präsentation",
  custom: "Eigene Angabe"
};

/** Nachweise mit Zielnote (Zielpfad). Levelcheck bewusst ausgenommen. */
const GRADED_CHECKPOINT_TYPES = new Set(["klassenarbeit", "test", "projektabgabe"]);

const PLAN_CHECKPOINT_TYPES = new Set(["klassenarbeit", "test", "projektabgabe", "levelcheck"]);

const CHECKPOINT_TYPE_OPTIONS = Object.entries(CHECKPOINT_TYPES).map(([value, label]) => ({
  value,
  label: value === "levelcheck" ? "Levelcheck (ohne Note)" : label,
  graded: GRADED_CHECKPOINT_TYPES.has(value)
}));

function isGradedCheckpointType(raw) {
  return GRADED_CHECKPOINT_TYPES.has(normalizeCheckpointType(raw));
}

function isLevelcheckCheckpointType(raw) {
  return normalizeCheckpointType(raw) === "levelcheck";
}
/** Klassenstufen für Levelplan-Kataloge (nicht einzelne Klassen). */
const GRADE_LEVELS = ["5", "6", "7", "8", "9", "10"];

function normalizeCheckpointType(raw) {
  const key = String(raw ?? "").trim().toLowerCase();
  return CHECKPOINT_TYPES[key] ? key : "klassenarbeit";
}

/** Alte „Eigene Angabe“-Termine mit Bezeichnung „Projektabgabe“ → echter Typ projektabgabe. */
function isProjektabgabeLabel(label) {
  const t = String(label ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  return t === "projektabgabe" || t === "projekt" || t === "projektarbeit";
}

function resolveCheckpointTypeFromInput(rawType, rawLabel) {
  const type = normalizeCheckpointType(rawType);
  if (type === "custom" && isProjektabgabeLabel(rawLabel)) return "projektabgabe";
  return type;
}

function resolveCheckpointTypeLabel(typeKey, customLabel) {
  const key = normalizeCheckpointType(typeKey);
  if (key === "custom") {
    const text = normalizeFeedbackText(customLabel);
    return text || CHECKPOINT_TYPES.custom;
  }
  return CHECKPOINT_TYPES[key];
}

function checkpointTypeShortLabel(typeKey, typeLabel) {
  const key = normalizeCheckpointType(typeKey);
  if (key === "klassenarbeit") return "KA";
  if (key === "test") return "Test";
  if (key === "projektabgabe") return "PA";
  if (key === "levelcheck") return "LC";
  if (key === "praesentation") return "Präs.";
  const label = String(typeLabel || CHECKPOINT_TYPES[key] || "").trim();
  if (!label) return "CP";
  if (label.length <= 4) return label;
  return label.slice(0, 4) + ".";
}

function linkedGoalsAcrossChecks(linkedIds, levelChecks) {
  const ids = new Set((Array.isArray(linkedIds) ? linkedIds : []).map(String).filter(Boolean));
  if (!ids.size) return [];
  const out = [];
  const seen = new Set();
  for (const check of levelChecks || []) {
    for (const goal of check.goals || []) {
      const gid = String(goal.id);
      if (!ids.has(gid) || seen.has(gid)) continue;
      seen.add(gid);
      out.push({
        id: gid,
        text: String(goal.text || goal.goalText || "Ziel").trim() || "Ziel",
        topicName: check.name || ""
      });
    }
  }
  return out;
}

function formatLinkedGoalLabel(goal, hostTopicName) {
  if (goal.topicName && hostTopicName && goal.topicName !== hostTopicName) {
    return `${goal.topicName}: ${goal.text}`;
  }
  return goal.text;
}

function requireLinkedGoalsForLevelcheck(checkpointType, linkedIds) {
  if (!isLevelcheckCheckpointType(checkpointType)) return null;
  if (Array.isArray(linkedIds) && linkedIds.length) return null;
  return "Bitte markiere die Was-Ziele, die im Levelcheck abgefragt werden.";
}

function normalizeFeedbackText(raw) {
  if (raw == null) return null;
  const text = String(raw).trim().replace(/\s+/g, " ");
  if (!text) return null;
  return text.slice(0, 500);
}

function buildZielsetzungFeedbackOptions() {
  const gradeGoals = TARGET_GRADE_ORDER.slice(0, 8).map((value) => ({
    value: `Zielnote ${formatGradeLabel(value)} anstreben`,
    label: `Zielnote ${formatGradeLabel(value)} anstreben`
  }));
  const presetNext = ZIELSETZUNG_FEEDBACK_OPTIONS.nextGoal.map((text) => ({
    value: text,
    label: text
  }));
  const seen = new Set();
  const nextGoal = [];
  for (const item of [...gradeGoals, ...presetNext]) {
    if (seen.has(item.value)) continue;
    seen.add(item.value);
    nextGoal.push(item);
  }

  return {
    grow: ZIELSETZUNG_FEEDBACK_OPTIONS.grow.map((text) => ({ value: text, label: text })),
    glow: ZIELSETZUNG_FEEDBACK_OPTIONS.glow.map((text) => ({ value: text, label: text })),
    nextGoal
  };
}

async function awardZielsetzungXPOnce(studentId, schoolId, levelCheckId, fieldKey, amount) {
  if (!amount) return 0;
  const source = `zielsetzung_${fieldKey}:${levelCheckId}`;
  const existing = await pool.query(
    `
    SELECT id FROM xp_transactions
    WHERE student_id = $1 AND source = $2
    LIMIT 1
  `,
    [studentId, source]
  );
  if (existing.rows.length) return 0;

  await awardLogbuchXP(studentId, amount, source, schoolId);
  return amount;
}

function formatGradeLabel(key) {
  if (!key) return "–";
  return String(key).replace(".", ",");
}

const TARGET_GRADE_OPTIONS = TARGET_GRADE_ORDER.map((value) => ({
  value,
  label: formatGradeLabel(value)
}));

const ACHIEVED_GRADE_OPTIONS = ACHIEVED_GRADE_ORDER.map((value) => ({
  value,
  label: formatGradeLabel(value)
}));

function normalizeTargetGradeKey(raw) {
  if (raw == null || raw === "") return null;

  let key = String(raw).trim().replace(",", ".").replace("−", "-");
  if (LEGACY_TARGET_GRADE_MAP[key]) key = LEGACY_TARGET_GRADE_MAP[key];
  if (TARGET_GRADE_RULES[key]) return key;

  const num = Number(key);
  if (!Number.isFinite(num) || num < 1 || num > 6) return null;

  const halfStep = Math.round(num * 2) / 2;
  if (Math.abs(halfStep - num) > 0.001) return null;

  const normalized = Number.isInteger(halfStep)
    ? String(halfStep)
    : halfStep.toFixed(1);
  return TARGET_GRADE_RULES[normalized] ? normalized : null;
}

/** Endnote: 1–6 in 0,1-Schritten (inkl. Legacy-Halbnoten). */
function normalizeAchievedGradeKey(raw) {
  if (raw == null || raw === "") return null;

  let key = String(raw).trim().replace(",", ".").replace("−", "-");
  if (LEGACY_TARGET_GRADE_MAP[key]) key = LEGACY_TARGET_GRADE_MAP[key];

  const num = Number(key);
  if (!Number.isFinite(num) || num < 1 || num > 6) return null;

  const tenth = Math.round(num * 10) / 10;
  if (Math.abs(tenth - num) > 0.001) return null;

  const normalized = Number.isInteger(tenth) ? String(tenth) : tenth.toFixed(1);
  return ACHIEVED_GRADE_SET.has(normalized) ? normalized : null;
}

function gradeRequirementsMet(totalGoals, markCounts, gradeKey) {
  return gradeRequirementsMetFromRules(totalGoals, markCounts, gradeKey);
}

function computeAchievedGradeFromMarks(totalGoals, markCounts) {
  return achievedGradeFromCounts(totalGoals, markCounts);
}

function normalizeLevelStatus(raw) {
  const key = String(raw || "offen")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (key === "in_arbeit" || key === "inarbeit") return "in_arbeit";
  if (key === "sicher") return "sicher";
  return "offen";
}

function normalizeMaterialType(raw) {
  const key = String(raw || "none")
    .trim()
    .toLowerCase();
  return MATERIAL_TYPES.includes(key) ? key : "none";
}

function normalizeActiveLevels(raw) {
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      arr = null;
    }
  }
  if (!Array.isArray(arr) || !arr.length) return [...DEFAULT_ACTIVE_LEVELS];
  const wanted = new Set(
    arr
      .map((tier) => (typeof tier === "string" ? tier : tier?.id))
      .filter((tier) => ACTIVE_LEVEL_OPTIONS.includes(tier))
  );
  const filtered = ACTIVE_LEVEL_OPTIONS.filter((tier) => wanted.has(tier));
  return filtered.length ? filtered : [...DEFAULT_ACTIVE_LEVELS];
}

function isMarkableActiveLevel(tier) {
  return ACTIVE_LEVEL_OPTIONS.includes(tier);
}

function activeLevelsPayload(activeLevels) {
  return normalizeActiveLevels(activeLevels).map((id) => ({
    id,
    label: ACTIVE_LEVEL_LABELS[id] || id
  }));
}

function mapGoalMaterialFields(row) {
  let materialType = normalizeMaterialType(row.material_type);
  const practiceUrl = row.practice_url || null;
  if (materialType === "none" && practiceUrl) materialType = "url";
  const materialLabel = row.material_label || null;
  const materialNote = row.material_note || null;
  return {
    practiceUrl,
    materialType,
    materialLabel,
    materialNote,
    material: buildGoalMaterialPayload(materialType, materialLabel, materialNote, practiceUrl)
  };
}

function buildGoalMaterialPayload(materialType, materialLabel, materialNote, practiceUrl) {
  const type = normalizeMaterialType(materialType);
  if (type === "none") return null;
  return {
    type,
    label: materialLabel || null,
    note: materialNote || null,
    url: type === "url" ? practiceUrl || null : null
  };
}

async function getClassActiveLevels(classId) {
  const classRes = await pool.query(`SELECT active_levels FROM classes WHERE id=$1`, [classId]);
  return normalizeActiveLevels(classRes.rows[0]?.active_levels);
}

function levelStatusIsMarked(status) {
  return normalizeLevelStatus(status) === "sicher";
}

function tierMarkEntry(row) {
  if (!row) return null;
  const status = row.status != null ? normalizeLevelStatus(row.status) : "sicher";
  return { status, updatedAt: row.updated_at };
}

function tierEntryIsMarked(entry) {
  if (!entry) return false;
  if (typeof entry === "object" && entry.status != null) {
    return levelStatusIsMarked(entry.status);
  }
  return !!entry;
}

function countGoalMarksByTier(goals) {
  const counts = { rookie: 0, operator: 0, street_legend: 0, unmarked: 0 };
  for (const goal of pflichtGoals(goals) || []) {
    const tiers = goal.mark?.tiers || {};
    const hasAny =
      tierEntryIsMarked(tiers.rookie) ||
      tierEntryIsMarked(tiers.operator) ||
      tierEntryIsMarked(tiers.street_legend);
    if (tierEntryIsMarked(tiers.rookie)) counts.rookie++;
    if (tierEntryIsMarked(tiers.operator)) counts.operator++;
    if (tierEntryIsMarked(tiers.street_legend)) counts.street_legend++;
    if (!hasAny) counts.unmarked++;
  }
  return counts;
}

function countGoalMarksCumulative(goals) {
  return countGoalMarksByTier(goals);
}

function recommendedTierCounts(totalGoals, targetGradeKey) {
  const total = Math.max(0, Number(totalGoals) || 0);
  const rules = getGradeRequirements(targetGradeKey);
  if (!rules || !total) return null;

  const out = {};
  for (const tier of LEVEL_CHECK_TIERS) {
    out[tier] = Math.ceil(total * rules[tier]);
  }
  return out;
}

function topicDisplayCheckpoint(check, opts = {}) {
  const typeFilter = opts.types instanceof Set ? opts.types : null;
  const cps = Array.isArray(check.checkpoints) ? check.checkpoints : [];
  if (cps.length) {
    const today = todayIsoDate();
    let dated = cps
      .map((cp) => ({
        ...cp,
        checkpointDate: normalizeIsoDate(cp.checkpointDate),
        checkpointType: normalizeCheckpointType(cp.checkpointType)
      }))
      .filter((cp) => cp.checkpointDate);
    if (typeFilter) {
      dated = dated.filter((cp) => typeFilter.has(cp.checkpointType));
    }
    dated.sort((a, b) => a.checkpointDate.localeCompare(b.checkpointDate));
    const future = dated.filter((cp) => cp.checkpointDate >= today);
    return future[0] || dated[dated.length - 1] || null;
  }
  const legacyDate = normalizeIsoDate(check.checkpointDate);
  if (!legacyDate) return null;
  const legacyType = normalizeCheckpointType(check.checkpointType);
  if (typeFilter && !typeFilter.has(legacyType)) return null;
  return {
    checkpointDate: legacyDate,
    checkpointType: legacyType,
    checkpointTypeLabel: check.checkpointTypeLabel
  };
}

function buildTopicTargetProgress(check, targetsRow = null) {
  const pflicht = pflichtGoals(check.goals);
  const totalGoals = pflicht.length;
  const markCounts = countGoalMarksCumulative(pflicht);
  const targetKey = normalizeTargetGradeKey(targetsRow?.targetGradeKey);
  const achievedKey = normalizeAchievedGradeKey(targetsRow?.achievedGradeKey);
  const levelcheckPercent =
    targetsRow?.levelcheckPercent == null
      ? null
      : Number(targetsRow.levelcheckPercent);
  const recommended = targetKey ? recommendedTierCounts(totalGoals, targetKey) : null;
  const gradedCheckpoint = topicDisplayCheckpoint(check, { types: GRADED_CHECKPOINT_TYPES });
  const levelcheckCheckpoint = topicDisplayCheckpoint(check, {
    types: new Set(["levelcheck"])
  });
  const displayCheckpoint = gradedCheckpoint || levelcheckCheckpoint || topicDisplayCheckpoint(check);
  const checkpointType = normalizeCheckpointType(displayCheckpoint?.checkpointType);

  const tiers = LEVEL_CHECK_TIERS.map((tier) => {
    const required = recommended?.[tier] ?? null;
    const current = markCounts[tier];
    return {
      id: tier,
      label: LEVEL_CHECK_TIER_LABELS[tier],
      current,
      recommended: required,
      onTrack: required == null ? null : current >= required,
      remaining: required == null ? null : Math.max(0, required - current)
    };
  });

  const allOnTrack =
    recommended == null
      ? null
      : LEVEL_CHECK_TIERS.every((tier) => {
          if (recommended[tier] == null) return true;
          return markCounts[tier] >= recommended[tier];
        });

  const summary = buildTargetProgressSummary(tiers, targetKey);

  return {
    id: check.id,
    subject: check.subject,
    name: check.name,
    checkpointDate: normalizeIsoDate(displayCheckpoint?.checkpointDate),
    checkpointDateLabel: formatGermanDate(displayCheckpoint?.checkpointDate),
    checkpointType,
    checkpointTypeLabel: resolveCheckpointTypeLabel(
      displayCheckpoint?.checkpointType,
      displayCheckpoint?.checkpointTypeLabel
    ),
    requiresTargetGrade: !!gradedCheckpoint,
    hasGradedCheckpoint: !!gradedCheckpoint,
    isPastArbeit: !!(
      gradedCheckpoint &&
      normalizeIsoDate(gradedCheckpoint.checkpointDate) &&
      normalizeIsoDate(gradedCheckpoint.checkpointDate) < todayIsoDate()
    ),
    hasLevelcheckCheckpoint: !!levelcheckCheckpoint,
    levelcheckCheckpoint: levelcheckCheckpoint
      ? {
          id: levelcheckCheckpoint.id || null,
          date: normalizeIsoDate(levelcheckCheckpoint.checkpointDate),
          dateLabel: formatGermanDate(levelcheckCheckpoint.checkpointDate),
          linkedGoalIds: Array.isArray(levelcheckCheckpoint.linkedSubtopicIds)
            ? levelcheckCheckpoint.linkedSubtopicIds.map(String)
            : []
        }
      : null,
    sortOrder: check.sortOrder ?? 0,
    totalGoals,
    unmarked: markCounts.unmarked,
    targetGrade: targetKey,
    targetGradeLabel: formatGradeLabel(targetKey),
    achievedGrade: achievedKey,
    achievedGradeLabel: formatGradeLabel(achievedKey),
    levelcheckPercent: Number.isInteger(levelcheckPercent) ? levelcheckPercent : null,
    levelcheckPassed: isLevelcheckPassPercent(levelcheckPercent),
    unlockThreshold: LEVELCHECK_PASS_PERCENT,
    grow: targetsRow?.growText ?? null,
    glow: targetsRow?.glowText ?? null,
    nextGoal: targetsRow?.nextGoalText ?? null,
    xpAwarded: {
      targetGrade: !!targetsRow?.xpTargetAwarded,
      achievedGrade: !!targetsRow?.xpAchievedAwarded,
      grow: !!targetsRow?.xpGrowAwarded,
      glow: !!targetsRow?.xpGlowAwarded,
      nextGoal: !!targetsRow?.xpNextGoalAwarded
    },
    tiers,
    recommended,
    onTrack: allOnTrack,
    currentGrade: achievedGradeFromCounts(totalGoals, markCounts),
    currentGradeLabel: gradeLabelFromRules(achievedGradeFromCounts(totalGoals, markCounts)),
    summary,
    workItems: targetKey ? buildGoalWorkItems(check, targetKey) : [],
    allWorkItems: buildAllGoalWorkItems(check, targetKey)
  };
}

function firstOpenWorkItem(target) {
  const items = Array.isArray(target?.workItems) ? target.workItems : [];
  return (
    items.find((item) => item.status !== "sicher" && item.status !== "geschafft") || null
  );
}

function compactTargetHint(check) {
  const t = check?.target;
  if (!t?.targetGrade || t.requiresTargetGrade === false || t.isPastArbeit) return null;
  const next = firstOpenWorkItem(t);
  return {
    themaId: check.id,
    themaName: check.name,
    targetGrade: t.targetGrade,
    targetGradeLabel: t.targetGradeLabel,
    summary: t.summary,
    onTrack: t.onTrack,
    checkpointDate: t.checkpointDate,
    checkpointDateLabel: t.checkpointDateLabel,
    done: !next && t.onTrack === true,
    currentGrade: t.currentGrade || null,
    currentGradeLabel: t.currentGradeLabel || null,
    next: next
      ? {
          tier: next.tier,
          tierLabel: next.tierLabel,
          goalText: next.goalText,
          taskText: next.taskText,
          goalId: next.goalId
        }
      : null
  };
}

function buildSubjectTargetHints(checksWithTargets) {
  const bySubject = {};
  for (const check of checksWithTargets || []) {
    const hint = compactTargetHint(check);
    if (!hint) continue;
    const subject = check.subject;
    const prev = bySubject[subject];
    const hintDate = hint.checkpointDate || "9999-12-31";
    const prevDate = prev?.checkpointDate || "9999-12-31";
    if (!prev || hintDate < prevDate) bySubject[subject] = hint;
  }
  return bySubject;
}

function buildTargetProgressSummary(tiers, targetGradeKey) {
  if (!targetGradeKey) return null;
  const parts = tiers
    .filter((t) => t.recommended != null)
    .map((t) => {
      if (t.remaining <= 0) return `${t.label} ✓`;
      return `noch ${t.remaining}× ${t.label}`;
    });
  return parts.length ? parts.join(" · ") : null;
}

function tierGoalTextForGoal(goal, tier) {
  if (tier === "unterthema") return goal.text || goal.goal_text || null;
  if (tier === "rookie") return goal.rookieGoalText || null;
  if (tier === "operator") return goal.operatorGoalText || null;
  if (tier === "street_legend") return goal.streetLegendGoalText || null;
  return null;
}

function normalizePracticeUrlInput(raw) {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  return trimmed || null;
}

function isValidPracticeUrl(url) {
  const value = normalizePracticeUrlInput(url);
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function goalTierStatus(goal, tier) {
  const entry = goal.mark?.tiers?.[tier];
  if (!entry) return "offen";
  if (typeof entry === "object" && entry.status != null) {
    return normalizeLevelStatus(entry.status);
  }
  return "sicher";
}

function buildGoalWorkItems(check, targetGradeKey) {
  const targetKey = normalizeTargetGradeKey(targetGradeKey);
  if (!targetKey || !check.goals?.length) return [];

  const totalGoals = check.goals.length;
  const recommended = recommendedTierCounts(totalGoals, targetKey);
  if (!recommended) return [];

  const items = [];
  for (const tier of LEVEL_CHECK_TIERS) {
    const requiredCount = recommended[tier] ?? 0;
    if (requiredCount <= 0) continue;

    const requiredGoals = check.goals.slice(0, requiredCount);
    const openRequired = requiredGoals.filter(
      (goal) => !tierEntryIsMarked(goal.mark?.tiers?.[tier])
    );
    if (!openRequired.length) continue;

    for (const goal of openRequired) {
      const taskText = tierGoalTextForGoal(goal, tier);
      items.push({
        tier,
        tierLabel: LEVEL_CHECK_TIER_LABELS[tier],
        goalId: goal.id,
        goalText: goal.text,
        taskText: (taskText && String(taskText).trim()) || goal.text,
        status: goalTierStatus(goal, tier),
        practiceUrl: isValidPracticeUrl(goal.practiceUrl)
          ? normalizePracticeUrlInput(goal.practiceUrl)
          : null,
        pathLabel: "Für dein Ziel erforderlich",
        pathSection: "required",
        isMinimumPath: true
      });
    }
  }
  return items;
}

function tierPathLabelForGoal(isRequired) {
  return isRequired ? "Für dein Ziel erforderlich" : "Herausforderung";
}

function buildAllGoalWorkItems(check, targetGradeKey) {
  if (!check.goals?.length) return [];

  const targetKey = normalizeTargetGradeKey(targetGradeKey);
  const totalGoals = check.goals.length;
  const recommended = targetKey ? recommendedTierCounts(totalGoals, targetKey) : null;

  const items = [];
  for (const tier of LEVEL_CHECK_TIERS) {
    const requiredCount = recommended?.[tier] ?? 0;
    check.goals.forEach((goal, index) => {
      const isRequired = requiredCount > 0 && index < requiredCount;
      const taskText = tierGoalTextForGoal(goal, tier);
      items.push({
        tier,
        tierLabel: LEVEL_CHECK_TIER_LABELS[tier],
        goalId: goal.id,
        goalText: goal.text,
        taskText: (taskText && String(taskText).trim()) || goal.text,
        status: goalTierStatus(goal, tier),
        practiceUrl: isValidPracticeUrl(goal.practiceUrl)
          ? normalizePracticeUrlInput(goal.practiceUrl)
          : null,
        pathLabel: tierPathLabelForGoal(isRequired),
        pathSection: isRequired ? "required" : "challenge",
        isMinimumPath: isRequired,
        sortIndex: index
      });
    });
  }
  return items;
}

function buildGoalMarkFromRows(rows) {
  const tiers = {};
  for (const row of rows || []) {
    tiers[row.tier] = tierMarkEntry(row);
  }
  return Object.keys(tiers).length ? { tiers } : null;
}

async function fetchTargetGradesByCheck(studentId, checkIds) {
  const targetsByCheck = {};
  if (!checkIds.length) return targetsByCheck;

  let targetsRes;
  try {
    targetsRes = await pool.query(
      `
      SELECT
        level_check_id,
        target_grade_key,
        target_grade,
        achieved_grade_key,
        levelcheck_percent,
        grow_text,
        glow_text,
        next_goal_text,
        xp_target_awarded,
        xp_achieved_awarded,
        xp_grow_awarded,
        xp_glow_awarded,
        xp_next_goal_awarded
      FROM level_check_targets
      WHERE user_id = $1 AND level_check_id = ANY($2::uuid[])
    `,
      [studentId, checkIds]
    );
  } catch (err) {
    console.error("❌ fetchTargetGradesByCheck (full):", err.message);
    targetsRes = await pool.query(
      `
      SELECT level_check_id, target_grade_key, target_grade, achieved_grade_key, levelcheck_percent
      FROM level_check_targets
      WHERE user_id = $1 AND level_check_id = ANY($2::uuid[])
    `,
      [studentId, checkIds]
    );
  }

  for (const row of targetsRes.rows) {
    targetsByCheck[row.level_check_id] = {
      targetGradeKey:
        normalizeTargetGradeKey(row.target_grade_key) ||
        normalizeTargetGradeKey(row.target_grade),
      achievedGradeKey: normalizeAchievedGradeKey(row.achieved_grade_key),
      levelcheckPercent:
        row.levelcheck_percent == null ? null : Number(row.levelcheck_percent),
      growText: row.grow_text ?? null,
      glowText: row.glow_text ?? null,
      nextGoalText: row.next_goal_text ?? null,
      xpTargetAwarded: !!row.xp_target_awarded,
      xpAchievedAwarded: !!row.xp_achieved_awarded,
      xpGrowAwarded: !!row.xp_grow_awarded,
      xpGlowAwarded: !!row.xp_glow_awarded,
      xpNextGoalAwarded: !!row.xp_next_goal_awarded
    };
  }

  return targetsByCheck;
}

function attachTargetProgressToChecks(checks, targetsByCheck) {
  return checks.map((check) => ({
    ...check,
    target: buildTopicTargetProgress(check, targetsByCheck[check.id] ?? null)
  }));
}

function buildZielsetzungTopic(check, targetsRow) {
  return buildTopicTargetProgress(check, targetsRow);
}

function groupZielsetzungBySubject(topics) {
  const bySubject = {};
  for (const topic of topics) {
    if (!bySubject[topic.subject]) bySubject[topic.subject] = [];
    bySubject[topic.subject].push(topic);
  }

  const grouped = [];
  for (const subject of LOG_SUBJECTS) {
    if (bySubject[subject]?.length) {
      grouped.push({
        subject,
        topics: applyLevelcheckTopicUnlocks(bySubject[subject])
      });
      delete bySubject[subject];
    }
  }
  for (const [subject, topicsList] of Object.entries(bySubject)) {
    grouped.push({
      subject,
      topics: applyLevelcheckTopicUnlocks(topicsList)
    });
  }
  return grouped;
}

function subjectsFromZielsetzungGroups(grouped) {
  return (grouped || []).map((g) => g.subject);
}

const LOG_SUBJECTS = [
  "Mathe",
  "Deutsch",
  "BNT",
  "Englisch",
  "Geo",
  "Geschichte",
  "Projekt",
  "Physik",
  "Chemie",
  "Biologie",
  "AES",
  "Technik",
  "Französisch",
  "GK",
  "Musik",
  "BK",
  "WBS",
  "Religion/Ethik"
];

const LOG_SUBJECT_ALIASES = {
  mathe: "Mathe",
  mathematik: "Mathe",
  math: "Mathe",
  deutsch: "Deutsch",
  englisch: "Englisch",
  geo: "Geo",
  geographie: "Geo",
  erdkunde: "Geo",
  geschichte: "Geschichte",
  physik: "Physik",
  chemie: "Chemie",
  biologie: "Biologie",
  bio: "Biologie",
  musik: "Musik",
  franzoesisch: "Französisch",
  französisch: "Französisch",
  religion: "Religion/Ethik",
  ethik: "Religion/Ethik",
  "religion/ethik": "Religion/Ethik"
};

function normalizeImportSubject(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { subject: "", known: false };

  if (LOG_SUBJECTS.includes(trimmed)) {
    return { subject: trimmed, known: true };
  }

  const caseMatch = LOG_SUBJECTS.find((s) => s.toLowerCase() === trimmed.toLowerCase());
  if (caseMatch) return { subject: caseMatch, known: true };

  const alias = LOG_SUBJECT_ALIASES[trimmed.toLowerCase()];
  if (alias) return { subject: alias, known: true };

  return { subject: trimmed, known: false };
}

function parseLevelplanImportText(raw) {
  return parseLevelplanImportTextBase(raw, normalizeImportSubject);
}

function normalizeLevelplanImportRows(rows, subjectOverride = null) {
  return normalizeLevelplanImportRowsBase(rows, subjectOverride, normalizeImportSubject);
}

const TIMETABLE_DEFAULT_TIMES = [
  "7.50-8.35",
  "8.40-9.25",
  "9.30-10.15",
  "10.35-11.20",
  "11.25-12.10",
  "12.15-13.00",
  "13.05-13.50"
];

const TIMETABLE_WEEKDAYS = [
  { id: 1, label: "Montag" },
  { id: 2, label: "Dienstag" },
  { id: 3, label: "Mittwoch" },
  { id: 4, label: "Donnerstag" },
  { id: 5, label: "Freitag" },
  { id: 6, label: "Samstag" },
  { id: 7, label: "Sonntag" }
];

function isTimetableWeekday(weekday) {
  const n = Number(weekday);
  return Number.isInteger(n) && TIMETABLE_WEEKDAYS.some((d) => d.id === n);
}

function timetableSubjectsFromRows(rows) {
  return [...new Set(rows.map((t) => t.subject).filter((s) => s && !isTimetableFreeSubject(s)))];
}

function timetableSubjectForSlot(timetable, timeslot) {
  if (!timeslot || !Array.isArray(timetable)) return null;
  const row = timetable.find((t) => t.timeslot === timeslot);
  const subject = row?.subject;
  if (!subject || isTimetableFreeSubject(subject)) return null;
  return subject;
}

function sortTimetableSlots(slots) {
  const order = new Map(TIMETABLE_DEFAULT_TIMES.map((t, i) => [t, i]));
  return [...slots].sort((a, b) => {
    const ai = order.has(a.timeslot) ? order.get(a.timeslot) : 999;
    const bi = order.has(b.timeslot) ? order.get(b.timeslot) : 999;
    if (ai !== bi) return ai - bi;
    return String(a.timeslot).localeCompare(String(b.timeslot), "de");
  });
}

function buildTimetableEditorSlots(dayRows) {
  const slots = TIMETABLE_DEFAULT_TIMES.map((timeslot) => ({
    id: null,
    timeslot,
    subject: "",
    room: "",
    requiresMidCheck: false
  }));

  for (const row of dayRows) {
    const idx = TIMETABLE_DEFAULT_TIMES.indexOf(row.timeslot);
    if (idx < 0) continue;
    slots[idx] = {
      id: row.id,
      timeslot: TIMETABLE_DEFAULT_TIMES[idx],
      subject: row.subject,
      room: row.room || "",
      requiresMidCheck: !!row.requires_mid_check
    };
  }

  return slots;
}

async function getStudentClassContext(studentId) {
  const r = await pool.query(
    `
    SELECT u.class_id, COALESCE(u.school_id, c.school_id) AS school_id, c.name AS class_name
    FROM users u
    LEFT JOIN classes c ON c.id = u.class_id
    WHERE u.id = $1
  `,
    [studentId]
  );
  const row = r.rows[0];
  return {
    classId: row?.class_id ?? null,
    schoolId: row?.school_id ?? null,
    className: row?.class_name ?? null
  };
}

async function fetchTimetableForClassDay(classId, weekday) {
  if (!classId || !weekday) return [];
  const tRes = await pool.query(
    `
    SELECT timeslot, subject, room, COALESCE(requires_mid_check, FALSE) AS requires_mid_check
    FROM timetables
    WHERE class_id = $1 AND weekday = $2
    ORDER BY timeslot ASC
  `,
    [classId, weekday]
  );
  return sortTimetableSlots(
    tRes.rows.map((row) => ({
      ...row,
      requiresMidCheck: !!row.requires_mid_check
    }))
  );
}

function midCheckForSubject(timetable, subject) {
  const flags = midCheckFlagsForTimetable(timetable, TIMETABLE_DEFAULT_TIMES);
  if (!subject) {
    return {
      subjectSlotCount: 0,
      subjectLessonGroups: 0,
      subjectConsecutiveSlots: 0,
      needsMidCheck: false,
      subjectSlotCounts: countTimetableSlotsBySubject(timetable)
    };
  }
  const key = normalizeSubjectKey(subject);
  const match =
    flags[subject] ||
    Object.entries(flags).find(([s]) => normalizeSubjectKey(s) === key)?.[1] ||
    null;
  const counts = countTimetableSlotsBySubject(timetable);
  const groups = countLessonGroupsBySubject(timetable, TIMETABLE_DEFAULT_TIMES);
  const consecutive = maxConsecutiveSlotsBySubject(timetable, TIMETABLE_DEFAULT_TIMES);
  const slotCount =
    counts[subject] ||
    Object.entries(counts).find(([s]) => normalizeSubjectKey(s) === key)?.[1] ||
    0;
  const groupCount =
    groups[subject] ||
    Object.entries(groups).find(([s]) => normalizeSubjectKey(s) === key)?.[1] ||
    0;
  const consecutiveCount =
    match?.consecutiveSlots ||
    consecutive[subject] ||
    Object.entries(consecutive).find(([s]) => normalizeSubjectKey(s) === key)?.[1] ||
    0;
  return {
    subjectSlotCount: slotCount,
    subjectLessonGroups: groupCount,
    subjectConsecutiveSlots: consecutiveCount,
    needsMidCheck: match
      ? match.needsMidCheck
      : subjectNeedsMidCheck(consecutiveCount, false),
    subjectSlotCounts: counts
  };
}

const PLAN_ENTRY_FIELDS = `
  id, user_id, date, subject, goal, timeslot, work_goals, social_form,
  strategy, confidence_before, freitext, created_at,
  checkpoint_id, checkpoint_title,
  what_goal_id, what_goal_text, how_goal_text, details_text,
  selected_level, level_goal_text, plan_b_strategy_text,
  role_goal_id, role_goal_text, role_goal_role_name,
  COALESCE(entry_kind, 'lesson') AS entry_kind
`;

/** Aktive Was-Ziele der Gruppenrollen dieser Person (Gruppenmodus, offene Session, Fach). */
async function fetchRoleWasGoalsForStudent(studentId, classId, subject) {
  if (!studentId || !classId || !subject) return [];
  try {
    const r = await pool.query(
      `
      SELECT DISTINCT g.id, g.text, g.role_id, r.role_name_snapshot AS role_name, g.sort_order
      FROM group_session_members gsm
      JOIN group_sessions gs ON gs.id = gsm.session_id
      JOIN group_session_member_roles r ON r.member_id = gsm.id
      JOIN group_mode_role_goals g ON g.role_id = r.role_id
      WHERE gsm.user_id = $1
        AND gs.class_id = $2
        AND lower(trim(gs.subject)) = lower(trim($3))
        AND gs.status <> 'closed'
        AND COALESCE(gsm.invite_status, 'accepted') = 'accepted'
        AND g.goal_type = 'WAS'
        AND g.active IS DISTINCT FROM FALSE
      ORDER BY g.sort_order ASC NULLS LAST, g.id ASC
    `,
      [studentId, classId, subject]
    );
    return r.rows.map((row) => ({
      id: String(row.id),
      text: row.text,
      roleId: row.role_id ? String(row.role_id) : null,
      roleName: row.role_name || "",
      source: "group_role"
    }));
  } catch (err) {
    console.error("⚠️ fetchRoleWasGoalsForStudent:", err.message);
    return [];
  }
}

/** Validiert die Auswahl „Was-Ziel zur Rolle“. Gibt Fehlermeldung oder Speicherwerte zurück. */
function resolveRoleGoalSelection(roleWasGoals, rawRoleGoalId, unterthemaIsRoleGoal) {
  if (unterthemaIsRoleGoal || !roleWasGoals.length) {
    return { ok: true, roleGoal: null };
  }
  const id = rawRoleGoalId == null ? "" : String(rawRoleGoalId).trim();
  const match = roleWasGoals.find((g) => String(g.id) === id);
  if (!match) {
    return { ok: false, message: "Bitte ein Was-Ziel zu deiner Rolle wählen." };
  }
  return { ok: true, roleGoal: match };
}

async function findPlanLogEntry(studentId, { date, subject, timeslot, entryId, entryKind }) {
  const kind = entryKind === "practice" ? "practice" : "lesson";
  if (entryId) {
    const byId = await pool.query(
      `
      SELECT ${PLAN_ENTRY_FIELDS}
      FROM log_entries
      WHERE id=$1 AND user_id=$2
      LIMIT 1
    `,
      [entryId, studentId]
    );
    return byId.rows[0] || null;
  }

  if (!subject || !LOG_SUBJECTS.includes(subject) || !date) return null;

  const flexible = await pool.query(
    `
    SELECT ${PLAN_ENTRY_FIELDS}
    FROM log_entries
    WHERE user_id=$1 AND date=$2 AND subject=$3
      AND COALESCE(entry_kind, 'lesson') = $5
      AND (
        $4::text IS NULL
        OR timeslot IS NULL
        OR timeslot = $4
      )
    ORDER BY
      CASE WHEN $4::text IS NOT NULL AND timeslot = $4 THEN 0 ELSE 1 END,
      created_at ASC
    LIMIT 1
  `,
    [studentId, date, subject, timeslot || null, kind]
  );
  return flexible.rows[0] || null;
}

async function planEntryCanEdit(studentId, entry, date) {
  if (!entry || !entry.id) return false;
  const schoolToday = await effectiveTodayForStudent(studentId);
  if (date !== schoolToday) return false;
  const refl = await pool.query(
    `SELECT id FROM log_reflections WHERE log_entry_id = $1 LIMIT 1`,
    [entry.id]
  );
  return !refl.rows.length;
}

async function fetchPreviousPlanSuggestion(studentId, subject, beforeDate) {
  if (!subject || !LOG_SUBJECTS.includes(subject) || !beforeDate) return null;

  const r = await pool.query(
    `
    SELECT
      le.id,
      le.date,
      le.subject,
      le.what_goal_id,
      le.what_goal_text,
      le.selected_level,
      le.level_goal_text,
      le.details_text,
      lr.next_step
    FROM log_entries le
    JOIN log_reflections lr ON lr.log_entry_id = le.id
    WHERE le.user_id = $1
      AND le.subject = $2
      AND le.date < $3::date
    ORDER BY le.date DESC, le.created_at DESC
    LIMIT 1
  `,
    [studentId, subject, beforeDate]
  );

  if (!r.rows.length) return null;
  const row = r.rows[0];
  const nextStep = row.next_step || null;
  const nextStepLabel = nextStep
    ? LOG_NEXT_STEP_LABELS[nextStep] || nextStep
    : null;

  const levels = ["rookie", "operator", "street_legend"];
  let suggestedLevel = row.selected_level || null;
  if (nextStep === "rookie_wiederholen") suggestedLevel = "rookie";
  else if (nextStep === "naechstes_level" && suggestedLevel) {
    const idx = levels.indexOf(suggestedLevel);
    if (idx >= 0 && idx < levels.length - 1) suggestedLevel = levels[idx + 1];
  }

  return {
    entryId: row.id,
    date: normalizeIsoDate(row.date),
    subject: row.subject,
    whatGoalId: row.what_goal_id ? String(row.what_goal_id) : null,
    whatGoalText: row.what_goal_text || null,
    selectedLevel: suggestedLevel,
    previousLevel: row.selected_level || null,
    levelGoalText: row.level_goal_text || null,
    nextStep,
    nextStepLabel,
    detailsHint: nextStepLabel
      ? `Nächster Schritt von zuletzt: ${nextStepLabel}`
      : null
  };
}

async function enrichPlanEntryForStudent(studentId, entry, date) {
  if (!entry) return null;
  const canEdit = await planEntryCanEdit(studentId, entry, date);
  const refl = await pool.query(
    `SELECT id FROM log_reflections WHERE log_entry_id = $1 LIMIT 1`,
    [entry.id]
  );
  let workGoals = entry.work_goals;
  if (typeof workGoals === "string") {
    try {
      workGoals = JSON.parse(workGoals);
    } catch (_) {
      workGoals = [];
    }
  }
  return {
    ...entry,
    work_goals: Array.isArray(workGoals) ? workGoals : [],
    canEdit,
    hasReflection: refl.rows.length > 0
  };
}

async function logEntryIsTodayForStudent(studentId, logEntryId) {
  const entryRes = await pool.query(
    `SELECT date FROM log_entries WHERE id=$1 AND user_id=$2`,
    [logEntryId, studentId]
  );
  if (!entryRes.rows.length) return false;
  const schoolToday = await effectiveTodayForStudent(studentId);
  return normalizeIsoDate(entryRes.rows[0].date) === schoolToday;
}

async function checkEntryCanEdit(studentId, logEntryId) {
  if (!(await logEntryIsTodayForStudent(studentId, logEntryId))) return false;
  const refl = await pool.query(
    `SELECT id FROM log_reflections WHERE log_entry_id = $1 LIMIT 1`,
    [logEntryId]
  );
  return !refl.rows.length;
}

async function reflectionEntryCanEdit(studentId, logEntryId) {
  if (!(await logEntryIsTodayForStudent(studentId, logEntryId))) return false;
  const refl = await pool.query(
    `SELECT id FROM log_reflections WHERE log_entry_id = $1 LIMIT 1`,
    [logEntryId]
  );
  return !!refl.rows.length;
}

const LOG_HOW_GOALS = [
  "Ich schaue mir zuerst ein Beispiel an.",
  "Ich starte mit Rookie-Aufgaben.",
  "Ich löse erst mit Hilfe und danach alleine.",
  "Ich bearbeite Operator-Aufgaben.",
  "Ich versuche eine Street-Legend-Aufgabe.",
  "Ich vergleiche meinen Lösungsweg mit der Musterlösung.",
  "Ich suche gezielt meine Fehler.",
  "Ich schreibe meinen Lösungsweg sauber auf.",
  "Ich erkläre am Ende eine Aufgabe jemandem.",
  "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.",
  "Ich wiederhole ein unsicheres Ziel."
];
const LOG_GOALS = LOG_HOW_GOALS;

async function fetchCustomSubjectLessonGoals(schoolId, subject = null) {
  const params = [schoolId];
  let subjectFilter = "";
  if (subject) {
    subjectFilter = " AND lower(trim(subject)) = lower(trim($2))";
    params.push(subject);
  }

  const res = await pool.query(
    `
    SELECT id, subject, goal_text, sort_order
    FROM subject_lesson_goals
    WHERE school_id = $1${subjectFilter}
    ORDER BY subject ASC, sort_order ASC, created_at ASC
  `,
    params
  );

  if (subject) {
    return res.rows.map((row) => ({
      id: row.id,
      text: row.goal_text,
      sortOrder: row.sort_order
    }));
  }

  const bySubject = {};
  for (const row of res.rows) {
    if (!bySubject[row.subject]) bySubject[row.subject] = [];
    bySubject[row.subject].push({
      id: row.id,
      text: row.goal_text,
      sortOrder: row.sort_order
    });
  }
  return bySubject;
}

function lessonGoalsForSubject(customGoalsBySubject, subject) {
  if (!subject || !customGoalsBySubject) return LOG_HOW_GOALS;
  let custom = customGoalsBySubject[subject];
  if (!Array.isArray(custom) || !custom.length) {
    const key = normalizeSubjectKey(subject);
    const matched = Object.keys(customGoalsBySubject).find(
      (s) => normalizeSubjectKey(s) === key
    );
    custom = matched ? customGoalsBySubject[matched] : null;
  }
  if (Array.isArray(custom) && custom.length) {
    return custom.map((g) => g.text);
  }
  return LOG_HOW_GOALS;
}

async function getLessonGoalsForSubject(schoolId, subject) {
  if (!subject) return LOG_HOW_GOALS;
  const custom = await fetchCustomSubjectLessonGoals(schoolId, subject);
  if (custom.length) {
    return custom.map((g) => g.text);
  }
  return LOG_HOW_GOALS;
}

function isAllowedLessonGoal(goal, allowedGoals) {
  if (!goal) return false;
  if (allowedGoals.includes(goal)) return true;
  return LOG_GOALS.includes(goal);
}

const LOG_WORK_GOALS = [
  "Konzentriert arbeiten",
  "Kein Handy",
  "Tablet nur für Aufgaben",
  "Nicht ablenken lassen",
  "Ruhig arbeiten",
  "Hilfe holen wenn nötig",
  "Bei Unsicherheit nachfragen"
];

const LOG_SOCIAL_FORMS = ["einzel", "partner", "gruppe", "frei"];

const LOG_GOAL_ACHIEVED = ["ja", "teilweise", "nein"];

const LOG_REFLECT_GOAL_REACHED = [
  { id: "ja_sicher", label: "Ja, geschafft.", legacy: "ja" },
  { id: "teilweise_uebung", label: "Teilweise geschafft.", legacy: "teilweise" },
  { id: "nein_nicht", label: "Noch nicht geschafft.", legacy: "nein" },
  { id: "ziel_geaendert", label: "Mein Ziel hat sich geändert.", legacy: "nein" }
];

const LOG_HOW_WORKED = ["konzentriert", "mit_hilfe", "unruhig", "abgelenkt"];

const LOG_REFLECT_WORK_PATH = [
  { id: "ja_geplant", label: "Ja, ich habe wie geplant gearbeitet." },
  { id: "teilweise_abgewichen", label: "Teilweise, ich bin etwas abgewichen." },
  { id: "nein_anders", label: "Nein, ich habe anders gearbeitet." }
];

const LOG_REFLECT_STRATEGY_HELPED = [
  { id: "ja_geholfen", label: "Ja, sie hat mir geholfen." },
  { id: "ein_bisschen", label: "Ein bisschen." },
  { id: "nein_andere", label: "Nein, ich brauche eine andere Strategie." },
  { id: "keine_genutzt", label: "Ich habe keine Strategie genutzt." }
];

const LOG_NEXT_STEPS = [
  "weiterüben",
  "hilfe_holen",
  "levelcheck_machen",
  "test_vorbereiten",
  "neues_thema",
  "weiter_gleiches_ziel",
  "naechstes_level",
  "rookie_wiederholen",
  "operator_weiter",
  "hilfestellung",
  "lehrkraft_fragen",
  "nachweis_vorbereiten",
  "andere_strategie"
];

const LOG_STRATEGIES = [
  "Text genau lesen",
  "Beispiele anschauen",
  "Erklärung im Kopf wiederholen",
  "Aufgaben Schritt für Schritt",
  "Im Heft üben",
  "Mit Partner vergleichen",
  "Schwierigere Beispiele probieren",
  "Eigene Beispiele finden",
  "Thema mit anderem verbinden",
  "Ergebnis kontrollieren",
  "Gegenprobe machen",
  "Lösungsweg erklären"
];

/** Fach-Packs für Kontroll-Strategien (Union wird in areAllowedStrategies genutzt). */
const LOG_STRATEGIES_BY_SUBJECT = {
  physik: [
    "Vermutung prüfen",
    "Versuchsplan checken",
    "Beobachtung vs. Vermutung",
    "Ergebnis erklären",
    "Sicherheit und Aufbau prüfen",
    "Recherche oder KI kritisch prüfen"
  ]
};

const LOG_STRATEGIES_ALL = [
  ...new Set([...LOG_STRATEGIES, ...Object.values(LOG_STRATEGIES_BY_SUBJECT).flat()])
];

function localIsoDate(value) {
  if (value == null || value === "") return berlinTodayIso();
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10)) && String(value).length <= 10) {
    return value.slice(0, 10);
  }
  return berlinIsoDate(value instanceof Date ? value : new Date(value));
}

function isoDateOrToday(value) {
  if (!value) return localIsoDate(new Date());
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function normalizeIsoDate(value) {
  if (value == null || value === "") return null;
  if (value instanceof Date) return localIsoDate(value);
  const str = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : null;
}

function todayIsoDate() {
  return berlinTodayIso();
}

/** Kalender-heute, für Demo-Schulen auf Werktag gemappt (Sa/So → Freitag). */
async function schoolTodayIsoDate(schoolId) {
  const today = todayIsoDate();
  if (schoolId && (await isDemoSchoolId(pool, schoolId))) {
    return demoEffectiveIsoDate(today);
  }
  return today;
}

async function effectiveTodayForStudent(studentId) {
  if (!studentId) return todayIsoDate();
  const clock = await resolveStudentClock(pool, studentId);
  if (clock.enabled) return clock.date;
  const r = await pool.query(`SELECT school_id FROM users WHERE id = $1 LIMIT 1`, [studentId]);
  return schoolTodayIsoDate(r.rows[0]?.school_id);
}

async function resolveSchoolDate(req, value) {
  if (!value && req.session?.user?.role === "student" && req.session.user.id) {
    const clock = await resolveStudentClock(pool, req.session.user.id);
    if (clock.enabled) return clock.date;
  }
  if (
    !value &&
    (req.session?.user?.role === "teacher" || req.session?.user?.role === "admin")
  ) {
    const classId = Number(req.query?.classId || req.body?.classId);
    if (classId) {
      const clock = await resolveClassClock(pool, classId);
      if (clock.enabled) return clock.date;
    }
    const studentId = Number(req.params?.studentId);
    if (studentId) {
      const clock = await resolveStudentClock(pool, studentId);
      if (clock.enabled) return clock.date;
    }
  }
  const date = isoDateOrToday(value);
  if (!date) return null;
  const schoolId = req.session?.user?.school_id;
  if (schoolId && (await isDemoSchoolId(pool, schoolId))) {
    return demoEffectiveIsoDate(date);
  }
  return date;
}

function isPlanCheckpointType(typeKey, typeLabel = null) {
  const key = normalizeCheckpointType(typeKey);
  if (PLAN_CHECKPOINT_TYPES.has(key)) return true;
  if (key !== "custom") return false;
  const label = String(typeLabel || "").trim().toLowerCase();
  return (
    label.includes("levelcheck") ||
    label.includes("klassenarbeit") ||
    label.includes("projekt") ||
    label === "ka" ||
    label.includes("test")
  );
}

function mapLevelCheckCheckpointRow(row) {
  const linked = row.linked_subtopic_ids;
  const type = normalizeCheckpointType(row.checkpoint_type);
  const isLc = isLevelcheckCheckpointType(type);
  return {
    id: row.id,
    levelCheckId: row.level_check_id,
    classId: row.class_id != null ? Number(row.class_id) : null,
    checkpointDate: normalizeIsoDate(row.checkpoint_date),
    checkpointType: type,
    checkpointTypeLabel: row.checkpoint_type_label ?? null,
    linkedSubtopicIds: Array.isArray(linked)
      ? linked.map((id) => String(id))
      : [],
    selectableAsDayGoal: resolveSelectableAsDayGoal(row.selectable_as_day_goal, type),
    title: row.title || null,
    checkLevel: isLc ? normalizeCheckLevel(row.check_level) || "rookie" : null,
    checkLevelApi: isLc ? levelToApi(row.check_level || "rookie") : null,
    aufgaben: isLc ? Number(row.aufgaben) || DEFAULT_AUFGABEN : null,
    schwelle: isLc ? Number(row.schwelle) || DEFAULT_SCHWELLE : null,
    freigegebenAm: row.freigegeben_am || null
  };
}

function defaultSelectableAsDayGoal(checkpointType) {
  // Levelchecks sind nur wählbar, wenn die Lehrkraft das explizit freigibt.
  return !isLevelcheckCheckpointType(checkpointType);
}

function resolveSelectableAsDayGoal(raw, checkpointType) {
  if (raw === true || raw === false) return raw;
  if (raw === "true" || raw === 1 || raw === "1") return true;
  if (raw === "false" || raw === 0 || raw === "0") return false;
  return defaultSelectableAsDayGoal(checkpointType);
}

function isCheckpointSelectableAsDayGoal(cp) {
  return resolveSelectableAsDayGoal(cp?.selectableAsDayGoal, cp?.checkpointType) === true;
}

function flattenScheduledCheckpoints(levelChecks) {
  const rows = [];
  for (const check of levelChecks || []) {
    const topicCheckpoints = Array.isArray(check.checkpoints) ? check.checkpoints : [];
    if (topicCheckpoints.length) {
      for (const cp of topicCheckpoints) {
        const date = normalizeIsoDate(cp.checkpointDate);
        if (!date) continue;
        rows.push({
          ...cp,
          checkpointDate: date,
          levelCheckId: check.id,
          name: check.name,
          subject: check.subject,
          sortOrder: check.sortOrder ?? 0,
          goals: check.goals || []
        });
      }
      continue;
    }
    const legacyDate = normalizeIsoDate(check.checkpointDate);
    if (legacyDate) {
      rows.push({
        id: check.id,
        levelCheckId: check.id,
        checkpointDate: legacyDate,
        checkpointType: normalizeCheckpointType(check.checkpointType),
        checkpointTypeLabel: check.checkpointTypeLabel ?? null,
        linkedSubtopicIds: Array.isArray(check.linkedSubtopicIds)
          ? check.linkedSubtopicIds.map((id) => String(id))
          : [],
        selectableAsDayGoal: resolveSelectableAsDayGoal(
          check.selectableAsDayGoal,
          check.checkpointType
        ),
        name: check.name,
        subject: check.subject,
        sortOrder: check.sortOrder ?? 0,
        goals: check.goals || []
      });
    }
  }
  return rows;
}

function pickUpcomingPlanCheckpoint(checks, subject = null) {
  const checkpoints = listPlanCheckpointsForSubject(checks, subject);
  return pickDefaultPlanCheckpoint(checkpoints);
}

function planCheckpointTypeOrder(cp) {
  const t = normalizeCheckpointType(cp.checkpointType);
  if (t === "test") return 1;
  if (t === "praesentation") return 2;
  if (t === "custom") return 3;
  return 4;
}

function listPlanCheckpointsForSubject(levelChecks, subject) {
  const today = todayIsoDate();
  const filtered = flattenScheduledCheckpoints(levelChecks).filter(
    (c) =>
      c.subject === subject &&
      isPlanCheckpointType(c.checkpointType, c.checkpointTypeLabel) &&
      isCheckpointSelectableAsDayGoal(c) &&
      c.checkpointDate >= today
  );

  return filtered.sort((a, b) => {
    const aFuture = a.checkpointDate >= today;
    const bFuture = b.checkpointDate >= today;
    if (aFuture && bFuture) {
      const byDate = a.checkpointDate.localeCompare(b.checkpointDate);
      if (byDate !== 0) return byDate;
      return planCheckpointTypeOrder(a) - planCheckpointTypeOrder(b);
    }
    if (aFuture) return -1;
    if (bFuture) return 1;
    return b.checkpointDate.localeCompare(a.checkpointDate);
  });
}

function pickDefaultPlanCheckpoint(checkpoints) {
  return checkpoints?.length ? checkpoints[0] : null;
}

function serializePlanCheckpoint(cp) {
  if (!cp) return null;
  const typeLabel = resolveCheckpointTypeLabel(cp.checkpointType, cp.checkpointTypeLabel);
  const date = normalizeIsoDate(cp.checkpointDate);
  const dateLabel = formatGermanDate(date);
  return {
    id: cp.id,
    levelCheckId: cp.levelCheckId || cp.id,
    title: cp.name,
    date,
    dateLabel,
    type: normalizeCheckpointType(cp.checkpointType),
    typeLabel,
    label: `${typeLabel}: ${cp.name} am ${dateLabel}`
  };
}

function goalPlanGroup(check, today, currentTopicId) {
  if (currentTopicId && String(check.id) === String(currentTopicId)) return "aktuell";
  const cps = Array.isArray(check.checkpoints) ? check.checkpoints : [];
  const upcomingKa = cps.some((cp) => {
    const date = normalizeIsoDate(cp.checkpointDate);
    const type = normalizeCheckpointType(cp.checkpointType);
    return date && date >= today && (type === "klassenarbeit" || type === "test" || type === "projektabgabe");
  });
  if (upcomingKa) return "vorbereitung";
  return "wiederholung";
}

function collectWhatGoalsForPlan(levelChecks, subject, selectedCheckpointId = null) {
  const checks = (levelChecks || []).filter((c) => c.subject === subject);
  const today = todayIsoDate();
  const currentTopic = aktuellesThemaDerKlasse(checks, today);
  const allSubjectGoals = collectSubjectSubtopics(levelChecks, subject).map((opt) => {
    const check = checks.find((c) => String(c.id) === String(opt.levelCheckId));
    return {
      ...opt,
      planGroup: goalPlanGroup(check || {}, today, currentTopic?.id)
    };
  });
  const checkpoints = listPlanCheckpointsForSubject(levelChecks, subject);

  if (!allSubjectGoals.length) {
    return {
      checkpoint: null,
      checkpoints: [],
      options: [],
      goalSource: "none"
    };
  }

  let checkpoint = null;
  if (selectedCheckpointId) {
    checkpoint =
      checkpoints.find((c) => String(c.id) === String(selectedCheckpointId)) || null;
  }
  if (!checkpoint) {
    checkpoint = pickDefaultPlanCheckpoint(checkpoints);
  }

  return {
    checkpoint: checkpoint
      ? {
          ...checkpoint,
          id: checkpoint.id,
          name: checkpoint.name,
          levelCheckId: checkpoint.levelCheckId
        }
      : currentTopic
        ? {
            id: currentTopic.id,
            name: currentTopic.name,
            levelCheckId: currentTopic.id
          }
        : null,
    checkpoints,
    options: allSubjectGoals,
    goalSource: checkpoints.length ? "checkpoint" : "levelplan_fallback",
    currentTopicId: currentTopic?.id || null
  };
}

function subjectHasLearningGoals(levelChecks, subject) {
  return collectSubjectSubtopics(levelChecks, subject).length > 0;
}

function topicWithStudentMarks(check, targetGrade) {
  return {
    ...check,
    targetGrade: targetGrade || check?.target?.targetGrade || null
  };
}

function fitWzFromChecks(checks) {
  const wzs = [];
  for (const check of checks || []) {
    for (const goal of check.goals || []) {
      const wz = String(goal.trainingWz || goal.training_wz || "").trim();
      const text = String(goal.text || goal.goal_text || "");
      if (wz === "py-05" || wz === "qg-06" || /fit für die klassenarbeit/i.test(text)) {
        if (wz) wzs.push(wz);
      }
    }
  }
  return [...new Set(wzs)];
}

async function fitCheckDoneForStudent(studentId, checks) {
  if (!studentId) return false;
  const wzs = fitWzFromChecks(checks);
  if (!wzs.length) return false;
  const res = await pool.query(
    `SELECT 1 FROM training_results WHERE student_id = $1 AND wz = ANY($2::text[]) LIMIT 1`,
    [studentId, wzs]
  );
  return res.rows.length > 0;
}

function buildNextStepForSubject(checks, targetsByCheck, subject, today, fitCheckDone = false) {
  const subjectChecks = (checks || []).filter(
    (c) => String(c.subject) === String(subject) && (c.goals || []).length
  );
  if (!subjectChecks.length) return null;
  const thema = aktuellesThemaDerKlasse(subjectChecks, today);
  if (!thema) return null;
  const targetGrade =
    targetsByCheck?.[thema.id]?.targetGradeKey ||
    thema.target?.targetGrade ||
    null;
  return naechsterSchritt(
    { targetGrade, gradeRules: TARGET_GRADE_RULES, today, fitCheckDone },
    topicWithStudentMarks(thema, targetGrade)
  );
}

function buildNextStepsBySubject(checks, targetsByCheck, today, fitCheckDone = false) {
  const subjects = [...new Set((checks || []).map((c) => c.subject).filter(Boolean))];
  const out = {};
  for (const subject of subjects) {
    const step = buildNextStepForSubject(checks, targetsByCheck, subject, today, fitCheckDone);
    if (step) out[subject] = step;
  }
  return out;
}

async function addTopicStrategiesToAllowed(allowed, classId, schoolId, studentId, subject) {
  if (!classId || !subject || !Array.isArray(allowed)) return allowed;
  try {
    const checks = await getLevelChecksForClass(classId, schoolId, studentId);
    for (const check of checks || []) {
      if (String(check.subject) !== String(subject)) continue;
      for (const goal of check.goals || []) {
        for (const s of resolveGoalStrategien(goal.strategien, goal)) {
          if (s && !allowed.includes(s)) allowed.push(s);
        }
      }
    }
  } catch (_) {}
  return allowed;
}

async function lastWorkedGoalForSubject(studentId, subject) {
  if (!studentId || !subject) return null;
  const r = await pool.query(
    `
    SELECT what_goal_id, what_goal_text, selected_level, date
    FROM log_entries
    WHERE user_id = $1
      AND subject = $2
      AND what_goal_id IS NOT NULL
    ORDER BY date DESC, created_at DESC
    LIMIT 1
  `,
    [studentId, subject]
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    goalId: row.what_goal_id ? String(row.what_goal_id) : null,
    goalText: row.what_goal_text || null,
    selectedLevel: row.selected_level || null,
    date: normalizeIsoDate(row.date)
  };
}

function collectSubjectSubtopics(levelChecks, subject) {
  const checks = (levelChecks || []).filter((c) => c.subject === subject);
  const seen = new Set();
  const rows = [];
  for (const check of checks) {
    for (const goal of check.goals || []) {
      const id = String(goal.id);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push(mapPlanGoalOption(goal, check));
    }
  }
  return rows;
}

function mapPlanGoalOption(goal, check) {
  const practiceUrl =
    (goal.material?.type === "url" && goal.material?.url) || goal.practiceUrl || null;
  const materialType = normalizeMaterialType(
    goal.material?.type || goal.materialType || (practiceUrl ? "url" : "none")
  );
  const materialLabel = goal.materialLabel || goal.material?.label || null;
  const materialNote = goal.materialNote || goal.material?.note || null;
  return {
    id: String(goal.id),
    text: goal.text,
    levelCheckId: check.id,
    levelCheckName: check.name,
    rookieGoalText: goal.rookieGoalText || null,
    operatorGoalText: goal.operatorGoalText || null,
    streetLegendGoalText: goal.streetLegendGoalText || null,
    practiceUrl: practiceUrl || null,
    materialType,
    materialLabel,
    materialNote,
    material: buildGoalMaterialPayload(materialType, materialLabel, materialNote, practiceUrl),
    strategien: resolveGoalStrategien(goal.strategien, goal)
  };
}

function findGoalInChecks(checks, goalId) {
  for (const check of checks || []) {
    const goal = (check.goals || []).find((g) => String(g.id) === String(goalId));
    if (goal) return { goal, check };
  }
  return null;
}

function levelGoalTextForOption(option, tier) {
  if (!option || !tier) return null;
  const t = String(tier).toLowerCase();
  if (t === "unterthema") return String(option.text || "").trim() || null;
  if (t === "rookie") return String(option.rookieGoalText || "").trim() || null;
  if (t === "operator") return String(option.operatorGoalText || "").trim() || null;
  if (t === "street_legend") {
    return String(option.streetLegendGoalText || "").trim() || null;
  }
  return null;
}

function howGoalForSentence(howGoalText) {
  const parts = String(howGoalText || "")
    .split(/\s*·\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const cleaned = parts
    .map((part) => {
      let text = part;
      if (text.toLowerCase().startsWith("ich ")) text = text.slice(4);
      if (text.endsWith(".")) text = text.slice(0, -1);
      return text.trim();
    })
    .filter(Boolean);
  return cleaned.join(" und ");
}

function buildPlanSentence(whatGoalText, howGoalText) {
  const what = String(whatGoalText || "").trim();
  const how = howGoalForSentence(howGoalText);
  if (!what || !how) return null;
  const howSentence = how.charAt(0).toUpperCase() + how.slice(1);
  const howClean = howSentence.replace(/\.$/, "");
  const whatClean = what.replace(/\.$/, "");
  return `Heute übe ich ${whatClean}. Ich ${howClean.replace(/^Ich\s+/i, "")}.`;
}

function isAllowedHowGoal(goal, allowedGoals) {
  if (!goal) return false;
  if (Array.isArray(allowedGoals) && allowedGoals.includes(goal)) return true;
  return LOG_HOW_GOALS.includes(goal);
}

function normalizeMultiSelectValue(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v || "").trim()).filter(Boolean);
  }
  if (value == null || value === "") return [];
  const text = String(value).trim();
  if (!text) return [];
  if (text.includes(" · ")) {
    return text.split(/\s*·\s*/).map((s) => s.trim()).filter(Boolean);
  }
  return [text];
}

function joinMultiSelectValue(items) {
  return items.length ? items.join(" · ") : null;
}

function normalizeHowGoalsInput(howGoalText, goal) {
  const fromHow = normalizeMultiSelectValue(howGoalText);
  if (fromHow.length) return fromHow;
  return normalizeMultiSelectValue(goal);
}

function areAllowedHowGoals(goals, allowedGoals) {
  // „Ich starte so“ ist optional – leere Liste ist ok
  if (!goals.length) return true;
  if (goals.length > 3) return false;
  return goals.every((g) => isAllowedHowGoal(g, allowedGoals));
}

function normalizeStrategiesInput(strategy) {
  return normalizeMultiSelectValue(strategy);
}

function areAllowedStrategies(strategies) {
  if (!strategies.length || strategies.length > 3) return false;
  return strategies.every((s) => LOG_STRATEGIES_ALL.includes(s));
}

function parsePlanBStrategyText(value) {
  if (value === null || value === undefined || value === "") return null;
  const items = normalizeMultiSelectValue(value);
  if (!items.length) return null;
  if (items.length > 3) return { error: "Bitte höchstens 3 Plan-B-Auswahlen." };
  for (const item of items) {
    if (!LOG_PLAN_B_OPTIONS_ALL.includes(item)) {
      return { error: "Ungültiger Plan B." };
    }
  }
  return joinMultiSelectValue(items);
}

function pickUpcomingLevelCheck(checks, subject = null) {
  return pickUpcomingCheckpoint(checks, subject, null);
}

/** Upcoming/past checkpoint, optional type filter (Set of normalized types). */
function pickUpcomingCheckpoint(checks, subject = null, typeFilter = null) {
  let flat = flattenScheduledCheckpoints(checks).filter(
    (c) => !subject || c.subject === subject
  );
  if (typeFilter instanceof Set) {
    flat = flat.filter((c) => typeFilter.has(normalizeCheckpointType(c.checkpointType)));
  }
  if (flat.length) {
    const today = todayIsoDate();
    const future = flat
      .filter((c) => c.checkpointDate >= today)
      .sort((a, b) => a.checkpointDate.localeCompare(b.checkpointDate));
    if (future.length) {
      const pick = future[0];
      return serializeUpcomingCheckpointPick(pick);
    }
    const past = flat.sort((a, b) => b.checkpointDate.localeCompare(a.checkpointDate));
    return serializeUpcomingCheckpointPick(past[0]);
  }

  if (typeFilter) return null;

  const filtered = (checks || []).filter((c) => !subject || c.subject === subject);
  if (!filtered.length) return null;

  return filtered.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
}

function serializeUpcomingCheckpointPick(pick) {
  if (!pick) return null;
  return {
    id: pick.levelCheckId,
    checkpointId: pick.id,
    name: pick.name,
    subject: pick.subject,
    sortOrder: pick.sortOrder,
    checkpointDate: pick.checkpointDate,
    checkpointType: normalizeCheckpointType(pick.checkpointType),
    checkpointTypeLabel: resolveCheckpointTypeLabel(
      pick.checkpointType,
      pick.checkpointTypeLabel
    ),
    linkedSubtopicIds: Array.isArray(pick.linkedSubtopicIds)
      ? pick.linkedSubtopicIds.map(String)
      : []
  };
}

function buildScheduledLevelchecksPayload(checks, targetsByCheck = {}, resultsByCheckpoint = null) {
  const today = todayIsoDate();
  return flattenScheduledCheckpoints(checks)
    .filter((c) => isLevelcheckCheckpointType(c.checkpointType))
    .map((c) => {
      const target = targetsByCheck[c.levelCheckId] || {};
      const percent =
        target.levelcheckPercent == null ? null : Number(target.levelcheckPercent);
      const linkedGoals = linkedGoalsAcrossChecks(c.linkedSubtopicIds, checks);
      const resultKey = resultsByCheckpoint ? `${c.id}` : null;
      const dig = resultKey ? resultsByCheckpoint.get(resultKey) : null;
      const aufgaben = Number(c.aufgaben) || DEFAULT_AUFGABEN;
      const schwelle = Number(c.schwelle) || DEFAULT_SCHWELLE;
      const display = dig
        ? dig.displayStatus
        : personDisplayStatus({
            date: c.checkpointDate,
            freigegebenAm: c.freigegebenAm,
            result: null,
            today
          });
      const richtig = dig?.richtig == null ? null : Number(dig.richtig);
      const pctFromRichtig =
        richtig != null && aufgaben > 0
          ? Math.round((richtig / aufgaben) * 100)
          : null;
      const effectivePercent =
        pctFromRichtig != null
          ? pctFromRichtig
          : Number.isInteger(percent)
            ? percent
            : null;
      return {
        id: c.id,
        levelCheckId: c.levelCheckId,
        subject: c.subject,
        topicName: c.name,
        title: c.title || `Levelcheck · ${c.name || "Thema"}`,
        date: c.checkpointDate,
        dateLabel: formatGermanDate(c.checkpointDate),
        type: "levelcheck",
        typeLabel: resolveCheckpointTypeLabel("levelcheck", c.checkpointTypeLabel),
        checkLevel: c.checkLevel || "rookie",
        checkLevelApi: c.checkLevelApi || levelToApi(c.checkLevel || "rookie"),
        checkLevelLabel:
          c.checkLevel === "operator"
            ? "Operator"
            : c.checkLevel === "street_legend"
              ? "Street Legend"
              : "Rookie",
        aufgaben,
        schwelle,
        freigegebenAm: c.freigegebenAm || null,
        linkedGoalIds: linkedGoals.map((g) => g.id),
        linkedGoalLabels: linkedGoals.map((g) => formatLinkedGoalLabel(g, c.name)),
        isPast: c.checkpointDate < today,
        isUpcoming: c.checkpointDate >= today,
        status: display,
        richtig,
        levelcheckPercent: effectivePercent,
        levelcheckPassed:
          display === "bestaetigt" ||
          (display !== "nicht_bestanden" &&
            display !== "nicht_teilgenommen" &&
            isLevelcheckPassPercent(effectivePercent)),
        unlockThreshold: LEVELCHECK_PASS_PERCENT
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.topicName.localeCompare(b.topicName, "de"));
}

function formatGermanDate(isoDate) {
  const normalized = normalizeIsoDate(isoDate);
  if (!normalized) return "–";
  return new Date(`${normalized}T12:00:00`).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function weekdayFromIsoDate(dateStr) {
  const iso = normalizeIsoDate(dateStr) || String(dateStr || "").slice(0, 10);
  const jsDay = berlinWeekdayJs(iso);
  if (jsDay == null) return null;
  // JS: 0 = Sonntag … 6 = Samstag. Stundenplan: Mo=1 … Sa=6, So=7
  // (0 wäre in `if (weekday)` fälschlich „kein Tag“).
  if (jsDay === 0) return 7;
  if (jsDay >= 1 && jsDay <= 6) return jsDay;
  return null;
}

function mapPlannedWorkFromEntry(row, extra = {}) {
  const whatGoalText = extra.whatGoalText || row.what_goal_text || null;
  const rawHow = row.how_goal_text || null;
  const kann = row.level_goal_text || null;
  const howLooksLikeKann =
    rawHow &&
    ((kann && rawHow === kann) || (whatGoalText && rawHow === whatGoalText));
  const howGoalText = howLooksLikeKann ? null : rawHow;
  return {
    whatGoalId: row.what_goal_id || null,
    whatGoalText,
    roleGoalText: row.role_goal_text || null,
    roleGoalRoleName: row.role_goal_role_name || null,
    howGoalText,
    detailsText: row.details_text || null,
    selectedLevel: row.selected_level || null,
    levelGoalText: row.level_goal_text || null,
    planB: row.plan_b_strategy_text || null,
    workGoals: Array.isArray(row.work_goals)
      ? row.work_goals
      : typeof row.work_goals === "string"
        ? (() => {
            try {
              const parsed = JSON.parse(row.work_goals);
              return Array.isArray(parsed) ? parsed : [];
            } catch (_) {
              return [];
            }
          })()
        : [],
    levelLabel: row.selected_level
      ? ACTIVE_LEVEL_LABELS[row.selected_level] ||
        LEVEL_CHECK_TIER_LABELS[row.selected_level] ||
        row.selected_level
      : extra.levelLabel || null,
    subject: row.subject || extra.subject || null,
    date: normalizeIsoDate(row.date) || extra.date || null,
    timeslot: row.timeslot || extra.timeslot || null
  };
}

async function resolveWhatGoalText(row) {
  if (row?.what_goal_text) return row.what_goal_text;
  if (!row?.what_goal_id) return null;
  const g = await pool.query(
    `SELECT goal_text FROM level_check_goals WHERE id = $1 LIMIT 1`,
    [row.what_goal_id]
  );
  return g.rows[0]?.goal_text || null;
}

async function midCheckInfoForStudent(studentId, date, subject) {
  const iso = normalizeIsoDate(date);
  const weekday = weekdayFromIsoDate(iso);
  const { classId } = await getStudentClassContext(studentId);
  let timetable = [];
  if (classId && weekday) {
    timetable = await fetchTimetableForClassDay(classId, weekday);
  }
  return midCheckForSubject(timetable, subject);
}

async function findStudentAccessibleLevelCheckGoal(goalId, classId, schoolId) {
  if (!goalId || !classId) return null;
  const r = await pool.query(
    `
    SELECT g.id, g.level_check_id, lc.class_id, lc.catalog_id, lc.subject
    FROM level_check_goals g
    JOIN level_checks lc ON lc.id = g.level_check_id
    LEFT JOIN classes c ON c.id = lc.class_id
    WHERE g.id = $1
      AND COALESCE(g.active, true) = true
      AND (
        (
          lc.catalog_id IS NULL
          AND lc.class_id = $2
          AND NOT EXISTS (
            SELECT 1 FROM class_level_plan_assignments a
            WHERE a.class_id = $2 AND a.subject = lc.subject
          )
        )
        OR (
          lc.catalog_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM class_level_plan_assignments a
            WHERE a.class_id = $2
              AND a.subject = lc.subject
              AND a.catalog_id = lc.catalog_id
          )
        )
      )
      AND (
        lc.school_id = $3
        OR c.school_id = $3
        OR EXISTS (
          SELECT 1 FROM level_plan_catalogs cat
          WHERE cat.id = lc.catalog_id AND cat.school_id = $3
        )
      )
    LIMIT 1
    `,
    [goalId, classId, schoolId]
  );
  return r.rows[0] || null;
}

const LOG_TIME_WASTERS = [
  "Handy / Social Media",
  "Gespräche mit Nachbarn",
  "Lärm in der Klasse",
  "Ich war müde",
  "Aufgabe war unklar",
  "Ich habe aufgeschoben",
  "Zu schwierige Aufgabe",
  "Zeit war zu knapp"
];

const LOG_TIME_WASTER_LEVELS = ["nie", "selten", "manchmal", "oft"];

const LOG_PLAN_B_OPTIONS = [
  "Ich schaue mir eine Beispielaufgabe an.",
  "Ich markiere gegeben und gesucht.",
  "Ich nutze eine Hilfestellung.",
  "Ich mache eine Probe oder kontrolliere rückwärts.",
  "Ich teile die Aufgabe in kleine Schritte.",
  "Ich frage eine Partnerin oder einen Partner.",
  "Ich starte mit einer einfachen Rookie-Aufgabe.",
  "Ich arbeite 5 Minuten konzentriert an einer kleinen Aufgabe."
];

const LOG_PLAN_B_BY_SUBJECT = {
  physik: [
    "Ich nutze Hilfekarte Stufe 1 (Denkanstoß).",
    "Ich nutze Hilfekarte Stufe 2 (Hinweis zum Versuch).",
    "Ich nutze Hilfekarte Stufe 3 (konkreter Versuch).",
    "Ich formuliere meine Vermutung neu.",
    "Ich vereinfache den Versuch.",
    "Ich frage eine Partnerin oder einen Partner.",
    "Ich recherchiere oder nutze KI.",
    "Ich prüfe nochmal die Problemstellung."
  ]
};

const LOG_PLAN_B_OPTIONS_ALL = [
  ...new Set([...LOG_PLAN_B_OPTIONS, ...Object.values(LOG_PLAN_B_BY_SUBJECT).flat()])
];

const LOG_WEEK_STRATEGIES = [
  "Gegeben und gesucht markieren",
  "Beispielaufgabe anschauen",
  "Fehlerjäger-Check",
  "Probe machen / rückwärts kontrollieren",
  "Aufgabe kleiner machen",
  "5-Minuten-Start",
  "Keine Strategie genutzt"
];

const LOG_WEEK_STRATEGY_HELPED = [
  { id: "ja_sehr", label: "Ja, sehr." },
  { id: "ein_bisschen", label: "Ein bisschen." },
  { id: "nein", label: "Nein." },
  { id: "keine_genutzt", label: "Ich habe keine Strategie genutzt." }
];

const LOG_CHECK_RATINGS = ["👍", "😐", "👎"];

const LOG_CHECK_ON_TRACK = [
  "Ja, ich bin gut unterwegs.",
  "Teilweise, ich muss etwas ändern.",
  "Noch nicht, ich hänge fest.",
  "Ich habe mein Ziel geändert.",
  // Legacy
  "Ja, ich arbeite passend zu meinem Ziel.",
  "Teilweise, ich bin etwas unsicher.",
  "Nein, ich habe den Fokus verloren."
];

const LOG_CHECK_UNDERSTANDING = [
  "Ja, ich verstehe sie.",
  "Teilweise, ich brauche noch Hilfe.",
  "Nein, ich weiß nicht, was ich tun soll."
];

const LOG_CHECK_PROGRESS = [
  "Ja, ich komme gut voran.",
  "Teilweise, es geht langsam.",
  "Nein, ich hänge fest."
];

const LOG_CHECK_NEXT_STEP = [
  "Ich arbeite weiter wie geplant.",
  "Ich nutze meinen Plan B.",
  "Ich wähle eine andere Strategie.",
  "Ich frage gezielt nach Hilfe.",
  "Ich passe mein Ziel an.",
  "Ich starte mit einer leichteren Aufgabe.",
  // Legacy / Taktik-Deck
  "Ich schaue mir ein Beispiel an.",
  "Ich schaue mir zuerst eine Beispielaufgabe an.",
  "Ich nutze eine Hilfestellung.",
  "Ich vergleiche mit der Musterlösung.",
  "Ich frage eine Partnerin oder einen Partner.",
  "Ich teile die Aufgabe in kleine Schritte.",
  "Ich mache eine Probe oder kontrolliere rückwärts.",
  "Ich gehe kurz zurück zu Rookie-Aufgaben.",
  "Ich markiere gegeben und gesucht.",
  "Ich suche gezielt meine Fehler und verbessere sie.",
  "Ich arbeite 5 Minuten konzentriert an einer kleinen Aufgabe."
];

function isLegacyCheckRating(value) {
  return LOG_CHECK_RATINGS.includes(value);
}

function isAllowedCheckAnswer(value, allowed) {
  return typeof value === "string" && allowed.includes(value);
}

const LOG_COMPETENCY_STATUSES = [
  "offen",
  "in_arbeit",
  "bereit",
  "test_angemeldet",
  "bestanden",
  "nacharbeit"
];

const LOG_COMPETENCY_STATUS_LABELS = {
  offen: "Offen",
  in_arbeit: "In Arbeit",
  bereit: "Bereit für Zielsetzung",
  test_angemeldet: "Test angemeldet",
  bestanden: "Bestanden",
  nacharbeit: "Nacharbeit"
};

const LOG_NEXT_STEP_LABELS = {
  weiterüben: "Weiterüben",
  hilfe_holen: "Hilfe holen",
  levelcheck_machen: "Zielsetzung prüfen",
  test_vorbereiten: "Test vorbereiten",
  neues_thema: "Neues Thema",
  weiter_gleiches_ziel: "Beim nächsten Mal wiederholen",
  naechstes_level: "Ein Level höher ausprobieren",
  rookie_wiederholen: "Eine leichtere Aufgabe üben",
  operator_weiter: "Auf dem gleichen Level weiterarbeiten",
  hilfestellung: "Hilfe einplanen",
  lehrkraft_fragen: "Hilfe einplanen",
  nachweis_vorbereiten: "Eine offene Aufgabe abschließen",
  andere_strategie: "Eine andere Strategie testen"
};

function reflectGoalLegacy(goalReachedId) {
  const v2 = LOG_REFLECT_GOAL_REACHED.find((x) => x.id === goalReachedId);
  if (v2) return v2.legacy;
  if (LOG_GOAL_ACHIEVED.includes(goalReachedId)) return goalReachedId;
  return null;
}

function reflectGoalReachedLabel(id) {
  const v2 = LOG_REFLECT_GOAL_REACHED.find((x) => x.id === id);
  if (v2) return v2.label;
  if (id === "ja") return "Ja";
  if (id === "teilweise") return "Teilweise";
  if (id === "nein") return "Nein";
  return id || "–";
}

function reflectWorkPathLabel(id) {
  const v2 = LOG_REFLECT_WORK_PATH.find((x) => x.id === id);
  if (v2) return v2.label;
  const legacy = {
    konzentriert: "Konzentriert",
    mit_hilfe: "Mit Hilfe",
    unruhig: "Unruhig",
    abgelenkt: "Abgelenkt"
  };
  return legacy[id] || id || "–";
}

function reflectStrategyHelpedLabel(id) {
  const hit = LOG_REFLECT_STRATEGY_HELPED.find((x) => x.id === id);
  return hit?.label || id || "–";
}

function weekGoalResultLabel(goalAchieved) {
  if (goalAchieved === "ja") return "erreicht";
  if (goalAchieved === "teilweise") return "teilweise";
  if (goalAchieved === "nein") return "offen";
  return "offen";
}

function weekGoalResultSymbol(goalAchieved) {
  if (goalAchieved === "ja") return "✓";
  if (goalAchieved === "teilweise") return "◐";
  if (goalAchieved === "nein") return "✗";
  return "○";
}

function buildOpenGoalLabel(row) {
  const what = row.what_goal_text || row.goal || "Ziel";
  const level = row.selected_level
    ? ACTIVE_LEVEL_LABELS[row.selected_level] ||
      LEVEL_CHECK_TIER_LABELS[row.selected_level] ||
      row.selected_level
    : null;
  return level ? `${what} auf ${level}-Level` : what;
}

function isAllowedWeekStrategyHelped(id) {
  return LOG_WEEK_STRATEGY_HELPED.some((x) => x.id === id);
}

function parseWeekReflectionPayload(body) {
  const timeWasters = body.timeWasters;
  if (!timeWasters || typeof timeWasters !== "object") {
    return { error: "Bitte bewerte, was dich beim Lernen gestört hat." };
  }

  const cleanWasters = {};
  for (const item of LOG_TIME_WASTERS) {
    const level = timeWasters[item];
    if (!level || !LOG_TIME_WASTER_LEVELS.includes(level)) {
      return { error: `Bitte alle Störungen bewerten (${item}).` };
    }
    cleanWasters[item] = level;
  }

  const nextWeekFocusGoalText = String(body.nextWeekFocusGoalText || "").trim();
  const nextWeekHowGoalText = String(body.nextWeekHowGoalText || "").trim();
  if (!nextWeekFocusGoalText) {
    return { error: "Bitte wähle oder formuliere dein wichtigstes Ziel für nächste Woche." };
  }
  if (!nextWeekHowGoalText) {
    return { error: "Bitte wähle, wie du nächste Woche daran arbeiten willst." };
  }

  const weeklyHelpfulStrategy = String(body.weeklyHelpfulStrategy || "").trim();
  const strategyHelpedAnswer = body.weeklyStrategyHelpedAnswer || null;
  if (!weeklyHelpfulStrategy || !LOG_WEEK_STRATEGIES.includes(weeklyHelpfulStrategy)) {
    return { error: "Bitte wähle eine Strategie für die Woche." };
  }
  if (!strategyHelpedAnswer || !isAllowedWeekStrategyHelped(strategyHelpedAnswer)) {
    return { error: "Bitte beantworte, ob die Strategie geholfen hat." };
  }

  const weeklyLearnedText =
    typeof body.weeklyLearnedText === "string" && body.weeklyLearnedText.trim()
      ? body.weeklyLearnedText.trim().slice(0, 500)
      : null;
  const nextWeekGoalText =
    typeof body.nextWeekGoalText === "string" && body.nextWeekGoalText.trim()
      ? body.nextWeekGoalText.trim().slice(0, 300)
      : null;
  const openGoalsSummary =
    typeof body.openGoalsSummary === "string" && body.openGoalsSummary.trim()
      ? body.openGoalsSummary.trim().slice(0, 1000)
      : null;
  const nextWeekGoalId = body.nextWeekGoalId || null;

  return {
    timeWasters: cleanWasters,
    weeklyLearnedText,
    openGoalsSummary,
    nextWeekGoalId,
    nextWeekGoalText,
    weeklyHelpfulStrategy,
    weeklyStrategyHelpedAnswer: strategyHelpedAnswer,
    nextWeekFocusGoalText: nextWeekFocusGoalText.slice(0, 300),
    nextWeekHowGoalText: nextWeekHowGoalText.slice(0, 300)
  };
}

function isAllowedReflectWorkPath(id) {
  return LOG_REFLECT_WORK_PATH.some((x) => x.id === id) || LOG_HOW_WORKED.includes(id);
}

function isAllowedReflectGoalReached(id) {
  return reflectGoalLegacy(id) != null;
}

function isAllowedReflectStrategyHelped(id) {
  return LOG_REFLECT_STRATEGY_HELPED.some((x) => x.id === id);
}

function parseReflectionPayload(body) {
  const goalReachedAnswer = body.goalReachedAnswer || body.goalAchieved || null;
  const workPathAnswer = body.workPathAnswer || body.howWorked || null;
  const nextStep = body.nextStepAnswer || body.nextStep || null;
  const confidenceAfter = body.confidenceAfter;
  const learnedToday = body.learnedToday ?? body.learnedText ?? null;
  const workPathNote = body.workPathNote ?? null;
  const strategyHelpedAnswer = body.strategyHelpedAnswer ?? null;
  const usedStrategyName = body.usedStrategyName ?? null;
  const newGoalId = body.newGoalId ?? null;
  const newGoalText = body.newGoalText ?? null;

  const legacyGoal = reflectGoalLegacy(goalReachedAnswer);
  if (!legacyGoal) {
    return { error: "Bitte wähle, ob du dein Ziel erreicht hast." };
  }

  if (!workPathAnswer || !isAllowedReflectWorkPath(workPathAnswer)) {
    return { error: "Bitte beantworte, ob du deinen Weg eingehalten hast." };
  }

  if (!nextStep || !LOG_NEXT_STEPS.includes(nextStep)) {
    return { error: "Bitte wähle den nächsten Schritt." };
  }

  const strategyHelped =
    strategyHelpedAnswer && isAllowedReflectStrategyHelped(strategyHelpedAnswer)
      ? strategyHelpedAnswer
      : "keine_genutzt";

  const confidence = Number(confidenceAfter);
  if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) {
    return { error: "Bitte wähle, wie sicher du dich jetzt fühlst (1–5)." };
  }

  const cleanLearned =
    typeof learnedToday === "string" && learnedToday.trim()
      ? learnedToday.trim().slice(0, 200)
      : null;
  const cleanWorkPathNote =
    typeof workPathNote === "string" && workPathNote.trim()
      ? workPathNote.trim().slice(0, 200)
      : null;
  const cleanStrategyName =
    typeof usedStrategyName === "string" && usedStrategyName.trim()
      ? usedStrategyName.trim().slice(0, 120)
      : null;
  const cleanNewGoalId =
    typeof newGoalId === "string" && newGoalId.trim() ? newGoalId.trim().slice(0, 80) : null;
  const cleanNewGoalText =
    typeof newGoalText === "string" && newGoalText.trim() ? newGoalText.trim().slice(0, 200) : null;

  if (goalReachedAnswer === "ziel_geaendert" && !cleanNewGoalText) {
    return { error: "Bitte wähle, was jetzt dein neues Ziel ist." };
  }

  const goalReachedLabel =
    LOG_REFLECT_GOAL_REACHED.find((x) => x.id === goalReachedAnswer)?.label ||
    reflectGoalReachedLabel(legacyGoal);

  return {
    goalAchieved: legacyGoal,
    goalReachedAnswer: goalReachedLabel,
    howWorked: workPathAnswer,
    workPathAnswer,
    workPathNote: cleanWorkPathNote,
    nextStep,
    confidenceAfter: confidence,
    learnedToday: cleanLearned,
    strategyHelpedAnswer: strategyHelped,
    usedStrategyName: cleanStrategyName,
    newGoalId: cleanNewGoalId,
    newGoalText: cleanNewGoalText
  };
}

const TEACHER_HINT_PRIORITY = { yellow: 0, red: 1, green: 2, blue: 3 };

function computeStudentHint(entries, reflections, threeJaStreak) {
  if (!entries.length) {
    return { tag: "enger begleiten", color: "yellow" };
  }

  let best = { tag: "stabil", color: "blue", priority: TEACHER_HINT_PRIORITY.blue };

  for (const entry of entries) {
    const reflection = reflections.find((r) => r.log_entry_id === entry.id);
    let hint;

    if (!reflection) {
      hint = { tag: "stabil", color: "blue" };
    } else {
      const before = entry.confidence_before;
      const after = reflection.confidence_after;
      if (
        reflection.goal_achieved === "nein" &&
        before != null &&
        after != null &&
        after < before
      ) {
        hint = { tag: "Gespräch sinnvoll", color: "red" };
      } else if (threeJaStreak) {
        hint = { tag: "Zielsetzung prüfen", color: "green" };
      } else {
        hint = { tag: "stabil", color: "blue" };
      }
    }

    const priority = TEACHER_HINT_PRIORITY[hint.color];
    if (priority < best.priority) {
      best = { ...hint, priority };
    }
  }

  if (threeJaStreak && best.color === "blue") {
    best = { tag: "Zielsetzung prüfen", color: "green", priority: TEACHER_HINT_PRIORITY.green };
  }

  delete best.priority;
  return best;
}

function hasThreeJaStreak(reflectionRows) {
  if (reflectionRows.length < 3) return false;
  return reflectionRows.slice(0, 3).every((r) => r.goal_achieved === "ja");
}

function addDaysIso(dateStr, days) {
  return addBerlinDays(dateStr, days);
}

function nextSchoolDayIso(dateStr) {
  return nextBwSchoolDayIso(dateStr);
}

async function nextMathDayIso(classId, fromIso, subject = "Mathe") {
  if (!classId) return nextSchoolDayIso(fromIso);
  let cursor = nextSchoolDayIso(fromIso);
  for (let i = 0; i < 21; i += 1) {
    const weekday = weekdayFromIsoDate(cursor);
    const slots = weekday ? await fetchTimetableForClassDay(classId, weekday) : [];
    const hit = slots.some(
      (slot) => String(slot.subject || "").trim().toLowerCase() === String(subject).trim().toLowerCase()
    );
    if (hit) return cursor;
    cursor = nextSchoolDayIso(cursor);
  }
  return nextSchoolDayIso(fromIso);
}

async function classHadMathOnDate(classId, dateIso, subject = "Mathe") {
  if (!classId || !dateIso) return false;
  const hit = await pool.query(
    `
    SELECT 1
    FROM log_entries le
    JOIN users u ON u.id = le.user_id
    WHERE u.class_id = $1 AND le.date = $2::date AND lower(le.subject) = lower($3)
    LIMIT 1
    `,
    [classId, dateIso, subject]
  );
  return hit.rows.length > 0;
}

async function previousMathLessonIso(classId, fromIso, subject = "Mathe") {
  if (!classId) return previousSchoolDayIso(fromIso);
  let cursor = addDaysIso(fromIso, -1);
  for (let i = 0; i < 40; i += 1) {
    const weekday = weekdayFromIsoDate(cursor);
    const slots = weekday ? await fetchTimetableForClassDay(classId, weekday) : [];
    const hit = slots.some(
      (slot) => String(slot.subject || "").trim().toLowerCase() === String(subject).trim().toLowerCase()
    );
    if (hit && (isSchoolDay(cursor) || (await classHadMathOnDate(classId, cursor, subject)))) {
      return cursor;
    }
    cursor = addDaysIso(cursor, -1);
  }
  return previousSchoolDayIso(fromIso);
}

function weekdayNameDe(iso) {
  const names = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const wd = berlinWeekdayJs(iso);
  return names[wd] || "letzten Schultag";
}

async function studentDayHints(studentId, classId, date) {
  const hints = {
    nextMathDay: await nextMathDayIso(classId, date, "Mathe"),
    previousLessonHint: null,
    plannedHelpHint: null,
    examPrep: null
  };
  if (!classId) return hints;
  const prev = await previousMathLessonIso(classId, date, "Mathe");
  if (prev) {
    const prevEntry = await pool.query(
      `
      SELECT le.id, le.goal, le.what_goal_id, lr.next_step
      FROM log_entries le
      LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
      WHERE le.user_id = $1 AND le.date = $2::date AND lower(le.subject) = 'mathe'
      ORDER BY le.created_at DESC
      LIMIT 1
      `,
      [studentId, prev]
    );
    const row = prevEntry.rows[0];
    const hadGoal = Boolean(String(row?.goal || "").trim() || row?.what_goal_id);
    if (!hadGoal) {
      hints.previousLessonHint = `Am ${weekdayNameDe(prev)} hast du kein Tagesziel gesetzt. Willst du heute dort weitermachen?`;
    }
    const nextStep = String(row?.next_step || "").toLowerCase();
    if (nextStep.includes("hilfe") || nextStep === "hilfestellung" || nextStep === "lehrkraft_fragen") {
      hints.plannedHelpHint =
        "Du wolltest dir Hilfe holen: Lerngruppe bei der Lehrkraft oder Hilfekarte.";
    }
  }
  return hints;
}

function examPrepBanner(checks, targetsByCheck, today, fitCheckDone = false) {
  const thema = aktuellesThemaDerKlasse(
    (checks || []).filter((c) => String(c.subject) === "Mathe" && (c.goals || []).length),
    today
  );
  if (!thema) return null;
  const examDate = (thema.checkpoints || [])
    .map((cp) => String(cp.checkpointDate || cp.date || "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .pop();
  if (!examDate) return null;
  const prepDays = Number(thema.prepSchoolDays) || 5;
  const days = schoolDaysLeft(today, examDate);
  if (today > examDate || (today !== examDate && days > prepDays)) return null;
  const rec = buildNextStepForSubject(checks, targetsByCheck, "Mathe", today, fitCheckDone);
  const grade = rec?.targetGrade ? String(rec.targetGrade).replace(".", ",") : "";
  const current = rec?.currentGradeLabel || "";
  const examTomorrow = addDaysIso(today, 1) === examDate;
  const examWeekday = weekdayNameDe(examDate);
  let line;
  if (today === examDate) line = `Heute ist die Klassenarbeit${grade ? ` · Ziel Note ${grade}` : ""}`;
  else if (examTomorrow) line = `Morgen ist die Klassenarbeit${rec?.done ? ` · auf Kurs für Note ${grade}` : ""}`;
  else if (days === 1) line = `Am ${examWeekday} ist die Klassenarbeit · noch 1 Schultag`;
  else if (days <= 0) line = `Klassenarbeit am ${examDate.slice(8, 10)}.${examDate.slice(5, 7)}.${examDate.slice(0, 4)}`;
  else line = `Klassenarbeit in ${days} Schultagen`;
  if (rec?.done && grade) line += ` · auf Kurs für Note ${grade}`;
  else if (rec && !rec.done) {
    const open = (rec.progress || []).reduce((sum, bar) => {
      if (bar.voluntary) return sum;
      return sum + Math.max(0, (bar.required || 0) - (bar.current || 0));
    }, 0);
    if (open > 0) line += ` · noch ${open} ${open === 1 ? "Stufe" : "Stufen"} offen`;
    else if (grade) line += ` · auf Kurs für Note ${grade}`;
  }
  if (current) line += ` · Mit deinem Stand bist du gerade bei Note ${current}`;
  return {
    prepPhase: true,
    daysToExam: days,
    examTomorrow,
    examWeekday,
    examDate,
    line,
    currentGrade: rec?.currentGrade || null,
    currentGradeLabel: current || null,
    onTrack: rec?.done === true
  };
}

function isWeekdayIso(dateStr) {
  const iso = normalizeIsoDate(dateStr);
  if (!iso) return false;
  const day = berlinWeekdayJs(iso);
  return day >= 1 && day <= 5;
}

function listUpcomingSchoolDays(fromIso, count = 6) {
  const start = normalizeIsoDate(fromIso) || todayIsoDate();
  const out = [];
  let cursor = start;
  for (let i = 0; i < 60 && out.length < count; i++) {
    if (isSchoolDay(cursor)) out.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return out;
}

function mapHomeworkRow(row) {
  const partnerIds = Array.isArray(row.partner_ids)
    ? row.partner_ids.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
    : [];
  const partners = Array.isArray(row._partners) ? row._partners : [];
  return {
    id: row.id,
    subject: row.subject,
    title: row.title,
    classDoneNote: row.class_done_note || null,
    assignedDate: normalizeIsoDate(row.assigned_date),
    dueDate: normalizeIsoDate(row.due_date),
    done: !!row.done,
    doneNote: row.done_note || null,
    doneAt: row.done_at || null,
    remind: row.remind !== false,
    partnerIds,
    partners,
    createdAt: row.created_at,
    createdBy: row.created_by === "teacher" ? "teacher" : "student",
    fromTeacher: row.created_by === "teacher"
  };
}

const HOMEWORK_MAX_PARTNERS = 3;

async function fetchHomeworkClassmates(classId, studentId) {
  if (!classId) return [];
  const r = await pool.query(
    `
    SELECT id, name
    FROM users
    WHERE class_id = $1
      AND role = 'student'
      AND id <> $2
    ORDER BY name ASC
  `,
    [classId, studentId]
  );
  return r.rows.map((u) => ({
    id: Number(u.id),
    name: u.name,
    displayName: displayNameFromUser(u.name)
  }));
}

async function validateHomeworkPartnerIds(classId, studentId, rawIds) {
  if (!Array.isArray(rawIds) || !rawIds.length) return [];
  if (!classId) return [];
  const wanted = [
    ...new Set(
      rawIds
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0 && id !== Number(studentId))
    )
  ].slice(0, HOMEWORK_MAX_PARTNERS);
  if (!wanted.length) return [];
  const r = await pool.query(
    `
    SELECT id
    FROM users
    WHERE class_id = $1
      AND role = 'student'
      AND id = ANY($2::int[])
  `,
    [classId, wanted]
  );
  const allowed = new Set(r.rows.map((row) => Number(row.id)));
  return wanted.filter((id) => allowed.has(id));
}

async function attachHomeworkPartners(items) {
  const idSet = new Set();
  for (const item of items || []) {
    for (const id of item.partnerIds || []) idSet.add(Number(id));
  }
  if (!idSet.size) {
    return (items || []).map((item) => ({ ...item, partners: [] }));
  }
  const r = await pool.query(
    `
    SELECT id, name
    FROM users
    WHERE id = ANY($1::int[])
  `,
    [[...idSet]]
  );
  const byId = new Map(
    r.rows.map((u) => [Number(u.id), { id: Number(u.id), displayName: displayNameFromUser(u.name) }])
  );
  return (items || []).map((item) => ({
    ...item,
    partners: (item.partnerIds || []).map((id) => byId.get(Number(id))).filter(Boolean)
  }));
}

async function purgeExpiredHomework(studentId, asOfDate = todayIsoDate()) {
  await pool.query(
    `DELETE FROM student_homework WHERE user_id = $1 AND due_date < $2`,
    [studentId, asOfDate]
  );
}

const HOMEWORK_SELECT_COLS =
  "id, subject, title, class_done_note, assigned_date, due_date, done, done_note, done_at, remind, partner_ids, created_at, created_by";

async function fetchHomeworkForDate(studentId, date, asOfDate = todayIsoDate()) {
  if (date === asOfDate) {
    await purgeExpiredHomework(studentId, asOfDate);
  }

  const r = await pool.query(
    `
    SELECT ${HOMEWORK_SELECT_COLS}
    FROM student_homework
    WHERE user_id = $1
      AND due_date >= $2
    ORDER BY due_date ASC, done ASC, subject ASC, created_at ASC
  `,
    [studentId, asOfDate]
  );
  const mapped = r.rows.map(mapHomeworkRow);
  const items = await attachHomeworkPartners(mapped);
  return {
    items,
    due: items.filter((h) => h.dueDate === date),
    assigned: items.filter((h) => h.assignedDate === date)
  };
}

function mondayOfWeek(dateStr) {
  const jsDay = berlinWeekdayJs(dateStr);
  const diff = jsDay === 0 ? -6 : 1 - jsDay;
  return addBerlinDays(dateStr, diff);
}

function fridayOfWeek(weekStart) {
  return addDaysIso(weekStart, 4);
}

function isoWeekNumber(dateStr) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  return (
    1 +
    Math.round(
      ((d - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7
    )
  );
}

async function getSocialFormUnlock(studentId, schoolId) {
  const userRes = await pool.query(
    "SELECT xp, level_id FROM users WHERE id=$1",
    [studentId]
  );
  if (!userRes.rows.length) {
    return { gruppe: false, frei: false, levelRank: 0, levelName: null };
  }

  const { xp } = userRes.rows[0];
  const levelsRes = await pool.query(
    "SELECT id, name, min_xp FROM levels WHERE school_id=$1 ORDER BY min_xp ASC",
    [schoolId]
  );

  let levelRank = 0;
  let levelName = null;
  for (let i = 0; i < levelsRes.rows.length; i++) {
    if (xp >= levelsRes.rows[i].min_xp) {
      levelRank = i;
      levelName = levelsRes.rows[i].name;
    }
  }

  const nameLower = (levelName || "").toLowerCase();
  // Feste Leiter: Rookie(0) Scout(1) Fixer(2) Operator(3) Street Legend(4) Logic Legend(5)
  const gruppe =
    levelRank >= 3 ||
    nameLower.includes("operator") ||
    nameLower.includes("street legend") ||
    nameLower.includes("logic legend") ||
    nameLower.includes("silber") ||
    nameLower.includes("gold");
  const frei =
    levelRank >= 4 ||
    nameLower.includes("street legend") ||
    nameLower.includes("logic legend") ||
    nameLower.includes("gold");

  return { gruppe, frei, levelRank, levelName };
}

async function awardLogbuchXP(studentId, amount, source, schoolId) {
  await pool.query("UPDATE users SET xp=xp+$1 WHERE id=$2", [amount, studentId]);
  await logXP(studentId, amount, null, source, null, schoolId);
  await updateStudentLevel(studentId);
}

function publicImageUrl(url) {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = String(process.env.R2_PUBLIC_URL || "").replace(/\/$/, "");
  if (base) return `${base}/${trimmed.replace(/^\/+/, "")}`;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function normalizeHttpUrl(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch (_err) {
    return null;
  }
}

async function getSchoolRegelregal(schoolId) {
  if (!schoolId) return { url: "", label: "Regelregal" };
  const r = await pool.query(
    "SELECT regelregal_url, regelregal_label FROM schools WHERE id = $1 LIMIT 1",
    [schoolId]
  );
  const row = r.rows[0] || {};
  const url = normalizeHttpUrl(row.regelregal_url) || "";
  const label = String(row.regelregal_label || "").trim() || "Regelregal";
  return { url, label };
}

// -------------------------------------------------------
// Grundpfade
// -------------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);
app.use(captureTrainingResultBody);
app.use(captureEinstiegBody);
app.use(bodyParser.json({ limit: "2mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "2mb" }));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 8000,
  ssl:
    process.env.DATABASE_URL &&
    !process.env.DATABASE_URL.includes("localhost")
      ? { rejectUnauthorized: false }
      : undefined
});

pool.on("error", (err) => {
  console.error("❌ Unerwarteter PostgreSQL-Pool-Fehler:", err.message || err);
});

async function ensureSessionTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_sessions (
      sid VARCHAR NOT NULL PRIMARY KEY,
      sess JSON NOT NULL,
      expire TIMESTAMP(6) NOT NULL
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS IDX_user_sessions_expire
    ON user_sessions (expire)
  `);
}

async function verifyDatabaseReady() {
  const ping = await pool.query("SELECT 1 AS ok, NOW() AS db_now");
  await ensureSessionTable();
  const probeSid = `__boot_${Date.now()}`;
  await pool.query(
    `
    INSERT INTO user_sessions (sid, sess, expire)
    VALUES ($1, $2::json, NOW() + INTERVAL '1 minute')
    ON CONFLICT (sid) DO UPDATE
      SET sess = EXCLUDED.sess, expire = EXCLUDED.expire
  `,
    [probeSid, JSON.stringify({ boot: true })]
  );
  await pool.query(`DELETE FROM user_sessions WHERE sid = $1`, [probeSid]);
  return {
    ok: true,
    dbNow: ping.rows[0]?.db_now || null
  };
}

const isProduction =
  process.env.NODE_ENV === "production" || !!process.env.RAILWAY_ENVIRONMENT;

/** Session-Secret: stark empfohlen, aber kein Absturz wenn fehlt (Railway bleibt erreichbar). */
function resolveSessionSecret() {
  const secret = String(process.env.SESSION_SECRET || "").trim();
  if (secret.length >= 16) return secret;
  if (isProduction) {
    console.error(
      "❌ SESSION_SECRET fehlt oder ist zu kurz (min. 16 Zeichen). " +
        "Bitte in Railway Variables setzen. Starte vorübergehend mit unsicherem Fallback."
    );
  } else {
    console.warn(
      "⚠️ SESSION_SECRET fehlt – nutze unsicheren Dev-Fallback."
    );
  }
  return "super-temp-secret";
}

const SESSION_SECRET_VALUE = resolveSessionSecret();

const PgSession = connectPgSimple(session);
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 14;

// Session-Tabelle vor dem Session-Middleware anlegen (Region-Umzüge / frische DBs)
try {
  await ensureSessionTable();
  console.log("✔️ user_sessions bereit");
} catch (err) {
  console.error("❌ user_sessions konnte nicht angelegt werden:", err.message || err);
}

// Rollen-Sessions: ein gemeinsamer PG-Store, aber pro Rolle ein eigenes Cookie
// (sol.sid.admin / .teacher / .student / .superadmin). So bleiben Admin und
// Lehrkraft im selben Browser parallel angemeldet. Pro Anfrage läuft genau EINE
// dieser Session-Middlewares (siehe scopedSession unten).
const sessionStore = new PgSession({
  pool,
  tableName: "user_sessions",
  createTableIfMissing: true,
  // TTL an Cookie angleichen, sonst fliegt man nach Store-Expiry raus
  ttl: Math.floor(SESSION_MAX_AGE_MS / 1000)
});

const sessionMiddlewareByRole = Object.fromEntries(
  SESSION_ROLES.map((role) => [
    role,
    session({
      name: sessionCookieNameFor(role),
      store: sessionStore,
      secret: SESSION_SECRET_VALUE,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: isProduction,
        sameSite: "lax",
        httpOnly: true,
        maxAge: SESSION_MAX_AGE_MS
      },
      rolling: false
    })
  ])
);

// Pfade ohne Session-Objekt: Login legt die Session der Ziel-Rolle selbst an,
// Logout zerstört gezielt das Cookie einer Rolle.
const SESSIONLESS_PATHS = new Set([
  "/",
  "/login",
  "/login.html",
  "/api/login",
  "/api/demo/login",
  "/api/logout",
  "/logout",
  "/health",
  "/health/db",
  "/impressum",
  "/impressum.html",
  "/datenschutz",
  "/datenschutz.html",
  "/api/training/results",
  "/api/training/status"
]);

const STATIC_PREFIXES = ["/js/", "/icons/", "/css/", "/characters/", "/assets/"];
const STATIC_FILES = new Set([
  "/manifest.json",
  "/sw.js",
  "/offline.html",
  "/pwa-init.js",
  "/favicon.ico",
  "/impressum.html",
  "/datenschutz.html"
]);

function isStaticAssetPath(p) {
  return STATIC_FILES.has(p) || STATIC_PREFIXES.some((prefix) => p.startsWith(prefix));
}

function sessionSecret() {
  return SESSION_SECRET_VALUE;
}

/** Welche Rollen-Session diese Anfrage nutzt (siehe lib/session-scope.js). */
function requestSessionScope(req) {
  return pickRequestScope({
    path: String(req.path || ""),
    headers: req.headers,
    cookieHeader: req.headers?.cookie || "",
    secret: sessionSecret()
  });
}

app.use((req, res, next) => {
  const p = String(req.path || "");
  if (SESSIONLESS_PATHS.has(p) || isStaticAssetPath(p)) return next();

  const scope = requestSessionScope(req) || "student";
  req.solScope = scope;

  // Kurz nach Logout dieser Rolle: keine Daten mehr unter dieser Rolle liefern
  // (parallele SPA-Requests dürfen die zerstörte Session nicht zurückspeichern).
  // Andere Rollen (z. B. Admin nach Lehrer-Logout) sind davon nicht betroffen.
  if (hasScopedLogoutMarker(req.headers?.cookie || "", scope)) {
    if (LOGOUT_MARKER_ALLOW.has(p)) return next();
    if (p.startsWith("/api/") || req.method !== "GET") {
      return res.status(401).json({ authenticated: false, loggedOut: true });
    }
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    return res.redirect(303, `/login?loggedout=1&t=${Date.now()}`);
  }

  return sessionMiddlewareByRole[scope](req, res, next);
});

function sameSessionValue(a, b) {
  if (a == null && b == null) return true;
  return String(a) === String(b);
}

async function isClassAccessLocked(classId) {
  const id = Number(classId);
  if (!Number.isInteger(id) || id <= 0) return false;
  const r = await pool.query(
    `SELECT COALESCE(access_locked, FALSE) AS access_locked FROM classes WHERE id = $1 LIMIT 1`,
    [id]
  );
  return r.rows[0]?.access_locked === true;
}

async function refreshSessionUserFromDb(req) {
  const user = req.session?.user;
  if (!user?.id) return { user: null, changed: false };

  const r = await pool.query(
    `
    SELECT
      u.id,
      u.role,
      u.class_id,
      u.school_id,
      COALESCE(u.is_active, TRUE) AS is_active,
      COALESCE(c.access_locked, FALSE) AS class_access_locked
    FROM users u
    LEFT JOIN classes c ON c.id = u.class_id
    WHERE u.id = $1
    LIMIT 1
  `,
    [user.id]
  );
  if (!r.rows.length) return { user: null, changed: false };

  const row = r.rows[0];
  if (row.is_active === false) {
    req.session.user = null;
    return { user: null, changed: true, inactive: true };
  }
  if (row.role === "student" && row.class_access_locked === true) {
    req.session.user = null;
    return { user: null, changed: true, inactive: true, classLocked: true };
  }

  const next = {
    id: row.id,
    role: row.role,
    class_id: row.class_id,
    school_id: row.school_id
  };
  if (
    sameSessionValue(user.id, next.id) &&
    sameSessionValue(user.role, next.role) &&
    sameSessionValue(user.class_id, next.class_id) &&
    sameSessionValue(user.school_id, next.school_id)
  ) {
    return { user, changed: false };
  }
  req.session.user = next;
  return { user: next, changed: true };
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

// Session nicht bei jedem Request anfassen: rolling/touch schreibt die
// PG-Zeile und das Cookie und wirft parallele Tabs raus.
app.use((req, res, next) => {
  if (req.session?.user?.id && String(req.path || "").startsWith("/api/")) {
    res.setHeader("Cache-Control", "private, no-cache");
  }
  next();
});

// Tab-Identität (X-Sol-User aus auth-fetch.js): Tabs derselben Rolle teilen ein
// Cookie (sol.sid.<rolle>). Hat sich in einem anderen Tab ein anderes Konto
// DERSELBEN Rolle angemeldet, darf ein alter Tab keine Daten unter der fremden
// Identität lesen oder schreiben. Admin- und Lehrer-Tabs sind davon nicht betroffen
// (getrennte Cookies).
const IDENTITY_EXEMPT_API = new Set([
  "/api/login",
  "/api/logout",
  "/api/auth/session",
  "/api/demo/login",
  "/api/demo/status"
]);
app.use((req, res, next) => {
  const p = String(req.path || "");
  if (!p.startsWith("/api/") || IDENTITY_EXEMPT_API.has(p)) return next();
  const expected = req.get("X-Sol-User");
  const actual = req.session?.user?.id;
  if (!expected || actual == null) return next();
  if (String(expected) === String(actual)) return next();
  res.setHeader("X-Sol-Identity-Mismatch", "1");
  res.setHeader("Cache-Control", "no-store");
  return res.status(409).json({
    success: false,
    error: "IdentityMismatch",
    message: "In diesem Browser ist inzwischen ein anderes Konto angemeldet. Bitte neu einloggen."
  });
});

function cookieOpts(extra = {}) {
  return { path: "/", httpOnly: true, sameSite: "lax", secure: isProduction, ...extra };
}

function clearCookieEverywhere(res, name) {
  for (const opts of cookieClearVariants()) {
    res.clearCookie(name, opts);
  }
}

/** Altlast: das frühere gemeinsame connect.sid (vor Rollen-Cookies). */
function clearLegacySessionCookie(res) {
  for (const opts of sessionCookieClearVariants()) {
    res.clearCookie(SESSION_COOKIE_NAME, opts);
  }
}

function setLogoutMarker(res, role) {
  res.cookie(logoutMarkerNameFor(role), "1", cookieOpts({ maxAge: 2 * 60 * 1000 }));
}

function clearLogoutMarker(res, role) {
  clearCookieEverywhere(res, logoutMarkerNameFor(role));
}

function setLastRoleCookie(res, role) {
  res.cookie(LAST_ROLE_COOKIE, role, cookieOpts({ maxAge: SESSION_MAX_AGE_MS }));
}

function storeGetSession(sid) {
  return new Promise((resolve) => {
    sessionStore.get(sid, (err, sess) => resolve(err ? null : sess || null));
  });
}

/**
 * Eingeloggten Nutzer einer beliebigen Rollen-Session lesen, ohne req.session
 * zu belegen (für /login und Rollen-Redirects). Bevorzugt die zuletzt genutzte Rolle.
 */
async function peekSessionUser(req, { prefer = [] } = {}) {
  const cookieHeader = req.headers?.cookie || "";
  const secret = sessionSecret();
  const roles = orderRolesByPreference(rolesWithSessionCookie(cookieHeader, secret), {
    prefer,
    lastRole: lastRoleFromCookies(cookieHeader)
  });
  for (const role of roles) {
    for (const sid of parseScopedSessionIds(cookieHeader, role, secret)) {
      const sess = await storeGetSession(sid);
      const user = sess?.user;
      if (user?.id && user.role) return user;
    }
  }
  return null;
}

function destroySessionIds(ids, done) {
  if (!ids.length) return done(true);
  let pending = ids.length;
  let failed = false;
  for (const id of ids) {
    sessionStore.destroy(id, (err) => {
      if (err) {
        console.error("❌ session.destroy:", err);
        failed = true;
      }
      pending -= 1;
      if (pending === 0) done(!failed);
    });
  }
}

/**
 * Nur die Session EINER Rolle beenden (Cookie + Store-Zeile). Die Cookies der
 * anderen Rollen bleiben unangetastet – Admin bleibt angemeldet, wenn sich die
 * Lehrkraft abmeldet. Altlast connect.sid wird mit aufgeräumt.
 * Kein Clear-Site-Data: das lässt Chrome die aktuelle Shell neu laden.
 */
function destroyRoleSession(req, res, role, done) {
  const cookieHeader = req.headers?.cookie || "";
  const secret = sessionSecret();
  const ids = role ? parseScopedSessionIds(cookieHeader, role, secret) : [];
  for (const legacyId of parseAllSessionIds(cookieHeader, secret)) {
    if (!ids.includes(legacyId)) ids.push(legacyId);
  }

  destroySessionIds(ids, (ok) => {
    if (role) {
      clearCookieEverywhere(res, sessionCookieNameFor(role));
      setLogoutMarker(res, role);
      if (lastRoleFromCookies(cookieHeader) === role) {
        clearCookieEverywhere(res, LAST_ROLE_COOKIE);
      }
    }
    clearLegacySessionCookie(res);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    done(ok, role);
  });
}

/** Welche Rolle meldet sich ab? ?role= / Body / X-Sol-Scope, sonst Referer/Cookies. */
function logoutRoleFor(req) {
  const asked = String(req.query?.role || req.body?.role || "").trim().toLowerCase();
  if (isSessionRole(asked)) return asked;
  return requestSessionScope(req);
}

function sendLoginPage(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (String(req.headers?.cookie || "").includes(`${SESSION_COOKIE_NAME}=`)) {
    clearLegacySessionCookie(res);
  }
  return res.sendFile(path.join(__dirname, "public", "login.html"));
}

// Login-Seite mit Hinweis statt Auto-Weiterleitung: explizites Logout, Konto-/Tabwechsel,
// oder bewusst „weiteres Konto anmelden“ (add=1). Keine Session wird dabei angefasst.
const LOGIN_STAY_PARAMS = ["loggedout", "logout", "switched", "relogin", "add"];

async function sendToAppOrLogin(req, res) {
  const stay = LOGIN_STAY_PARAMS.some((key) => String(req.query?.[key] || "") === "1");
  if (stay) return sendLoginPage(req, res);

  try {
    const user = await peekSessionUser(req);
    if (user) return res.redirect(302, defaultPostLoginPath(user));
  } catch (err) {
    console.error("❌ sendToAppOrLogin:", err);
  }
  return sendLoginPage(req, res);
}

// Pfade, die trotz Logout-Marker der Rolle durchgelassen werden (ohne Session).
const LOGOUT_MARKER_ALLOW = new Set(["/api/auth/session", "/api/demo/status"]);

app.get("/", sendToAppOrLogin);
app.get("/login", sendToAppOrLogin);
app.get("/login.html", sendToAppOrLogin);

app.use(async (req, _res, next) => {
  try {
    const user = req.session?.user;
    if (user?.id && (user.school_id == null || !user.role)) {
      const refreshed = await refreshSessionUserFromDb(req);
      if (refreshed.changed) await saveSession(req);
    }
  } catch (err) {
    console.error("❌ refreshSessionUser middleware:", err);
  }
  next();
});

// Direkte SPA-Shell-HTML nicht ohne Rollen-Gate ausliefern (sonst History/SW-Restore)
app.get(
  ["/student.html", "/teacher.html", "/admin.html", "/superadmin.html"],
  (req, res) => {
    const user = req.session?.user;
    if (user?.role) {
      return res.redirect(302, defaultPostLoginPath(user));
    }
    return res.redirect(302, "/login");
  }
);

// Static-Files
app.use(
  express.static(path.join(__dirname, "public"), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith("sw.js")) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      }
      if (
        filePath.endsWith("student.html") ||
        filePath.endsWith("teacher.html") ||
        filePath.endsWith("admin.html") ||
        filePath.endsWith("superadmin.html") ||
        filePath.endsWith("login.html")
      ) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        res.setHeader("Pragma", "no-cache");
      }
    }
  })
);

// Login-Root liegt vor express.static (sendToAppOrLogin)

// -------------------------------------------------------
// DB + R2 Storage
// -------------------------------------------------------
const r2 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
  }
});

const upload = multer({ storage: multer.memoryStorage() });

// -------------------------------------------------------
// Helper – fehlende Spalten anlegen
// -------------------------------------------------------
async function ensureColumn(table, col, type) {
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name='${table}' AND column_name='${col}'
      ) THEN
        ALTER TABLE ${table} ADD COLUMN ${col} ${type};
      END IF;
    END$$;
  `);
}

// generateTempPassword → lib/passwords.js

// -------------------------------------------------------
// LEVEL-Funktionen
// -------------------------------------------------------
async function updateStudentLevel(studentId) {
  const r = await pool.query(
    "SELECT xp,school_id FROM users WHERE id=$1",
    [studentId]
  );
  if (!r.rows.length) return;

  const { xp, school_id } = r.rows[0];

  const levels = await pool.query(
    "SELECT id,min_xp FROM levels WHERE school_id=$1 ORDER BY min_xp ASC",
    [school_id]
  );

  let newLevel = null;
  for (const lvl of levels.rows) {
    if (xp >= lvl.min_xp) newLevel = lvl.id;
  }

  await pool.query(
    "UPDATE users SET level_id=$1 WHERE id=$2",
    [newLevel, studentId]
  );
}

async function recalcAllStudentLevels() {
  const users = (
    await pool.query(
      "SELECT id,xp,school_id FROM users WHERE role='student'"
    )
  ).rows;

  for (const u of users) {
    const lvls = (
      await pool.query(
        "SELECT id,min_xp FROM levels WHERE school_id=$1 ORDER BY min_xp ASC",
        [u.school_id]
      )
    ).rows;

    let levelId = null;
    for (const l of lvls) {
      if (u.xp >= l.min_xp) levelId = l.id;
    }

    await pool.query(
      "UPDATE users SET level_id=$1 WHERE id=$2",
      [levelId, u.id]
    );
  }
}

// -------------------------------------------------------
// Helper – XP Summe pro Klasse
// -------------------------------------------------------
/**
 * Klassen-XP = Summe verdienter XP (positive Buchungen).
 * Ausgaben persönlicher XP senken den Klassenfortschritt nicht.
 * Fallback auf users.xp, falls noch keine Transaktionen existieren.
 */
async function getClassTotalXP(classId, schoolId) {
  const r = await pool.query(
    `
    SELECT COALESCE(SUM(earned), 0) AS total
    FROM (
      SELECT
        u.id,
        COALESCE(
          (
            SELECT SUM(t.amount)
            FROM xp_transactions t
            WHERE t.student_id = u.id
              AND t.amount > 0
          ),
          u.xp
        ) AS earned
      FROM users u
      WHERE u.role = 'student'
        AND u.class_id = $1
        AND u.school_id = $2
    ) s
  `,
    [classId, schoolId]
  );

  return Number(r.rows[0]?.total || 0);
}

// -------------------------------------------------------
// Default-Daten pro Schule (festes Streets-of-Logic-Design)
// -------------------------------------------------------
const SYSTEM_LEVELS = [
  { name: "Rookie", minXp: 0 },
  { name: "Scout", minXp: 100 },
  { name: "Fixer", minXp: 200 },
  { name: "Operator", minXp: 300 },
  { name: "Street Legend", minXp: 500 },
  { name: "Logic Legend", minXp: 1000 }
];

const SYSTEM_LEVEL_XP = SYSTEM_LEVELS.map((l) => l.minXp);

async function ensureSystemCatalog(schoolId) {
  const sid = Number(schoolId);
  if (!Number.isFinite(sid)) return;

  for (const lvl of SYSTEM_LEVELS) {
    await pool.query(
      `
      INSERT INTO levels (name, min_xp, school_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (school_id, min_xp)
      DO UPDATE SET name = EXCLUDED.name
    `,
      [lvl.name, lvl.minXp, sid]
    );
  }

  await pool.query(
    `
    DELETE FROM levels
    WHERE school_id = $1
      AND NOT (min_xp = ANY($2::int[]))
  `,
    [sid, SYSTEM_LEVEL_XP]
  );

}

async function seedSchoolDefaults(schoolId) {
  const sid = Number(schoolId);
  await ensureSystemCatalog(sid);

  // MISSIONEN
  const missionCount = (
    await pool.query(
      "SELECT COUNT(*) FROM missions WHERE school_id=$1",
      [sid]
    )
  ).rows[0];

  if (Number(missionCount.count) === 0) {
    await pool.query(`
      INSERT INTO missions (name,xp,image_url,require_upload,school_id)
      VALUES
        ('Warm-Up: Konzentrations-Drive', 10, NULL, FALSE, ${sid}),
        ('Math Hustle: Gleichungsjagd', 20, NULL, TRUE, ${sid}),
        ('Logic Run: Rätsel-Checkpoint', 30, NULL, TRUE, ${sid})
    `);
  }

  // BONUSKARTEN
  const bonusCount = (
    await pool.query(
      "SELECT COUNT(*) FROM bonuscards WHERE school_id=$1",
      [sid]
    )
  ).rows[0];

  if (Number(bonusCount.count) === 0) {
    await pool.query(`
      INSERT INTO bonuscards (name,xp,image_url,school_id)
      VALUES
        ('5-Minuten Chill-Break', 30, NULL, ${sid}),
        ('Hausaufgaben-Joker (1x)', 60, NULL, ${sid}),
        ('Boss-Seat: Wunschplatz', 90, NULL, ${sid})
    `);
  }
}

// -------------------------------------------------------
// MIGRATION – Tabellen anlegen + Fixes
// -------------------------------------------------------
async function migrate() {
  console.log("🔧 Migration läuft…");
  await ensureSessionTable();

  // SCHULEN
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schools (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("schools", "regelregal_url", "TEXT");
  await ensureColumn("schools", "regelregal_label", "TEXT");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS school_material_tiles (
      id SERIAL PRIMARY KEY,
      school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      note TEXT,
      url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_school_material_tiles_school
    ON school_material_tiles (school_id, sort_order ASC, id ASC)
  `);

  // USERS
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      class_id INTEGER,
      xp INTEGER NOT NULL DEFAULT 0,
      character_id INTEGER,
      level_id INTEGER,
      traits JSONB,
      items JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("users", "first_login", "BOOLEAN NOT NULL DEFAULT FALSE");
  await ensureColumn("users", "has_seen_start_briefing", "BOOLEAN NOT NULL DEFAULT FALSE");
  await ensureColumn("users", "school_id", "INTEGER");
  await ensureColumn("users", "is_active", "BOOLEAN NOT NULL DEFAULT TRUE");
  await ensureColumn("users", "is_test_account", "BOOLEAN NOT NULL DEFAULT FALSE");
  await migrateTestClockTable(pool);
  await pool.query(`
    UPDATE users
    SET is_test_account = TRUE
    WHERE role = 'student'
      AND COALESCE(is_test_account, FALSE) = FALSE
      AND (
        lower(trim(name)) IN ('zeit1', 'zeit2', 'zeit3')
        OR lower(trim(name)) LIKE 'test%'
        OR trim(name) ~* '^t[0-9]+$'
        OR trim(name) ~* '^s[0-9]+$'
      )
  `);
  // Klartext nur für offene Einmalpasswörter (first_login); Auth läuft über gehashtes password
  await ensureColumn("users", "temp_password", "TEXT");

  // Freiheitsrang (manuell durch Lehrkraft, unabhängig von XP)
  await ensureColumn(
    "users",
    "freedom_rank",
    `TEXT NOT NULL DEFAULT '${FREEDOM_RANK_DEFAULT}'`
  );
  await ensureColumn("users", "freedom_rank_updated_at", "TIMESTAMP");
  await ensureColumn("users", "freedom_rank_updated_by", "INTEGER");

  await pool.query(`
    UPDATE users
    SET freedom_rank = '${FREEDOM_RANK_DEFAULT}'
    WHERE role = 'student'
      AND (
        freedom_rank IS NULL
        OR freedom_rank = ''
        OR freedom_rank NOT IN (${FREEDOM_RANK_IDS.map((id) => `'${id}'`).join(",")})
      )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS freedom_rank_history (
      id SERIAL PRIMARY KEY,
      school_id INTEGER,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      previous_rank TEXT,
      new_rank TEXT NOT NULL,
      changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_freedom_rank_history_student
    ON freedom_rank_history (student_id, created_at DESC)
  `);

    // -------------------------------------------------------
  // UNIQUE-CONSTRAINTS (wichtig für ON CONFLICT)
  // -------------------------------------------------------
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='users'
          AND constraint_type='UNIQUE'
          AND constraint_name='users_name_school_unique'
      ) THEN
        ALTER TABLE users
        ADD CONSTRAINT users_name_school_unique UNIQUE (name, school_id);
      END IF;
    END$$;
  `);

    await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='classes'
          AND constraint_type='UNIQUE'
          AND constraint_name='classes_name_school_unique'
      ) THEN
        ALTER TABLE classes
        ADD CONSTRAINT classes_name_school_unique UNIQUE (name, school_id);
      END IF;
    END$$;
  `);

  // KLASSEN
  await pool.query(`
    CREATE TABLE IF NOT EXISTS classes (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL
    )
  `);
  await ensureColumn("classes", "school_id", "INTEGER");
  await ensureColumn(
    "classes",
    "active_levels",
    `JSONB DEFAULT '["rookie","operator","street_legend"]'::jsonb`
  );
  await ensureColumn("classes", "access_locked", "BOOLEAN NOT NULL DEFAULT FALSE");
  await ensureColumn("classes", "feature_modules", "JSONB NOT NULL DEFAULT '{}'::jsonb");

  await ensureColumn("school_material_tiles", "class_id", "INTEGER");
  await pool.query(`
    INSERT INTO school_material_tiles (school_id, class_id, title, note, url, sort_order)
    SELECT t.school_id, c.id, t.title, t.note, t.url, t.sort_order
    FROM school_material_tiles t
    JOIN classes c ON c.school_id = t.school_id
    WHERE t.class_id IS NULL
  `);
  await pool.query(`DELETE FROM school_material_tiles WHERE class_id IS NULL`);
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'school_material_tiles'
          AND constraint_name = 'school_material_tiles_class_id_fkey'
      ) THEN
        ALTER TABLE school_material_tiles
          ADD CONSTRAINT school_material_tiles_class_id_fkey
          FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE;
      END IF;
    END$$;
  `);
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'school_material_tiles'
          AND column_name = 'class_id'
          AND is_nullable = 'YES'
      ) THEN
        ALTER TABLE school_material_tiles ALTER COLUMN class_id SET NOT NULL;
      END IF;
    END$$;
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_school_material_tiles_class
    ON school_material_tiles (class_id, sort_order ASC, id ASC)
  `);

  // MISSIONEN
  await pool.query(`
    CREATE TABLE IF NOT EXISTS missions (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      xp INTEGER NOT NULL,
      image_url TEXT,
      require_upload BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("missions", "school_id", "INTEGER");

  // UPLOADS
  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_uploads (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id INTEGER REFERENCES missions(id),
      image_url TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("student_uploads", "school_id", "INTEGER");

  // BONUSKARTEN
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bonuscards (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      xp INTEGER NOT NULL,
      image_url TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("bonuscards", "school_id", "INTEGER");

  // KLASSENBELOHNUNGEN (Liste)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_rewards (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      xp_required INTEGER NOT NULL,
      image_url TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("class_rewards", "school_id", "INTEGER");

  // CHARAKTERE
  await pool.query(`
    CREATE TABLE IF NOT EXISTS characters (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      image_url TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("characters", "school_id", "INTEGER");

  // XP-LOG
  await pool.query(`
    CREATE TABLE IF NOT EXISTS xp_transactions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      mission_id INTEGER REFERENCES missions(id),
      source TEXT,
      awarded_by INTEGER,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("xp_transactions", "school_id", "INTEGER");

  // LEVELS
  await pool.query(`
    CREATE TABLE IF NOT EXISTS levels (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      min_xp INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("levels", "school_id", "INTEGER");

  // ------------------------------------------
  // KLASSE-BELOHNUNGS-RUNDEN (Voting-System)
  // ------------------------------------------
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_reward_rounds (
      id SERIAL PRIMARY KEY,
      class_id INTEGER,
      school_id INTEGER,
      title TEXT,
      target_xp INTEGER,
      is_active BOOLEAN DEFAULT TRUE,
      fixed_option_id INTEGER,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("class_reward_rounds", "school_id", "INTEGER");
  await ensureColumn("class_reward_rounds", "is_active", "BOOLEAN DEFAULT TRUE");
  await ensureColumn("class_reward_rounds", "title", "TEXT");

  // ------------------------------------------
  // KLASSE-BELOHNUNGS-OPTIONEN (Voting)
  //  -> jetzt mit reward_id, damit eine Klassenbelohnung
  //     direkt an eine Voting-Option gebunden werden kann
  // ------------------------------------------
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_reward_options (
      id SERIAL PRIMARY KEY,
      round_id INTEGER,
      reward_id INTEGER,
      name TEXT,
      image_url TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("class_reward_options", "round_id", "INTEGER");
  await ensureColumn("class_reward_options", "reward_id", "INTEGER");
  await ensureColumn("class_reward_options", "name", "TEXT");
  await ensureColumn("class_reward_options", "image_url", "TEXT");

  // WICHTIG: reward_id darf NULL sein (sonst crash bei freien Optionen)
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name='class_reward_options'
          AND column_name='reward_id'
      ) THEN
        BEGIN
          ALTER TABLE class_reward_options
          ALTER COLUMN reward_id DROP NOT NULL;
        EXCEPTION WHEN others THEN
          -- falls kein NOT NULL gesetzt ist, einfach ignorieren
          NULL;
        END;
      END IF;
    END$$;
  `);

  // ------------------------------------------
  // STIMMEN FÜR VOTING
  // ------------------------------------------
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_reward_votes (
      id SERIAL PRIMARY KEY,
      round_id INTEGER,
      student_id INTEGER,
      option_id INTEGER,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("class_reward_votes", "round_id", "INTEGER");
  await ensureColumn("class_reward_votes", "student_id", "INTEGER");
  await ensureColumn("class_reward_votes", "option_id", "INTEGER");
  await ensureColumn("class_reward_votes", "reward_id", "INTEGER");

  await pool.query(`
    ALTER TABLE class_reward_votes
    ALTER COLUMN reward_id DROP NOT NULL
  `).catch(() => {});


  // UNIQUE: eine Stimme pro Schüler pro Runde
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='class_reward_votes'
          AND constraint_name='class_reward_votes_unique_vote'
      ) THEN
        ALTER TABLE class_reward_votes
        ADD CONSTRAINT class_reward_votes_unique_vote UNIQUE(round_id,student_id);
      END IF;
    END$$;
  `);

  // ------------------------------------------
  // KLASSE-CHALLENGES
  // ------------------------------------------
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_challenges (
      id SERIAL PRIMARY KEY,
      class_id INTEGER,
      reward_id INTEGER,
      target_xp INTEGER,
      is_active BOOLEAN DEFAULT TRUE,
      school_id INTEGER,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("class_challenges", "school_id", "INTEGER");

  // -------------------------------------------------------
  // SRL-LOGBUCH – UUID-Unterstützung
  // -------------------------------------------------------
  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
  } catch (extErr) {
    console.warn("⚠️ pgcrypto Extension:", extErr.message);
  }

  // LogEntry – Tagesziel / Planung (Forethought)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS log_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      school_id INTEGER,
      date DATE NOT NULL,
      timeslot TEXT,
      subject TEXT NOT NULL,
      goal TEXT NOT NULL,
      work_goals JSONB NOT NULL DEFAULT '[]',
      social_form TEXT,
      strategy TEXT,
      confidence_before INTEGER,
      freitext TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("log_entries", "school_id", "INTEGER");
  await ensureColumn("log_entries", "checkpoint_id", "UUID");
  await ensureColumn("log_entries", "checkpoint_title", "TEXT");
  await ensureColumn("log_entries", "what_goal_id", "UUID");
  await ensureColumn("log_entries", "what_goal_text", "TEXT");
  await ensureColumn("log_entries", "how_goal_text", "TEXT");
  await ensureColumn("log_entries", "details_text", "TEXT");
  await ensureColumn("log_entries", "selected_level", "TEXT");
  await ensureColumn("log_entries", "level_goal_text", "TEXT");
  await ensureColumn("log_entries", "plan_b_strategy_text", "TEXT");
  // Gruppenarbeit: Unterthema (what_goal_*) + Was-Ziel zur Rolle
  await ensureColumn("log_entries", "role_goal_id", "UUID");
  await ensureColumn("log_entries", "role_goal_text", "TEXT");
  await ensureColumn("log_entries", "role_goal_role_name", "TEXT");
  // lesson = Stundenplan / Mein Tag · practice = Üben zu Hause (freie Fachwahl)
  await ensureColumn("log_entries", "entry_kind", "TEXT NOT NULL DEFAULT 'lesson'");

  // LogCheck – Zwischen-Check (Performance)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS log_checks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      log_entry_id UUID NOT NULL REFERENCES log_entries(id) ON DELETE CASCADE,
      on_track TEXT NOT NULL,
      understands TEXT NOT NULL,
      progress TEXT NOT NULL,
      change_note TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(log_entry_id)
    )
  `);
  await ensureColumn("log_checks", "next_step_answer", "TEXT");
  await ensureColumn("log_checks", "selected_strategy_name", "TEXT");
  await ensureColumn("log_checks", "selected_strategy_problem", "TEXT");
  await ensureColumn("log_checks", "selected_strategy_next_step", "TEXT");

  // LogReflection – Tagesabschluss (Self-Reflection)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS log_reflections (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      log_entry_id UUID NOT NULL REFERENCES log_entries(id) ON DELETE CASCADE,
      goal_achieved TEXT NOT NULL,
      how_worked TEXT NOT NULL,
      next_step TEXT NOT NULL,
      confidence_after INTEGER NOT NULL,
      learned_today TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(log_entry_id)
    )
  `);

  await ensureColumn("log_reflections", "goal_reached_answer", "TEXT");
  await ensureColumn("log_reflections", "work_path_answer", "TEXT");
  await ensureColumn("log_reflections", "work_path_note", "TEXT");
  await ensureColumn("log_reflections", "used_strategy_name", "TEXT");
  await ensureColumn("log_reflections", "strategy_helped_answer", "TEXT");
  await ensureColumn("log_reflections", "updated_at", "TIMESTAMP");
  await ensureColumn("log_reflections", "new_goal_id", "TEXT");
  await ensureColumn("log_reflections", "new_goal_text", "TEXT");

  // LogWeekReflection – Wochenreflexion inkl. Zeitfresser-Matrix
  await pool.query(`
    CREATE TABLE IF NOT EXISTS log_week_reflections (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      school_id INTEGER,
      week_start DATE NOT NULL,
      time_wasters JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, week_start)
    )
  `);
  await ensureColumn("log_week_reflections", "school_id", "INTEGER");
  await ensureColumn("log_week_reflections", "weekly_learned_text", "TEXT");
  await ensureColumn("log_week_reflections", "open_goals_summary", "TEXT");
  await ensureColumn("log_week_reflections", "next_week_goal_id", "UUID");
  await ensureColumn("log_week_reflections", "next_week_goal_text", "TEXT");
  await ensureColumn("log_week_reflections", "weekly_helpful_strategy", "TEXT");
  await ensureColumn("log_week_reflections", "weekly_strategy_helped_answer", "TEXT");
  await ensureColumn("log_week_reflections", "next_week_focus_goal_text", "TEXT");
  await ensureColumn("log_week_reflections", "next_week_how_goal_text", "TEXT");
  await ensureColumn("log_week_reflections", "updated_at", "TIMESTAMP");

  // CompetencyStatus – Kompetenz-Status pro Fach/Thema
  await pool.query(`
    CREATE TABLE IF NOT EXISTS competency_status (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      school_id INTEGER,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'offen',
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("competency_status", "school_id", "INTEGER");

  // Timetable – Stundenplan pro Klasse (von Lehrkraft gepflegt)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS timetables (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      school_id INTEGER,
      weekday INTEGER NOT NULL CHECK (weekday >= 1 AND weekday <= 7),
      timeslot TEXT NOT NULL,
      subject TEXT NOT NULL,
      room TEXT
    )
  `);
  await ensureColumn("timetables", "school_id", "INTEGER");
  await ensureColumn("timetables", "requires_mid_check", "BOOLEAN NOT NULL DEFAULT FALSE");

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_log_entries_user_date
    ON log_entries (user_id, date)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_competency_status_user_subject
    ON competency_status (user_id, subject)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_topics (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("level_check_topics", "school_id", "INTEGER");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_uploads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      topic_id UUID NOT NULL REFERENCES level_check_topics(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tier TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(topic_id, user_id, tier)
    )
  `);
  await ensureColumn("level_check_uploads", "school_id", "INTEGER");

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_topics_class
    ON level_check_topics (class_id, subject)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_uploads_user
    ON level_check_uploads (user_id, topic_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_checks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("level_checks", "school_id", "INTEGER");
  await ensureColumn("level_checks", "checkpoint_date", "DATE");
  await ensureColumn("level_checks", "checkpoint_type", "TEXT DEFAULT 'klassenarbeit'");
  await ensureColumn("level_checks", "checkpoint_type_label", "TEXT");
  await ensureColumn("level_checks", "linked_subtopic_ids", "JSONB DEFAULT '[]'::jsonb");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_checkpoints (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      level_check_id UUID NOT NULL REFERENCES level_checks(id) ON DELETE CASCADE,
      checkpoint_date DATE NOT NULL,
      checkpoint_type TEXT NOT NULL DEFAULT 'klassenarbeit',
      checkpoint_type_label TEXT,
      linked_subtopic_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("level_check_checkpoints", "school_id", "INTEGER");
  await ensureColumn("level_check_checkpoints", "selectable_as_day_goal", "BOOLEAN");
  await pool.query(`
    UPDATE level_check_checkpoints
    SET selectable_as_day_goal = CASE
      WHEN LOWER(COALESCE(checkpoint_type, '')) = 'levelcheck' THEN FALSE
      ELSE TRUE
    END
    WHERE selectable_as_day_goal IS NULL
  `).catch(() => {});
  // Alte „Eigene Angabe: Projektabgabe“ → echter Typ (zählt wie Klassenarbeit/Zielnote)
  await pool.query(`
    UPDATE level_check_checkpoints
    SET checkpoint_type = 'projektabgabe',
        checkpoint_type_label = NULL,
        selectable_as_day_goal = COALESCE(selectable_as_day_goal, TRUE)
    WHERE LOWER(COALESCE(checkpoint_type, '')) = 'custom'
      AND regexp_replace(LOWER(TRIM(COALESCE(checkpoint_type_label, ''))), '[\\s_-]+', '', 'g')
          IN ('projektabgabe', 'projekt', 'projektarbeit')
  `).catch((err) => {
    console.warn("⚠️ Migration Projektabgabe-Typ:", err.message);
  });

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_checkpoints_topic_date
    ON level_check_checkpoints (level_check_id, checkpoint_date DESC)
  `);

  await pool.query(`
    INSERT INTO level_check_checkpoints (
      school_id, level_check_id, checkpoint_date, checkpoint_type,
      checkpoint_type_label, linked_subtopic_ids
    )
    SELECT
      lc.school_id, lc.id, lc.checkpoint_date,
      COALESCE(lc.checkpoint_type, 'klassenarbeit'),
      lc.checkpoint_type_label,
      COALESCE(lc.linked_subtopic_ids, '[]'::jsonb)
    FROM level_checks lc
    WHERE lc.checkpoint_date IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM level_check_checkpoints cp
        WHERE cp.level_check_id = lc.id
          AND cp.checkpoint_date = lc.checkpoint_date
      )
  `).catch(() => {});

  await pool.query(`
    UPDATE level_checks
    SET
      checkpoint_date = NULL,
      checkpoint_type = 'klassenarbeit',
      checkpoint_type_label = NULL,
      linked_subtopic_ids = '[]'::jsonb
    WHERE checkpoint_date IS NOT NULL
  `).catch(() => {});

  await pool.query(`
    DELETE FROM level_checks lc
    WHERE lower(trim(lc.name)) IN (
      'wahrscheinlichkeit ii',
      'wahrsacherinlichkeit',
      'wahrsacherinlichkerit'
    )
  `).catch(() => {});

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_goals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      level_check_id UUID NOT NULL REFERENCES level_checks(id) ON DELETE CASCADE,
      goal_text TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("level_check_goals", "school_id", "INTEGER");
  await ensureColumn("level_check_goals", "rookie_goal_text", "TEXT");
  await ensureColumn("level_check_goals", "operator_goal_text", "TEXT");
  await ensureColumn("level_check_goals", "street_legend_goal_text", "TEXT");
  await ensureColumn("level_check_goals", "practice_url", "TEXT");
  await ensureColumn("level_check_goals", "material_type", "TEXT DEFAULT 'none'");
  await ensureColumn("level_check_goals", "material_label", "TEXT");
  await ensureColumn("level_check_goals", "material_note", "TEXT");
  await ensureColumn("level_check_goals", "active", "BOOLEAN DEFAULT true");
  await ensureColumn("level_check_goals", "updated_at", "TIMESTAMP DEFAULT NOW()");
  await ensureColumn("level_check_goals", "training_wz", "TEXT NULL");
  await ensureColumn("level_check_goals", "strategien", "TEXT");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_marks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      goal_id UUID NOT NULL REFERENCES level_check_goals(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tier TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(goal_id, user_id, tier)
    )
  `);
  await ensureColumn("level_check_marks", "school_id", "INTEGER");
  await ensureColumn("level_check_marks", "status", "TEXT DEFAULT 'sicher'");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_goal_progress (
      goal_id UUID NOT NULL REFERENCES level_check_goals(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      school_id INTEGER,
      practice_percent INTEGER,
      updated_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (goal_id, user_id)
    )
  `);
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'level_check_goal_progress_percent_range'
      ) THEN
        ALTER TABLE level_check_goal_progress
        ADD CONSTRAINT level_check_goal_progress_percent_range
        CHECK (practice_percent IS NULL OR (practice_percent >= 0 AND practice_percent <= 100));
      END IF;
    END$$;
  `);

  await pool.query(`
    ALTER TABLE level_check_marks
    DROP CONSTRAINT IF EXISTS level_check_marks_goal_id_user_id_key
  `).catch(() => {});

  await pool.query(`
    INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, updated_at)
    SELECT school_id, goal_id, user_id, 'rookie', updated_at
    FROM level_check_marks
    WHERE tier IN ('operator', 'street_legend')
      AND NOT EXISTS (
        SELECT 1 FROM level_check_marks m2
        WHERE m2.goal_id = level_check_marks.goal_id
          AND m2.user_id = level_check_marks.user_id
          AND m2.tier = 'rookie'
      )
  `).catch(() => {});

  await pool.query(`
    INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, updated_at)
    SELECT school_id, goal_id, user_id, 'operator', updated_at
    FROM level_check_marks
    WHERE tier = 'street_legend'
      AND NOT EXISTS (
        SELECT 1 FROM level_check_marks m2
        WHERE m2.goal_id = level_check_marks.goal_id
          AND m2.user_id = level_check_marks.user_id
          AND m2.tier = 'operator'
      )
  `).catch(() => {});

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'level_check_marks'
          AND constraint_name = 'level_check_marks_goal_user_tier_unique'
      ) THEN
        ALTER TABLE level_check_marks
        ADD CONSTRAINT level_check_marks_goal_user_tier_unique
        UNIQUE (goal_id, user_id, tier);
      END IF;
    END$$;
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_checks_class
    ON level_checks (class_id, subject, sort_order)
  `);

  // Levelplan-Kataloge pro Klassenstufe (neu, parallel zum alten klassengebundenen Plan)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_plan_catalogs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER NOT NULL,
      grade_level TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await ensureColumn("level_plan_catalogs", "created_by", "INTEGER");
  await ensureColumn(
    "level_plan_catalogs",
    "is_shared",
    "BOOLEAN NOT NULL DEFAULT FALSE"
  );
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_level_plan_assignments (
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      catalog_id UUID NOT NULL REFERENCES level_plan_catalogs(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT NOW(),
      PRIMARY KEY (class_id, subject, catalog_id)
    )
  `);
  // Mehrere Levelpläne pro Klasse+Fach: alte PK (class_id, subject) ersetzen
  await pool.query(`
    ALTER TABLE class_level_plan_assignments
      DROP CONSTRAINT IF EXISTS class_level_plan_assignments_pkey
  `).catch(() => {});
  await pool.query(`
    ALTER TABLE class_level_plan_assignments
      ADD PRIMARY KEY (class_id, subject, catalog_id)
  `).catch(() => {});
  await ensureColumn("level_checks", "catalog_id", "UUID");
  await ensureColumn("level_checks", "prep_school_days", "INTEGER NOT NULL DEFAULT 5");
  // Reparatur: Zuordnungen mit falschem Fach (Levelplan hat keine Themen dafür) wirken nie –
  // Mein Tag zeigte dann den alten Klassenplan (alle Unterthemen). Auf die echten Fächer umstellen.
  await pool.query(`
    INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
    SELECT DISTINCT a.class_id, lc.subject, a.catalog_id
    FROM class_level_plan_assignments a
    JOIN level_checks lc ON lc.catalog_id = a.catalog_id AND lc.subject IS NOT NULL
    WHERE NOT EXISTS (
      SELECT 1 FROM level_checks x
      WHERE x.catalog_id = a.catalog_id AND x.subject = a.subject
    )
    ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
  `).catch((err) => console.warn("⚠️ Reparatur Levelplan-Zuordnung (insert):", err.message));
  await pool.query(`
    DELETE FROM class_level_plan_assignments a
    WHERE EXISTS (SELECT 1 FROM level_checks x WHERE x.catalog_id = a.catalog_id)
      AND NOT EXISTS (
        SELECT 1 FROM level_checks x
        WHERE x.catalog_id = a.catalog_id AND x.subject = a.subject
      )
  `).catch((err) => console.warn("⚠️ Reparatur Levelplan-Zuordnung (delete):", err.message));
  // Katalog-Themen haben keine Klasse – class_id muss NULL erlauben
  await pool.query(`ALTER TABLE level_checks ALTER COLUMN class_id DROP NOT NULL`).catch((err) => {
    console.warn("⚠️ level_checks.class_id DROP NOT NULL:", err.message);
  });
  {
    const nullCheck = await pool.query(`
      SELECT is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'level_checks'
        AND column_name = 'class_id'
    `);
    if (nullCheck.rows[0]?.is_nullable === "NO") {
      console.error(
        "❌ level_checks.class_id ist noch NOT NULL – Levelplan-Import in Kataloge schlägt fehl."
      );
    }
  }
  await ensureColumn(
    "level_check_checkpoints",
    "class_id",
    "INTEGER REFERENCES classes(id) ON DELETE CASCADE"
  );
  await pool.query(`
    UPDATE level_check_checkpoints cp
    SET class_id = lc.class_id
    FROM level_checks lc
    WHERE cp.level_check_id = lc.id
      AND cp.class_id IS NULL
      AND lc.class_id IS NOT NULL
  `).catch(() => {});
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_checks_catalog
    ON level_checks (catalog_id, subject, sort_order)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_plan_catalogs_school_grade
    ON level_plan_catalogs (school_id, grade_level, name)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_goals_check
    ON level_check_goals (level_check_id, sort_order)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_marks_user
    ON level_check_marks (user_id, goal_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_proofs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      level_check_id UUID NOT NULL REFERENCES level_checks(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tier TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_name TEXT,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(level_check_id, user_id, tier)
    )
  `);
  await ensureColumn("level_check_proofs", "school_id", "INTEGER");

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_proofs_user
    ON level_check_proofs (user_id, level_check_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_targets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      level_check_id UUID NOT NULL REFERENCES level_checks(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_grade INTEGER NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(level_check_id, user_id)
    )
  `);
  await ensureColumn("level_check_targets", "target_grade_key", "TEXT");
  await ensureColumn("level_check_targets", "achieved_grade_key", "TEXT");
  await ensureColumn("level_check_targets", "school_id", "INTEGER");
  await ensureColumn("level_check_targets", "grow_text", "TEXT");
  await ensureColumn("level_check_targets", "glow_text", "TEXT");
  await ensureColumn("level_check_targets", "next_goal_text", "TEXT");
  await ensureColumn("level_check_targets", "xp_target_awarded", "BOOLEAN DEFAULT FALSE");
  await ensureColumn("level_check_targets", "xp_achieved_awarded", "BOOLEAN DEFAULT FALSE");
  await ensureColumn("level_check_targets", "xp_grow_awarded", "BOOLEAN DEFAULT FALSE");
  await ensureColumn("level_check_targets", "xp_glow_awarded", "BOOLEAN DEFAULT FALSE");
  await ensureColumn("level_check_targets", "xp_next_goal_awarded", "BOOLEAN DEFAULT FALSE");
  await ensureColumn("level_check_targets", "levelcheck_percent", "INTEGER");

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'level_check_targets_percent_check'
      ) THEN
        ALTER TABLE level_check_targets
        ADD CONSTRAINT level_check_targets_percent_check
        CHECK (levelcheck_percent IS NULL OR (levelcheck_percent >= 0 AND levelcheck_percent <= 100));
      END IF;
    END$$;
  `);
  await pool.query(`
    ALTER TABLE level_check_targets
    ALTER COLUMN target_grade DROP NOT NULL
  `).catch(() => {});

  await pool.query(`
    UPDATE level_check_targets
    SET target_grade_key = target_grade::text
    WHERE target_grade_key IS NULL AND target_grade IS NOT NULL
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_level_check_targets_user
    ON level_check_targets (user_id, level_check_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_checkpoints (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      title TEXT NOT NULL,
      checkpoint_date DATE NOT NULL,
      note TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_student_checkpoints_user_date
    ON student_checkpoints (user_id, checkpoint_date)
  `);

  // Levelcheck-Bewertung pro Schüler (getrennt von XP & Freiheitsrang)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_checkpoint_evaluations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      checkpoint_id UUID NOT NULL REFERENCES level_check_checkpoints(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'not_evaluated',
      percent INTEGER,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (checkpoint_id, user_id),
      CHECK (status IN ('not_evaluated', 'passed', 'failed')),
      CHECK (percent IS NULL OR (percent >= 0 AND percent <= 100))
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_lc_checkpoint_eval_user
    ON level_check_checkpoint_evaluations (user_id, checkpoint_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS level_check_unlocked_goals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal_id UUID NOT NULL REFERENCES level_check_goals(id) ON DELETE CASCADE,
      unlocked_by_checkpoint_id UUID REFERENCES level_check_checkpoints(id) ON DELETE SET NULL,
      unlocked_at TIMESTAMP DEFAULT NOW(),
      UNIQUE (user_id, goal_id)
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_lc_unlocked_goals_user
    ON level_check_unlocked_goals (user_id)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_homework (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      title TEXT NOT NULL,
      class_done_note TEXT,
      assigned_date DATE NOT NULL,
      due_date DATE NOT NULL,
      done BOOLEAN NOT NULL DEFAULT false,
      done_note TEXT,
      done_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await ensureColumn("student_homework", "class_done_note", "TEXT");
  await ensureColumn("student_homework", "remind", "BOOLEAN NOT NULL DEFAULT TRUE");
  await ensureColumn("student_homework", "partner_ids", "JSONB NOT NULL DEFAULT '[]'::jsonb");
  await ensureColumn("student_homework", "created_by", "TEXT NOT NULL DEFAULT 'student'");

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_student_homework_user_due
    ON student_homework (user_id, due_date)
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_student_homework_user_assigned
    ON student_homework (user_id, assigned_date)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS subject_lesson_goals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      school_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      goal_text TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_subject_lesson_goals_school_subject
    ON subject_lesson_goals (school_id, subject, sort_order)
  `);

  await migrateGroupModeTables(pool);
  await migrateTeacherAreaTables(pool);
  await migrateTeacherSetupColumns(pool);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_timetables_class_weekday
    ON timetables (class_id, weekday)
  `);

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='timetables'
          AND constraint_name='timetables_class_weekday_timeslot_unique'
      ) THEN
        ALTER TABLE timetables
        ADD CONSTRAINT timetables_class_weekday_timeslot_unique
        UNIQUE (class_id, weekday, timeslot);
      END IF;
    END$$;
  `);

  // Sa=6, So=7. Bestehende DBs haben noch CHECK (1–5).
  await pool.query(`
    DO $$
    DECLARE
      r record;
    BEGIN
      FOR r IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'timetables'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%weekday%'
          AND pg_get_constraintdef(oid) NOT LIKE '%<= 7%'
      LOOP
        EXECUTE format('ALTER TABLE timetables DROP CONSTRAINT %I', r.conname);
      END LOOP;

      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'timetables'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%weekday%'
          AND pg_get_constraintdef(oid) LIKE '%<= 7%'
      ) THEN
        ALTER TABLE timetables
          ADD CONSTRAINT timetables_weekday_check
          CHECK (weekday >= 1 AND weekday <= 7);
      END IF;
    END$$;
  `);

  // -------------------------------------------------------
  // LEVEL-CONSTRAINT FIX
  // -------------------------------------------------------
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='levels'
          AND constraint_name='levels_min_xp_unique'
      ) THEN
        ALTER TABLE levels DROP CONSTRAINT levels_min_xp_unique;
      END IF;
    END$$;
  `);

  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name='levels'
          AND constraint_name='levels_school_min_xp_unique'
      ) THEN
        ALTER TABLE levels
        ADD CONSTRAINT levels_school_min_xp_unique UNIQUE(school_id,min_xp);
      END IF;
    END$$;
  `);

  // -------------------------------------------------------
  // GEISTERDATEN BEREINIGUNG – verwaiste Schüler/Uploads
  // -------------------------------------------------------
  await pool.query(`
    DELETE FROM student_uploads su
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = su.student_id
    );
  `);

  await pool.query(`
    DELETE FROM xp_transactions xt
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = xt.student_id
    );
  `);

  await pool.query(`
    DELETE FROM class_reward_votes v
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = v.student_id
    );
  `);

  await pool.query(`
    DELETE FROM log_checks lc
    WHERE NOT EXISTS (
      SELECT 1 FROM log_entries le WHERE le.id = lc.log_entry_id
    );
  `);

  await pool.query(`
    DELETE FROM log_reflections lr
    WHERE NOT EXISTS (
      SELECT 1 FROM log_entries le WHERE le.id = lr.log_entry_id
    );
  `);

  await pool.query(`
    DELETE FROM log_entries le
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = le.user_id
    );
  `);

  await pool.query(`
    DELETE FROM competency_status cs
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = cs.user_id
    );
  `);

  await pool.query(`
    DELETE FROM log_week_reflections lwr
    WHERE NOT EXISTS (
      SELECT 1 FROM users u WHERE u.id = lwr.user_id
    );
  `);

  await pool.query(`
    DELETE FROM timetables t
    WHERE NOT EXISTS (
      SELECT 1 FROM classes c WHERE c.id = t.class_id
    );
  `);

  await pool.query(`
    DELETE FROM users u
    WHERE u.role = 'student'
      AND u.class_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM classes c
        WHERE c.id = u.class_id
      );
  `);

  // -------------------------------------------------------
  // DEFAULT-SCHULE "ADSZ"
  // -------------------------------------------------------
  let defaultSchoolId;
  const sres = await pool.query(
    "SELECT id FROM schools WHERE slug='adsz'"
  );

  if (sres.rows.length) {
    defaultSchoolId = sres.rows[0].id;
  } else {
    const ins = await pool.query(
      "INSERT INTO schools (name,slug) VALUES ('ADSZ','adsz') RETURNING id"
    );
    defaultSchoolId = ins.rows[0].id;
  }

  // Alle Datensätze ohne school_id auf ADSZ setzen
  await pool.query(
    "UPDATE users SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE classes SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE missions SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE bonuscards SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE class_rewards SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE characters SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE levels SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE student_uploads SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE xp_transactions SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE class_reward_rounds SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE class_challenges SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE log_entries SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE competency_status SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE log_week_reflections SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_topics SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_uploads SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_checks SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_goals SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_marks SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_goal_progress SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  await pool.query(
    "UPDATE level_check_proofs SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );
  // Backfill reward_id / image_url (WHERE-only refs to target table – safe in PG UPDATE)
  try {
    await pool.query(`
      UPDATE class_reward_options o
      SET reward_id = cr.id
      FROM class_reward_rounds rr, class_rewards cr
      WHERE o.round_id = rr.id
        AND o.reward_id IS NULL
        AND cr.school_id = rr.school_id
        AND cr.name = o.name
    `);
    await pool.query(`
      UPDATE class_reward_options o
      SET image_url = cr.image_url
      FROM class_rewards cr
      WHERE o.reward_id = cr.id
        AND (o.image_url IS NULL OR TRIM(o.image_url) = '')
        AND cr.image_url IS NOT NULL
        AND TRIM(cr.image_url) <> ''
    `);
    await pool.query(`
      UPDATE class_reward_options o
      SET image_url = cr.image_url
      FROM class_reward_rounds rr, class_rewards cr
      WHERE o.round_id = rr.id
        AND o.reward_id IS NULL
        AND cr.school_id = rr.school_id
        AND cr.name = o.name
        AND (o.image_url IS NULL OR TRIM(o.image_url) = '')
        AND cr.image_url IS NOT NULL
        AND TRIM(cr.image_url) <> ''
    `);
  } catch (backfillErr) {
    console.warn("⚠️ class_reward_options backfill:", backfillErr.message);
  }
  await pool.query(
    `UPDATE timetables t SET school_id = c.school_id
     FROM classes c
     WHERE t.class_id = c.id AND t.school_id IS NULL`
  );
  await pool.query(
    `UPDATE users u SET school_id = c.school_id
     FROM classes c
     WHERE u.class_id = c.id AND u.school_id IS NULL`
  );
  await pool.query(
    "UPDATE timetables SET school_id=$1 WHERE school_id IS NULL",
    [defaultSchoolId]
  );

  // Default Admin / Superadmin (gehasht; ON CONFLICT ändert bestehende Konten nicht)
  const defaultBootstrapHash = await hashPassword("bruhrain");
  await pool.query(
    `
    INSERT INTO users (name,password,role,school_id,first_login)
    VALUES ('admin',$2,'admin',$1,FALSE)
    ON CONFLICT (name,school_id) DO NOTHING
  `,
    [defaultSchoolId, defaultBootstrapHash]
  );

  await pool.query(
    `
    INSERT INTO users (name,password,role,school_id,first_login)
    VALUES ('ueva42',$2,'superadmin',$1,FALSE)
    ON CONFLICT (name,school_id) DO NOTHING
  `,
    [defaultSchoolId, defaultBootstrapHash]
  );

  // Defaults für alle Schulen
  const allSchools = await pool.query("SELECT id FROM schools");
  for (const row of allSchools.rows) {
    await seedSchoolDefaults(row.id);
  }
  try {
    await recalcAllStudentLevels();
  } catch (err) {
    console.warn("⚠️ Level-Neuberechnung nach Katalog-Sync:", err.message || err);
  }

  await migrateCoachTables(pool);
  await migrateTrainingTables(pool);
  await migrateEinstiegTables(pool);
  await migrateLevelcheckDigital(pool);
  await migrateCockpitTables(pool);

  console.log("✔️ Migration fertig.");
}

// -------------------------------------------------------
// AUTH
// -------------------------------------------------------
function loginUserSession(req, res, user, options = {}) {
  const role = user?.role;
  if (!isSessionRole(role)) {
    return res.status(500).json({ success: false, message: "Unbekannte Rolle." });
  }

  // Nur die Session-Middleware dieser Rolle laden: ein evtl. vorhandenes Cookie
  // derselben Rolle wird ersetzt, Cookies anderer Rollen bleiben unberührt.
  sessionMiddlewareByRole[role](req, res, (loadErr) => {
    if (loadErr || !req.session) {
      console.error("❌ session load:", loadErr);
      return res.status(500).json({
        success: false,
        message:
          "Login-Session konnte nicht gestartet werden. Bitte DATABASE_URL/Postgres prüfen (nach Regionswechsel neu verknüpfen und App neu starten)."
      });
    }

    req.session.regenerate((regErr) => {
      if (regErr) {
        console.error("❌ session regenerate:", regErr);
        return res.status(500).json({
          success: false,
          message:
            "Login-Session konnte nicht gestartet werden. Bitte DATABASE_URL/Postgres prüfen (nach Regionswechsel neu verknüpfen und App neu starten)."
        });
      }

      req.session.user = {
        id: user.id,
        role: user.role,
        class_id: user.class_id,
        school_id: user.school_id
      };

      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("❌ session save:", saveErr);
          return res.status(500).json({
            success: false,
            message:
              "Login-Session konnte nicht gespeichert werden. Postgres-Verbindung oder Tabelle user_sessions prüfen."
          });
        }

        const payload = {
          success: true,
          role: user.role,
          redirectTo: defaultPostLoginPath(user),
          firstLogin: user.role === "student" ? !!user.first_login : false
        };
        if (options.isDemo) payload.isDemo = true;

        // Altlast connect.sid und die Logout-Sperre DIESER Rolle entfernen.
        // Das Cookie dieser Rolle setzt express-session; andere Rollen bleiben.
        clearLegacySessionCookie(res);
        clearLogoutMarker(res, role);
        setLastRoleCookie(res, role);
        res.json(payload);
      });
    });
  });
}

app.post("/api/login", async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const ip = clientIp(req);

  const rate = checkLoginAllowed({ ip, username });
  if (!rate.allowed) {
    res.set("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      success: false,
      message: `Zu viele Fehlversuche. Bitte in ${rate.retryAfterSec} Sekunden erneut versuchen.`
    });
  }

  const fail = () => {
    recordLoginFailure({ ip, username });
    return res.json({ success: false });
  };

  if (!username || !password) return fail();

  const r = await pool.query(
    `
    SELECT id,name,password,role,class_id,school_id,first_login,
           COALESCE(is_active, TRUE) AS is_active
    FROM users
    WHERE name=$1
    ORDER BY id ASC
    LIMIT 1
  `,
    [username]
  );

  if (!r.rows.length) return fail();

  const user = r.rows[0];
  const verified = await verifyPassword(user.password, password);
  if (!verified.ok) return fail();

  if (verified.needsRehash) {
    try {
      const hashed = await hashPassword(password);
      // Bei offenem Einmalpasswort Klartext in temp_password sichern (Karten/Export)
      if (user.first_login) {
        await pool.query(
          `
          UPDATE users
          SET password = $1,
              temp_password = COALESCE(temp_password, $2)
          WHERE id = $3
        `,
          [hashed, password, user.id]
        );
      } else {
        await pool.query(`UPDATE users SET password = $1 WHERE id = $2`, [
          hashed,
          user.id
        ]);
      }
    } catch (err) {
      console.warn("⚠️ Passwort-Rehash nach Login fehlgeschlagen:", err.message || err);
    }
  }

  if (user.is_active === false) {
    recordLoginFailure({ ip, username });
    return res.json({ success: false, message: "Konto deaktiviert." });
  }
  if (user.role === "student" && (await isClassAccessLocked(user.class_id))) {
    return res.json({
      success: false,
      message: "Zugang für diese Klasse ist gesperrt. Bitte frag deine Lehrkraft."
    });
  }

  // Demo-Schule: kein öffentlicher Admin-Login (Schüler + Lehrkraft ok).
  if (
    user.role === "admin" &&
    (user.name === DEMO_ADMIN || user.name === DEMO_TEACHER) &&
    (await isDemoSchoolId(pool, user.school_id))
  ) {
    return res.json({
      success: false,
      message: "Demo als Admin nicht verfügbar – bitte Schülerin oder Lehrkraft wählen."
    });
  }

  recordLoginSuccess({ ip, username });
  loginUserSession(req, res, user);
});

app.get("/api/demo/status", async (_req, res) => {
  try {
    if (!isDemoEnabled()) {
      return res.json({ enabled: false });
    }
    const schoolId = await getDemoSchoolId(pool);
    res.json({
      enabled: Boolean(schoolId),
      studentUser: DEMO_STUDENT,
      teacherUser: DEMO_TEACHER,
      password: DEMO_PASSWORD,
      className: "9a Demo"
    });
  } catch (err) {
    console.error("❌ /api/demo/status:", err);
    res.status(500).json({ enabled: false });
  }
});

app.post("/api/demo/login", async (req, res) => {
  try {
    if (!isDemoEnabled()) {
      return res.status(404).json({ success: false, message: "Demo nicht verfügbar." });
    }

    const role = req.body?.role === "teacher" ? "teacher" : "student";

    await ensureDemoSchool(pool);
    const demoSchoolId = await getDemoSchoolId(pool);
    if (demoSchoolId) {
      await syncDemoCharacters(pool, demoSchoolId);
      await refreshDemoLearningSetup(pool, demoSchoolId);
    }
    const user = await findDemoUser(pool, role);
    if (!user) {
      return res.status(503).json({
        success: false,
        message: "Demo-Konto nicht bereit – bitte kurz warten und erneut versuchen."
      });
    }

    loginUserSession(req, res, user, { isDemo: true });
  } catch (err) {
    console.error("❌ /api/demo/login:", err);
    res.status(500).json({ success: false, message: "Demo-Login fehlgeschlagen." });
  }
});

app.post("/api/demo/reset", async (req, res) => {
  try {
    const secret = process.env.DEMO_RESET_SECRET;
    const provided = req.get("Authorization")?.replace(/^Bearer\s+/i, "") || req.body?.secret;
    if (!secret || provided !== secret) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const result = await resetDemoSchool(pool);
    res.json(result);
  } catch (err) {
    console.error("❌ /api/demo/reset:", err);
    res.status(500).json({ success: false, message: "Demo-Reset fehlgeschlagen." });
  }
});

// Logout beendet nur die Session der angegebenen Rolle (Body/Header/Query role).
app.post("/api/logout", (req, res) => {
  destroyRoleSession(req, res, logoutRoleFor(req), (ok, role) => {
    if (!ok) {
      return res.status(500).json({ success: false, message: "Logout fehlgeschlagen." });
    }
    return res.json({ success: true, loggedOut: true, role: role || null });
  });
});

/** Navigations-Logout: bricht parallele SPA-Requests ab, die die Session sonst zurückspeichern. */
app.get("/logout", (req, res) => {
  destroyRoleSession(req, res, logoutRoleFor(req), () => {
    res.redirect(303, `/login?loggedout=1&t=${Date.now()}`);
  });
});

app.get("/api/auth/session", async (req, res) => {
  try {
    const user = req.session?.user;
    if (!user?.id) {
      return res.status(401).json({ authenticated: false });
    }

    try {
      const refreshed = await refreshSessionUserFromDb(req);
      if (refreshed.changed) await saveSession(req);
    } catch (err) {
      console.error("❌ /api/auth/session refresh:", err);
    }

    const current = req.session.user;
    if (!current?.id) {
      return res.status(401).json({ authenticated: false });
    }

    let isDemo = false;
    try {
      isDemo = await isDemoSchoolId(pool, current.school_id);
    } catch (err) {
      console.error("❌ /api/auth/session isDemo:", err);
    }

    res.json({
      authenticated: true,
      role: current.role,
      id: current.id,
      schoolId: current.school_id ?? null,
      ready:
        current.role === "admin" || current.role === "teacher"
          ? current.school_id != null
          : true,
      canAdmin: userCanAccessAdminArea(current),
      canTeacher: userCanAccessTeacherArea(current),
      redirectTo: defaultPostLoginPath(current),
      isDemo
    });
  } catch (err) {
    console.error("❌ /api/auth/session:", err);
    const fallback = req.session?.user;
    if (fallback?.id) {
      return res.json({
        authenticated: true,
        role: fallback.role,
        id: fallback.id,
        schoolId: fallback.school_id ?? null,
        ready:
          fallback.role === "admin" || fallback.role === "teacher"
            ? fallback.school_id != null
            : true,
        canAdmin: userCanAccessAdminArea(fallback),
        canTeacher: userCanAccessTeacherArea(fallback),
        redirectTo: defaultPostLoginPath(fallback),
        isDemo: false
      });
    }
    res.status(500).json({ authenticated: false });
  }
});

// -------------------------------------------------------
// ADMIN – Profil & Schul-Links
// -------------------------------------------------------
app.get("/api/admin/me", isAdmin, async (req, res) => {
  try {
    const adminId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const r = await pool.query(
      `
      SELECT u.name, s.name AS school
      FROM users u
      LEFT JOIN schools s ON s.id = u.school_id
      WHERE u.id = $1 AND u.role = 'admin'
      LIMIT 1
    `,
      [adminId]
    );
    const row = r.rows[0] || {};
    const regelregal = await getSchoolRegelregal(schoolId);
    res.json({
      name: row.name || "",
      school: row.school || "",
      regelregalUrl: regelregal.url,
      regelregalLabel: regelregal.label
    });
  } catch (err) {
    console.error("❌ /api/admin/me:", err);
    res.status(500).json({ success: false, message: "Profil konnte nicht geladen werden." });
  }
});

const MATERIAL_TILE_MAX = 40;

function mapMaterialTile(row) {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    note: row.note || "",
    url: rewriteOldExerciseUrl(row.url),
    sortOrder: row.sort_order
  };
}

async function resolveSchoolClass(schoolId, rawClassId) {
  const classId = Number(rawClassId);
  if (!schoolId || !Number.isInteger(classId) || classId <= 0) return null;
  const r = await pool.query(
    "SELECT id FROM classes WHERE id = $1 AND school_id = $2 LIMIT 1",
    [classId, schoolId]
  );
  return r.rows[0]?.id || null;
}

async function listMaterialTiles(schoolId, classId) {
  const r = await pool.query(
    `
    SELECT id, class_id, title, note, url, sort_order
    FROM school_material_tiles
    WHERE school_id = $1 AND class_id = $2
    ORDER BY sort_order ASC, id ASC
  `,
    [schoolId, classId]
  );
  return r.rows.map(mapMaterialTile);
}

app.get("/api/student/materialschrank", isStudent, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.session.user.class_id);
    const tiles =
      schoolId && Number.isInteger(classId) && classId > 0
        ? await listMaterialTiles(schoolId, classId)
        : [];
    res.json({ tiles });
  } catch (err) {
    console.error("❌ GET /api/student/materialschrank:", err);
    res.status(500).json({ error: "Materialschrank konnte nicht geladen werden." });
  }
});

app.get("/api/admin/materialschrank", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: "Keine Schule in der Sitzung." });
    }
    const classId = await resolveSchoolClass(schoolId, req.query.classId);
    if (!classId) {
      return res.json({ success: false, message: "Bitte eine Klasse wählen." });
    }
    const tiles = await listMaterialTiles(schoolId, classId);
    res.json({ success: true, classId, tiles });
  } catch (err) {
    console.error("❌ GET /api/admin/materialschrank:", err);
    res.status(500).json({ success: false, message: "Materialschrank konnte nicht geladen werden." });
  }
});

app.post("/api/admin/materialschrank", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: "Keine Schule in der Sitzung." });
    }
    const classId = await resolveSchoolClass(schoolId, req.body?.classId);
    if (!classId) {
      return res.json({ success: false, message: "Bitte eine Klasse wählen." });
    }
    const title = String(req.body?.title || "").trim().slice(0, 60);
    const note = String(req.body?.note || "").trim().slice(0, 120);
    const url = normalizeHttpUrl(req.body?.url);
    if (!title) {
      return res.json({ success: false, message: "Bitte einen Titel für die Kachel angeben." });
    }
    if (!url) {
      return res.json({
        success: false,
        message: "Bitte einen gültigen http- oder https-Link eintragen."
      });
    }
    const countRes = await pool.query(
      "SELECT COUNT(*)::int AS n FROM school_material_tiles WHERE school_id = $1 AND class_id = $2",
      [schoolId, classId]
    );
    if ((countRes.rows[0]?.n || 0) >= MATERIAL_TILE_MAX) {
      return res.json({
        success: false,
        message: `Maximal ${MATERIAL_TILE_MAX} Kacheln pro Klasse.`
      });
    }
    const orderRes = await pool.query(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM school_material_tiles WHERE school_id = $1 AND class_id = $2",
      [schoolId, classId]
    );
    const inserted = await pool.query(
      `
      INSERT INTO school_material_tiles (school_id, class_id, title, note, url, sort_order)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, class_id, title, note, url, sort_order
    `,
      [schoolId, classId, title, note || null, url, orderRes.rows[0].next]
    );
    res.json({
      success: true,
      tile: mapMaterialTile(inserted.rows[0]),
      tiles: await listMaterialTiles(schoolId, classId)
    });
  } catch (err) {
    console.error("❌ POST /api/admin/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht gespeichert werden." });
  }
});

app.patch("/api/admin/materialschrank/:id", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    if (!schoolId || !id) {
      return res.status(400).json({ success: false, message: "Ungültige Anfrage." });
    }
    const existing = await pool.query(
      "SELECT id, class_id FROM school_material_tiles WHERE id = $1 AND school_id = $2",
      [id, schoolId]
    );
    if (!existing.rows.length) {
      return res.json({ success: false, message: "Kachel nicht gefunden." });
    }
    const classId = existing.rows[0].class_id;

    const updates = [];
    const params = [];
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
      const title = String(req.body.title || "").trim().slice(0, 60);
      if (!title) return res.json({ success: false, message: "Titel darf nicht leer sein." });
      params.push(title);
      updates.push(`title = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "note")) {
      const note = String(req.body.note || "").trim().slice(0, 120);
      params.push(note || null);
      updates.push(`note = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "url")) {
      const url = normalizeHttpUrl(req.body.url);
      if (!url) {
        return res.json({
          success: false,
          message: "Bitte einen gültigen http- oder https-Link eintragen."
        });
      }
      params.push(url);
      updates.push(`url = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "sortOrder")) {
      const sortOrder = Number(req.body.sortOrder);
      if (!Number.isInteger(sortOrder)) {
        return res.json({ success: false, message: "Ungültige Reihenfolge." });
      }
      params.push(sortOrder);
      updates.push(`sort_order = $${params.length}`);
    }
    if (!updates.length) {
      return res.json({ success: false, message: "Keine Änderungen." });
    }
    params.push(id, schoolId);
    await pool.query(
      `UPDATE school_material_tiles SET ${updates.join(", ")} WHERE id = $${params.length - 1} AND school_id = $${params.length}`,
      params
    );
    res.json({ success: true, tiles: await listMaterialTiles(schoolId, classId) });
  } catch (err) {
    console.error("❌ PATCH /api/admin/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht aktualisiert werden." });
  }
});

app.delete("/api/admin/materialschrank/:id", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    if (!schoolId || !id) {
      return res.status(400).json({ success: false, message: "Ungültige Anfrage." });
    }
    const del = await pool.query(
      "DELETE FROM school_material_tiles WHERE id = $1 AND school_id = $2 RETURNING id, class_id",
      [id, schoolId]
    );
    if (!del.rows.length) {
      return res.json({ success: false, message: "Kachel nicht gefunden." });
    }
    res.json({
      success: true,
      tiles: await listMaterialTiles(schoolId, del.rows[0].class_id)
    });
  } catch (err) {
    console.error("❌ DELETE /api/admin/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht gelöscht werden." });
  }
});

// -------------------------------------------------------
// TEACHER: Materialschrank (eigene Klassen bestücken)
// -------------------------------------------------------
async function resolveTeacherMaterialClass(user, rawClassId) {
  const classId = await resolveSchoolClass(user.school_id, rawClassId);
  if (!classId) return null;
  if (!(await teacherCanAccessClass(pool, user, classId))) return null;
  return classId;
}

app.get("/api/teacher/materialschrank", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: "Keine Schule in der Sitzung." });
    }
    const classId = await resolveTeacherMaterialClass(req.session.user, req.query.classId);
    if (!classId) {
      return res.status(403).json({
        success: false,
        message: "Bitte eine zugewiesene Klasse wählen."
      });
    }
    const tiles = await listMaterialTiles(schoolId, classId);
    res.json({ success: true, classId, tiles });
  } catch (err) {
    console.error("❌ GET /api/teacher/materialschrank:", err);
    res.status(500).json({ success: false, message: "Materialschrank konnte nicht geladen werden." });
  }
});

app.post("/api/teacher/materialschrank", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: "Keine Schule in der Sitzung." });
    }
    const classId = await resolveTeacherMaterialClass(req.session.user, req.body?.classId);
    if (!classId) {
      return res.status(403).json({
        success: false,
        message: "Bitte eine zugewiesene Klasse wählen."
      });
    }
    const title = String(req.body?.title || "").trim().slice(0, 60);
    const note = String(req.body?.note || "").trim().slice(0, 120);
    const url = normalizeHttpUrl(req.body?.url);
    if (!title) {
      return res.json({ success: false, message: "Bitte einen Titel für die Kachel angeben." });
    }
    if (!url) {
      return res.json({
        success: false,
        message: "Bitte einen gültigen http- oder https-Link eintragen."
      });
    }
    const countRes = await pool.query(
      "SELECT COUNT(*)::int AS n FROM school_material_tiles WHERE school_id = $1 AND class_id = $2",
      [schoolId, classId]
    );
    if ((countRes.rows[0]?.n || 0) >= MATERIAL_TILE_MAX) {
      return res.json({
        success: false,
        message: `Maximal ${MATERIAL_TILE_MAX} Kacheln pro Klasse.`
      });
    }
    const orderRes = await pool.query(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM school_material_tiles WHERE school_id = $1 AND class_id = $2",
      [schoolId, classId]
    );
    const inserted = await pool.query(
      `
      INSERT INTO school_material_tiles (school_id, class_id, title, note, url, sort_order)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, class_id, title, note, url, sort_order
    `,
      [schoolId, classId, title, note || null, url, orderRes.rows[0].next]
    );
    res.json({
      success: true,
      tile: mapMaterialTile(inserted.rows[0]),
      tiles: await listMaterialTiles(schoolId, classId)
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht gespeichert werden." });
  }
});

app.patch("/api/teacher/materialschrank/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    if (!schoolId || !id) {
      return res.status(400).json({ success: false, message: "Ungültige Anfrage." });
    }
    const existing = await pool.query(
      "SELECT id, class_id FROM school_material_tiles WHERE id = $1 AND school_id = $2",
      [id, schoolId]
    );
    if (!existing.rows.length) {
      return res.json({ success: false, message: "Kachel nicht gefunden." });
    }
    const classId = existing.rows[0].class_id;
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }

    const updates = [];
    const params = [];
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "title")) {
      const title = String(req.body.title || "").trim().slice(0, 60);
      if (!title) return res.json({ success: false, message: "Titel darf nicht leer sein." });
      params.push(title);
      updates.push(`title = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "note")) {
      const note = String(req.body.note || "").trim().slice(0, 120);
      params.push(note || null);
      updates.push(`note = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "url")) {
      const url = normalizeHttpUrl(req.body.url);
      if (!url) {
        return res.json({
          success: false,
          message: "Bitte einen gültigen http- oder https-Link eintragen."
        });
      }
      params.push(url);
      updates.push(`url = $${params.length}`);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, "sortOrder")) {
      const sortOrder = Number(req.body.sortOrder);
      if (!Number.isInteger(sortOrder)) {
        return res.json({ success: false, message: "Ungültige Reihenfolge." });
      }
      params.push(sortOrder);
      updates.push(`sort_order = $${params.length}`);
    }
    if (!updates.length) {
      return res.json({ success: false, message: "Keine Änderungen." });
    }
    params.push(id, schoolId);
    await pool.query(
      `UPDATE school_material_tiles SET ${updates.join(", ")} WHERE id = $${params.length - 1} AND school_id = $${params.length}`,
      params
    );
    res.json({ success: true, tiles: await listMaterialTiles(schoolId, classId) });
  } catch (err) {
    console.error("❌ PATCH /api/teacher/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht aktualisiert werden." });
  }
});

app.delete("/api/teacher/materialschrank/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    if (!schoolId || !id) {
      return res.status(400).json({ success: false, message: "Ungültige Anfrage." });
    }
    const existing = await pool.query(
      "SELECT id, class_id FROM school_material_tiles WHERE id = $1 AND school_id = $2",
      [id, schoolId]
    );
    if (!existing.rows.length) {
      return res.json({ success: false, message: "Kachel nicht gefunden." });
    }
    const classId = existing.rows[0].class_id;
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }
    await pool.query(
      "DELETE FROM school_material_tiles WHERE id = $1 AND school_id = $2",
      [id, schoolId]
    );
    res.json({
      success: true,
      tiles: await listMaterialTiles(schoolId, classId)
    });
  } catch (err) {
    console.error("❌ DELETE /api/teacher/materialschrank:", err);
    res.status(500).json({ success: false, message: "Kachel konnte nicht gelöscht werden." });
  }
});

app.put("/api/admin/regelregal", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: "Keine Schule in der Sitzung." });
    }
    const url = normalizeHttpUrl(req.body?.url);
    if (url == null) {
      return res.json({
        success: false,
        message: "Bitte einen gültigen http- oder https-Link eintragen."
      });
    }
    const label = String(req.body?.label || "").trim().slice(0, 40) || "Regelregal";
    await pool.query(
      `
      UPDATE schools
      SET regelregal_url = $1, regelregal_label = $2
      WHERE id = $3
    `,
      [url || null, label, schoolId]
    );
    res.json({ success: true, regelregalUrl: url, regelregalLabel: label });
  } catch (err) {
    console.error("❌ PUT /api/admin/regelregal:", err);
    res.status(500).json({ success: false, message: "Link konnte nicht gespeichert werden." });
  }
});
// -------------------------------------------------------
// ADMIN – eigenes Passwort ändern
// -------------------------------------------------------
app.post("/api/admin/change-password", isAdmin, async (req, res) => {
  try {
    const adminId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.json({
        success: false,
        message: "Bitte alle Felder ausfüllen."
      });
    }

    // Aktuellen Admin holen
    const r = await pool.query(
      `
      SELECT password
      FROM users
      WHERE id=$1 AND school_id=$2 AND role='admin'
      `,
      [adminId, schoolId]
    );

    if (!r.rows.length) {
      return res.json({
        success: false,
        message: "Admin nicht gefunden."
      });
    }

    const verified = await verifyPassword(r.rows[0].password, currentPassword);
    if (!verified.ok) {
      return res.json({
        success: false,
        message: "Aktuelles Passwort ist falsch."
      });
    }

    const hashed = await hashPassword(newPassword);
    await pool.query(
      `
      UPDATE users
      SET password=$1, temp_password=NULL
      WHERE id=$2 AND school_id=$3 AND role='admin'
      `,
      [hashed, adminId, schoolId]
    );

    res.json({ success: true });

  } catch (err) {
    console.error("❌ Fehler beim Admin-Passwort-Update:", err);
    return res.status(500).json({
      success: false,
      message: "Serverfehler beim Passwort-Update."
    });
  }
});

// -------------------------------------------------------
// ROLE GUARDS
// -------------------------------------------------------
function isHtmlPageRequest(req) {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return false;
  // Teacher/Student-SPA immer als HTML behandeln (auch ohne Sec-Fetch-Mode, z. B. via Service Worker).
  if (
    req.path.startsWith("/teacher/") ||
    req.path === "/teacher" ||
    req.path.startsWith("/student/") ||
    req.path === "/admin" ||
    req.path.startsWith("/superadmin") ||
    req.path === "/login" ||
    req.path === "/first-login"
  ) {
    return true;
  }
  if (req.get("Sec-Fetch-Mode") === "navigate") return true;
  const accept = req.get("Accept") || "";
  return accept.includes("text/html");
}

function denyAccess(req, res) {
  if (isHtmlPageRequest(req)) {
    // Eingeloggt, aber falsche Shell → Rollen-Home (nicht /login, sonst Chrome-History-Bounce).
    // Rollen-Cookies: fehlt die Session dieser Shell, aber eine andere Rolle ist angemeldet,
    // dorthin – so bleibt „Admin-URL ohne Admin-Login“ nicht auf der Login-Seite hängen.
    // Direkt nach Logout dieser Rolle greift die Logout-Sperre vorher (→ /login).
    (async () => {
      try {
        const user = req.session?.user?.role ? req.session.user : await peekSessionUser(req);
        if (user?.role) return res.redirect(302, defaultPostLoginPath(user));
      } catch (err) {
        console.error("❌ denyAccess:", err);
      }
      return res.redirect(302, "/login");
    })();
    return;
  }
  return res.status(403).json({
    success: false,
    error: "Forbidden",
    message: "Keine Berechtigung – bitte neu einloggen."
  });
}

function isAdmin(req, res, next) {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id || sessionUser.role !== "admin") {
    return denyAccess(req, res);
  }
  if (sessionUser.school_id != null) {
    return next();
  }
  (async () => {
    try {
      const refreshed = await refreshSessionUserFromDb(req);
      if (refreshed.inactive) {
        req.session.user = null;
        return denyAccess(req, res);
      }
      const liveUser = refreshed.user;
      if (!liveUser || liveUser.role !== "admin") return denyAccess(req, res);
      if (refreshed.changed) {
        try {
          await saveSession(req);
        } catch (err) {
          console.error("❌ isAdmin save:", err);
        }
      }
      next();
    } catch (err) {
      console.error("❌ isAdmin:", err);
      return denyAccess(req, res);
    }
  })();
}

function isTeacher(req, res, next) {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id || !userCanAccessTeacherArea(sessionUser)) {
    return denyAccess(req, res);
  }
  if (sessionUser.school_id != null) {
    return next();
  }
  (async () => {
    try {
      const refreshed = await refreshSessionUserFromDb(req);
      if (refreshed.inactive) {
        req.session.user = null;
        return denyAccess(req, res);
      }
      const liveUser = refreshed.user;
      if (!liveUser || !userCanAccessTeacherArea(liveUser)) {
        return denyAccess(req, res);
      }
      if (refreshed.changed) {
        try {
          await saveSession(req);
        } catch (err) {
          console.error("❌ isTeacher save:", err);
        }
      }
      next();
    } catch (err) {
      console.error("❌ isTeacher:", err);
      return denyAccess(req, res);
    }
  })();
}

/** HTML /teacher* – nur role=teacher (Admin bleibt unter /admin). */
function isTeacherShell(req, res, next) {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id || !userCanAccessTeacherShell(sessionUser)) {
    return denyAccess(req, res);
  }
  if (sessionUser.school_id != null) {
    return next();
  }
  (async () => {
    try {
      const refreshed = await refreshSessionUserFromDb(req);
      if (refreshed.inactive) {
        req.session.user = null;
        return denyAccess(req, res);
      }
      const liveUser = refreshed.user;
      if (!liveUser || !userCanAccessTeacherShell(liveUser)) {
        return denyAccess(req, res);
      }
      if (refreshed.changed) {
        try {
          await saveSession(req);
        } catch (err) {
          console.error("❌ isTeacherShell save:", err);
        }
      }
      next();
    } catch (err) {
      console.error("❌ isTeacherShell:", err);
      return denyAccess(req, res);
    }
  })();
}

function isStudent(req, res, next) {
  if (!req.session?.user || req.session.user.role !== "student")
    return denyAccess(req, res);
  const classId = req.session.user.class_id;
  if (!classId) return next();
  (async () => {
    try {
      if (await isClassAccessLocked(classId)) {
        req.session.user = null;
        try {
          await saveSession(req);
        } catch (_) {}
        return denyAccess(req, res);
      }
      next();
    } catch (err) {
      console.error("❌ isStudent class lock:", err);
      return denyAccess(req, res);
    }
  })();
}

function isSuperadmin(req, res, next) {
  if (!req.session?.user || req.session.user.role !== "superadmin")
    return denyAccess(req, res);
  next();
}

registerGroupModeRoutes(app, {
  pool,
  isAdmin: isTeacher,
  isStudent,
  getStudentClassContext,
  getLevelChecksForClass,
  LOG_SUBJECTS,
  todayIsoDate,
  LEVEL_CHECK_TIERS,
  LEVEL_CHECK_TIER_LABELS
});

registerTeacherCoachingRoutes(app, {
  pool,
  isTeacher,
  isAdmin,
  isStudent,
  resolveSchoolDate,
  ensureColumn,
  getLevelChecksForClass,
  resolveCheckpointTypeLabel,
  formatGermanDate,
  publicImageUrl,
  getGradeRequirements
});

registerTeacherSetupRoutes(app, { pool, isTeacher });

registerTeacherDashboardRoutes(app, {
  pool,
  isTeacher,
  getLevelChecksForClass,
  getGradeRequirements,
  resolveSchoolDate
});

registerTeacherCockpitRoutes(app, {
  pool,
  isTeacher,
  isStudent,
  getLevelChecksForClass,
  getGradeRequirements,
  resolveSchoolDate,
  todayIsoDate,
  awardXp: awardLogbuchXP,
  getClassTotalXP,
  publicImageUrl
});

app.get("/api/student/test-clock", isStudent, async (req, res) => {
  try {
    const clock = await resolveStudentClock(pool, req.session.user.id);
    res.json({ success: true, ...publicClockPayload(clock) });
  } catch (err) {
    console.error("❌ GET /api/student/test-clock:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.get("/api/teacher/test-clock", isTeacher, async (req, res) => {
  try {
    const user = req.session.user;
    const classId = Number(req.query.classId);
    if (!classId || !(await teacherCanAccessClass(pool, user, classId))) {
      return res.status(403).json({ success: false, message: "Kein Zugriff auf diese Klasse." });
    }
    const allowed = await classAllowsTestClock(pool, classId);
    const clock = await resolveClassClock(pool, classId);
    res.json({
      success: true,
      allowed,
      ...publicClockPayload(clock, { allowed })
    });
  } catch (err) {
    console.error("❌ GET /api/teacher/test-clock:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/test-clock", isTeacher, async (req, res) => {
  try {
    const user = req.session.user;
    const classId = Number(req.body?.classId);
    if (!classId || !(await teacherCanAccessClass(pool, user, classId))) {
      return res.status(403).json({ success: false, message: "Kein Zugriff auf diese Klasse." });
    }
    if (!(await classAllowsTestClock(pool, classId))) {
      return res.status(400).json({
        success: false,
        message: "Testmodus gibt es nur für Klassen mit Testkonten."
      });
    }
    const clock = await applyTestClockAction(pool, {
      classId,
      schoolId: user.school_id,
      userId: user.id,
      body: req.body || {}
    });
    res.json({ success: true, allowed: true, ...publicClockPayload(clock, { allowed: true }) });
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error("❌ POST /api/teacher/test-clock:", err);
    res.status(status).json({ success: false, message: err.message || "Serverfehler" });
  }
});

registerCoachRoutes(app, { pool, isStudent });

registerTrainingRoutes(app, {
  pool,
  isStudent,
  isTeacher,
  teacherCanAccessClass,
  getLevelChecksForClass,
  recommendedTierCounts,
  writeLevelMark: upsertLevelCheckMark
});

registerEinstiegRoutes(app, {
  pool,
  isTeacher,
  teacherCanAccessClass,
  awardXp: awardLogbuchXP
});

// -------------------------------------------------------
// STUDENT: FIRST LOGIN – Passwort ändern
// -------------------------------------------------------
app.post("/api/first-login", isStudent, async (req, res) => {
  const studentId = req.session.user.id;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.json({
      success: false,
      message: "Bitte alle Felder ausfüllen."
    });
  }

  const r = await pool.query(
    "SELECT password,first_login FROM users WHERE id=$1",
    [studentId]
  );

  if (!r.rows.length) {
    return res.json({ success: false, message: "Benutzer nicht gefunden." });
  }

  const user = r.rows[0];

  if (!user.first_login) {
    return res.json({
      success: false,
      message: "Erst-Login bereits abgeschlossen."
    });
  }

  const verified = await verifyPassword(user.password, currentPassword);
  if (!verified.ok) {
    return res.json({
      success: false,
      message: "Aktuelles Einmalpasswort ist falsch."
    });
  }

  const hashed = await hashPassword(newPassword);
  await pool.query(
    "UPDATE users SET password=$1, first_login=FALSE, temp_password=NULL WHERE id=$2",
    [hashed, studentId]
  );

  res.json({ success: true });
});

// -------------------------------------------------------
// STUDENT: PROFIL + DASHBOARD
// -------------------------------------------------------
app.get("/api/student/me", isStudent, async (req, res) => {
  const id = req.session.user.id;

  const userData = await pool.query(
    `
    SELECT u.id,u.name,u.xp,u.character_id,u.level_id,u.school_id,
           u.has_seen_start_briefing,
           u.freedom_rank,u.freedom_rank_updated_at,
           u.class_id,
           COALESCE(u.beamer_name_ok, FALSE) AS beamer_name_ok,
           c.feature_modules AS class_feature_modules,
           l.name AS level_name,l.min_xp AS level_min_xp
    FROM users u
    LEFT JOIN levels l ON l.id = u.level_id
    LEFT JOIN classes c ON c.id = u.class_id
    WHERE u.id=$1
  `,
    [id]
  );

  const user = userData.rows[0];
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const freedomRank = serializeFreedomRank(user.freedom_rank);
  user.freedom_rank = freedomRank.id;
  user.freedom_rank_label = freedomRank.label;
  user.freedom_rank_icon = freedomRank.icon;
  user.freedom_rank_color = freedomRank.color;
  user.freedom_rank_symbol = freedomRank.symbol;
  user.beamer_name_ok = user.beamer_name_ok === true;
  user.beamerNameOk = user.beamer_name_ok;
  // Anzeige: Freiheitsrang statt XP-Levelname
  user.display_rank_label = freedomRank.label;
  let character = null;

  if (user.character_id) {
    const c = await pool.query(
      "SELECT id,name,image_url FROM characters WHERE id=$1",
      [user.character_id]
    );
    character = c.rows[0] || null;
  }

  // Traits & Items
  const TRAITS = [
    "Neugierig","Ausdauernd","Kreativ","Hilfsbereit","Strukturiert",
    "Ruhig","Zielstrebig","Analytisch","Teamorientiert","Sorgfältig",
    "Mutig","Risikofreudig","Optimistisch","Aufmerksam","Pragmatisch"
  ];

  const ITEMS = [
    "Zirkel der Präzision","Rechenamulett","Logikstein",
    "Zauberstift","Kompass","Rucksack","Lineal",
    "Lampe","Formelbuch"
  ];

  const pick3 = arr =>
    [...arr].sort(() => Math.random() - 0.5).slice(0, 3);

  const traitItem = await pool.query(
    "SELECT traits,items FROM users WHERE id=$1",
    [id]
  );

  let traits = traitItem.rows[0].traits;
  let items = traitItem.rows[0].items;

  if (!traits) {
    traits = pick3(TRAITS);
    await pool.query(
      "UPDATE users SET traits=$1 WHERE id=$2",
      [JSON.stringify(traits), id]
    );
  }

  if (!items) {
    items = pick3(ITEMS);
    await pool.query(
      "UPDATE users SET items=$1 WHERE id=$2",
      [JSON.stringify(items), id]
    );
  }

  // XP-Log
  const xpLog = await pool.query(
    `
    SELECT t.*, m.name AS mission_name
    FROM xp_transactions t
    LEFT JOIN missions m ON t.mission_id = m.id
    WHERE student_id=$1
    ORDER BY created_at DESC
  `,
    [id]
  );

  // XP pro Mission
  const xpPerMission = await pool.query(
    `
    SELECT mission_id, SUM(amount) AS total
    FROM xp_transactions
    WHERE student_id=$1 AND mission_id IS NOT NULL
    GROUP BY mission_id
  `,
    [id]
  );

  const xpByMission = {};
  xpPerMission.rows.forEach(r => {
    xpByMission[r.mission_id] = Number(r.total);
  });

  // Uploads
  const uploads = await pool.query(
    `
    SELECT su.*, m.name AS mission_name
    FROM student_uploads su
    LEFT JOIN missions m ON m.id = su.mission_id
    WHERE su.student_id=$1
    ORDER BY su.created_at DESC
  `,
    [id]
  );

  // Level-Liste
  const levels = await pool.query(
    `
    SELECT id,name,min_xp
    FROM levels
    WHERE school_id=$1
    ORDER BY min_xp ASC
  `,
    [user.school_id]
  );

  let regelregal = { url: "", label: "Regelregal" };
  try {
    regelregal = await getSchoolRegelregal(user.school_id);
  } catch (err) {
    console.error("❌ regelregal for student/me:", err);
  }

  const featureModules = normalizeFeatureModules(user.class_feature_modules);
  let einstieg = null;
  try {
    einstieg = await einstiegXpSummary(pool, id, user.class_id);
  } catch (err) {
    console.warn("einstieg xp summary:", err.message || err);
  }
  delete user.class_feature_modules;
  delete user.class_id;

  res.json({
    user,
    character,
    traits,
    items,
    einstieg,
    xp_log: xpLog.rows,
    uploads: uploads.rows,
    levels: levels.rows,
    xp_per_mission: xpByMission,
    freedomRanks: FREEDOM_RANKS.map(serializeFreedomRank),
    freedomRank,
    featureModules,
    featureModuleCatalog: featureModuleCatalog(),
    hasSeenStartBriefing: !!user.has_seen_start_briefing,
    regelregalUrl: regelregal.url,
    regelregalLabel: regelregal.label,
    testClock: publicClockPayload(await resolveStudentClock(pool, id))
  });
});

// Schüler dürfen den eigenen Freiheitsrang nicht ändern
app.patch("/api/student/me/freedom-rank", isStudent, (_req, res) => {
  res.status(403).json({
    success: false,
    message: "Freiheitsränge setzt nur die Lehrkraft."
  });
});
app.put("/api/student/me/freedom-rank", isStudent, (_req, res) => {
  res.status(403).json({
    success: false,
    message: "Freiheitsränge setzt nur die Lehrkraft."
  });
});
app.post("/api/student/me/freedom-rank", isStudent, (_req, res) => {
  res.status(403).json({
    success: false,
    message: "Freiheitsränge setzt nur die Lehrkraft."
  });
});

app.post("/api/student/start-briefing/complete", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    await pool.query(
      `UPDATE users SET has_seen_start_briefing = TRUE WHERE id = $1`,
      [studentId]
    );
    res.json({ success: true, hasSeenStartBriefing: true });
  } catch (err) {
    console.error("❌ /api/student/start-briefing/complete:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: SRL-Logbuch – Planen
// -------------------------------------------------------
/** Shared-Tablet: Host darf für Gruppenmitglied planen, wenn device_mode=shared. */
async function resolveSharedPlanTargetUserId(actorId, classId, schoolId, subject, forUserIdRaw) {
  const actor = Number(actorId);
  const requested = Number(forUserIdRaw);
  if (!Number.isFinite(requested) || requested <= 0 || requested === actor) {
    return { ok: true, planningUserId: actor, shared: false };
  }
  if (!classId || !subject) {
    return { ok: false, message: "Für diese Planung fehlt der Gruppenkontext." };
  }
  const gm = await pool.query(
    `
    SELECT gs.id, gms.device_mode
    FROM group_sessions gs
    JOIN group_mode_settings gms
      ON gms.class_id = gs.class_id
     AND lower(trim(gms.subject)) = lower(trim(gs.subject))
     AND gms.enabled = TRUE
     AND ($3::int IS NULL OR gms.school_id = $3 OR gms.school_id IS NULL)
    JOIN group_session_members target
      ON target.session_id = gs.id
     AND target.user_id = $4
     AND COALESCE(target.invite_status, 'accepted') = 'accepted'
    WHERE gs.class_id = $2
      AND lower(trim(gs.subject)) = lower(trim($5))
      AND (
        gs.host_user_id = $1
        OR EXISTS (
          SELECT 1 FROM group_session_members actor
          WHERE actor.session_id = gs.id
            AND actor.user_id = $1
            AND COALESCE(actor.invite_status, 'accepted') = 'accepted'
        )
      )
    ORDER BY
      CASE gs.status
        WHEN 'standing' THEN 0
        WHEN 'setup' THEN 1
        WHEN 'closed' THEN 3
        ELSE 2
      END,
      gs.updated_at DESC NULLS LAST
    LIMIT 1
  `,
    [actor, classId, schoolId, requested, subject]
  );
  const row = gm.rows[0];
  if (!row) {
    return { ok: false, message: "Diese Person gehört nicht zu eurer Gruppe." };
  }
  if (String(row.device_mode || "shared") === "personal") {
    return { ok: false, message: "In der Tabletklasse plant jede Person selbst." };
  }
  return { ok: true, planningUserId: requested, shared: true, sessionId: row.id };
}

/** Shared-Tablet: Log-Eintrag laden – eigener oder Gruppenmitglied (device_mode=shared). */
async function loadLogEntryForSharedActor(actorId, entryId) {
  const byId = await pool.query(
    `
    SELECT
      le.id, le.user_id, le.school_id, le.date, le.timeslot, le.subject, le.goal,
      le.what_goal_id, le.what_goal_text, le.how_goal_text, le.details_text,
      le.selected_level, le.level_goal_text, le.confidence_before,
      le.plan_b_strategy_text, le.work_goals, le.strategy,
      le.role_goal_text, le.role_goal_role_name, le.created_at,
      COALESCE(le.entry_kind, 'lesson') AS entry_kind,
      lc.selected_strategy_name AS check_strategy_name
    FROM log_entries le
    LEFT JOIN log_checks lc ON lc.log_entry_id = le.id
    WHERE le.id = $1
    LIMIT 1
  `,
    [entryId]
  );
  const row = byId.rows[0];
  if (!row) return { ok: false, message: "Lern-Eintrag nicht gefunden." };
  if (Number(row.user_id) === Number(actorId)) {
    return { ok: true, entry: row, ownerId: Number(row.user_id), shared: false };
  }
  const { classId, schoolId } = await getStudentClassContext(actorId);
  const resolved = await resolveSharedPlanTargetUserId(
    actorId,
    classId,
    schoolId,
    row.subject,
    row.user_id
  );
  if (!resolved.ok || Number(resolved.planningUserId) !== Number(row.user_id)) {
    return { ok: false, message: resolved.message || "Keine Berechtigung." };
  }
  return {
    ok: true,
    entry: row,
    ownerId: Number(row.user_id),
    shared: true,
    sessionId: resolved.sessionId || null
  };
}

app.get("/api/student/log/plan-context", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const date = await resolveSchoolDate(req, req.query.date);
    if (!date) return res.status(400).json({ error: "Ungültiges Datum" });

    const timeslot = req.query.timeslot || null;
    const subjectQuery = req.query.subject || null;
    const entryId = req.query.entryId || null;
    const isPractice =
      String(req.query.practice || "") === "1" ||
      String(req.query.entryKind || "").toLowerCase() === "practice";
    const weekday = weekdayFromIsoDate(date);

    const { classId, schoolId } = await getStudentClassContext(studentId);

    let timetable = [];
    if (classId && weekday && !isPractice) {
      timetable = await fetchTimetableForClassDay(classId, weekday);
    }

    const lockedSubjectEarly = isPractice
      ? null
      : timetableSubjectForSlot(timetable, timeslot);
    const subjectForTarget =
      lockedSubjectEarly ||
      (subjectQuery && LOG_SUBJECTS.includes(subjectQuery) ? subjectQuery : null);
    const targetResolve = isPractice
      ? { ok: true, planningUserId: studentId, shared: false }
      : await resolveSharedPlanTargetUserId(
          studentId,
          classId,
          schoolId,
          subjectForTarget,
          req.query.forUserId
        );
    if (!targetResolve.ok) {
      return res.status(403).json({ error: targetResolve.message || "Keine Berechtigung." });
    }
    const planningUserId = targetResolve.planningUserId;

    let existingEntry = null;
    if (entryId) {
      existingEntry = await findPlanLogEntry(planningUserId, { date, entryId });
    } else if (subjectQuery && LOG_SUBJECTS.includes(subjectQuery)) {
      existingEntry = await findPlanLogEntry(planningUserId, {
        date,
        subject: subjectQuery,
        timeslot: isPractice ? null : timeslot,
        entryKind: isPractice ? "practice" : "lesson"
      });
    }
    if (existingEntry) {
      existingEntry = await enrichPlanEntryForStudent(planningUserId, existingEntry, date);
      // Fremdplan am Shared-Tablet: nur lesen/übernehmen wenn bearbeitbar
      if (
        Number(planningUserId) !== Number(studentId) &&
        existingEntry &&
        existingEntry.canEdit === false
      ) {
        existingEntry = { ...existingEntry, canEdit: false, sharedReadOnly: true };
      }
    }

    const timetableSubjects = timetableSubjectsFromRows(timetable);
    const lockedSubject = isPractice ? null : timetableSubjectForSlot(timetable, timeslot);
    const subjectLocked = !!lockedSubject;
    let classChecks = [];
    let classTargetsByCheck = {};
    let nextStepsBySubject = {};
    let hasGoalsBySubject = {};
    if (classId) {
      try {
        classChecks = await getLevelChecksForClass(classId, schoolId, planningUserId);
        classTargetsByCheck = await fetchTargetGradesByCheck(
          planningUserId,
          classChecks.map((c) => c.id)
        );
        nextStepsBySubject = buildNextStepsBySubject(
          classChecks,
          classTargetsByCheck,
          date,
          await fitCheckDoneForStudent(planningUserId, classChecks)
        );
        for (const subject of LOG_SUBJECTS) {
          hasGoalsBySubject[subject] = subjectHasLearningGoals(classChecks, subject);
        }
      } catch (hintErr) {
        console.error("⚠️ nextSteps in plan-context:", hintErr);
      }
    }
    const primarySubject =
      LOG_SUBJECTS.find((subject) => {
        const rec = nextStepsBySubject[subject];
        return hasGoalsBySubject[subject] && rec && !rec.done;
      }) || null;
    let suggestedSubject = null;
    if (lockedSubject) {
      suggestedSubject = lockedSubject;
    } else if (subjectQuery && LOG_SUBJECTS.includes(subjectQuery)) {
      suggestedSubject = subjectQuery;
    } else if (primarySubject) {
      suggestedSubject = primarySubject;
    } else if (!isPractice && timetableSubjects.length) {
      suggestedSubject =
        timetableSubjects.find((subject) => hasGoalsBySubject[subject]) || timetableSubjects[0];
    }

    const socialUnlock = await getSocialFormUnlock(studentId, schoolId);
    const customLessonGoals = await fetchCustomSubjectLessonGoals(schoolId);
    const activeSubject = lockedSubject
      ? lockedSubject
      : subjectQuery && LOG_SUBJECTS.includes(subjectQuery)
        ? subjectQuery
        : suggestedSubject;

    let nextCheckpoint = null;
    let selectedCheckpoint = null;
    let checkpoints = [];
    let whatGoalOptions = [];
    let goalSource = "none";
    if (classId && activeSubject) {
      const checks = await getLevelChecksForClass(classId, schoolId, studentId);
      const checkpointIdQuery = req.query.checkpointId || null;
      const preferredCheckpointId =
        checkpointIdQuery || existingEntry?.checkpoint_id || null;
      const picked = collectWhatGoalsForPlan(
        checks,
        activeSubject,
        preferredCheckpointId
      );
      nextCheckpoint = picked.checkpoint;
      selectedCheckpoint = picked.checkpoint
        ? serializePlanCheckpoint(picked.checkpoint)
        : null;
      checkpoints = (picked.checkpoints || []).map(serializePlanCheckpoint);
      whatGoalOptions = picked.options;
      goalSource = picked.goalSource;
    }

    let howGoals = [
      ...(activeSubject
        ? lessonGoalsForSubject(customLessonGoals, activeSubject)
        : LOG_HOW_GOALS)
    ];

    let previousSuggestion = null;
    if (activeSubject && !existingEntry) {
      previousSuggestion = await fetchPreviousPlanSuggestion(
        planningUserId,
        activeSubject,
        date
      );
    }

    // Gruppenmodus: Kontext für Plan (Rollen/Mitglieder) – Ziele bleiben im Plan
    let groupContext = null;
    let roleWasGoalOptions = [];
    if (!isPractice && classId && activeSubject) {
      try {
        const gmEnabled = await pool.query(
          `
          SELECT id, device_mode, min_members, max_members
          FROM group_mode_settings
          WHERE class_id = $1
            AND enabled = TRUE
            AND lower(trim(subject)) = lower(trim($2))
            AND ($3::int IS NULL OR school_id = $3 OR school_id IS NULL)
          LIMIT 1
        `,
          [classId, activeSubject, schoolId]
        );
        if (gmEnabled.rows[0]) {
          const settingsId = gmEnabled.rows[0].id;
          const sess = await pool.query(
            `
            SELECT gs.id, gs.status, gs.session_kind, gs.setup_step, gs.group_name
            FROM group_sessions gs
            LEFT JOIN group_session_members gsm
              ON gsm.session_id = gs.id AND gsm.user_id = $2
            WHERE gs.class_id = $1
              AND gs.status <> 'closed'
              AND lower(trim(gs.subject)) = lower(trim($3))
              AND (gs.host_user_id = $2 OR gsm.user_id IS NOT NULL)
            ORDER BY
              CASE gs.status WHEN 'standing' THEN 0 WHEN 'setup' THEN 1 ELSE 2 END,
              CASE COALESCE(gs.session_kind, 'roster') WHEN 'roster' THEN 0 ELSE 1 END,
              gs.updated_at DESC NULLS LAST
            LIMIT 1
          `,
            [classId, studentId, activeSubject]
          );
          const session = sess.rows[0] || null;
          let members = [];
          let myRoles = [];
          let roleWasGoals = [];
          let roleHowGoals = [];
          if (session) {
            const memRes = await pool.query(
              `
              SELECT id, user_id, display_name_snapshot, invite_status,
                     COALESCE(absent, FALSE) AS absent
              FROM group_session_members
              WHERE session_id = $1
              ORDER BY sort_order ASC, id ASC
            `,
              [session.id]
            );
            members = memRes.rows
              .filter((m) => String(m.invite_status || "accepted") !== "pending")
              .map((m) => ({
                userId: m.user_id,
                displayName: m.display_name_snapshot,
                isMe: Number(m.user_id) === Number(studentId),
                isPlanningTarget: Number(m.user_id) === Number(planningUserId),
                memberId: m.id,
                absent: !!m.absent,
                roles: []
              }));
            const planMember =
              members.find((m) => Number(m.userId) === Number(planningUserId)) ||
              members.find((m) => m.isMe);
            if (planMember) {
              const roleRes = await pool.query(
                `
                SELECT role_id, role_name_snapshot, role_description_snapshot
                FROM group_session_member_roles
                WHERE member_id = $1
              `,
                [planMember.memberId]
              );
              myRoles = roleRes.rows.map((r) => ({
                id: r.role_id,
                name: r.role_name_snapshot,
                description: r.role_description_snapshot || ""
              }));
              const roleIds = myRoles.map((r) => r.id).filter(Boolean);
              if (roleIds.length) {
                const goalsRes = await pool.query(
                  `
                  SELECT id, role_id, goal_type, text, active
                  FROM group_mode_role_goals
                  WHERE role_id = ANY($1::uuid[])
                    AND active IS DISTINCT FROM FALSE
                  ORDER BY sort_order ASC, id ASC
                `,
                  [roleIds]
                );
                const roleNameById = new Map(myRoles.map((r) => [String(r.id), r.name]));
                for (const g of goalsRes.rows) {
                  const item = {
                    id: g.id,
                    text: g.text,
                    roleId: g.role_id,
                    roleName: roleNameById.get(String(g.role_id)) || "",
                    source: "group_role"
                  };
                  if (String(g.goal_type).toUpperCase() === "WIE") roleHowGoals.push(item);
                  else roleWasGoals.push(item);
                }
              }
            }
            // Rollen an alle Mitglieder (id + Name für Shared-Handoff)
            if (members.length) {
              const allIds = members.map((m) => m.memberId);
              const allRoles = await pool.query(
                `
                SELECT member_id, role_id, role_name_snapshot
                FROM group_session_member_roles
                WHERE member_id = ANY($1::uuid[])
              `,
                [allIds]
              );
              const byMember = {};
              for (const r of allRoles.rows) {
                const k = String(r.member_id);
                if (!byMember[k]) byMember[k] = [];
                byMember[k].push({
                  id: r.role_id,
                  name: r.role_name_snapshot || ""
                });
              }
              // Shared-Tablet: wer hat für diese Stunde schon ein Tagesziel? (schnelles Weitergeben)
              let plannedIds = new Set();
              try {
                const planned = await pool.query(
                  `
                  SELECT DISTINCT user_id
                  FROM log_entries
                  WHERE user_id = ANY($1::int[])
                    AND date = $2
                    AND subject = $3
                    AND COALESCE(entry_kind, 'lesson') = 'lesson'
                    AND (
                      $4::text IS NULL
                      OR timeslot IS NULL
                      OR timeslot = $4
                    )
                `,
                  [members.map((m) => Number(m.userId)), date, activeSubject, timeslot || null]
                );
                plannedIds = new Set(planned.rows.map((r) => Number(r.user_id)));
              } catch (plannedErr) {
                console.error("⚠️ group members hasPlan:", plannedErr);
              }
              for (const m of members) {
                m.roles = byMember[String(m.memberId)] || [];
                m.hasPlan = plannedIds.has(Number(m.userId));
                // Fehlt zählt für die Plan-Phase als erledigt (Gruppe nicht blockieren)
                m.planPhaseDone = m.hasPlan || !!m.absent;
                delete m.memberId;
              }
            }
          }
          const status = session ? String(session.status || "") : null;
          const kind = session?.session_kind === "work" ? "work" : "roster";
          // Gruppe fertig = Mitglieder stehen (Rollen kommen in Mein Tag)
          const iAmMember = members.some((m) => m.isMe);
          const ready =
            !!session &&
            iAmMember &&
            (status === "standing" ||
              status === "closed" ||
              (kind === "work" && status !== "setup") ||
              (status === "setup" &&
                !["members"].includes(String(session.setup_step || "members"))) ||
              // Genug angenommene Mitglieder reichen – Rollen werden hier in Mein Tag vergeben
              (status === "setup" &&
                kind === "roster" &&
                members.length >= (Number(gmEnabled.rows[0].min_members) || 2)) ||
              // Schon in einer Gruppe: nicht erneut „Gruppe bilden“
              iAmMember);
          let availableRoles = [];
          try {
            const roleDefs = await pool.query(
              `
              SELECT id, name, description, sort_order, active
              FROM group_mode_roles
              WHERE settings_id = $1 AND active IS DISTINCT FROM FALSE
              ORDER BY sort_order ASC, id ASC
            `,
              [settingsId]
            );
            const roleIds = roleDefs.rows.map((r) => r.id);
            let goalsByRole = {};
            if (roleIds.length) {
              const gRes = await pool.query(
                `
                SELECT id, role_id, goal_type, text
                FROM group_mode_role_goals
                WHERE role_id = ANY($1::uuid[])
                  AND active IS DISTINCT FROM FALSE
                ORDER BY sort_order ASC, id ASC
              `,
                [roleIds]
              );
              for (const g of gRes.rows) {
                const k = String(g.role_id);
                if (!goalsByRole[k]) goalsByRole[k] = { was: [], how: [] };
                const item = { id: g.id, text: g.text };
                if (String(g.goal_type).toUpperCase() === "WIE") goalsByRole[k].how.push(item);
                else goalsByRole[k].was.push(item);
              }
            }
            // Wer hat welche Rolle schon (gleiche Rolle mehrfach ok)
            const holdersByRole = {};
            if (session && members.length) {
              const holdRes = await pool.query(
                `
                SELECT r.role_id, m.user_id, m.display_name_snapshot
                FROM group_session_member_roles r
                JOIN group_session_members m ON m.id = r.member_id
                WHERE m.session_id = $1
                  AND COALESCE(m.invite_status, 'accepted') = 'accepted'
              `,
                [session.id]
              );
              for (const h of holdRes.rows) {
                const k = String(h.role_id);
                if (!holdersByRole[k]) holdersByRole[k] = [];
                holdersByRole[k].push({
                  userId: h.user_id,
                  displayName: h.display_name_snapshot,
                  isMe: Number(h.user_id) === Number(studentId)
                });
              }
            }
            availableRoles = roleDefs.rows.map((r) => ({
              id: r.id,
              name: r.name,
              description: r.description || "",
              wasGoals: (goalsByRole[String(r.id)] || {}).was || [],
              howGoals: (goalsByRole[String(r.id)] || {}).how || [],
              holders: holdersByRole[String(r.id)] || []
            }));
          } catch (roleListErr) {
            console.error("⚠️ availableRoles:", roleListErr);
          }
          groupContext = {
            enabled: true,
            hasGroup: !!session && members.some((m) => m.isMe),
            needsSetup: !ready,
            ready,
            needsRole: ready && availableRoles.length > 0 && myRoles.length === 0,
            subject: activeSubject,
            deviceMode:
              gmEnabled.rows[0].device_mode === "personal" ? "personal" : "shared",
            sessionId: session?.id || null,
            status,
            sessionKind: session ? kind : null,
            groupName: session?.group_name || null,
            members,
            myRoles,
            availableRoles,
            roleWasGoals,
            roleHowGoals,
            allowMultiRoles: true,
            planningUserId
          };
          // Unterthema (Levelplan) und Was-Ziel zur Rolle sind getrennte Auswahlen.
          // Nur wenn der Levelplan keine Unterthemen liefert, dienen Rollenziele als Tagesziel (Fallback).
          if (roleWasGoals.length) {
            if (!whatGoalOptions.length) {
              for (const g of roleWasGoals) {
                if (!g.id) continue;
                whatGoalOptions.push({
                  id: g.id,
                  text: `${g.text}${g.roleName ? ` (${g.roleName})` : ""}`,
                  roleName: g.roleName,
                  source: "group_role",
                  rookieGoalText: g.text,
                  operatorGoalText: g.text,
                  streetLegendGoalText: g.text
                });
              }
              goalSource = "group_role";
            } else {
              roleWasGoalOptions = roleWasGoals
                .filter((g) => g.id)
                .map((g) => ({
                  id: g.id,
                  text: g.text,
                  roleId: g.roleId || null,
                  roleName: g.roleName || ""
                }));
            }
          }
          if (roleHowGoals.length) {
            const howSet = new Set((howGoals || []).map((h) => String(h).trim()));
            for (const g of roleHowGoals) {
              const t = String(g.text || "").trim();
              if (t && !howSet.has(t)) {
                howSet.add(t);
                howGoals.push(t);
              }
            }
          }
        }
      } catch (gmCtxErr) {
        console.error("⚠️ group context in plan-context:", gmCtxErr);
      }
    }

    try {
      const maps = await cityMapsForGoals(
        pool,
        planningUserId,
        (whatGoalOptions || []).map((o) => o.id)
      );
      whatGoalOptions = (whatGoalOptions || []).map((o) => ({
        ...o,
        cityMap: maps.get(String(o.id)) || null
      }));
    } catch (cityErr) {
      console.error("⚠️ Stadtkarte in plan-context:", cityErr.message || cityErr);
    }

    let nextStep = null;
    let lastWorked = null;
    if (classId && activeSubject) {
      try {
        const checksForStep = classChecks.length
          ? classChecks
          : await getLevelChecksForClass(classId, schoolId, planningUserId);
        const targetsForStep = classChecks.length
          ? classTargetsByCheck
          : await fetchTargetGradesByCheck(
              planningUserId,
              checksForStep.map((c) => c.id)
            );
        nextStep = buildNextStepForSubject(
          checksForStep,
          targetsForStep,
          activeSubject,
          date,
          await fitCheckDoneForStudent(planningUserId, checksForStep)
        );
        lastWorked = await lastWorkedGoalForSubject(planningUserId, activeSubject);
        if (lastWorked?.goalId) {
          const currentIds = new Set(
            (whatGoalOptions || [])
              .filter((g) => (g.planGroup || "aktuell") === "aktuell")
              .map((g) => String(g.id))
          );
          if (!currentIds.has(String(lastWorked.goalId))) lastWorked = null;
        }
      } catch (stepErr) {
        console.error("⚠️ naechsterSchritt in plan-context:", stepErr);
      }
    }

    res.json({
      date,
      weekday,
      timetable,
      subjects: LOG_SUBJECTS,
      timetableSubjects,
      suggestedSubject,
      socialUnlock,
      existingEntry,
      previousSuggestion,
      hasClass: !!classId,
      howGoals,
      levelOptions: (classId ? await getClassActiveLevels(classId) : [...DEFAULT_ACTIVE_LEVELS]).map(
        (tier) => ({
          value: tier,
          label: ACTIVE_LEVEL_LABELS[tier] || LEVEL_CHECK_TIER_LABELS[tier] || tier
        })
      ),
      goalSource,
      checkpoints,
      selectedCheckpoint,
      nextCheckpoint: selectedCheckpoint,
      whatGoalOptions,
      roleWasGoalOptions,
      subjectLocked,
      lockedSubject,
      groupContext,
      practice: isPractice,
      entryKind: isPractice ? "practice" : "lesson",
      actorUserId: studentId,
      planningUserId,
      hasLearningGoals: (whatGoalOptions || []).some((g) => g.source !== "group_role"),
      nextStep,
      lastWorked,
      nextStepsBySubject,
      hasGoalsBySubject
    });
  } catch (err) {
    console.error("❌ /api/student/log/plan-context:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/log/plan", isStudent, async (req, res) => {
  try {
    const actorId = req.session.user.id;
    const schoolId = req.session.user.school_id;

    const date = await resolveSchoolDate(req, req.body.date);
    if (!date) {
      return res.json({ success: false, message: "Ungültiges Datum." });
    }

    const {
      timeslot = null,
      subject,
      goal,
      checkpointId = null,
      checkpointTitle = null,
      whatGoalId = null,
      whatGoalText = null,
      selectedLevel = null,
      howGoalText = null,
      detailsText = null,
      workGoals = [],
      socialForm = null,
      strategy = null,
      confidenceBefore = null,
      freitext = null,
      planBStrategyText = null,
      forUserId = null,
      roleGoalId = null,
      practice = false,
      entryKind: entryKindRaw = null
    } = req.body;

    if (!subject || !LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Bitte ein gültiges Fach wählen." });
    }

    const isPractice =
      practice === true ||
      practice === 1 ||
      practice === "1" ||
      String(entryKindRaw || "").toLowerCase() === "practice";
    const entryKind = isPractice ? "practice" : "lesson";
    const slotForSave = isPractice ? null : timeslot || null;

    const { classId, schoolId: classSchoolId } = await getStudentClassContext(actorId);
    const targetResolve = isPractice
      ? { ok: true, planningUserId: actorId, shared: false }
      : await resolveSharedPlanTargetUserId(
          actorId,
          classId,
          classSchoolId || schoolId,
          subject,
          forUserId
        );
    if (!targetResolve.ok) {
      return res.json({ success: false, message: targetResolve.message || "Keine Berechtigung." });
    }
    const studentId = targetResolve.planningUserId;
    const targetCtx = await getStudentClassContext(studentId);
    const targetSchoolId = targetCtx.schoolId || classSchoolId || schoolId;

    if (!isPractice && timeslot) {
      const weekday = weekdayFromIsoDate(date);
      if (classId && weekday) {
        const timetable = await fetchTimetableForClassDay(classId, weekday);
        const expectedSubject = timetableSubjectForSlot(timetable, timeslot);
        if (expectedSubject && subject !== expectedSubject) {
          return res.json({
            success: false,
            message: "Das Fach ist für diese Stunde fest vorgegeben."
          });
        }
      }
    }

    // „Ich starte so“ / Wie-Ziele sind optional – nur howGoalText prüfen, nicht goal/Was-Text
    const howGoals = normalizeMultiSelectValue(howGoalText);
    const normalizedHowGoal = joinMultiSelectValue(howGoals);
    const effectiveSchoolId = targetSchoolId || schoolId;
    const allowedHowGoals = [
      ...((await getLessonGoalsForSubject(effectiveSchoolId, subject)) || [])
    ];
    // Rollenziele aus Gruppenmodus zusätzlich erlauben (gleiche Rolle/Thema in der Gruppe OK)
    if (classId) {
      try {
        const roleHow = await pool.query(
          `
          SELECT g.text
          FROM group_session_members gsm
          JOIN group_sessions gs ON gs.id = gsm.session_id
          JOIN group_session_member_roles r ON r.member_id = gsm.id
          JOIN group_mode_role_goals g ON g.role_id = r.role_id
          WHERE gsm.user_id = $1
            AND gs.class_id = $2
            AND lower(trim(gs.subject)) = lower(trim($3))
            AND gs.status <> 'closed'
            AND COALESCE(gsm.invite_status, 'accepted') = 'accepted'
            AND g.goal_type = 'WIE'
            AND g.active IS DISTINCT FROM FALSE
        `,
          [studentId, classId, subject]
        );
        for (const row of roleHow.rows) {
          const t = String(row.text || "").trim();
          if (t && !allowedHowGoals.includes(t)) allowedHowGoals.push(t);
        }
      } catch (_) {}
      await addTopicStrategiesToAllowed(
        allowedHowGoals,
        classId,
        classSchoolId || schoolId,
        studentId,
        subject
      );
    }
    if (howGoals.length && !areAllowedHowGoals(howGoals, allowedHowGoals)) {
      return res.json({
        success: false,
        message: "Bitte höchstens 3 gültige Wie-Ziele wählen."
      });
    }

    let validWhatGoalOptions = [];
    let roleWasGoals = [];
    let nextCheckpoint = null;
    let goalSource = "none";
    if (classId) {
      const checks = await getLevelChecksForClass(classId, classSchoolId, studentId);
      const planCheckpoints = listPlanCheckpointsForSubject(checks, subject);
      if (planCheckpoints.length && checkpointId) {
        const validCp = planCheckpoints.find(
          (c) => String(c.id) === String(checkpointId)
        );
        if (!validCp) {
          return res.json({
            success: false,
            message: "Bitte einen gültigen Nachweis wählen."
          });
        }
      }
      const picked = collectWhatGoalsForPlan(checks, subject, checkpointId || null);
      validWhatGoalOptions = picked.options;
      nextCheckpoint = picked.checkpoint;
      goalSource = picked.goalSource;
      roleWasGoals = isPractice
        ? []
        : await fetchRoleWasGoalsForStudent(studentId, classId, subject);
      // Nur ohne Levelplan-Unterthemen: Rollenziele wie früher als Tagesziel erlauben
      if (!validWhatGoalOptions.length && roleWasGoals.length) {
        for (const g of roleWasGoals) {
          validWhatGoalOptions.push({
            id: g.id,
            text: g.text,
            roleName: g.roleName,
            source: "group_role",
            rookieGoalText: g.text,
            operatorGoalText: g.text,
            streetLegendGoalText: g.text
          });
        }
        goalSource = "group_role";
      }
    }

    const whatById = new Map(validWhatGoalOptions.map((g) => [String(g.id), g]));
    const cleanWhatGoalId =
      typeof whatGoalId === "string" || typeof whatGoalId === "number"
        ? String(whatGoalId)
        : null;

    if (!cleanWhatGoalId || !whatById.has(cleanWhatGoalId)) {
      if (goalSource === "checkpoint_empty") {
        return res.json({
          success: false,
          message: "Für diesen Nachweis wurden noch keine Ziele hinterlegt."
        });
      }
      if (!validWhatGoalOptions.length) {
        return res.json({
          success: false,
          message: "Für dieses Fach sind noch keine Ziele angelegt."
        });
      }
      return res.json({
        success: false,
        message: "Bitte ein Was-Ziel aus dem Levelplan wählen."
      });
    }

    const goalOption = whatById.get(cleanWhatGoalId);
    const finalWhatGoalId = cleanWhatGoalId;
    const finalWhatGoalText = String(goalOption.text || "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim() || goalOption.text;

    const roleGoalPick = resolveRoleGoalSelection(
      roleWasGoals,
      roleGoalId,
      goalOption.source === "group_role"
    );
    if (!roleGoalPick.ok) {
      return res.json({ success: false, message: roleGoalPick.message });
    }
    const chosenRoleGoal = roleGoalPick.roleGoal;

    const normalizedLevel = String(selectedLevel || "").toLowerCase();
    if (!isMarkableActiveLevel(normalizedLevel)) {
      return res.json({ success: false, message: "Bitte ein Was-Ziel wählen." });
    }

    const finalLevelGoalText =
      levelGoalTextForOption(goalOption, normalizedLevel) ||
      (goalOption.source === "group_role" ? finalWhatGoalText : null) ||
      (chosenRoleGoal ? String(chosenRoleGoal.text || "").trim() : null);
    if (!finalLevelGoalText) {
      return res.json({
        success: false,
        message: "Für dieses Was-Ziel wurde noch kein Text hinterlegt."
      });
    }
    // goal ist NOT NULL – ohne „Ich starte so“ Was-/Levelziel als Fallback
    const storedGoalText =
      normalizedHowGoal || finalLevelGoalText || finalWhatGoalText || "Tagesziel";

    const cleanWorkGoals = Array.isArray(workGoals)
      ? workGoals.filter((g) => LOG_WORK_GOALS.includes(g))
      : [];

    if (socialForm && !LOG_SOCIAL_FORMS.includes(socialForm)) {
      return res.json({ success: false, message: "Ungültige Sozialform." });
    }

    if (socialForm === "gruppe" || socialForm === "frei") {
      const unlock = await getSocialFormUnlock(studentId, targetSchoolId);
      if (socialForm === "gruppe" && !unlock.gruppe) {
        return res.json({
          success: false,
          message: "Gruppe ist erst ab Level Operator freigeschaltet."
        });
      }
      if (socialForm === "frei" && !unlock.frei) {
        return res.json({
          success: false,
          message: "Frei ist erst ab Level Street Legend freigeschaltet."
        });
      }
    }

    const strategyList = normalizeStrategiesInput(strategy);
    if (strategyList.length && !areAllowedStrategies(strategyList)) {
      return res.json({ success: false, message: "Bitte gültige Kontroll-Strategien wählen." });
    }
    const normalizedStrategy = joinMultiSelectValue(strategyList);

    const confidence =
      confidenceBefore === null || confidenceBefore === undefined
        ? null
        : Number(confidenceBefore);
    if (
      confidence !== null &&
      (!Number.isInteger(confidence) || confidence < 1 || confidence > 5)
    ) {
      return res.json({
        success: false,
        message: "Selbstwirksamkeit muss zwischen 1 und 5 liegen."
      });
    }

    const cleanDetailsText =
      typeof detailsText === "string" && detailsText.trim()
        ? detailsText.trim().slice(0, 100)
        : typeof freitext === "string" && freitext.trim()
          ? freitext.trim().slice(0, 100)
          : null;

    const parsedPlanB = parsePlanBStrategyText(planBStrategyText);
    if (parsedPlanB && parsedPlanB.error) {
      return res.json({ success: false, message: parsedPlanB.error });
    }

    const finalCheckpointId = nextCheckpoint?.id || null;
    const finalCheckpointTitle = nextCheckpoint
      ? `${resolveCheckpointTypeLabel(nextCheckpoint.checkpointType, nextCheckpoint.checkpointTypeLabel)}: ${nextCheckpoint.name}`
      : typeof checkpointTitle === "string" && checkpointTitle.trim()
        ? checkpointTitle.trim().slice(0, 200)
        : null;

    const existing = await findPlanLogEntry(studentId, {
      date,
      subject,
      timeslot: slotForSave,
      entryKind
    });

    if (existing) {
      if (!(await planEntryCanEdit(studentId, existing, date))) {
        return res.json({
          success: false,
          message: isPractice
            ? "Für dieses Fach hast du heute schon ein Übungsziel – nur Ansicht möglich."
            : "Für diese Stunde ist bereits ein Tagesziel gespeichert – nur Ansicht möglich.",
          entryId: existing.id,
          readOnly: true,
          planningUserId: studentId,
          sharedHandoff: !!targetResolve.shared
        });
      }
      // Bereits vorhanden und noch editierbar → aktualisieren (z. B. Shared-Tablet erneut speichern)
      const upd = await pool.query(
        `
        UPDATE log_entries
        SET
          subject = $1,
          goal = $2,
          work_goals = $3::jsonb,
          social_form = $4,
          strategy = $5,
          confidence_before = $6,
          freitext = $7,
          checkpoint_id = $8,
          checkpoint_title = $9,
          what_goal_id = $10,
          what_goal_text = $11,
          how_goal_text = $12,
          details_text = $13,
          selected_level = $14,
          level_goal_text = $15,
          plan_b_strategy_text = $16,
          role_goal_id = $17,
          role_goal_text = $18,
          role_goal_role_name = $19,
          entry_kind = $20,
          timeslot = $21
        WHERE id = $22 AND user_id = $23
        RETURNING id, created_at
      `,
        [
          subject,
          storedGoalText,
          JSON.stringify(cleanWorkGoals),
          socialForm || null,
          normalizedStrategy,
          confidence,
          cleanDetailsText,
          finalCheckpointId,
          finalCheckpointTitle,
          finalWhatGoalId,
          finalWhatGoalText,
          normalizedHowGoal,
          cleanDetailsText,
          normalizedLevel,
          finalLevelGoalText,
          parsedPlanB,
          chosenRoleGoal ? chosenRoleGoal.id : null,
          chosenRoleGoal ? chosenRoleGoal.text : null,
          chosenRoleGoal ? chosenRoleGoal.roleName || null : null,
          entryKind,
          slotForSave,
          existing.id,
          studentId
        ]
      );
      await onPlanSaved(pool, {
        studentId,
        schoolId: targetSchoolId,
        classId: targetCtx.classId || classId,
        subject,
        goalId: finalWhatGoalId
      });
      return res.json({
        success: true,
        entry: upd.rows[0],
        xpAwarded: 0,
        updated: true,
        planningUserId: studentId,
        sharedHandoff: Number(studentId) !== Number(actorId),
        practice: isPractice,
        entryKind
      });
    }

    const insertRes = await pool.query(
      `
      INSERT INTO log_entries (
        user_id, school_id, date, timeslot, subject, goal,
        work_goals, social_form, strategy, confidence_before, freitext,
        checkpoint_id, checkpoint_title, what_goal_id, what_goal_text,
        how_goal_text, details_text, selected_level, level_goal_text,
        plan_b_strategy_text, role_goal_id, role_goal_text, role_goal_role_name,
        entry_kind
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
      RETURNING id, created_at
    `,
      [
        studentId,
        targetSchoolId,
        date,
        slotForSave,
        subject,
        storedGoalText,
        JSON.stringify(cleanWorkGoals),
        socialForm || null,
        normalizedStrategy,
        confidence,
        cleanDetailsText,
        finalCheckpointId,
        finalCheckpointTitle,
        finalWhatGoalId,
        finalWhatGoalText,
        normalizedHowGoal,
        cleanDetailsText,
        normalizedLevel,
        finalLevelGoalText,
        parsedPlanB,
        chosenRoleGoal ? chosenRoleGoal.id : null,
        chosenRoleGoal ? chosenRoleGoal.text : null,
        chosenRoleGoal ? chosenRoleGoal.roleName || null : null,
        entryKind
      ]
    );

    let xpAwarded = 0;
    try {
      await awardLogbuchXP(studentId, LOGBUCH_XP.plan, "logbuch_plan", targetSchoolId);
      xpAwarded = LOGBUCH_XP.plan;
    } catch (xpErr) {
      console.error("⚠️ plan XP:", xpErr);
    }

    // Tagesziel gesetzt → Abwesenheit für diese Session zurücksetzen
    if (targetResolve.sessionId) {
      try {
        await pool.query(
          `
          UPDATE group_session_members
          SET absent = FALSE, updated_at = NOW()
          WHERE session_id = $1 AND user_id = $2 AND absent IS DISTINCT FROM FALSE
        `,
          [targetResolve.sessionId, studentId]
        );
      } catch (absErr) {
        console.error("⚠️ clear absent after plan:", absErr);
      }
    }

    let cityMap = null;
    try {
      if (finalWhatGoalId) {
        const maps = await cityMapsForGoals(pool, studentId, [finalWhatGoalId]);
        cityMap = maps.get(String(finalWhatGoalId)) || null;
      }
    } catch (cityErr) {
      console.error("⚠️ Stadtkarte nach Plan-Speichern:", cityErr.message || cityErr);
    }

    await onPlanSaved(pool, {
      studentId,
      schoolId: targetSchoolId,
      classId: targetCtx.classId || classId,
      subject,
      goalId: finalWhatGoalId
    });

    res.json({
      success: true,
      entry: insertRes.rows[0],
      xpAwarded,
      planningUserId: studentId,
      sharedHandoff: Number(studentId) !== Number(actorId),
      practice: isPractice,
      entryKind,
      cityMap
    });
  } catch (err) {
    console.error("❌ /api/student/log/plan:", err);
    const raw = String(err?.message || "");
    let message = "Serverfehler beim Speichern.";
    if (/invalid input syntax for type uuid/i.test(raw)) {
      message = "Ungültige Ziel-ID – bitte Unterthema und Was-Ziel neu wählen.";
    } else if (/null value/i.test(raw) && /goal/i.test(raw)) {
      message = "Tagesziel-Text fehlt – bitte die Schritte erneut durchgehen.";
    } else if (/duplicate key|unique constraint/i.test(raw)) {
      message = "Für diese Stunde gibt es schon ein Tagesziel.";
    }
    res.status(500).json({ success: false, message });
  }
});

app.patch("/api/student/log/plan/:entryId", isStudent, async (req, res) => {
  try {
    const actorId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const entryId = req.params.entryId;

    const byId = await pool.query(
      `SELECT ${PLAN_ENTRY_FIELDS} FROM log_entries WHERE id=$1 LIMIT 1`,
      [entryId]
    );
    const existing = byId.rows[0] || null;
    if (!existing) {
      return res.json({ success: false, message: "Tagesziel nicht gefunden." });
    }

    const {
      subject = existing.subject,
      goal,
      checkpointId = null,
      checkpointTitle = null,
      whatGoalId = null,
      selectedLevel = null,
      howGoalText = null,
      detailsText = null,
      workGoals = [],
      socialForm = null,
      strategy = null,
      confidenceBefore = null,
      freitext = null,
      planBStrategyText = null,
      roleGoalId = null,
      forUserId = null
    } = req.body;

    if (!subject || !LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Bitte ein gültiges Fach wählen." });
    }

    const { classId, schoolId: classSchoolId } = await getStudentClassContext(actorId);
    const wantedOwner =
      forUserId != null && forUserId !== ""
        ? Number(forUserId)
        : Number(existing.user_id);
    const targetResolve = await resolveSharedPlanTargetUserId(
      actorId,
      classId,
      classSchoolId || schoolId,
      subject,
      Number.isFinite(wantedOwner) && wantedOwner > 0 ? wantedOwner : existing.user_id
    );
    if (!targetResolve.ok) {
      return res.json({ success: false, message: targetResolve.message || "Keine Berechtigung." });
    }
    const studentId = targetResolve.planningUserId;
    if (Number(existing.user_id) !== Number(studentId)) {
      return res.json({
        success: false,
        message: "Dieses Tagesziel gehört nicht zur gewählten Person."
      });
    }

    const date =
      normalizeIsoDate(existing.date) || (await resolveSchoolDate(req, req.body.date));
    if (!(await planEntryCanEdit(studentId, existing, date))) {
      return res.json({
        success: false,
        message: "Dieses Tagesziel kann nicht mehr bearbeitet werden.",
        readOnly: true,
        entryId: existing.id
      });
    }

    // Wie-Ziele optional – nur howGoalText, nicht goal/Was-Text als Wie-Ziel werten
    const howGoals = normalizeMultiSelectValue(howGoalText);
    const normalizedHowGoal = joinMultiSelectValue(howGoals);
    const targetCtx = await getStudentClassContext(studentId);
    const effectiveSchoolId = targetCtx.schoolId || classSchoolId || schoolId;
    const allowedHowGoals = await getLessonGoalsForSubject(effectiveSchoolId, subject);
    const ownerClassIdForHow = targetCtx.classId || classId;
    if (ownerClassIdForHow) {
      await addTopicStrategiesToAllowed(
        allowedHowGoals,
        ownerClassIdForHow,
        effectiveSchoolId,
        studentId,
        subject
      );
    }
    if (howGoals.length && !areAllowedHowGoals(howGoals, allowedHowGoals)) {
      return res.json({
        success: false,
        message: "Bitte höchstens 3 gültige Wie-Ziele wählen."
      });
    }

    let validWhatGoalOptions = [];
    let roleWasGoals = [];
    let nextCheckpoint = null;
    let goalSource = "none";
    const ownerClassId = targetCtx.classId || classId;
    if (ownerClassId) {
      const checks = await getLevelChecksForClass(
        ownerClassId,
        effectiveSchoolId,
        studentId
      );
      const planCheckpoints = listPlanCheckpointsForSubject(checks, subject);
      if (planCheckpoints.length && checkpointId) {
        const validCp = planCheckpoints.find(
          (c) => String(c.id) === String(checkpointId)
        );
        if (!validCp) {
          return res.json({
            success: false,
            message: "Bitte einen gültigen Nachweis wählen."
          });
        }
      }
      const picked = collectWhatGoalsForPlan(checks, subject, checkpointId || null);
      validWhatGoalOptions = picked.options;
      nextCheckpoint = picked.checkpoint;
      goalSource = picked.goalSource;
      roleWasGoals = await fetchRoleWasGoalsForStudent(
        studentId,
        ownerClassId,
        subject
      );
    }

    const whatById = new Map(validWhatGoalOptions.map((g) => [String(g.id), g]));
    const cleanWhatGoalId =
      typeof whatGoalId === "string" || typeof whatGoalId === "number"
        ? String(whatGoalId)
        : null;

    if (!cleanWhatGoalId || !whatById.has(cleanWhatGoalId)) {
      if (goalSource === "checkpoint_empty") {
        return res.json({
          success: false,
          message: "Für diesen Nachweis wurden noch keine Ziele hinterlegt."
        });
      }
      if (!validWhatGoalOptions.length) {
        return res.json({
          success: false,
          message: "Für dieses Fach sind noch keine Ziele angelegt."
        });
      }
      return res.json({
        success: false,
        message: "Bitte ein Was-Ziel aus dem Levelplan wählen."
      });
    }

    const goalOption = whatById.get(cleanWhatGoalId);
    const roleGoalPick = resolveRoleGoalSelection(roleWasGoals, roleGoalId, false);
    if (!roleGoalPick.ok) {
      return res.json({ success: false, message: roleGoalPick.message });
    }
    const chosenRoleGoal = roleGoalPick.roleGoal;
    const normalizedLevel = String(selectedLevel || "").toLowerCase();
    if (!isMarkableActiveLevel(normalizedLevel)) {
      return res.json({ success: false, message: "Bitte ein Was-Ziel wählen." });
    }

    const finalLevelGoalText =
      levelGoalTextForOption(goalOption, normalizedLevel) ||
      (goalOption.source === "group_role" ? String(goalOption.text || "").trim() : null) ||
      (chosenRoleGoal ? String(chosenRoleGoal.text || "").trim() : null);
    if (!finalLevelGoalText) {
      return res.json({
        success: false,
        message: "Für dieses Was-Ziel wurde noch kein Text hinterlegt."
      });
    }
    const finalWhatGoalText = String(goalOption.text || "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim() || goalOption.text;
    const storedGoalText =
      normalizedHowGoal || finalLevelGoalText || finalWhatGoalText || "Tagesziel";

    const cleanWorkGoals = Array.isArray(workGoals)
      ? workGoals.filter((g) => LOG_WORK_GOALS.includes(g))
      : [];

    if (socialForm && !LOG_SOCIAL_FORMS.includes(socialForm)) {
      return res.json({ success: false, message: "Ungültige Sozialform." });
    }

    if (socialForm === "gruppe" || socialForm === "frei") {
      const unlock = await getSocialFormUnlock(studentId, schoolId);
      if (socialForm === "gruppe" && !unlock.gruppe) {
        return res.json({
          success: false,
          message: "Gruppe ist erst ab Level Operator freigeschaltet."
        });
      }
      if (socialForm === "frei" && !unlock.frei) {
        return res.json({
          success: false,
          message: "Frei ist erst ab Level Street Legend freigeschaltet."
        });
      }
    }

    const strategyList = normalizeStrategiesInput(strategy);
    if (strategyList.length && !areAllowedStrategies(strategyList)) {
      return res.json({ success: false, message: "Bitte gültige Kontroll-Strategien wählen." });
    }
    const normalizedStrategy = joinMultiSelectValue(strategyList);

    const confidence =
      confidenceBefore === null || confidenceBefore === undefined
        ? null
        : Number(confidenceBefore);
    if (
      confidence !== null &&
      (!Number.isInteger(confidence) || confidence < 1 || confidence > 5)
    ) {
      return res.json({
        success: false,
        message: "Selbstwirksamkeit muss zwischen 1 und 5 liegen."
      });
    }

    const cleanDetailsText =
      typeof detailsText === "string" && detailsText.trim()
        ? detailsText.trim().slice(0, 100)
        : typeof freitext === "string" && freitext.trim()
          ? freitext.trim().slice(0, 100)
          : null;

    const parsedPlanB = parsePlanBStrategyText(planBStrategyText);
    if (parsedPlanB && parsedPlanB.error) {
      return res.json({ success: false, message: parsedPlanB.error });
    }

    const finalCheckpointId = nextCheckpoint?.id || null;
    const finalCheckpointTitle = nextCheckpoint
      ? `${resolveCheckpointTypeLabel(nextCheckpoint.checkpointType, nextCheckpoint.checkpointTypeLabel)}: ${nextCheckpoint.name}`
      : typeof checkpointTitle === "string" && checkpointTitle.trim()
        ? checkpointTitle.trim().slice(0, 200)
        : existing.checkpoint_title;

    const upd = await pool.query(
      `
      UPDATE log_entries
      SET
        subject = $1,
        goal = $2,
        work_goals = $3::jsonb,
        social_form = $4,
        strategy = $5,
        confidence_before = $6,
        freitext = $7,
        checkpoint_id = $8,
        checkpoint_title = $9,
        what_goal_id = $10,
        what_goal_text = $11,
        how_goal_text = $12,
        details_text = $13,
        selected_level = $14,
        level_goal_text = $15,
        plan_b_strategy_text = $16,
        role_goal_id = $19,
        role_goal_text = $20,
        role_goal_role_name = $21
      WHERE id = $17 AND user_id = $18
      RETURNING id, created_at
    `,
      [
        subject,
        storedGoalText,
        JSON.stringify(cleanWorkGoals),
        socialForm || null,
        normalizedStrategy,
        confidence,
        cleanDetailsText,
        finalCheckpointId,
        finalCheckpointTitle,
        cleanWhatGoalId,
        finalWhatGoalText,
        normalizedHowGoal,
        cleanDetailsText,
        normalizedLevel,
        finalLevelGoalText,
        parsedPlanB,
        entryId,
        studentId,
        chosenRoleGoal ? chosenRoleGoal.id : null,
        chosenRoleGoal ? chosenRoleGoal.text : null,
        chosenRoleGoal ? chosenRoleGoal.roleName || null : null
      ]
    );

    if (!upd.rows.length) {
      return res.json({ success: false, message: "Tagesziel nicht gefunden." });
    }

    let cityMap = null;
    try {
      if (cleanWhatGoalId) {
        const maps = await cityMapsForGoals(pool, studentId, [cleanWhatGoalId]);
        cityMap = maps.get(String(cleanWhatGoalId)) || null;
      }
    } catch (cityErr) {
      console.error("⚠️ Stadtkarte nach Plan-Update:", cityErr.message || cityErr);
    }

    await onPlanSaved(pool, {
      studentId,
      schoolId: effectiveSchoolId,
      classId: ownerClassId || classId,
      subject,
      goalId: cleanWhatGoalId
    });

    res.json({
      success: true,
      entry: upd.rows[0],
      xpAwarded: 0,
      updated: true,
      cityMap
    });
  } catch (err) {
    console.error("❌ PATCH /api/student/log/plan:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: SRL-Logbuch – Meine Woche
// -------------------------------------------------------
app.get("/api/student/log/week", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const refDate =
      (await resolveSchoolDate(req, req.query.weekStart)) ||
      (await resolveSchoolDate(req, req.query.date));
    if (!refDate) return res.status(400).json({ error: "Ungültiges Datum" });

    const weekStart = mondayOfWeek(refDate);
    const weekEnd = fridayOfWeek(weekStart);
    const weekNumber = isoWeekNumber(weekStart);

    const startLabel = new Date(`${weekStart}T12:00:00`).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit"
    });
    const endLabel = new Date(`${weekEnd}T12:00:00`).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });

    const entriesRes = await pool.query(
      `
      SELECT
        le.id, le.date, le.subject, le.goal,
        le.what_goal_text, le.selected_level, le.how_goal_text,
        lr.goal_achieved
      FROM log_entries le
      LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
      WHERE le.user_id=$1
        AND le.date >= $2
        AND le.date <= $3
      ORDER BY le.date ASC, le.subject ASC
    `,
      [studentId, weekStart, weekEnd]
    );

    const strategiesRes = await pool.query(
      `
      SELECT DISTINCT lc.selected_strategy_name
      FROM log_checks lc
      JOIN log_entries le ON le.id = lc.log_entry_id
      WHERE le.user_id=$1
        AND le.date >= $2
        AND le.date <= $3
        AND lc.selected_strategy_name IS NOT NULL
        AND TRIM(lc.selected_strategy_name) <> ''
      ORDER BY lc.selected_strategy_name ASC
    `,
      [studentId, weekStart, weekEnd]
    );

    const weekdayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const rows = entriesRes.rows.map((row) => {
      const dateIso = normalizeIsoDate(row.date) || String(row.date).slice(0, 10);
      const d = new Date(`${dateIso}T12:00:00`);
      const whatGoal = row.what_goal_text || row.goal || "–";
      const levelLabel = row.selected_level
        ? ACTIVE_LEVEL_LABELS[row.selected_level] || row.selected_level
        : "–";

      return {
        entryId: row.id,
        date: dateIso,
        weekday: weekdayShort[d.getDay()],
        subject: row.subject,
        goal: row.goal,
        whatGoal,
        level: levelLabel,
        levelId: row.selected_level,
        achieved: weekGoalResultSymbol(row.goal_achieved),
        result: weekGoalResultLabel(row.goal_achieved),
        goalAchieved: row.goal_achieved,
        openGoalLabel: buildOpenGoalLabel(row)
      };
    });

    const openGoals = rows.filter(
      (r) => r.goalAchieved === "teilweise" || r.goalAchieved === "nein" || !r.goalAchieved
    );

    const stats = {
      gesetzt: rows.length,
      erreicht: rows.filter((r) => r.goalAchieved === "ja").length,
      teilweise: rows.filter((r) => r.goalAchieved === "teilweise").length,
      offen: rows.filter((r) => !r.goalAchieved || r.goalAchieved === "nein").length
    };

    const subjects = [...new Set(rows.map((r) => r.subject).filter(Boolean))];
    const customLessonGoals = await fetchCustomSubjectLessonGoals(schoolId);
    const howGoalsBySubject = {};
    for (const subject of subjects) {
      howGoalsBySubject[subject] = lessonGoalsForSubject(customLessonGoals, subject);
    }

    const xpRes = await pool.query(
      `
      SELECT COALESCE(SUM(amount), 0) AS total
      FROM xp_transactions
      WHERE student_id=$1
        AND school_id=$2
        AND source IN ('logbuch_plan','logbuch_check','logbuch_reflect','logbuch_week')
        AND created_at >= $3::date
        AND created_at < ($4::date + INTERVAL '1 day')
    `,
      [studentId, schoolId, weekStart, addDaysIso(weekEnd, 1)]
    );

    const weekReflectionRes = await pool.query(
      `
      SELECT id, time_wasters, weekly_learned_text, open_goals_summary,
             next_week_goal_id, next_week_goal_text, weekly_helpful_strategy,
             weekly_strategy_helped_answer, next_week_focus_goal_text,
             next_week_how_goal_text, created_at, updated_at
      FROM log_week_reflections
      WHERE user_id=$1 AND week_start=$2
    `,
      [studentId, weekStart]
    );

    const asOf = await resolveSchoolDate(req, todayIsoDate());
    await purgeExpiredHomework(studentId, asOf || todayIsoDate());
    const hwRes = await pool.query(
      `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE done)::int AS done,
        COUNT(*) FILTER (WHERE NOT done)::int AS open
      FROM student_homework
      WHERE user_id = $1
        AND due_date >= $2
        AND due_date <= $3
    `,
      [studentId, weekStart, weekEnd]
    );

    res.json({
      weekStart,
      weekEnd,
      weekNumber,
      weekLabel: `KW ${weekNumber} · ${startLabel}. – ${endLabel}`,
      stats,
      xpThisWeek: Number(xpRes.rows[0]?.total || 0),
      rows,
      openGoals,
      usedStrategies: strategiesRes.rows.map((r) => r.selected_strategy_name),
      timeWasterItems: LOG_TIME_WASTERS,
      timeWasterLevels: LOG_TIME_WASTER_LEVELS,
      weekStrategies: LOG_WEEK_STRATEGIES,
      weekStrategyHelped: LOG_WEEK_STRATEGY_HELPED,
      howGoals: LOG_HOW_GOALS,
      howGoalsBySubject,
      weekReflection: weekReflectionRes.rows[0] || null,
      homeworkStats: {
        total: hwRes.rows[0]?.total || 0,
        done: hwRes.rows[0]?.done || 0,
        open: hwRes.rows[0]?.open || 0
      }
    });
  } catch (err) {
    console.error("❌ /api/student/log/week:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/log/week-reflection", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const { weekStart } = req.body;

    const cleanWeekStart = await resolveSchoolDate(req, weekStart);
    if (!cleanWeekStart || mondayOfWeek(cleanWeekStart) !== cleanWeekStart) {
      return res.json({
        success: false,
        message: "Ungültiger Wochenstart (Montag erwartet)."
      });
    }

    const parsed = parseWeekReflectionPayload(req.body);
    if (parsed.error) {
      return res.json({ success: false, message: parsed.error });
    }

    const existingRes = await pool.query(
      "SELECT id FROM log_week_reflections WHERE user_id=$1 AND week_start=$2",
      [studentId, cleanWeekStart]
    );

    if (existingRes.rows.length) {
      return res.json({
        success: false,
        message: "Wochenreflexion für diese Woche ist bereits abgeschlossen."
      });
    }

    const insertRes = await pool.query(
      `
      INSERT INTO log_week_reflections (
        user_id, school_id, week_start, time_wasters,
        weekly_learned_text, open_goals_summary, next_week_goal_id, next_week_goal_text,
        weekly_helpful_strategy, weekly_strategy_helped_answer,
        next_week_focus_goal_text, next_week_how_goal_text, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
      RETURNING id, created_at
    `,
      [
        studentId,
        schoolId,
        cleanWeekStart,
        JSON.stringify(parsed.timeWasters),
        parsed.weeklyLearnedText,
        parsed.openGoalsSummary,
        parsed.nextWeekGoalId,
        parsed.nextWeekGoalText,
        parsed.weeklyHelpfulStrategy,
        parsed.weeklyStrategyHelpedAnswer,
        parsed.nextWeekFocusGoalText,
        parsed.nextWeekHowGoalText
      ]
    );

    await awardLogbuchXP(
      studentId,
      LOGBUCH_XP.weekReflection,
      "logbuch_week",
      schoolId
    );

    res.json({
      success: true,
      reflection: insertRes.rows[0],
      xpAwarded: LOGBUCH_XP.weekReflection
    });
  } catch (err) {
    console.error("❌ /api/student/log/week-reflection:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: SRL-Logbuch – Mein Tag
// -------------------------------------------------------
app.get("/api/student/log/today", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const date = await resolveSchoolDate(req, req.query.date);
    if (!date) return res.status(400).json({ error: "Ungültiges Datum" });

    const weekday = weekdayFromIsoDate(date);
    const weekdayLabels = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
    const weekdayLabel = weekdayLabels[berlinWeekdayJs(date) ?? 0];
    const [yy, mm, dd] = String(date).split("-");
    const dateLabel = `${dd}.${mm}.${yy}`;

    const isDemo = await isDemoSchoolId(pool, req.session.user.school_id);
    const studentClock = await resolveStudentClock(pool, studentId);
    const demoToday = studentClock.enabled
      ? studentClock.date
      : isDemo
        ? demoEffectiveIsoDate(todayIsoDate())
        : todayIsoDate();

    const { classId, className, schoolId } = await getStudentClassContext(studentId);

    let timetable = [];
    if (classId && weekday) {
      timetable = await fetchTimetableForClassDay(classId, weekday);
    }

    const entriesRes = await pool.query(
      `
      SELECT
        le.id, le.date, le.timeslot, le.subject, le.goal,
        le.confidence_before, le.created_at,
        le.checkpoint_title, le.what_goal_id, le.what_goal_text, le.how_goal_text, le.details_text,
        le.selected_level, le.level_goal_text, le.plan_b_strategy_text,
        le.work_goals, le.role_goal_text, le.role_goal_role_name,
        COALESCE(le.entry_kind, 'lesson') AS entry_kind,
        lc.id AS check_id,
        lc.on_track AS check_on_track,
        lc.understands AS check_understands,
        lc.progress AS check_progress,
        lc.next_step_answer AS check_next_step_answer,
        lc.selected_strategy_name AS check_selected_strategy_name,
        lr.id AS reflection_id,
        lr.goal_achieved, lr.how_worked, lr.next_step,
        lr.confidence_after, lr.learned_today,
        lr.goal_reached_answer, lr.work_path_answer, lr.strategy_helped_answer,
        lr.used_strategy_name AS reflection_used_strategy_name,
        lr.new_goal_id, lr.new_goal_text
      FROM log_entries le
      LEFT JOIN log_checks lc ON lc.log_entry_id = le.id
      LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
      WHERE le.user_id=$1 AND le.date=$2
      ORDER BY le.timeslot ASC NULLS LAST, le.subject ASC
    `,
      [studentId, date]
    );

    const entries = entriesRes.rows.map((row) => {
      const whatGoal = row.what_goal_text || null;
      const howGoal = row.how_goal_text || row.goal || null;
      const details = row.details_text || null;
      const planSentence =
        row.level_goal_text && howGoal
          ? null
          : buildPlanSentence(whatGoal, howGoal) || (row.goal ? String(row.goal) : null);
      const entryKind =
        String(row.entry_kind || "lesson").toLowerCase() === "practice"
          ? "practice"
          : "lesson";

      return {
        id: row.id,
        date: normalizeIsoDate(row.date) || row.date,
        timeslot: row.timeslot,
        subject: row.subject,
        entry_kind: entryKind,
        isPractice: entryKind === "practice",
        goal: row.goal,
        what_goal_id: row.what_goal_id || null,
        what_goal_text: whatGoal,
        how_goal_text: howGoal,
        details_text: details,
        selected_level: row.selected_level,
        level_goal_text: row.level_goal_text || null,
        plan_b_strategy_text: row.plan_b_strategy_text || null,
        work_goals: Array.isArray(row.work_goals)
          ? row.work_goals
          : typeof row.work_goals === "string"
            ? (() => {
                try {
                  const parsed = JSON.parse(row.work_goals);
                  return Array.isArray(parsed) ? parsed : [];
                } catch (_) {
                  return [];
                }
              })()
            : [],
        role_goal_text: row.role_goal_text || null,
        role_goal_role_name: row.role_goal_role_name || null,
        level_label: row.selected_level
          ? ACTIVE_LEVEL_LABELS[row.selected_level] || row.selected_level
          : null,
        checkpoint_title: row.checkpoint_title,
        plan_sentence: planSentence,
        confidence_before: row.confidence_before,
        created_at: row.created_at,
        hasCheck: !!row.check_id,
        hasReflection: !!row.reflection_id,
        check: row.check_id
          ? {
              on_track: row.check_on_track,
              understands: row.check_understands,
              progress: row.check_progress,
              next_step_answer: row.check_next_step_answer,
              selected_strategy_name: row.check_selected_strategy_name
            }
          : null,
        reflection: row.reflection_id
          ? {
              goal_achieved: row.goal_achieved,
              how_worked: row.how_worked,
              next_step: row.next_step,
              confidence_after: row.confidence_after,
              learned_today: row.learned_today,
              goal_reached_answer: row.goal_reached_answer,
              work_path_answer: row.work_path_answer,
              strategy_helped_answer: row.strategy_helped_answer,
              used_strategy_name: row.reflection_used_strategy_name,
              new_goal_id: row.new_goal_id || null,
              new_goal_text: row.new_goal_text || null
            }
          : null
      };
    });

    const lessonEntries = entries.filter((e) => !e.isPractice);
    const practiceEntries = entries.filter((e) => e.isPractice);

    const findEntryForSlot = (slot) => {
      const sameSubject = (e) =>
        normalizeSubjectKey(e.subject) === normalizeSubjectKey(slot.subject);
      const exact = lessonEntries.find(
        (e) =>
          sameSubject(e) &&
          e.timeslot &&
          slot.timeslot &&
          e.timeslot === slot.timeslot
      );
      if (exact) return exact;

      const bySubject = lessonEntries.find((e) => sameSubject(e));
      return bySubject || null;
    };

    const activeTimetable = timetable.filter(
      (slot) => slot.subject && !isTimetableFreeSubject(slot.subject)
    );
    const subjectSlotCounts = countTimetableSlotsBySubject(timetable);
    const subjectLessonGroups = countLessonGroupsBySubject(
      timetable,
      TIMETABLE_DEFAULT_TIMES
    );
    const subjectConsecutiveSlots = maxConsecutiveSlotsBySubject(
      timetable,
      TIMETABLE_DEFAULT_TIMES
    );
    const midFlags = midCheckFlagsForTimetable(timetable, TIMETABLE_DEFAULT_TIMES);

    const seenSubjects = new Set();
    const uniqueTimetableSlots = [];
    for (const slot of activeTimetable) {
      const key = normalizeSubjectKey(slot.subject);
      if (seenSubjects.has(key)) continue;
      seenSubjects.add(key);
      uniqueTimetableSlots.push(slot);
    }

    const blocks = [];
    const usedEntryIds = new Set();

    for (const slot of uniqueTimetableSlots) {
      const entry = findEntryForSlot(slot);
      if (entry) usedEntryIds.add(entry.id);
      const flag =
        midFlags[slot.subject] ||
        Object.entries(midFlags).find(
          ([s]) => normalizeSubjectKey(s) === normalizeSubjectKey(slot.subject)
        )?.[1];
      const needsMidCheck = !!flag?.needsMidCheck;
      if (entry) entry.needsMidCheck = needsMidCheck;
      blocks.push({
        slot,
        entry,
        subjectSlotCount: subjectSlotCounts[slot.subject] || 0,
        subjectLessonGroups: subjectLessonGroups[slot.subject] || 0,
        subjectConsecutiveSlots: subjectConsecutiveSlots[slot.subject] || 0,
        needsMidCheck
      });
    }

    for (const entry of lessonEntries) {
      if (!usedEntryIds.has(entry.id)) {
        const flag =
          midFlags[entry.subject] ||
          Object.entries(midFlags).find(
            ([s]) => normalizeSubjectKey(s) === normalizeSubjectKey(entry.subject)
          )?.[1];
        const needsMidCheck = !!flag?.needsMidCheck;
        entry.needsMidCheck = needsMidCheck;
        blocks.push({
          slot: { subject: entry.subject, timeslot: entry.timeslot, room: null },
          entry,
          subjectSlotCount: subjectSlotCounts[entry.subject] || 0,
          subjectLessonGroups: subjectLessonGroups[entry.subject] || 0,
          subjectConsecutiveSlots: subjectConsecutiveSlots[entry.subject] || 0,
          needsMidCheck
        });
      }
    }

    for (const entry of practiceEntries) {
      entry.needsMidCheck = false;
    }

    const phases = {
      plan: entries.length > 0,
      check: entries.some((e) => e.hasCheck),
      reflect: entries.some((e) => e.hasReflection)
    };

    const timetableSubjects = timetableSubjectsFromRows(timetable);
    const homework = await fetchHomeworkForDate(studentId, date, demoToday);
    const homeworkClassmates = classId
      ? await fetchHomeworkClassmates(classId, studentId).catch((err) => {
          console.error("⚠️ homework classmates in /today:", err);
          return [];
        })
      : [];

    let targetHintsBySubject = {};
    let nextStepsBySubject = {};
    let hasGoalsBySubject = {};
    let examPrep = null;
    let dayHints = { nextMathDay: nextSchoolDayIso(date), previousLessonHint: null, plannedHelpHint: null };
    if (classId) {
      try {
        const checks = await getLevelChecksForClass(classId, schoolId, studentId);
        const checkIds = checks.map((c) => c.id);
        const targetsByCheck = await fetchTargetGradesByCheck(studentId, checkIds);
        targetHintsBySubject = buildSubjectTargetHints(
          attachTargetProgressToChecks(checks, targetsByCheck)
        );
        const fitDone = await fitCheckDoneForStudent(studentId, checks);
        nextStepsBySubject = buildNextStepsBySubject(checks, targetsByCheck, date, fitDone);
        for (const subject of LOG_SUBJECTS) {
          hasGoalsBySubject[subject] = subjectHasLearningGoals(checks, subject);
        }
        examPrep = examPrepBanner(checks, targetsByCheck, date, fitDone);
        dayHints = await studentDayHints(studentId, classId, date);
      } catch (hintErr) {
        console.error("⚠️ target hints in /today:", hintErr);
      }
    }

    const groupModeBySubject = {};
    if (classId) {
      try {
        const gmSettings = await pool.query(
          `
          SELECT subject, device_mode, min_members
          FROM group_mode_settings
          WHERE class_id = $1
            AND enabled = TRUE
            AND ($2::int IS NULL OR school_id = $2 OR school_id IS NULL)
        `,
          [classId, schoolId]
        );
        for (const row of gmSettings.rows) {
          const key = String(row.subject || "").trim();
          if (!key) continue;
          groupModeBySubject[key] = {
            enabled: true,
            activeSessionId: null,
            status: null,
            sessionKind: null,
            ready: false,
            needsSetup: true,
            deviceMode: row.device_mode === "personal" ? "personal" : "shared",
            minMembers: Number(row.min_members) || 2,
            memberNames: []
          };
        }
        // Fallbacks ohne school_id-Filter, falls Einstellungen mit anderer school_id gespeichert wurden
        if (!Object.keys(groupModeBySubject).length) {
          const gmAny = await pool.query(
            `
            SELECT subject, device_mode, min_members
            FROM group_mode_settings
            WHERE class_id = $1 AND enabled = TRUE
          `,
            [classId]
          );
          for (const row of gmAny.rows) {
            const key = String(row.subject || "").trim();
            if (!key) continue;
            groupModeBySubject[key] = {
              enabled: true,
              activeSessionId: null,
              status: null,
              sessionKind: null,
              ready: false,
              needsSetup: true,
              deviceMode: row.device_mode === "personal" ? "personal" : "shared",
              minMembers: Number(row.min_members) || 2,
              memberNames: []
            };
          }
        }
        if (Object.keys(groupModeBySubject).length) {
          // Stammgruppen zuerst (standing), dann Setup, dann Legacy-Work
          const gmSessions = await pool.query(
            `
            SELECT gs.id, gs.subject, gs.status, gs.session_kind, gs.setup_step,
                   COALESCE(gsm.invite_status, 'accepted') AS invite_status,
                   (
                     SELECT COUNT(*)::int
                     FROM group_session_members a
                     WHERE a.session_id = gs.id
                       AND COALESCE(a.invite_status, 'accepted') = 'accepted'
                   ) AS accepted_count
            FROM group_sessions gs
            LEFT JOIN group_session_members gsm
              ON gsm.session_id = gs.id AND gsm.user_id = $2
            WHERE gs.class_id = $1
              AND gs.status <> 'closed'
              AND (gs.host_user_id = $2 OR gsm.user_id IS NOT NULL)
            ORDER BY
              CASE gs.status
                WHEN 'standing' THEN 0
                WHEN 'setup' THEN 1
                WHEN 'active' THEN 2
                ELSE 3
              END,
              CASE COALESCE(gs.session_kind, 'roster')
                WHEN 'roster' THEN 0
                ELSE 1
              END,
              gs.updated_at DESC NULLS LAST
          `,
            [classId, studentId]
          );
          for (const row of gmSessions.rows) {
            const key = Object.keys(groupModeBySubject).find(
              (s) => s.toLowerCase() === String(row.subject || "").toLowerCase()
            );
            if (!key || groupModeBySubject[key].activeSessionId) continue;
            const kind = row.session_kind === "work" ? "work" : "roster";
            const status = String(row.status || "");
            const step = String(row.setup_step || "members");
            // Rollen gehören zu Mein Tag – Gruppe ready sobald Mitglieder stehen
            // (auch ohne „Gruppe fertig“-Klick, wenn genug Zusagen da sind).
            const iAmAccepted = String(row.invite_status || "accepted") === "accepted";
            const enoughAccepted =
              kind === "roster" &&
              status === "setup" &&
              Number(row.accepted_count || 0) >=
                (groupModeBySubject[key].minMembers || 2);
            const ready =
              iAmAccepted &&
              (status === "standing" ||
                (kind === "work" && status !== "setup") ||
                (status === "setup" && step !== "members") ||
                enoughAccepted ||
                iAmAccepted);
            groupModeBySubject[key].activeSessionId = row.id;
            groupModeBySubject[key].status = status;
            groupModeBySubject[key].sessionKind = kind;
            groupModeBySubject[key].ready = ready;
            groupModeBySubject[key].needsSetup = !ready;
            if (ready || iAmAccepted) {
              const mems = await pool.query(
                `
                SELECT
                  m.user_id,
                  m.display_name_snapshot,
                  COALESCE(m.absent, FALSE) AS absent,
                  le.id AS entry_id,
                  (lc.id IS NOT NULL) AS has_check,
                  (lr.id IS NOT NULL) AS has_reflection
                FROM group_session_members m
                LEFT JOIN log_entries le
                  ON le.user_id = m.user_id
                 AND le.date = $2::date
                 AND lower(trim(le.subject)) = lower(trim($3))
                 AND COALESCE(le.entry_kind, 'lesson') = 'lesson'
                LEFT JOIN log_checks lc ON lc.log_entry_id = le.id
                LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
                WHERE m.session_id = $1
                  AND COALESCE(m.invite_status, 'accepted') = 'accepted'
                ORDER BY m.sort_order ASC, m.id ASC
              `,
                [row.id, date, key]
              );
              const members = mems.rows.map((m) => {
                const hasPlan = !!m.entry_id;
                const absent = !!m.absent;
                return {
                  userId: Number(m.user_id),
                  displayName: m.display_name_snapshot || "Person",
                  hasPlan,
                  absent,
                  planPhaseDone: hasPlan || absent,
                  entryId: m.entry_id || null,
                  hasCheck: !!m.has_check,
                  hasReflection: !!m.has_reflection
                };
              });
              groupModeBySubject[key].members = members;
              groupModeBySubject[key].memberNames = members
                .map((m) => m.displayName)
                .filter(Boolean);
              groupModeBySubject[key].allPlansDone =
                members.length > 0 &&
                members.every((m) => m.hasPlan || m.absent);
              groupModeBySubject[key].pendingPlanCount = members.filter(
                (m) => !m.hasPlan && !m.absent
              ).length;
            }
          }
        }
      } catch (gmErr) {
        console.error("⚠️ group mode in /today:", gmErr);
      }
    }

    try {
      const maps = await cityMapsForGoals(
        pool,
        studentId,
        entries.map((entry) => entry.what_goal_id)
      );
      for (const entry of entries) {
        const city = maps.get(String(entry.what_goal_id || ""));
        if (city) entry.cityMap = city;
      }
      const fitGoalId = nextStepsBySubject?.Mathe?.fitCard?.goalId || nextStepsBySubject?.mathe?.fitCard?.goalId;
      const recGoalId = nextStepsBySubject?.Mathe?.goalId || nextStepsBySubject?.mathe?.goalId;
      const extraIds = [fitGoalId, recGoalId].filter(Boolean);
      if (extraIds.length) {
        const extraMaps = await cityMapsForGoals(pool, studentId, extraIds);
        const rec = nextStepsBySubject.Mathe || nextStepsBySubject.mathe;
        if (rec?.fitCard?.goalId) {
          const fitMap = extraMaps.get(String(rec.fitCard.goalId));
          if (fitMap?.missionUrl) rec.fitCard.practiceUrl = fitMap.missionUrl;
        }
        if (rec?.goalId) {
          const recMap = extraMaps.get(String(rec.goalId));
          if (recMap?.missionUrl) rec.practiceUrl = recMap.missionUrl;
        }
      }
    } catch (cityErr) {
      console.error("⚠️ Stadtkarte in /today:", cityErr.message || cityErr);
    }

    res.json({
      date,
      weekday,
      weekdayLabel,
      dateLabel,
      isToday: date === demoToday,
      isPast: date < demoToday,
      hasClass: !!classId,
      className,
      timetable: uniqueTimetableSlots,
      timetableSubjects,
      subjectSlotCounts,
      subjects: LOG_SUBJECTS,
      entries: lessonEntries,
      practiceEntries,
      blocks,
      phases,
      homework,
      homeworkClassmates,
      nextSchoolDay: nextSchoolDayIso(date),
      nextMathDay: dayHints.nextMathDay,
      previousLessonHint: dayHints.previousLessonHint,
      plannedHelpHint: dayHints.plannedHelpHint,
      examPrep,
      groupModeBySubject,
      targetHintsBySubject,
      nextStepsBySubject,
      hasGoalsBySubject,
      testClock: publicClockPayload(studentClock)
    });
  } catch (err) {
    console.error("❌ /api/student/log/today:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: Selbst vergebene Hausaufgaben
// -------------------------------------------------------
app.post("/api/student/homework", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const subject = String(req.body.subject || "").trim();
    const title = String(req.body.title || "").trim();
    const classDoneNote = String(req.body.classDoneNote || "").trim().slice(0, 300) || null;
    const schoolToday = await effectiveTodayForStudent(studentId);
    const assignedDate = await resolveSchoolDate(req, req.body.assignedDate || schoolToday);
    const allowedDueDates = listUpcomingSchoolDays(assignedDate || schoolToday, 8);
    const dueDate =
      normalizeIsoDate(req.body.dueDate) || nextSchoolDayIso(assignedDate);
    const dueAllowed = allowedDueDates.includes(dueDate);
    const remind = req.body.remind === false ? false : true;
    const { classId } = await getStudentClassContext(studentId);
    const partnerIds = await validateHomeworkPartnerIds(
      classId,
      studentId,
      req.body.partnerIds
    );

    if (!subject || !LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Bitte ein gültiges Fach wählen." });
    }
    if (!title || title.length < 2) {
      return res.json({ success: false, message: "Bitte eine kurze Aufgabe für zu Hause eingeben." });
    }
    if (title.length > 300) {
      return res.json({ success: false, message: "Aufgabe ist zu lang (max. 300 Zeichen)." });
    }
    if (assignedDate !== schoolToday) {
      return res.json({ success: false, message: "Hausaufgaben kannst du nur für heute setzen." });
    }
    if (!dueAllowed) {
      return res.json({
        success: false,
        message: "Bitte einen Schultag in den nächsten Tagen als Fälligkeit wählen."
      });
    }

    const ins = await pool.query(
      `
      INSERT INTO student_homework
        (school_id, user_id, subject, title, class_done_note, assigned_date, due_date, remind, partner_ids)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
      RETURNING ${HOMEWORK_SELECT_COLS}
    `,
      [
        schoolId,
        studentId,
        subject,
        title.slice(0, 300),
        classDoneNote,
        assignedDate,
        dueDate,
        remind,
        JSON.stringify(partnerIds)
      ]
    );

    const [homework] = await attachHomeworkPartners([mapHomeworkRow(ins.rows[0])]);
    res.json({ success: true, homework });
  } catch (err) {
    console.error("❌ POST /api/student/homework:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/student/homework/:id", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const id = String(req.params.id || "").trim();
    if (!id) return res.json({ success: false, message: "ID fehlt." });

    const existing = await pool.query(
      `SELECT id, due_date, done, remind, done_note FROM student_homework WHERE id = $1 AND user_id = $2`,
      [id, studentId]
    );
    if (!existing.rows.length) {
      return res.json({ success: false, message: "Hausaufgabe nicht gefunden." });
    }

    const hasDone = Object.prototype.hasOwnProperty.call(req.body, "done");
    const hasRemind = Object.prototype.hasOwnProperty.call(req.body, "remind");
    if (!hasDone && !hasRemind) {
      return res.json({ success: false, message: "Kein Update übergeben." });
    }

    const row = existing.rows[0];
    const done = hasDone ? !!req.body.done : !!row.done;
    const remind = hasRemind ? !!req.body.remind : row.remind !== false;
    let doneNote = row.done_note || null;
    if (hasDone && done && req.body.doneNote != null) {
      doneNote = String(req.body.doneNote).trim().slice(0, 400) || null;
    }
    if (!done) doneNote = null;

    const upd = await pool.query(
      `
      UPDATE student_homework
      SET done = $1,
          done_note = CASE WHEN $1 THEN $2 ELSE NULL END,
          done_at = CASE WHEN $1 THEN COALESCE(done_at, NOW()) ELSE NULL END,
          remind = $3
      WHERE id = $4 AND user_id = $5
      RETURNING ${HOMEWORK_SELECT_COLS}
    `,
      [done, doneNote, remind, id, studentId]
    );

    res.json({ success: true, homework: mapHomeworkRow(upd.rows[0]) });
  } catch (err) {
    console.error("❌ PATCH /api/student/homework/:id:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.delete("/api/student/homework/:id", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const id = String(req.params.id || "").trim();
    const existing = await pool.query(
      `SELECT id, created_by FROM student_homework WHERE id = $1 AND user_id = $2`,
      [id, studentId]
    );
    if (!existing.rows.length) {
      return res.json({
        success: false,
        message: "Hausaufgabe nicht gefunden."
      });
    }
    if (existing.rows[0].created_by === "teacher") {
      return res.json({
        success: false,
        message: "Diese Hausaufgabe hat deine Lehrkraft gestellt. Du kannst sie nicht löschen."
      });
    }
    const del = await pool.query(
      `
      DELETE FROM student_homework
      WHERE id = $1 AND user_id = $2 AND COALESCE(created_by, 'student') <> 'teacher'
      RETURNING id
    `,
      [id, studentId]
    );
    if (!del.rows.length) {
      return res.json({
        success: false,
        message: "Hausaufgabe nicht gefunden."
      });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /api/student/homework/:id:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: SRL-Logbuch – Zwischen-Check
// -------------------------------------------------------
app.get("/api/student/log/check-context", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const entryId = req.query.entryId;

    if (!entryId) {
      return res.status(400).json({ error: "entryId fehlt" });
    }

    const entryRes = await pool.query(
      `
      SELECT
        id, date, timeslot, subject, goal,
        what_goal_id, what_goal_text, how_goal_text, details_text,
        selected_level, level_goal_text, plan_b_strategy_text,
        work_goals, strategy,
        role_goal_id, role_goal_text, role_goal_role_name,
        created_at
      FROM log_entries
      WHERE id=$1 AND user_id=$2
    `,
      [entryId, studentId]
    );

    if (!entryRes.rows.length) {
      return res.json({ entry: null, existingCheck: null, plannedWork: null, needsMidCheck: false });
    }

    const row = entryRes.rows[0];
    const whatGoalText = await resolveWhatGoalText(row);
    const entry = {
      ...row,
      what_goal_text: whatGoalText || row.what_goal_text || null,
      level_label: row.selected_level
        ? ACTIVE_LEVEL_LABELS[row.selected_level] || row.selected_level
        : null
    };
    const plannedWork = mapPlannedWorkFromEntry(entry, { whatGoalText });
    const mid = await midCheckInfoForStudent(studentId, row.date, row.subject);
    entry.needsMidCheck = mid.needsMidCheck;
    entry.subjectSlotCount = mid.subjectSlotCount;

    const checkRes = await pool.query(
      `
      SELECT id, on_track, understands, progress, change_note, next_step_answer,
             selected_strategy_name, selected_strategy_problem, selected_strategy_next_step,
             created_at
      FROM log_checks
      WHERE log_entry_id=$1
    `,
      [entryId]
    );

    let existingCheck = checkRes.rows[0] || null;
    if (existingCheck) {
      const canEdit = await checkEntryCanEdit(studentId, entryId);
      existingCheck = { ...existingCheck, canEdit };
    }

    res.json({
      entry,
      existingCheck,
      plannedWork,
      needsMidCheck: mid.needsMidCheck,
      subjectSlotCount: mid.subjectSlotCount
    });
  } catch (err) {
    console.error("❌ /api/student/log/check-context:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/log/check", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;

    const {
      logEntryId,
      onTrack,
      understands,
      progress,
      nextStepAnswer = null,
      changeNote = null,
      selectedStrategyName = null,
      selectedStrategyProblem = null,
      selectedStrategyNextStep = null
    } = req.body;

    if (!logEntryId) {
      return res.json({ success: false, message: "Lern-Eintrag fehlt." });
    }

    const entryRes = await pool.query(
      "SELECT id, date, subject, what_goal_id FROM log_entries WHERE id=$1 AND user_id=$2",
      [logEntryId, studentId]
    );

    if (!entryRes.rows.length) {
      return res.json({ success: false, message: "Lern-Eintrag nicht gefunden." });
    }

    const mid = await midCheckInfoForStudent(
      studentId,
      entryRes.rows[0].date,
      entryRes.rows[0].subject
    );
    if (!mid.needsMidCheck) {
      return res.json({
        success: false,
        message:
          "Zwischen-Check gibt es nur bei einer Doppelstunde (gleiches Fach direkt hintereinander) – nicht bei einer Einzelstunde.",
        needsMidCheck: false
      });
    }

    const onTrackVal = onTrack;
    const understandsVal = understands;
    const progressVal = progress;
    const nextStepVal =
      typeof nextStepAnswer === "string" && nextStepAnswer.trim()
        ? nextStepAnswer.trim()
        : null;
    const strategyName =
      typeof selectedStrategyName === "string" && selectedStrategyName.trim()
        ? selectedStrategyName.trim().slice(0, 120)
        : null;
    const strategyProblem =
      typeof selectedStrategyProblem === "string" && selectedStrategyProblem.trim()
        ? selectedStrategyProblem.trim().slice(0, 200)
        : null;
    const strategyNextStep =
      typeof selectedStrategyNextStep === "string" && selectedStrategyNextStep.trim()
        ? selectedStrategyNextStep.trim().slice(0, 200)
        : null;

    const isLegacySubmission =
      isLegacyCheckRating(onTrackVal) &&
      isLegacyCheckRating(understandsVal) &&
      isLegacyCheckRating(progressVal);

    let cleanChangeNote = null;
    if (isLegacySubmission) {
      const hasThumbsDown = [onTrackVal, understandsVal, progressVal].includes("👎");
      cleanChangeNote =
        typeof changeNote === "string" && changeNote.trim()
          ? changeNote.trim().slice(0, 200)
          : null;
      if (hasThumbsDown && !cleanChangeNote) {
        return res.json({
          success: false,
          message: "Bitte notiere, was du jetzt änderst (mindestens ein 👎)."
        });
      }
    } else {
      if (!isAllowedCheckAnswer(onTrackVal, LOG_CHECK_ON_TRACK)) {
        return res.json({ success: false, message: "Bitte Frage 1 beantworten." });
      }
      if (!isAllowedCheckAnswer(understandsVal, LOG_CHECK_UNDERSTANDING)) {
        return res.json({ success: false, message: "Bitte Frage 2 beantworten." });
      }
      if (!isAllowedCheckAnswer(progressVal, LOG_CHECK_PROGRESS)) {
        return res.json({ success: false, message: "Bitte Frage 3 beantworten." });
      }
      if (!isAllowedCheckAnswer(nextStepVal, LOG_CHECK_NEXT_STEP)) {
        return res.json({ success: false, message: "Bitte Frage 4 beantworten." });
      }
    }

    const existingRes = await pool.query(
      "SELECT id FROM log_checks WHERE log_entry_id=$1",
      [logEntryId]
    );

    if (existingRes.rows.length) {
      return res.json({
        success: false,
        message: "Zwischen-Check für diesen Eintrag ist bereits abgeschlossen.",
        checkId: existingRes.rows[0].id
      });
    }

    const insertRes = await pool.query(
      `
      INSERT INTO log_checks (
        log_entry_id, on_track, understands, progress, change_note, next_step_answer,
        selected_strategy_name, selected_strategy_problem, selected_strategy_next_step
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING id, created_at
    `,
      [
        logEntryId,
        onTrackVal,
        understandsVal,
        progressVal,
        isLegacySubmission ? cleanChangeNote : null,
        isLegacySubmission ? null : nextStepVal,
        isLegacySubmission ? null : strategyName,
        isLegacySubmission ? null : strategyProblem,
        isLegacySubmission ? null : strategyNextStep
      ]
    );

    await awardLogbuchXP(studentId, LOGBUCH_XP.check, "logbuch_check", schoolId);

    await onCheckSaved(pool, {
      studentId,
      schoolId,
      subject: entryRes.rows[0].subject || undefined,
      goalId: entryRes.rows[0].what_goal_id || undefined
    });

    res.json({
      success: true,
      check: insertRes.rows[0],
      xpAwarded: LOGBUCH_XP.check
    });
  } catch (err) {
    console.error("❌ /api/student/log/check:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/student/log/check/:logEntryId", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const logEntryId = req.params.logEntryId;

    const entryRes = await pool.query(
      "SELECT id FROM log_entries WHERE id=$1 AND user_id=$2",
      [logEntryId, studentId]
    );

    if (!entryRes.rows.length) {
      return res.json({ success: false, message: "Lern-Eintrag nicht gefunden." });
    }

    if (!(await checkEntryCanEdit(studentId, logEntryId))) {
      return res.json({
        success: false,
        message: "Dieser Zwischen-Check kann nicht mehr bearbeitet werden.",
        readOnly: true
      });
    }

    const {
      onTrack,
      understands,
      progress,
      nextStepAnswer = null,
      selectedStrategyName = null,
      selectedStrategyProblem = null,
      selectedStrategyNextStep = null
    } = req.body;

    const onTrackVal = onTrack;
    const understandsVal = understands;
    const progressVal = progress;
    const nextStepVal =
      typeof nextStepAnswer === "string" && nextStepAnswer.trim()
        ? nextStepAnswer.trim()
        : null;
    const strategyName =
      typeof selectedStrategyName === "string" && selectedStrategyName.trim()
        ? selectedStrategyName.trim().slice(0, 120)
        : null;
    const strategyProblem =
      typeof selectedStrategyProblem === "string" && selectedStrategyProblem.trim()
        ? selectedStrategyProblem.trim().slice(0, 200)
        : null;
    const strategyNextStep =
      typeof selectedStrategyNextStep === "string" && selectedStrategyNextStep.trim()
        ? selectedStrategyNextStep.trim().slice(0, 200)
        : null;

    if (isLegacyCheckRating(onTrackVal) || isLegacyCheckRating(understandsVal) || isLegacyCheckRating(progressVal)) {
      return res.json({
        success: false,
        message: "Alter Zwischen-Check-Typ kann nicht bearbeitet werden."
      });
    }

    if (!isAllowedCheckAnswer(onTrackVal, LOG_CHECK_ON_TRACK)) {
      return res.json({ success: false, message: "Bitte Frage 1 beantworten." });
    }
    if (!isAllowedCheckAnswer(understandsVal, LOG_CHECK_UNDERSTANDING)) {
      return res.json({ success: false, message: "Bitte Frage 2 beantworten." });
    }
    if (!isAllowedCheckAnswer(progressVal, LOG_CHECK_PROGRESS)) {
      return res.json({ success: false, message: "Bitte Frage 3 beantworten." });
    }
    if (!isAllowedCheckAnswer(nextStepVal, LOG_CHECK_NEXT_STEP)) {
      return res.json({ success: false, message: "Bitte Frage 4 beantworten." });
    }

    const existingRes = await pool.query(
      "SELECT id FROM log_checks WHERE log_entry_id=$1",
      [logEntryId]
    );

    if (!existingRes.rows.length) {
      return res.json({ success: false, message: "Zwischen-Check nicht gefunden." });
    }

    await pool.query(
      `
      UPDATE log_checks
      SET on_track=$2,
          understands=$3,
          progress=$4,
          next_step_answer=$5,
          selected_strategy_name=$6,
          selected_strategy_problem=$7,
          selected_strategy_next_step=$8
      WHERE log_entry_id=$1
    `,
      [
        logEntryId,
        onTrackVal,
        understandsVal,
        progressVal,
        nextStepVal,
        strategyName,
        strategyProblem,
        strategyNextStep
      ]
    );

    res.json({ success: true, updated: true });
  } catch (err) {
    console.error("❌ PATCH /api/student/log/check:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: SRL-Logbuch – Tagesabschluss
// -------------------------------------------------------
app.get("/api/student/log/reflect-context", isStudent, async (req, res) => {
  try {
    const actorId = req.session.user.id;
    const entryId = req.query.entryId;

    if (!entryId) {
      return res.status(400).json({ error: "entryId fehlt" });
    }

    const access = await loadLogEntryForSharedActor(actorId, entryId);
    if (!access.ok) {
      return res.json({
        entry: null,
        existingReflection: null,
        existingCheck: null,
        message: access.message || null
      });
    }

    const row = access.entry;
    const ownerId = access.ownerId;
    const entry = {
      ...row,
      user_id: ownerId,
      level_label: row.selected_level
        ? ACTIVE_LEVEL_LABELS[row.selected_level] || row.selected_level
        : null,
      used_strategy_name: row.check_strategy_name || null,
      entry_kind:
        String(row.entry_kind || "lesson").toLowerCase() === "practice"
          ? "practice"
          : "lesson",
      isPractice:
        String(row.entry_kind || "lesson").toLowerCase() === "practice"
    };
    delete entry.check_strategy_name;

    const reflectionRes = await pool.query(
      `
      SELECT id, goal_achieved, how_worked, next_step, confidence_after,
             learned_today, goal_reached_answer, work_path_answer, work_path_note,
             used_strategy_name, strategy_helped_answer, new_goal_id, new_goal_text,
             created_at, updated_at
      FROM log_reflections
      WHERE log_entry_id=$1
    `,
      [entryId]
    );

    let existingReflection = reflectionRes.rows[0] || null;
    if (existingReflection) {
      const canEdit = await reflectionEntryCanEdit(ownerId, entryId);
      existingReflection = { ...existingReflection, canEdit };
    }

    let lernstandMark = null;
    try {
      const goalId = row.what_goal_id;
      const tier = row.selected_level;
      if (goalId && tier) {
        const markRes = await pool.query(
          `SELECT status FROM level_check_marks WHERE goal_id=$1 AND user_id=$2 AND tier=$3`,
          [goalId, ownerId, tier]
        );
        lernstandMark = {
          goalId: String(goalId),
          tier,
          tierLabel: ACTIVE_LEVEL_LABELS[tier] || LEVEL_CHECK_TIER_LABELS[tier] || tier,
          status: markRes.rows[0]?.status || "offen"
        };
      }
    } catch (markErr) {
      console.error("⚠️ reflect lernstandMark:", markErr);
    }

    let groupContext = null;
    try {
      const { classId, schoolId } = await getStudentClassContext(actorId);
      const date =
        normalizeIsoDate(row.date) || (await resolveSchoolDate(req, req.query.date));
      if (classId && row.subject && date) {
        const sess = await pool.query(
          `
          SELECT gs.id
          FROM group_sessions gs
          JOIN group_mode_settings gms
            ON gms.class_id = gs.class_id
           AND lower(trim(gms.subject)) = lower(trim(gs.subject))
           AND gms.enabled = TRUE
           AND ($3::int IS NULL OR gms.school_id = $3 OR gms.school_id IS NULL)
          WHERE gs.class_id = $2
            AND lower(trim(gs.subject)) = lower(trim($4))
            AND COALESCE(gms.device_mode, 'shared') <> 'personal'
            AND (
              gs.host_user_id = $1
              OR EXISTS (
                SELECT 1 FROM group_session_members actor
                WHERE actor.session_id = gs.id
                  AND actor.user_id = $1
                  AND COALESCE(actor.invite_status, 'accepted') = 'accepted'
              )
            )
          ORDER BY
            CASE gs.status
              WHEN 'standing' THEN 0
              WHEN 'setup' THEN 1
              WHEN 'closed' THEN 3
              ELSE 2
            END,
            gs.updated_at DESC NULLS LAST
          LIMIT 1
        `,
          [actorId, classId, schoolId, row.subject]
        );
        const sessId = sess.rows[0]?.id || access.sessionId || null;
        if (sessId) {
          const mems = await pool.query(
            `
            SELECT
              m.user_id,
              m.display_name_snapshot,
              le.id AS entry_id,
              (lr.id IS NOT NULL) AS has_reflection
            FROM group_session_members m
            LEFT JOIN log_entries le
              ON le.user_id = m.user_id
             AND le.date = $2::date
             AND lower(trim(le.subject)) = lower(trim($3))
            LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
            WHERE m.session_id = $1
              AND COALESCE(m.invite_status, 'accepted') = 'accepted'
            ORDER BY m.sort_order ASC, m.id ASC
          `,
            [sessId, date, row.subject]
          );
          groupContext = {
            enabled: true,
            deviceMode: "shared",
            subject: row.subject,
            members: mems.rows
              .filter((m) => m.entry_id)
              .map((m) => ({
                userId: Number(m.user_id),
                displayName: m.display_name_snapshot || "Person",
                entryId: m.entry_id,
                hasReflection: !!m.has_reflection,
                isActive: Number(m.user_id) === Number(ownerId)
              }))
          };
        }
      }
    } catch (gmErr) {
      console.error("⚠️ reflect groupContext:", gmErr);
    }

    let trainingStand = null;
    try {
      const goalId = row.what_goal_id;
      if (goalId) {
        const goalRes = await pool.query(
          `SELECT training_wz, goal_text FROM level_check_goals WHERE id = $1`,
          [goalId]
        );
        const wz = String(goalRes.rows[0]?.training_wz || "").trim();
        if (wz) {
          const tr = await pool.query(
            `SELECT merged FROM training_results WHERE student_id = $1 AND wz = $2`,
            [ownerId, wz]
          );
          const merged = tr.rows[0]?.merged || null;
          const tierKey =
            row.selected_level === "street_legend"
              ? "streetLegend"
              : row.selected_level === "operator"
                ? "operator"
                : "rookie";
          const level = merged?.levels?.[tierKey] || {};
          trainingStand = {
            wz,
            topic: goalRes.rows[0]?.goal_text || row.what_goal_text || "",
            tier: row.selected_level || "rookie",
            tierLabel:
              row.selected_level === "operator"
                ? "Operator"
                : row.selected_level === "street_legend"
                  ? "Street Legend"
                  : "Rookie",
            solved: Number(level.solved) || 0,
            first: Number(level.first) || 0,
            safe: level.safe === true || Number(level.solved) >= 6,
            kontrolle: merged?.kontrolle === true
          };
        }
      }
    } catch (trainErr) {
      console.error("⚠️ reflect trainingStand:", trainErr);
    }

    res.json({
      entry,
      existingReflection,
      existingCheck: row.check_strategy_name
        ? { selected_strategy_name: row.check_strategy_name }
        : null,
      actorUserId: actorId,
      ownerUserId: ownerId,
      sharedHandoff: access.shared,
      groupContext,
      lernstandMark,
      trainingStand
    });
  } catch (err) {
    console.error("❌ /api/student/log/reflect-context:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/log/reflect", isStudent, async (req, res) => {
  try {
    const actorId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const { logEntryId } = req.body;

    if (!logEntryId) {
      return res.json({ success: false, message: "Lern-Eintrag fehlt." });
    }

    const access = await loadLogEntryForSharedActor(actorId, logEntryId);
    if (!access.ok) {
      return res.json({
        success: false,
        message: access.message || "Lern-Eintrag nicht gefunden."
      });
    }
    const studentId = access.ownerId;

    const parsed = parseReflectionPayload({
      ...req.body,
      usedStrategyName:
        req.body.usedStrategyName ?? access.entry.check_strategy_name ?? null
    });
    if (parsed.error) {
      return res.json({ success: false, message: parsed.error });
    }

    const existingRes = await pool.query(
      "SELECT id FROM log_reflections WHERE log_entry_id=$1",
      [logEntryId]
    );

    if (existingRes.rows.length) {
      return res.json({
        success: false,
        message: "Reflexion für diesen Eintrag ist bereits abgeschlossen.",
        reflectionId: existingRes.rows[0].id
      });
    }

    const insertRes = await pool.query(
      `
      INSERT INTO log_reflections (
        log_entry_id, goal_achieved, how_worked, next_step,
        confidence_after, learned_today,
        goal_reached_answer, work_path_answer, work_path_note,
        used_strategy_name, strategy_helped_answer, new_goal_id, new_goal_text, updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
      RETURNING id, created_at
    `,
      [
        logEntryId,
        parsed.goalAchieved,
        parsed.howWorked,
        parsed.nextStep,
        parsed.confidenceAfter,
        parsed.learnedToday,
        parsed.goalReachedAnswer,
        parsed.workPathAnswer,
        parsed.workPathNote,
        parsed.usedStrategyName,
        parsed.strategyHelpedAnswer,
        parsed.newGoalId,
        parsed.newGoalText
      ]
    );

    let xpAwarded = 0;
    try {
      await awardLogbuchXP(studentId, LOGBUCH_XP.reflect, "logbuch_reflect", schoolId);
      xpAwarded = LOGBUCH_XP.reflect;
    } catch (xpErr) {
      // Abschluss ist gespeichert – XP-Fehler darf Shared-Tablet-Handoff nicht blockieren
      console.error("⚠️ reflect XP:", xpErr);
    }

    await onReflectSaved(pool, {
      studentId,
      schoolId,
      subject: access.entry?.subject || undefined,
      goalId: access.entry?.what_goal_id || undefined,
      goalAchieved: parsed.goalAchieved
    });

    res.json({
      success: true,
      reflection: insertRes.rows[0],
      xpAwarded
    });
  } catch (err) {
    console.error("❌ /api/student/log/reflect:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/student/log/reflect/:logEntryId", isStudent, async (req, res) => {
  try {
    const actorId = req.session.user.id;
    const logEntryId = req.params.logEntryId;

    const access = await loadLogEntryForSharedActor(actorId, logEntryId);
    if (!access.ok) {
      return res.json({
        success: false,
        message: access.message || "Lern-Eintrag nicht gefunden."
      });
    }
    const studentId = access.ownerId;

    if (!(await reflectionEntryCanEdit(studentId, logEntryId))) {
      return res.json({
        success: false,
        message: "Diese Reflexion kann nicht mehr bearbeitet werden.",
        readOnly: true
      });
    }

    const {
      goalReachedAnswer,
      goalAchieved,
      workPathAnswer,
      howWorked,
      workPathNote,
      nextStep,
      nextStepAnswer,
      confidenceAfter,
      learnedToday,
      strategyHelpedAnswer,
      usedStrategyName,
      newGoalId,
      newGoalText
    } = req.body;

    const parsed = parseReflectionPayload({
      goalReachedAnswer: goalReachedAnswer || goalAchieved,
      workPathAnswer: workPathAnswer || howWorked,
      workPathNote,
      nextStep: nextStepAnswer || nextStep,
      confidenceAfter,
      learnedToday,
      strategyHelpedAnswer,
      usedStrategyName,
      newGoalId,
      newGoalText
    });
    if (parsed.error) {
      return res.json({ success: false, message: parsed.error });
    }

    const existingRes = await pool.query(
      "SELECT id FROM log_reflections WHERE log_entry_id=$1",
      [logEntryId]
    );

    if (!existingRes.rows.length) {
      return res.json({ success: false, message: "Reflexion nicht gefunden." });
    }

    await pool.query(
      `
      UPDATE log_reflections
      SET goal_achieved=$2,
          how_worked=$3,
          next_step=$4,
          confidence_after=$5,
          learned_today=$6,
          goal_reached_answer=$7,
          work_path_answer=$8,
          work_path_note=$9,
          used_strategy_name=$10,
          strategy_helped_answer=$11,
          new_goal_id=$12,
          new_goal_text=$13,
          updated_at=NOW()
      WHERE log_entry_id=$1
    `,
      [
        logEntryId,
        parsed.goalAchieved,
        parsed.howWorked,
        parsed.nextStep,
        parsed.confidenceAfter,
        parsed.learnedToday,
        parsed.goalReachedAnswer,
        parsed.workPathAnswer,
        parsed.workPathNote,
        parsed.usedStrategyName,
        parsed.strategyHelpedAnswer,
        parsed.newGoalId,
        parsed.newGoalText
      ]
    );

    await onReflectSaved(pool, {
      studentId,
      subject: access.entry?.subject || undefined,
      goalId: access.entry?.what_goal_id || undefined,
      goalAchieved: parsed.goalAchieved
    });

    res.json({ success: true, updated: true });
  } catch (err) {
    console.error("❌ PATCH /api/student/log/reflect:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

function levelCheckTiersPayload(withXp = false) {
  return LEVEL_CHECK_TIERS.map((t) => ({
    id: t,
    label: LEVEL_CHECK_TIER_LABELS[t],
    ...(withXp ? { xp: LEVEL_CHECK_XP[t] } : {})
  }));
}

function activeLevelTiersPayload(activeLevels, withXp = false) {
  return normalizeActiveLevels(activeLevels).map((t) => ({
    id: t,
    label: ACTIVE_LEVEL_LABELS[t] || t,
    ...(withXp && LEVEL_CHECK_XP[t] ? { xp: LEVEL_CHECK_XP[t] } : {})
  }));
}

function levelCheckTierUnlocked(tier, proofsByTier) {
  if (tier === "rookie") return true;
  if (tier === "operator") return !!proofsByTier.rookie;
  if (tier === "street_legend") return !!proofsByTier.operator;
  return false;
}

async function findLevelCheckForSchool(levelCheckId, schoolId, classId = null) {
  const r = await pool.query(
    `
    SELECT lc.id, lc.class_id, lc.catalog_id, lc.subject
    FROM level_checks lc
    LEFT JOIN classes c ON c.id = lc.class_id
    LEFT JOIN level_plan_catalogs cat ON cat.id = lc.catalog_id
    WHERE lc.id = $1
      AND (lc.school_id = $2 OR c.school_id = $2 OR cat.school_id = $2)
    LIMIT 1
  `,
    [levelCheckId, schoolId]
  );
  const row = r.rows[0];
  if (!row) return null;

  if (classId != null) {
    if (row.class_id != null && Number(row.class_id) !== Number(classId)) {
      return null;
    }
    if (row.catalog_id != null) {
      const assigned = await pool.query(
        `
        SELECT 1
        FROM class_level_plan_assignments
        WHERE class_id = $1 AND catalog_id = $2 AND subject = $3
        LIMIT 1
      `,
        [classId, row.catalog_id, row.subject]
      );
      if (!assigned.rows.length) return null;
    }
  }

  return row;
}

async function findCheckpointForSchool(checkpointId, schoolId) {
  const params = [checkpointId, schoolId];
  try {
    const r = await pool.query(
      `
      SELECT
        cp.id,
        cp.school_id,
        cp.level_check_id,
        COALESCE(cp.class_id, lc.class_id) AS class_id,
        cp.checkpoint_date,
        cp.checkpoint_type,
        cp.checkpoint_type_label,
        cp.linked_subtopic_ids,
        cp.selectable_as_day_goal,
        cp.title,
        cp.check_level,
        cp.aufgaben,
        cp.schwelle,
        cp.freigegeben_am,
        lc.subject,
        lc.name
      FROM level_check_checkpoints cp
      JOIN level_checks lc ON lc.id = cp.level_check_id
      LEFT JOIN classes c ON c.id = COALESCE(cp.class_id, lc.class_id)
      WHERE cp.id = $1
        AND (cp.school_id = $2 OR lc.school_id = $2 OR c.school_id = $2)
      LIMIT 1
    `,
      params
    );
    return r.rows[0] || null;
  } catch (err) {
    console.warn("findCheckpointForSchool digital columns:", err?.message || err);
    const r = await pool.query(
      `
      SELECT
        cp.id,
        cp.school_id,
        cp.level_check_id,
        COALESCE(cp.class_id, lc.class_id) AS class_id,
        cp.checkpoint_date,
        cp.checkpoint_type,
        cp.checkpoint_type_label,
        cp.linked_subtopic_ids,
        cp.selectable_as_day_goal,
        lc.subject,
        lc.name
      FROM level_check_checkpoints cp
      JOIN level_checks lc ON lc.id = cp.level_check_id
      LEFT JOIN classes c ON c.id = COALESCE(cp.class_id, lc.class_id)
      WHERE cp.id = $1
        AND (cp.school_id = $2 OR lc.school_id = $2 OR c.school_id = $2)
      LIMIT 1
    `,
      params
    );
    return r.rows[0] || null;
  }
}

async function validateLinkedSubtopicIds(levelCheckId, linkedSubtopicIds) {
  if (!Array.isArray(linkedSubtopicIds) || !linkedSubtopicIds.length) return [];
  const ids = linkedSubtopicIds.map((id) => String(id)).filter(Boolean);
  const r = await pool.query(
    `
    SELECT id::text
    FROM level_check_goals
    WHERE level_check_id = $1
      AND id::text = ANY($2::text[])
      AND COALESCE(active, true) = true
  `,
    [levelCheckId, ids]
  );
  return r.rows.map((row) => row.id);
}

async function validateLinkedSubtopicIdsForClass(classId, schoolId, subject, linkedSubtopicIds) {
  if (!classId || !subject) {
    return { linkedIds: [], primaryLevelCheckId: null };
  }
  if (!Array.isArray(linkedSubtopicIds) || !linkedSubtopicIds.length) {
    return { linkedIds: [], primaryLevelCheckId: null };
  }
  const ids = linkedSubtopicIds.map((id) => String(id)).filter(Boolean);
  const r = await pool.query(
    `
    SELECT g.id::text, g.level_check_id
    FROM level_check_goals g
    JOIN level_checks lc ON lc.id = g.level_check_id
    LEFT JOIN classes c ON c.id = lc.class_id
    LEFT JOIN class_level_plan_assignments a
      ON a.class_id = $1 AND a.subject = $2 AND a.catalog_id = lc.catalog_id
    WHERE lc.subject = $2
      AND (lc.school_id = $3 OR c.school_id = $3 OR EXISTS (
        SELECT 1 FROM level_plan_catalogs cat WHERE cat.id = lc.catalog_id AND cat.school_id = $3
      ))
      AND (
        (lc.catalog_id IS NULL AND lc.class_id = $1 AND a.catalog_id IS NULL)
        OR (lc.catalog_id IS NOT NULL AND a.catalog_id IS NOT NULL)
      )
      AND g.id::text = ANY($4::text[])
      AND COALESCE(g.active, true) = true
    ORDER BY lc.sort_order ASC, lc.name ASC, g.sort_order ASC, g.created_at ASC
  `,
    [classId, subject, schoolId, ids]
  );
  return {
    linkedIds: r.rows.map((row) => row.id),
    primaryLevelCheckId: r.rows[0]?.level_check_id || null
  };
}

async function firstLevelCheckIdForClassSubject(classId, schoolId, subject, catalogId = null) {
  const checks = await getLevelChecksForClass(classId, schoolId);
  const wantCatalog = catalogId ? String(catalogId) : null;
  const match = checks.find(
    (c) =>
      c.subject === subject &&
      (!wantCatalog || (c.catalogId && String(c.catalogId) === wantCatalog))
  );
  return match?.id || null;
}

function checkpointPayloadFromRow(row) {
  const mapped = mapLevelCheckCheckpointRow(row);
  return {
    ...mapped,
    checkpointDateLabel: formatGermanDate(mapped.checkpointDate),
    checkpointTypeLabel: resolveCheckpointTypeLabel(
      mapped.checkpointType,
      mapped.checkpointTypeLabel
    ),
    topicName: row.name,
    subject: row.subject
  };
}

async function getLevelChecksForClass(classId, schoolId, studentId = null) {
  if (!classId) return [];

  const params = [classId];
  let schoolFilter = "";
  if (schoolId != null) {
    params.push(schoolId);
    schoolFilter = " AND (lc.school_id = $2 OR c.school_id = $2 OR EXISTS (SELECT 1 FROM level_plan_catalogs cat WHERE cat.id = lc.catalog_id AND cat.school_id = $2))";
  }

  // Zugewiesene Kataloge (mehrere pro Fach möglich) + optional alter class_id-Plan.
  const checksRes = await pool.query(
    `
    SELECT
      lc.id,
      lc.subject,
      lc.name,
      lc.sort_order,
      lc.created_at,
      lc.catalog_id,
      lc.prep_school_days,
      cat.name AS catalog_name,
      cat.grade_level AS catalog_grade_level
    FROM level_checks lc
    LEFT JOIN classes c ON c.id = lc.class_id
    LEFT JOIN level_plan_catalogs cat ON cat.id = lc.catalog_id
    WHERE (
        (
          lc.catalog_id IS NULL
          AND lc.class_id = $1
          AND NOT EXISTS (
            SELECT 1 FROM class_level_plan_assignments a
            WHERE a.class_id = $1 AND a.subject = lc.subject
          )
        )
        OR (
          lc.catalog_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM class_level_plan_assignments a
            WHERE a.class_id = $1
              AND a.subject = lc.subject
              AND a.catalog_id = lc.catalog_id
          )
        )
      )${schoolFilter}
    ORDER BY lc.subject ASC, cat.name ASC NULLS LAST, lc.sort_order ASC, lc.name ASC
  `,
    params
  );

  if (!checksRes.rows.length) {
    return [];
  }

  const checkIds = checksRes.rows.map((c) => c.id);

  const goalsRes = await pool.query(
    `
    SELECT
      id,
      level_check_id,
      goal_text,
      sort_order,
      rookie_goal_text,
      operator_goal_text,
      street_legend_goal_text,
      practice_url,
      material_type,
      material_label,
      material_note,
      active,
      training_wz,
      strategien
    FROM level_check_goals
    WHERE level_check_id = ANY($1::uuid[])
      AND COALESCE(active, true) = true
    ORDER BY sort_order ASC, created_at ASC
  `,
    [checkIds]
  );

  let marksByGoal = {};
  let practiceByGoal = {};
  if (studentId) {
    const marksRes = await pool.query(
      `
      SELECT m.goal_id, m.tier, m.status, m.updated_at
      FROM level_check_marks m
      JOIN level_check_goals g ON g.id = m.goal_id
      WHERE m.user_id=$1 AND g.level_check_id = ANY($2::uuid[])
    `,
      [studentId, checkIds]
    );
    for (const row of marksRes.rows) {
      if (!marksByGoal[row.goal_id]) marksByGoal[row.goal_id] = [];
      marksByGoal[row.goal_id].push(row);
    }

    const practiceRes = await pool.query(
      `
      SELECT p.goal_id, p.practice_percent
      FROM level_check_goal_progress p
      JOIN level_check_goals g ON g.id = p.goal_id
      WHERE p.user_id=$1 AND g.level_check_id = ANY($2::uuid[])
    `,
      [studentId, checkIds]
    );
    for (const row of practiceRes.rows) {
      const n = row.practice_percent == null ? null : Number(row.practice_percent);
      practiceByGoal[row.goal_id] = Number.isInteger(n) ? n : null;
    }
  }

  const goalsByCheck = {};
  for (const g of goalsRes.rows) {
    if (!goalsByCheck[g.level_check_id]) goalsByCheck[g.level_check_id] = [];
    goalsByCheck[g.level_check_id].push({
      id: g.id,
      text: g.goal_text,
      sortOrder: g.sort_order,
      rookieGoalText: g.rookie_goal_text || null,
      operatorGoalText: g.operator_goal_text || null,
      streetLegendGoalText: g.street_legend_goal_text || null,
      practicePercent: practiceByGoal[g.id] ?? null,
      trainingWz: g.training_wz ? String(g.training_wz).trim() : null,
      strategien: resolveGoalStrategien(g.strategien, {
        trainingWz: g.training_wz,
        goalText: g.goal_text
      }),
      ...mapGoalMaterialFields(g),
      mark: buildGoalMarkFromRows(marksByGoal[g.id])
    });
  }

  let checkpointsByCheck = {};
  if (checkIds.length) {
    let cpRes;
    try {
      cpRes = await pool.query(
        `
        SELECT id, level_check_id, class_id, checkpoint_date, checkpoint_type, checkpoint_type_label,
               linked_subtopic_ids, selectable_as_day_goal,
               title, check_level, aufgaben, schwelle, freigegeben_am
        FROM level_check_checkpoints
        WHERE level_check_id = ANY($1::uuid[])
          AND (class_id = $2 OR class_id IS NULL)
        ORDER BY checkpoint_date DESC, created_at DESC
      `,
        [checkIds, classId]
      );
    } catch (cpErr) {
      // Fallback, falls digitale Spalten noch fehlen (Migration nicht gelaufen).
      console.warn("level_check_checkpoints digital columns:", cpErr?.message || cpErr);
      cpRes = await pool.query(
        `
        SELECT id, level_check_id, class_id, checkpoint_date, checkpoint_type, checkpoint_type_label,
               linked_subtopic_ids, selectable_as_day_goal
        FROM level_check_checkpoints
        WHERE level_check_id = ANY($1::uuid[])
          AND (class_id = $2 OR class_id IS NULL)
        ORDER BY checkpoint_date DESC, created_at DESC
      `,
        [checkIds, classId]
      );
    }
    for (const row of cpRes.rows) {
      if (!checkpointsByCheck[row.level_check_id]) {
        checkpointsByCheck[row.level_check_id] = [];
      }
      checkpointsByCheck[row.level_check_id].push(mapLevelCheckCheckpointRow(row));
    }
  }

  const checks = checksRes.rows.map((c) => ({
    id: c.id,
    subject: c.subject,
    name: c.name,
    sortOrder: c.sort_order,
    createdAt: c.created_at,
    catalogId: c.catalog_id || null,
    catalogName: c.catalog_name || null,
    catalogGradeLevel: c.catalog_grade_level || null,
    prepSchoolDays: Number(c.prep_school_days) > 0 ? Number(c.prep_school_days) : 5,
    checkpoints: checkpointsByCheck[c.id] || [],
    goals: goalsByCheck[c.id] || []
  }));
  if (studentId) await applyTrigPracticeLinks(pool, studentId, checks);
  else rewriteLeftoverExerciseLinks(checks);
  return checks;
}

function groupLevelChecksBySubject(checks) {
  const bySubject = {};
  for (const check of checks) {
    if (!bySubject[check.subject]) bySubject[check.subject] = [];
    bySubject[check.subject].push(check);
  }

  const grouped = [];
  for (const subject of LOG_SUBJECTS) {
    if (bySubject[subject]?.length) {
      grouped.push({ subject, levelChecks: bySubject[subject] });
      delete bySubject[subject];
    }
  }
  for (const [subject, levelChecks] of Object.entries(bySubject)) {
    grouped.push({ subject, levelChecks });
  }
  return grouped;
}

async function deleteLevelCheckForSchool(levelCheckId, schoolId) {
  const row = await findLevelCheckForSchool(levelCheckId, schoolId);
  if (!row) return false;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "DELETE FROM level_check_targets WHERE level_check_id = $1",
      [levelCheckId]
    );
    await client.query(
      "DELETE FROM level_check_proofs WHERE level_check_id = $1",
      [levelCheckId]
    );
    await client.query(
      `
      DELETE FROM level_check_marks m
      USING level_check_goals g
      WHERE g.level_check_id = $1 AND m.goal_id = g.id
    `,
      [levelCheckId]
    );
    await client.query(
      "DELETE FROM level_check_goals WHERE level_check_id = $1",
      [levelCheckId]
    );
    const del = await client.query(
      "DELETE FROM level_checks WHERE id = $1 RETURNING id",
      [levelCheckId]
    );
    await client.query("COMMIT");
    return del.rowCount > 0;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Einzelnes Unterthema (level_check_goals) löschen.
 * - Schülermarkierungen / Übungsstand / Freischaltungen: ON DELETE CASCADE
 * - Verknüpfungen in Terminen (linked_subtopic_ids, JSONB ohne FK): ID wird entfernt
 * - Tagesziel-/Gruppenmodus-Einträge speichern Text-Snapshots → bleiben als Verlauf erhalten
 * - keepTopic=true: leeres Thema bleibt bestehen (Levelplan-Editor); sonst wie bisher entfernen
 */
async function deleteLevelCheckGoalForSchool(goalId, schoolId, opts = {}) {
  const keepTopic = !!opts.keepTopic;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const del = await client.query(
      `
      DELETE FROM level_check_goals g
      WHERE g.id = $1
        AND EXISTS (
          SELECT 1
          FROM level_checks lc
          LEFT JOIN classes c ON c.id = lc.class_id
          WHERE g.level_check_id = lc.id
            AND (lc.school_id = $2 OR c.school_id = $2)
        )
      RETURNING g.id, g.level_check_id
    `,
      [goalId, schoolId]
    );
    if (!del.rowCount) {
      await client.query("ROLLBACK");
      return { deleted: false, levelCheckId: null };
    }

    const levelCheckId = del.rows[0].level_check_id;
    const goalKey = String(del.rows[0].id);

    for (const table of ["level_check_checkpoints", "level_checks"]) {
      await client.query(
        `
        UPDATE ${table}
        SET linked_subtopic_ids = COALESCE((
          SELECT jsonb_agg(e)
          FROM jsonb_array_elements(linked_subtopic_ids) e
          WHERE (e #>> '{}') <> $1
        ), '[]'::jsonb)
        WHERE linked_subtopic_ids @> to_jsonb($1::text)
      `,
        [goalKey]
      );
    }

    let topicRemoved = false;
    if (!keepTopic) {
      const emptied = await client.query(
        `
        DELETE FROM level_checks lc
        WHERE lc.id = $1
          AND NOT EXISTS (
            SELECT 1 FROM level_check_goals g
            WHERE g.level_check_id = lc.id AND COALESCE(g.active, true) = true
          )
        RETURNING lc.id
      `,
        [levelCheckId]
      );
      topicRemoved = emptied.rowCount > 0;
    }

    await client.query("COMMIT");
    return { deleted: true, levelCheckId, topicRemoved };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function cleanupEmptyLevelCheckIfNeeded(levelCheckId) {
  if (!levelCheckId) return false;
  const del = await pool.query(
    `
    DELETE FROM level_checks lc
    WHERE lc.id = $1
      AND NOT EXISTS (
        SELECT 1
        FROM level_check_goals g
        WHERE g.level_check_id = lc.id
          AND COALESCE(g.active, true) = true
      )
    RETURNING lc.id
  `,
    [levelCheckId]
  );
  return del.rowCount > 0;
}

async function deleteEmptyLevelChecksForClass(classId, schoolId) {
  const del = await pool.query(
    `
    DELETE FROM level_checks lc
    WHERE lc.class_id = $1
      AND (
        lc.school_id = $2
        OR EXISTS (SELECT 1 FROM classes c WHERE c.id = lc.class_id AND c.school_id = $2)
        OR lc.school_id IS NULL
      )
      AND NOT EXISTS (
        SELECT 1
        FROM level_check_goals g
        WHERE g.level_check_id = lc.id
          AND COALESCE(g.active, true) = true
      )
    RETURNING lc.id
  `,
    [classId, schoolId]
  );
  return del.rowCount;
}

function buildCheckpointPlanEvents(levelChecks) {
  const events = [];

  for (const check of levelChecks || []) {
    const topicCheckpoints = Array.isArray(check.checkpoints) ? check.checkpoints : [];
    const rows = topicCheckpoints.length
      ? topicCheckpoints
      : check.checkpointDate
        ? [
            {
              id: check.id,
              checkpointDate: check.checkpointDate,
              checkpointType: check.checkpointType,
              checkpointTypeLabel: check.checkpointTypeLabel,
              linkedSubtopicIds: check.linkedSubtopicIds || []
            }
          ]
        : [];

    for (const cp of rows) {
      const date = normalizeIsoDate(cp.checkpointDate);
      if (!date) continue;
      const typeKey = normalizeCheckpointType(cp.checkpointType);
      const typeLabel = resolveCheckpointTypeLabel(typeKey, cp.checkpointTypeLabel);
      const linkedGoals = linkedGoalsAcrossChecks(cp.linkedSubtopicIds, levelChecks);
      events.push({
        id: cp.id,
        type: typeKey,
        typeLabel,
        typeShort: checkpointTypeShortLabel(typeKey, typeLabel),
        subject: check.subject,
        title: check.name,
        date,
        dateLabel: formatGermanDate(date),
        levelCheckId: check.id,
        graded: isGradedCheckpointType(typeKey),
        linkedGoalIds: linkedGoals.map((g) => g.id),
        linkedGoalLabels: linkedGoals.map((g) => formatLinkedGoalLabel(g, check.name)),
        editable: false
      });
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return events;
}

function groupEventsByDate(events) {
  const byDate = {};
  for (const event of events || []) {
    if (!byDate[event.date]) byDate[event.date] = [];
    byDate[event.date].push(event);
  }
  return byDate;
}

// -------------------------------------------------------
// STUDENT: Checkpoint-Plan – Kalender & anstehende Termine
// -------------------------------------------------------
app.get("/api/student/checkpoint-plan", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;
    const subjectFilter = String(req.query.subject || "").trim();
    const monthParam = String(req.query.month || "").trim();

    if (!classId) {
      return res.json({
        hasClass: false,
        subjects: LOG_SUBJECTS,
        events: [],
        upcoming: [],
        eventsByDate: {},
        month: monthParam || todayIsoDate().slice(0, 7)
      });
    }

    const checks = await getLevelChecksForClass(classId, schoolId, studentId);
    let events = buildCheckpointPlanEvents(checks);
    const evalMap = await loadEvaluationsByCheckpointIds(
      studentId,
      events.map((e) => e.id)
    );
    events = events.map((e) => {
      const ev = evalMap[String(e.id)];
      return {
        ...e,
        evaluationStatus: ev?.status || "not_evaluated",
        evaluationStatusLabel:
          ev?.statusLabel || LEVELCHECK_EVAL_STATUS_LABELS.not_evaluated,
        evaluationPercent: ev?.percent ?? null
      };
    });
    const subjectsWithTopics = [...new Set(checks.map((c) => c.subject))];

    if (subjectFilter && LOG_SUBJECTS.includes(subjectFilter)) {
      events = events.filter((e) => e.subject === subjectFilter);
    }

    const today = todayIsoDate();
    const upcoming = events.filter((e) => e.date >= today).slice(0, 12);

    const month = /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam
      : today.slice(0, 7);
    const monthPrefix = `${month}-`;
    const monthEvents = events.filter((e) => e.date.startsWith(monthPrefix));

    const [y, m] = month.split("-").map(Number);
    const monthStart = `${month}-01`;
    const monthEndDate = new Date(y, m, 0).getDate();
    const monthEnd = `${month}-${String(monthEndDate).padStart(2, "0")}`;
    const workRes = await pool.query(
      `
      SELECT
        le.date::text AS date,
        le.subject,
        le.timeslot,
        le.what_goal_text,
        le.how_goal_text,
        le.level_goal_text,
        le.selected_level,
        le.details_text,
        le.what_goal_id
      FROM log_entries le
      WHERE le.user_id = $1
        AND le.date >= $2::date
        AND le.date <= $3::date
      ORDER BY le.date ASC, le.timeslot ASC NULLS LAST, le.created_at ASC
    `,
      [studentId, monthStart, monthEnd]
    );
    const dayWorkByDate = {};
    for (const row of workRes.rows) {
      if (subjectFilter && row.subject !== subjectFilter) continue;
      const iso = String(row.date).slice(0, 10);
      if (!dayWorkByDate[iso]) dayWorkByDate[iso] = [];
      dayWorkByDate[iso].push({
        subject: row.subject,
        timeslot: row.timeslot || null,
        whatGoalText: row.what_goal_text || null,
        howGoalText: row.how_goal_text || null,
        levelGoalText: row.level_goal_text || null,
        detailsText: row.details_text || null,
        selectedLevel: row.selected_level || null,
        levelLabel: row.selected_level
          ? ACTIVE_LEVEL_LABELS[row.selected_level] || row.selected_level
          : null
      });
    }

    res.json({
      hasClass: true,
      subjects: LOG_SUBJECTS,
      subjectsWithTopics,
      checkpointTypeOptions: CHECKPOINT_TYPE_OPTIONS,
      selectedSubject: subjectFilter || "",
      month,
      today,
      events: monthEvents,
      upcoming,
      eventsByDate: groupEventsByDate(monthEvents),
      allEventsByDate: groupEventsByDate(events),
      dayWorkByDate
    });
  } catch (err) {
    console.error("❌ /api/student/checkpoint-plan:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/checkpoint-plan", isStudent, (_req, res) => {
  res.json({
    success: false,
    message: "Termine legt deine Lehrkraft im Levelstatus fest."
  });
});

app.delete("/api/student/checkpoint-plan/:id", isStudent, (_req, res) => {
  res.json({
    success: false,
    message: "Termine können nur von der Lehrkraft geändert werden."
  });
});

// -------------------------------------------------------
// STUDENT: Levelplan – Matrix (Selbsteinschätzung pro Ziel)
// -------------------------------------------------------
app.get("/api/student/levelplan", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;

    if (!classId) {
      return res.json({
        hasClass: false,
        grouped: [],
        tiers: levelCheckTiersPayload(false)
      });
    }

    const checks = await getLevelChecksForClass(classId, schoolId, studentId);
    const checkIds = checks.map((c) => c.id);
    const targetsByCheck = await fetchTargetGradesByCheck(studentId, checkIds);
    const checksWithTargets = attachTargetProgressToChecks(checks, targetsByCheck);
    const activeLevels = await getClassActiveLevels(classId);

    const flatLc = flattenScheduledCheckpoints(checks).filter((c) =>
      isLevelcheckCheckpointType(c.checkpointType)
    );
    const resultsMap = await loadResultsForCheckpoints(
      pool,
      flatLc.map((c) => c.id)
    );
    const today = todayIsoDate();
    const resultsByCheckpoint = new Map();
    for (const c of flatLc) {
      const row = resultsMap.get(`${c.id}|${studentId}`) || null;
      resultsByCheckpoint.set(String(c.id), {
        richtig: row?.richtig ?? null,
        status: row?.status || null,
        displayStatus: personDisplayStatus({
          date: c.checkpointDate,
          freigegebenAm: c.freigegebenAm,
          result: row,
          today
        })
      });
    }
    const scheduledLevelchecks = buildScheduledLevelchecksPayload(
      checks,
      targetsByCheck,
      resultsByCheckpoint
    );

    res.json({
      hasClass: true,
      grouped: groupLevelChecksBySubject(checksWithTargets),
      activeLevels: activeLevelsPayload(activeLevels),
      tiers: activeLevelTiersPayload(activeLevels, false),
      gradeOptions: TARGET_GRADE_OPTIONS,
      statusOptions: LEVEL_STATUS_VALUES.map((id) => ({
        id,
        label: LEVEL_STATUS_LABELS[id]
      })),
      scheduledLevelchecks,
      levelcheckPassPercent: LEVELCHECK_PASS_PERCENT,
      levelcheckAufgaben: DEFAULT_AUFGABEN,
      levelcheckSchwelle: DEFAULT_SCHWELLE,
      nextStepsBySubject: buildNextStepsBySubject(
        checksWithTargets,
        targetsByCheck,
        await effectiveTodayForStudent(studentId),
        await fitCheckDoneForStudent(studentId, checksWithTargets)
      )
    });
  } catch (err) {
    console.error("❌ /api/student/levelplan:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/levelcheck-result", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;
    const checkpointId = String(req.body?.checkpointId || req.body?.levelcheckId || "").trim();
    if (!classId || !checkpointId) {
      return res.status(400).json({ success: false, message: "Checkpoint fehlt." });
    }
    const existing = await findCheckpointForSchool(checkpointId, schoolId);
    if (!existing || !isLevelcheckCheckpointType(existing.checkpoint_type)) {
      return res.status(404).json({ success: false, message: "Levelcheck nicht gefunden." });
    }
    if (
      existing.class_id != null &&
      Number(existing.class_id) !== Number(classId)
    ) {
      return res.status(403).json({ success: false, message: "Nicht deine Klasse." });
    }
    if (existing.freigegeben_am) {
      return res.status(400).json({
        success: false,
        message: "Bereits freigegeben – Änderung nur über die Lehrkraft."
      });
    }
    const today = todayIsoDate();
    const day = normalizeIsoDate(existing.checkpoint_date);
    if (day && today < day) {
      return res.status(400).json({
        success: false,
        message: "Der Levelcheck ist noch nicht fällig."
      });
    }
    const saved = await upsertStudentResult(pool, {
      schoolId,
      checkpointId,
      userId: studentId,
      richtig: req.body?.richtig,
      enteredBy: "student"
    });
    if (!saved.ok) {
      return res.status(saved.status || 400).json({
        success: false,
        message: saved.error || "Ungültiger Wert."
      });
    }
    const display = personDisplayStatus({
      date: day,
      freigegebenAm: existing.freigegeben_am,
      result: { richtig: saved.row.richtig, status: saved.row.status },
      today
    });
    return res.json({
      success: true,
      checkpointId,
      richtig: saved.row.richtig == null ? null : Number(saved.row.richtig),
      status: display,
      aufgaben: Number(existing.aufgaben) || DEFAULT_AUFGABEN,
      schwelle: Number(existing.schwelle) || DEFAULT_SCHWELLE
    });
  } catch (err) {
    console.error("❌ POST /api/student/levelcheck-result:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: Zielsetzung – Zielnote & Level-Fortschritt pro Thema
// -------------------------------------------------------
app.get("/api/student/zielsetzung", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;

    if (!classId) {
      return res.json({
        hasClass: false,
        grouped: [],
        gradeOptions: TARGET_GRADE_OPTIONS,
        achievedGradeOptions: ACHIEVED_GRADE_OPTIONS,
        feedbackOptions: buildZielsetzungFeedbackOptions(),
        xpValues: ZIELSETZUNG_XP
      });
    }

    const checks = await getLevelChecksForClass(classId, schoolId, studentId);
    const checkIds = checks.map((c) => c.id);
    const targetsByCheck = await fetchTargetGradesByCheck(studentId, checkIds);

    const topics = checks.map((check) => {
      try {
        return buildZielsetzungTopic(check, targetsByCheck[check.id] ?? null);
      } catch (err) {
        console.error("❌ buildZielsetzungTopic:", check.id, err);
        return {
          id: check.id,
          subject: check.subject,
          name: check.name,
          totalGoals: check.goals?.length ?? 0,
          unmarked: check.goals?.length ?? 0,
          targetGrade: null,
          targetGradeLabel: "–",
          achievedGrade: null,
          achievedGradeLabel: "–",
          tiers: LEVEL_CHECK_TIERS.map((tier) => ({
            id: tier,
            label: LEVEL_CHECK_TIER_LABELS[tier],
            current: 0,
            recommended: null,
            onTrack: null,
            remaining: null
          })),
          recommended: null,
          onTrack: null,
          summary: null,
          workItems: [],
          allWorkItems: [],
          hasGradedCheckpoint: false,
          isPastArbeit: false
        };
      }
    });
    const grouped = groupZielsetzungBySubject(topics);
    const upcomingBySubject = {};
    for (const group of grouped) {
      const subject = group.subject;
      // Zielpfad: nur Klassenarbeit/Test – Levelchecks laufen über den Levelplan
      const gradedPick = pickUpcomingCheckpoint(checks, subject, GRADED_CHECKPOINT_TYPES);
      const { upcoming: splitUpcoming } = splitZielsetzungTopics(
        group.topics,
        gradedPick?.id,
        todayIsoDate()
      );
      const chosen = splitUpcoming;
      if (chosen) {
        upcomingBySubject[subject] = {
          id: chosen.id,
          name: chosen.name,
          checkpointDate: chosen.checkpointDate || gradedPick?.checkpointDate || null,
          checkpointDateLabel:
            chosen.checkpointDateLabel ||
            formatGermanDate(gradedPick?.checkpointDate) ||
            null,
          checkpointType: chosen.checkpointType || gradedPick?.checkpointType || null,
          checkpointTypeLabel:
            chosen.checkpointTypeLabel || gradedPick?.checkpointTypeLabel || null,
          requiresTargetGrade: !!chosen.requiresTargetGrade,
          locked: !!chosen.locked,
          levelcheckPercent: chosen.levelcheckPercent,
          levelcheckPassed: !!chosen.levelcheckPassed
        };
      }
    }

    res.json({
      hasClass: true,
      grouped,
      subjects: subjectsFromZielsetzungGroups(grouped),
      upcomingBySubject,
      gradeOptions: TARGET_GRADE_OPTIONS,
      achievedGradeOptions: ACHIEVED_GRADE_OPTIONS,
      feedbackOptions: buildZielsetzungFeedbackOptions(),
      xpValues: ZIELSETZUNG_XP,
      levelcheckPassPercent: LEVELCHECK_PASS_PERCENT,
      gradedCheckpointTypes: [...GRADED_CHECKPOINT_TYPES],
      nextStepsBySubject: buildNextStepsBySubject(
        checks,
        targetsByCheck,
        await effectiveTodayForStudent(studentId),
        await fitCheckDoneForStudent(studentId, checks)
      )
    });
  } catch (err) {
    console.error("❌ /api/student/zielsetzung:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/student/zielsetzung", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;
    const levelCheckId = req.body.levelCheckId;
    const hasTarget = Object.prototype.hasOwnProperty.call(req.body, "targetGradeKey")
      || Object.prototype.hasOwnProperty.call(req.body, "targetGrade");
    const hasAchieved = Object.prototype.hasOwnProperty.call(req.body, "achievedGradeKey")
      || Object.prototype.hasOwnProperty.call(req.body, "achievedGrade");
    const hasLevelcheckPercent = Object.prototype.hasOwnProperty.call(
      req.body,
      "levelcheckPercent"
    );
    const hasGrow = Object.prototype.hasOwnProperty.call(req.body, "growText")
      || Object.prototype.hasOwnProperty.call(req.body, "grow");
    const hasGlow = Object.prototype.hasOwnProperty.call(req.body, "glowText")
      || Object.prototype.hasOwnProperty.call(req.body, "glow");
    const hasNextGoal = Object.prototype.hasOwnProperty.call(req.body, "nextGoalText")
      || Object.prototype.hasOwnProperty.call(req.body, "nextGoal");

    let targetGradeKey;
    if (hasTarget) {
      const raw = req.body.targetGradeKey ?? req.body.targetGrade;
      targetGradeKey = raw === "" || raw == null ? null : normalizeTargetGradeKey(raw);
      if (raw !== "" && raw != null && !targetGradeKey) {
        return res.json({
          success: false,
          message: "Bitte eine gültige Zielnote wählen (1 bis 6 in 0,5-Schritten)."
        });
      }
    }

    let achievedGradeKey;
    if (hasAchieved) {
      const raw = req.body.achievedGradeKey ?? req.body.achievedGrade;
      achievedGradeKey = raw === "" || raw == null ? null : normalizeAchievedGradeKey(raw);
      if (raw !== "" && raw != null && !achievedGradeKey) {
        return res.json({
          success: false,
          message: "Bitte eine gültige erreichte Note wählen (1,0 bis 6,0 in Zehntelschritten)."
        });
      }
    }

    let levelcheckPercent;
    if (hasLevelcheckPercent) {
      const parsed = parseLevelcheckPercent(req.body.levelcheckPercent);
      if (!parsed.ok) {
        return res.status(400).json({ success: false, message: parsed.error });
      }
      levelcheckPercent = parsed.value;
    }

    let growText;
    if (hasGrow) {
      growText = normalizeFeedbackText(req.body.growText ?? req.body.grow);
    }

    let glowText;
    if (hasGlow) {
      glowText = normalizeFeedbackText(req.body.glowText ?? req.body.glow);
    }

    let nextGoalText;
    if (hasNextGoal) {
      nextGoalText = normalizeFeedbackText(req.body.nextGoalText ?? req.body.nextGoal);
    }

    if (!classId || !levelCheckId) {
      return res.json({ success: false, message: "Thema fehlt." });
    }

    if (
      !hasTarget &&
      !hasAchieved &&
      !hasLevelcheckPercent &&
      !hasGrow &&
      !hasGlow &&
      !hasNextGoal
    ) {
      return res.json({ success: false, message: "Keine Daten zum Speichern übergeben." });
    }

    const checkRow = await findLevelCheckForSchool(levelCheckId, schoolId, classId);
    if (!checkRow) {
      return res.json({ success: false, message: "Thema nicht gefunden." });
    }

    const classChecks = await getLevelChecksForClass(classId, schoolId, studentId);
    const classTargets = await fetchTargetGradesByCheck(
      studentId,
      classChecks.map((c) => c.id)
    );
    const subjectTopics = applyLevelcheckTopicUnlocks(
      classChecks
        .filter((c) => c.subject === checkRow.subject)
        .map((c) => buildTopicTargetProgress(c, classTargets[c.id] ?? null))
    );
    const selfTopic = subjectTopics.find((t) => String(t.id) === String(levelCheckId));

    if (hasTarget && selfTopic && selfTopic.requiresTargetGrade === false) {
      return res.status(400).json({
        success: false,
        message:
          "Für Levelchecks gibt es keine Zielnote. Trage das %-Ergebnis im Levelplan ein."
      });
    }

    const existingRes = await pool.query(
      `
      SELECT
        target_grade_key,
        target_grade,
        achieved_grade_key,
        levelcheck_percent,
        grow_text,
        glow_text,
        next_goal_text,
        xp_target_awarded,
        xp_achieved_awarded,
        xp_grow_awarded,
        xp_glow_awarded,
        xp_next_goal_awarded
      FROM level_check_targets
      WHERE level_check_id = $1 AND user_id = $2
    `,
      [levelCheckId, studentId]
    );

    const existing = existingRes.rows[0];
    const finalTarget =
      hasTarget
        ? targetGradeKey
        : normalizeTargetGradeKey(existing?.target_grade_key) ||
          normalizeTargetGradeKey(existing?.target_grade);
    const finalAchieved = hasAchieved
      ? achievedGradeKey
      : normalizeAchievedGradeKey(existing?.achieved_grade_key);
    const finalPercent = hasLevelcheckPercent
      ? levelcheckPercent
      : existing?.levelcheck_percent == null
        ? null
        : Number(existing.levelcheck_percent);
    const finalGrow = hasGrow ? growText : (existing?.grow_text ?? null);
    const finalGlow = hasGlow ? glowText : (existing?.glow_text ?? null);
    const finalNextGoal = hasNextGoal ? nextGoalText : (existing?.next_goal_text ?? null);

    const hasAnyData =
      finalTarget ||
      finalAchieved ||
      finalPercent != null ||
      finalGrow ||
      finalGlow ||
      finalNextGoal;

    if (!hasAnyData) {
      if (existing) {
        await pool.query(
          `DELETE FROM level_check_targets WHERE level_check_id = $1 AND user_id = $2`,
          [levelCheckId, studentId]
        );
      }
      return res.json({
        success: true,
        targetGrade: null,
        achievedGrade: null,
        levelcheckPercent: null,
        levelcheckPassed: false,
        grow: null,
        glow: null,
        nextGoal: null,
        xpAwarded: 0,
        xpDetails: []
      });
    }

    const wholeGrade = finalTarget
      ? Math.min(6, Math.max(1, Math.round(parseFloat(finalTarget))))
      : (existing?.target_grade ?? null);

    let xpTargetAwarded = !!existing?.xp_target_awarded;
    let xpAchievedAwarded = !!existing?.xp_achieved_awarded;
    let xpGrowAwarded = !!existing?.xp_grow_awarded;
    let xpGlowAwarded = !!existing?.xp_glow_awarded;
    let xpNextGoalAwarded = !!existing?.xp_next_goal_awarded;

    const xpDetails = [];
    let xpAwardedTotal = 0;

    if (finalTarget && !xpTargetAwarded) {
      const amount = await awardZielsetzungXPOnce(
        studentId,
        schoolId,
        levelCheckId,
        "target",
        ZIELSETZUNG_XP.targetGrade
      );
      if (amount) {
        xpTargetAwarded = true;
        xpAwardedTotal += amount;
        xpDetails.push({ field: "targetGrade", amount });
      }
    }

    // XP für Ergebnis: einmalig beim ersten Prozent-Eintrag (ohne Note)
    if (finalPercent != null && !xpAchievedAwarded) {
      const amount = await awardZielsetzungXPOnce(
        studentId,
        schoolId,
        levelCheckId,
        "achieved",
        ZIELSETZUNG_XP.achievedGrade
      );
      if (amount) {
        xpAchievedAwarded = true;
        xpAwardedTotal += amount;
        xpDetails.push({ field: "levelcheckPercent", amount });
      }
    }

    const hasResult = finalPercent != null || finalAchieved;

    if (hasResult && finalGrow && !xpGrowAwarded) {
      const amount = await awardZielsetzungXPOnce(
        studentId,
        schoolId,
        levelCheckId,
        "grow",
        ZIELSETZUNG_XP.grow
      );
      if (amount) {
        xpGrowAwarded = true;
        xpAwardedTotal += amount;
        xpDetails.push({ field: "grow", amount });
      }
    }

    if (hasResult && finalGlow && !xpGlowAwarded) {
      const amount = await awardZielsetzungXPOnce(
        studentId,
        schoolId,
        levelCheckId,
        "glow",
        ZIELSETZUNG_XP.glow
      );
      if (amount) {
        xpGlowAwarded = true;
        xpAwardedTotal += amount;
        xpDetails.push({ field: "glow", amount });
      }
    }

    if (hasResult && finalNextGoal && !xpNextGoalAwarded) {
      const amount = await awardZielsetzungXPOnce(
        studentId,
        schoolId,
        levelCheckId,
        "next_goal",
        ZIELSETZUNG_XP.nextGoal
      );
      if (amount) {
        xpNextGoalAwarded = true;
        xpAwardedTotal += amount;
        xpDetails.push({ field: "nextGoal", amount });
      }
    }

    await pool.query(
      `
      INSERT INTO level_check_targets (
        school_id,
        level_check_id,
        user_id,
        target_grade,
        target_grade_key,
        achieved_grade_key,
        levelcheck_percent,
        grow_text,
        glow_text,
        next_goal_text,
        xp_target_awarded,
        xp_achieved_awarded,
        xp_grow_awarded,
        xp_glow_awarded,
        xp_next_goal_awarded,
        updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
      ON CONFLICT (level_check_id, user_id)
      DO UPDATE SET
        school_id = EXCLUDED.school_id,
        target_grade = EXCLUDED.target_grade,
        target_grade_key = EXCLUDED.target_grade_key,
        achieved_grade_key = EXCLUDED.achieved_grade_key,
        levelcheck_percent = EXCLUDED.levelcheck_percent,
        grow_text = EXCLUDED.grow_text,
        glow_text = EXCLUDED.glow_text,
        next_goal_text = EXCLUDED.next_goal_text,
        xp_target_awarded = EXCLUDED.xp_target_awarded,
        xp_achieved_awarded = EXCLUDED.xp_achieved_awarded,
        xp_grow_awarded = EXCLUDED.xp_grow_awarded,
        xp_glow_awarded = EXCLUDED.xp_glow_awarded,
        xp_next_goal_awarded = EXCLUDED.xp_next_goal_awarded,
        updated_at = NOW()
    `,
      [
        schoolId,
        levelCheckId,
        studentId,
        wholeGrade,
        finalTarget,
        finalAchieved,
        finalPercent,
        finalGrow,
        finalGlow,
        finalNextGoal,
        xpTargetAwarded,
        xpAchievedAwarded,
        xpGrowAwarded,
        xpGlowAwarded,
        xpNextGoalAwarded
      ]
    );

    const passed = isLevelcheckPassPercent(finalPercent);

    return res.json({
      success: true,
      targetGrade: finalTarget,
      targetGradeLabel: formatGradeLabel(finalTarget),
      achievedGrade: finalAchieved,
      achievedGradeLabel: formatGradeLabel(finalAchieved),
      levelcheckPercent: finalPercent,
      levelcheckPassed: passed,
      unlockThreshold: LEVELCHECK_PASS_PERCENT,
      nextTopicUnlocked: passed,
      grow: finalGrow,
      glow: finalGlow,
      nextGoal: finalNextGoal,
      xpAwarded: xpAwardedTotal,
      xpDetails,
      xpAwardedFlags: {
        targetGrade: xpTargetAwarded,
        achievedGrade: xpAchievedAwarded,
        levelcheckPercent: xpAchievedAwarded,
        grow: xpGrowAwarded,
        glow: xpGlowAwarded,
        nextGoal: xpNextGoalAwarded
      }
    });
  } catch (err) {
    console.error("❌ POST /api/student/zielsetzung:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.get("/api/student/levelcheck", isStudent, (req, res) => {
  res.redirect(307, "/api/student/zielsetzung");
});

// Legacy upload API (nicht mehr in der Schüler-Oberfläche)
app.get("/api/student/levelchecks", isStudent, (req, res) => {
  res.redirect(307, "/api/student/levelplan");
});

// -------------------------------------------------------
// STUDENT: Levelcheck – Nachweise hochladen (Legacy, aus UI entfernt)
// -------------------------------------------------------
app.post(
  "/api/student/levelcheck-upload",
  isStudent,
  upload.single("file"),
  async (req, res) => {
    try {
      const studentId = req.session.user.id;
      const schoolId = req.session.user.school_id;
      const classId = req.session.user.class_id;
      const levelCheckId = req.body.levelCheckId;
      const tier = req.body.tier;

      if (!classId) {
        return res.json({ success: false, message: "Keine Klasse zugeordnet." });
      }
      if (!levelCheckId || !tier) {
        return res.json({ success: false, message: "Levelcheck und Stufe fehlen." });
      }
      if (!LEVEL_CHECK_TIERS.includes(tier)) {
        return res.json({ success: false, message: "Ungültige Stufe." });
      }
      if (!req.file) {
        return res.json({ success: false, message: "Bitte eine Datei wählen." });
      }

      const checkRow = await findLevelCheckForSchool(levelCheckId, schoolId, classId);
      if (!checkRow) {
        return res.json({ success: false, message: "Thema nicht gefunden." });
      }

      const existingRes = await pool.query(
        `
        SELECT id FROM level_check_proofs
        WHERE level_check_id=$1 AND user_id=$2 AND tier=$3
      `,
        [levelCheckId, studentId, tier]
      );
      if (existingRes.rows.length) {
        return res.json({
          success: false,
          message: "Für diese Stufe wurde bereits ein Nachweis hochgeladen."
        });
      }

      const priorTiers = LEVEL_CHECK_TIERS.slice(0, LEVEL_CHECK_TIERS.indexOf(tier));
      if (priorTiers.length) {
        const priorRes = await pool.query(
          `
          SELECT tier FROM level_check_proofs
          WHERE level_check_id=$1 AND user_id=$2 AND tier = ANY($3::text[])
        `,
          [levelCheckId, studentId, priorTiers]
        );
        const have = new Set(priorRes.rows.map((r) => r.tier));
        for (const pt of priorTiers) {
          if (!have.has(pt)) {
            return res.json({
              success: false,
              message: `Bitte zuerst den ${LEVEL_CHECK_TIER_LABELS[pt]}-Check hochladen.`
            });
          }
        }
      }

      const safeName = (req.file.originalname || "nachweis").replace(/[^\w.\-äöüÄÖÜß ]+/g, "_");
      const fileName = `levelcheck-proofs/${schoolId}_${classId}_${studentId}_${levelCheckId}_${tier}_${Date.now()}_${safeName}`;

      await r2.send(
        new PutObjectCommand({
          Bucket: process.env.R2_BUCKET,
          Key: fileName,
          Body: req.file.buffer,
          ContentType: req.file.mimetype
        })
      );

      const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
      const xpAmount = LEVEL_CHECK_XP[tier] || 5;

      await pool.query(
        `
        INSERT INTO level_check_proofs
          (school_id, level_check_id, user_id, tier, file_url, file_name, xp_awarded)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `,
        [schoolId, levelCheckId, studentId, tier, url, safeName, xpAmount]
      );

      await awardLogbuchXP(studentId, xpAmount, `levelcheck_${tier}`, schoolId);

      await onLevelConfirmed(pool, {
        studentId,
        schoolId,
        classId,
        subject: checkRow.subject || checkRow.name || undefined
      });

      res.json({
        success: true,
        fileUrl: url,
        xpAwarded: xpAmount,
        tierLabel: LEVEL_CHECK_TIER_LABELS[tier]
      });
    } catch (err) {
      console.error("❌ /api/student/levelcheck-upload:", err);
      res.status(500).json({ success: false, message: "Upload fehlgeschlagen." });
    }
  }
);

async function upsertLevelCheckMark({ schoolId, goalId, userId, tier, status }) {
  await pool.query(
    `
    INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, status, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (goal_id, user_id, tier)
    DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
  `,
    [schoolId, goalId, userId, tier, status]
  );
}

app.post("/api/student/levelcheck-mark", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;
    const goalId = req.body.goalId;
    const tier = req.body.tier;
    const hasStatus = Object.prototype.hasOwnProperty.call(req.body, "status");
    const status = hasStatus ? normalizeLevelStatus(req.body.status) : null;

    if (!classId) {
      return res.json({ success: false, message: "Keine Klasse zugeordnet." });
    }
    if (!goalId || !tier) {
      return res.json({ success: false, message: "Ziel und Stufe fehlen." });
    }
    if (!isMarkableActiveLevel(tier)) {
      return res.json({ success: false, message: "Ungültige Stufe." });
    }
    if (hasStatus && !LEVEL_STATUS_VALUES.includes(status)) {
      return res.json({ success: false, message: "Ungültiger Status." });
    }

    const goalRes = await findStudentAccessibleLevelCheckGoal(goalId, classId, schoolId);
    if (!goalRes) {
      return res.json({ success: false, message: "Ziel nicht gefunden." });
    }

    if (hasStatus) {
      if (status === "offen") {
        await pool.query(
          `DELETE FROM level_check_marks WHERE goal_id=$1 AND user_id=$2 AND tier=$3`,
          [goalId, studentId, tier]
        );
        return res.json({
          success: true,
          tier,
          status: "offen",
          statusLabel: LEVEL_STATUS_LABELS.offen,
          cleared: true,
          xpAwarded: 0
        });
      }

      await upsertLevelCheckMark({
        schoolId,
        goalId,
        userId: studentId,
        tier,
        status
      });

      return res.json({
        success: true,
        tier,
        tierLabel: ACTIVE_LEVEL_LABELS[tier] || LEVEL_CHECK_TIER_LABELS[tier],
        status,
        statusLabel: LEVEL_STATUS_LABELS[status],
        xpAwarded: 0
      });
    }

    const existing = await pool.query(
      `SELECT id FROM level_check_marks WHERE goal_id=$1 AND user_id=$2 AND tier=$3`,
      [goalId, studentId, tier]
    );

    if (existing.rows.length) {
      await pool.query(`DELETE FROM level_check_marks WHERE id=$1`, [existing.rows[0].id]);
      return res.json({ success: true, tier: null, cleared: true, xpAwarded: 0 });
    }

    await pool.query(
      `
      INSERT INTO level_check_marks (school_id, goal_id, user_id, tier, status)
      VALUES ($1,$2,$3,$4,'sicher')
    `,
      [schoolId, goalId, studentId, tier]
    );

    res.json({
      success: true,
      tier,
      tierLabel: ACTIVE_LEVEL_LABELS[tier] || LEVEL_CHECK_TIER_LABELS[tier],
      status: "sicher",
      statusLabel: LEVEL_STATUS_LABELS.sicher,
      xpAwarded: 0
    });
  } catch (err) {
    console.error("❌ /api/student/levelcheck-mark:", err);
    res.status(500).json({ success: false, message: "Speichern fehlgeschlagen." });
  }
});

app.post("/api/student/levelcheck-practice-percent", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const classId = req.session.user.class_id;
    const goalId = req.body.goalId;
    const parsed = parseLevelcheckPercent(req.body.practicePercent);

    if (!classId) {
      return res.json({ success: false, message: "Keine Klasse zugeordnet." });
    }
    if (!goalId) {
      return res.json({ success: false, message: "Ziel fehlt." });
    }
    if (!parsed.ok) {
      return res.json({ success: false, message: parsed.error });
    }

    const goal = await findStudentAccessibleLevelCheckGoal(goalId, classId, schoolId);
    if (!goal) {
      return res.json({ success: false, message: "Ziel nicht gefunden." });
    }

    if (parsed.value == null) {
      await pool.query(
        `DELETE FROM level_check_goal_progress WHERE goal_id=$1 AND user_id=$2`,
        [goalId, studentId]
      );
      return res.json({
        success: true,
        goalId,
        practicePercent: null
      });
    }

    await pool.query(
      `
      INSERT INTO level_check_goal_progress (school_id, goal_id, user_id, practice_percent, updated_at)
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (goal_id, user_id)
      DO UPDATE SET
        practice_percent = EXCLUDED.practice_percent,
        school_id = COALESCE(EXCLUDED.school_id, level_check_goal_progress.school_id),
        updated_at = NOW()
    `,
      [schoolId, goalId, studentId, parsed.value]
    );

    res.json({
      success: true,
      goalId,
      practicePercent: parsed.value
    });
  } catch (err) {
    console.error("❌ /api/student/levelcheck-practice-percent:", err);
    res.status(500).json({ success: false, message: "Speichern fehlgeschlagen." });
  }
});

app.get("/api/student/competencies", isStudent, (req, res) => {
  res.redirect(307, "/api/student/levelplan");
});

// -------------------------------------------------------
// TEACHER: Levelstatus (Themen + Unterthemen)
// -------------------------------------------------------
app.get("/api/teacher/levelchecks", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);

    if (!classId) {
      return res.status(400).json({ error: "classId fehlt" });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.status(404).json({ error: "Klasse nicht gefunden" });
    }

    const checks = await getLevelChecksForClass(classId, schoolId);
    const activeLevels = await getClassActiveLevels(classId);
    const assignRes = await pool.query(
      `
      SELECT
        a.subject,
        a.catalog_id,
        cat.name AS catalog_name,
        cat.grade_level,
        (
          SELECT COALESCE(array_agg(t.name ORDER BY t.sort_order ASC, t.name ASC), '{}')
          FROM level_checks t
          WHERE t.catalog_id = cat.id
        ) AS topic_names
      FROM class_level_plan_assignments a
      JOIN level_plan_catalogs cat ON cat.id = a.catalog_id
      WHERE a.class_id = $1 AND cat.school_id = $2
      ORDER BY a.subject ASC, cat.name ASC
    `,
      [classId, schoolId]
    );

    res.json({
      classId,
      className: classRes.rows[0].name,
      subjects: LOG_SUBJECTS,
      assignments: assignRes.rows.map((row) => {
        const topicNames = Array.isArray(row.topic_names) ? row.topic_names.filter(Boolean) : [];
        return {
          subject: row.subject,
          catalogId: row.catalog_id,
          catalogName: row.catalog_name,
          catalogDisplayName: catalogDisplayName(row.catalog_name, topicNames),
          gradeLevel: row.grade_level,
          topicNames
        };
      }),
      activeLevels: activeLevelsPayload(activeLevels),
      tiers: activeLevelTiersPayload(activeLevels, true),
      checkpointTypeOptions: CHECKPOINT_TYPE_OPTIONS,
      levelChecks: checks
    });
  } catch (err) {
    console.error("❌ /api/teacher/levelchecks:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.get("/api/teacher/levelcheck-topics", isTeacher, (req, res) => {
  const q = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
  res.redirect(307, `/api/teacher/levelchecks${q}`);
});

app.post("/api/teacher/levelchecks", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.body.classId);
    const subject = String(req.body.subject || "").trim();
    const name = String(req.body.name || "").trim();
    const checkpointDate = Object.prototype.hasOwnProperty.call(req.body, "checkpointDate")
      ? (req.body.checkpointDate === "" || req.body.checkpointDate == null
          ? null
          : normalizeIsoDate(req.body.checkpointDate))
      : null;
    const checkpointType = resolveCheckpointTypeFromInput(
      req.body.checkpointType || "klassenarbeit",
      req.body.checkpointTypeLabel
    );
    const checkpointTypeLabel =
      checkpointType === "custom" ? normalizeFeedbackText(req.body.checkpointTypeLabel) : null;

    if (!classId || !subject || !name) {
      return res.json({
        success: false,
        message: "Klasse, Fach und Themen-Name sind Pflicht."
      });
    }

    if (!LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Ungültiges Fach." });
    }

    if (req.body.checkpointDate && !checkpointDate) {
      return res.json({ success: false, message: "Ungültiges Datum." });
    }
    if (checkpointType === "custom" && !checkpointTypeLabel) {
      return res.json({
        success: false,
        message: "Bitte eine eigene Bezeichnung für den Checkpoint-Typ eingeben."
      });
    }

    const classRes = await pool.query(
      "SELECT id FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM level_checks
      WHERE class_id=$1 AND school_id=$2 AND subject=$3
    `,
      [classId, schoolId, subject]
    );

    const ins = await pool.query(
      `
      INSERT INTO level_checks (
        school_id, class_id, subject, name, sort_order,
        checkpoint_date, checkpoint_type, checkpoint_type_label
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id, subject, name, sort_order, created_at, checkpoint_date, checkpoint_type, checkpoint_type_label
    `,
      [
        schoolId,
        classId,
        subject,
        name.slice(0, 120),
        orderRes.rows[0].next_order,
        checkpointDate,
        checkpointType,
        checkpointTypeLabel
      ]
    );

    const row = ins.rows[0];
    res.json({
      success: true,
      levelCheck: {
        id: row.id,
        subject: row.subject,
        name: row.name,
        sortOrder: row.sort_order,
        checkpointDate: normalizeIsoDate(row.checkpoint_date),
        checkpointType: normalizeCheckpointType(row.checkpoint_type),
        checkpointTypeLabel: row.checkpoint_type_label,
        goals: [],
        createdAt: row.created_at
      }
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/levelchecks:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/levelchecks/:id/goals", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const levelCheckId = req.params.id;
    const goalText = String(req.body.goalText || "").trim();

    if (!goalText) {
      return res.json({ success: false, message: "Zieltext fehlt." });
    }

    const checkRow = await findLevelCheckForSchool(levelCheckId, schoolId);
    if (!checkRow) {
      return res.json({ success: false, message: "Thema nicht gefunden." });
    }

    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM level_check_goals
      WHERE level_check_id=$1
    `,
      [levelCheckId]
    );

    const ins = await pool.query(
      `
      INSERT INTO level_check_goals (school_id, level_check_id, goal_text, sort_order)
      VALUES ($1,$2,$3,$4)
      RETURNING id, goal_text, sort_order
    `,
      [schoolId, levelCheckId, goalText.slice(0, 300), orderRes.rows[0].next_order]
    );

    const row = ins.rows[0];
    res.json({
      success: true,
      goal: {
        id: row.id,
        text: row.goal_text,
        sortOrder: row.sort_order
      }
    });
  } catch (err) {
    console.error("❌ POST goal:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

async function handleDeleteLevelCheck(req, res) {
  try {
    const schoolId = req.session.user.school_id;
    const row = await findLevelCheckForSchool(req.params.id, schoolId);
    if (!row) {
      return res.json({
        success: false,
        message: "Thema nicht gefunden oder keine Berechtigung."
      });
    }
    if (row.catalog_id) {
      const access = await assertCanManageLevelPlanCatalog(
        req.session.user,
        row.catalog_id,
        schoolId
      );
      if (!access.ok) {
        return res.status(access.forbidden ? 403 : 404).json({
          success: false,
          message: access.message || "Keine Berechtigung."
        });
      }
    } else if (req.session.user.role === "teacher") {
      // Alte klassengebundene Themen: nur bei Klassenzugriff
      if (
        row.class_id &&
        !(await teacherCanAccessClass(pool, req.session.user, row.class_id))
      ) {
        return res.status(403).json({
          success: false,
          message: "Keine Berechtigung für diese Klasse."
        });
      }
    }
    const deleted = await deleteLevelCheckForSchool(req.params.id, schoolId);
    if (!deleted) {
      return res.json({
        success: false,
        message: "Thema nicht gefunden oder keine Berechtigung."
      });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE levelcheck:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Löschen." });
  }
}

app.delete("/api/teacher/levelchecks/:id", isTeacher, handleDeleteLevelCheck);
app.post("/api/teacher/levelchecks/:id/delete", isTeacher, handleDeleteLevelCheck);

app.patch("/api/teacher/levelchecks/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const levelCheckId = req.params.id;
    const hasDate = Object.prototype.hasOwnProperty.call(req.body, "checkpointDate");
    const hasType = Object.prototype.hasOwnProperty.call(req.body, "checkpointType");
    const hasTypeLabel = Object.prototype.hasOwnProperty.call(req.body, "checkpointTypeLabel");
    const hasLinked = Object.prototype.hasOwnProperty.call(req.body, "linkedSubtopicIds");

    if (!hasDate && !hasType && !hasTypeLabel && !hasLinked) {
      return res.json({ success: false, message: "Keine Änderung übergeben." });
    }

    const existingRes = await pool.query(
      `
      SELECT lc.checkpoint_date, lc.checkpoint_type, lc.checkpoint_type_label, lc.linked_subtopic_ids
      FROM level_checks lc
      LEFT JOIN classes c ON c.id = lc.class_id
      WHERE lc.id = $1 AND (lc.school_id = $2 OR c.school_id = $2)
    `,
      [levelCheckId, schoolId]
    );
    if (!existingRes.rows.length) {
      return res.json({ success: false, message: "Thema nicht gefunden." });
    }

    const existing = existingRes.rows[0];
    let checkpointDate = normalizeIsoDate(existing.checkpoint_date);
    let checkpointType = normalizeCheckpointType(existing.checkpoint_type);
    let checkpointTypeLabel = existing.checkpoint_type_label ?? null;

    if (hasDate) {
      checkpointDate =
        req.body.checkpointDate === "" || req.body.checkpointDate == null
          ? null
          : normalizeIsoDate(req.body.checkpointDate);
      if (req.body.checkpointDate && !checkpointDate) {
        return res.json({ success: false, message: "Ungültiges Datum." });
      }
    }

    if (hasType) {
      checkpointType = resolveCheckpointTypeFromInput(
        req.body.checkpointType,
        req.body.checkpointTypeLabel
      );
    }

    if (hasTypeLabel || hasType) {
      checkpointTypeLabel =
        checkpointType === "custom"
          ? normalizeFeedbackText(req.body.checkpointTypeLabel)
          : null;
    }

    if (checkpointType === "custom" && !checkpointTypeLabel) {
      return res.json({
        success: false,
        message: "Bitte eine eigene Bezeichnung für den Checkpoint-Typ eingeben."
      });
    }

    let linkedSubtopicIds = Array.isArray(existing.linked_subtopic_ids)
      ? existing.linked_subtopic_ids.map((id) => String(id))
      : [];
    if (hasLinked) {
      linkedSubtopicIds = Array.isArray(req.body.linkedSubtopicIds)
        ? req.body.linkedSubtopicIds.map((id) => String(id)).filter(Boolean)
        : [];
    }

    const upd = await pool.query(
      `
      UPDATE level_checks lc
      SET
        checkpoint_date = $1,
        checkpoint_type = $2,
        checkpoint_type_label = $3,
        linked_subtopic_ids = $4::jsonb
      FROM classes c
      WHERE lc.id = $5
        AND c.id = lc.class_id
        AND (lc.school_id = $6 OR c.school_id = $6)
      RETURNING lc.id, lc.checkpoint_date, lc.checkpoint_type, lc.checkpoint_type_label, lc.linked_subtopic_ids
    `,
      [
        checkpointDate,
        checkpointType,
        checkpointTypeLabel,
        JSON.stringify(linkedSubtopicIds),
        levelCheckId,
        schoolId
      ]
    );

    res.json({
      success: true,
      checkpointDate: normalizeIsoDate(upd.rows[0].checkpoint_date),
      checkpointDateLabel: formatGermanDate(upd.rows[0].checkpoint_date),
      checkpointType: normalizeCheckpointType(upd.rows[0].checkpoint_type),
      checkpointTypeLabel: resolveCheckpointTypeLabel(
        upd.rows[0].checkpoint_type,
        upd.rows[0].checkpoint_type_label
      ),
      linkedSubtopicIds: Array.isArray(upd.rows[0].linked_subtopic_ids)
        ? upd.rows[0].linked_subtopic_ids.map((id) => String(id))
        : []
    });
  } catch (err) {
    console.error("❌ PATCH /api/teacher/levelchecks:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/levelcheck-checkpoints", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.body.classId);
    const subject = String(req.body.subject || "").trim();
    let levelCheckId = String(req.body.levelCheckId || "").trim();
    const catalogId = String(req.body.catalogId || "").trim() || null;
    const checkpointDate = normalizeIsoDate(req.body.checkpointDate);
    const checkpointType = resolveCheckpointTypeFromInput(
      req.body.checkpointType || "klassenarbeit",
      req.body.checkpointTypeLabel
    );
    const checkpointTypeLabel =
      checkpointType === "custom" ? normalizeFeedbackText(req.body.checkpointTypeLabel) : null;

    if (!classId || !subject) {
      return res.json({ success: false, message: "Klasse oder Fach fehlt." });
    }
    if (!checkpointDate) {
      return res.json({ success: false, message: "Bitte ein gültiges Datum eingeben." });
    }
    if (checkpointType === "custom" && !checkpointTypeLabel) {
      return res.json({
        success: false,
        message: "Bitte eine eigene Bezeichnung für den Checkpoint-Typ eingeben."
      });
    }

    const { linkedIds, primaryLevelCheckId } = await validateLinkedSubtopicIdsForClass(
      classId,
      schoolId,
      subject,
      req.body.linkedSubtopicIds
    );

    const levelcheckLinkError = requireLinkedGoalsForLevelcheck(checkpointType, linkedIds);
    if (levelcheckLinkError) {
      return res.json({ success: false, message: levelcheckLinkError });
    }

    if (primaryLevelCheckId) {
      levelCheckId = primaryLevelCheckId;
    } else if (catalogId) {
      // Nur Levelplan gewählt (z. B. Projektabgabe ohne einzelne Was-Ziele)
      levelCheckId = await firstLevelCheckIdForClassSubject(classId, schoolId, subject, catalogId);
      if (!levelCheckId) {
        return res.json({
          success: false,
          message: "Dieser Levelplan ist der Klasse für dieses Fach nicht zugewiesen."
        });
      }
    } else if (!levelCheckId) {
      levelCheckId = await firstLevelCheckIdForClassSubject(classId, schoolId, subject);
    }

    if (!levelCheckId) {
      return res.json({ success: false, message: "Kein Thema für dieses Fach gefunden." });
    }

    const checkRow = await findLevelCheckForSchool(levelCheckId, schoolId, classId);
    if (!checkRow) {
      return res.json({ success: false, message: "Thema nicht gefunden." });
    }

    const linkedSubtopicIds = linkedIds;
    const selectableAsDayGoal = resolveSelectableAsDayGoal(
      Object.prototype.hasOwnProperty.call(req.body, "selectableAsDayGoal")
        ? req.body.selectableAsDayGoal
        : undefined,
      checkpointType
    );

    const isLc = isLevelcheckCheckpointType(checkpointType);
    const title = isLc
      ? String(req.body.title || req.body.titel || "").trim() || null
      : null;
    const checkLevel = isLc
      ? normalizeCheckLevel(req.body.checkLevel || req.body.level || "rookie") || "rookie"
      : null;
    const aufgaben = isLc
      ? Math.max(1, Number(req.body.aufgaben) || DEFAULT_AUFGABEN)
      : null;
    const schwelle = isLc
      ? Math.max(1, Number(req.body.schwelle) || DEFAULT_SCHWELLE)
      : null;

    const ins = await pool.query(
      `
      INSERT INTO level_check_checkpoints (
        school_id, level_check_id, class_id, checkpoint_date, checkpoint_type,
        checkpoint_type_label, linked_subtopic_ids, selectable_as_day_goal,
        title, check_level, aufgaben, schwelle
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $12)
      RETURNING id, level_check_id, class_id, checkpoint_date, checkpoint_type, checkpoint_type_label,
                linked_subtopic_ids, selectable_as_day_goal, title, check_level, aufgaben, schwelle, freigegeben_am
    `,
      [
        schoolId,
        levelCheckId,
        classId,
        checkpointDate,
        checkpointType,
        checkpointTypeLabel,
        JSON.stringify(linkedSubtopicIds),
        selectableAsDayGoal,
        title,
        checkLevel,
        aufgaben,
        schwelle
      ]
    );

    const topicRes = await pool.query(
      "SELECT subject, name FROM level_checks WHERE id = $1",
      [levelCheckId]
    );

    res.json({
      success: true,
      checkpoint: checkpointPayloadFromRow({
        ...ins.rows[0],
        subject: topicRes.rows[0]?.subject,
        name: topicRes.rows[0]?.name
      })
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/levelcheck-checkpoints:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/teacher/levelcheck-checkpoints/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const checkpointId = req.params.id;
    const existing = await findCheckpointForSchool(checkpointId, schoolId);
    if (!existing) {
      return res.json({ success: false, message: "Checkpoint nicht gefunden." });
    }

    const hasDate = Object.prototype.hasOwnProperty.call(req.body, "checkpointDate");
    const hasType = Object.prototype.hasOwnProperty.call(req.body, "checkpointType");
    const hasTypeLabel = Object.prototype.hasOwnProperty.call(req.body, "checkpointTypeLabel");
    const hasLinked = Object.prototype.hasOwnProperty.call(req.body, "linkedSubtopicIds");
    const hasSelectable = Object.prototype.hasOwnProperty.call(req.body, "selectableAsDayGoal");
    const hasTitle = Object.prototype.hasOwnProperty.call(req.body, "title")
      || Object.prototype.hasOwnProperty.call(req.body, "titel");
    const hasLevel = Object.prototype.hasOwnProperty.call(req.body, "checkLevel")
      || Object.prototype.hasOwnProperty.call(req.body, "level");
    const hasAufgaben = Object.prototype.hasOwnProperty.call(req.body, "aufgaben");
    const hasSchwelle = Object.prototype.hasOwnProperty.call(req.body, "schwelle");

    if (
      !hasDate &&
      !hasType &&
      !hasTypeLabel &&
      !hasLinked &&
      !hasSelectable &&
      !hasTitle &&
      !hasLevel &&
      !hasAufgaben &&
      !hasSchwelle
    ) {
      return res.json({ success: false, message: "Keine Änderung übergeben." });
    }

    let checkpointDate = normalizeIsoDate(existing.checkpoint_date);
    let checkpointType = normalizeCheckpointType(existing.checkpoint_type);
    let checkpointTypeLabel = existing.checkpoint_type_label ?? null;
    let selectableAsDayGoal = resolveSelectableAsDayGoal(
      existing.selectable_as_day_goal,
      existing.checkpoint_type
    );

    if (hasDate) {
      checkpointDate = normalizeIsoDate(req.body.checkpointDate);
      if (!checkpointDate) {
        return res.json({ success: false, message: "Ungültiges Datum." });
      }
    }

    if (hasType) {
      checkpointType = resolveCheckpointTypeFromInput(
        req.body.checkpointType,
        req.body.checkpointTypeLabel
      );
    }

    if (hasTypeLabel || hasType) {
      checkpointTypeLabel =
        checkpointType === "custom"
          ? normalizeFeedbackText(req.body.checkpointTypeLabel)
          : null;
    }

    if (checkpointType === "custom" && !checkpointTypeLabel) {
      return res.json({
        success: false,
        message: "Bitte eine eigene Bezeichnung für den Checkpoint-Typ eingeben."
      });
    }

    if (hasSelectable) {
      selectableAsDayGoal = resolveSelectableAsDayGoal(
        req.body.selectableAsDayGoal,
        checkpointType
      );
    } else if (hasType) {
      // Bei Typwechsel ohne explizite Freigabe: Levelcheck standardmäßig aus.
      selectableAsDayGoal = defaultSelectableAsDayGoal(checkpointType);
    }

    let linkedSubtopicIds = Array.isArray(existing.linked_subtopic_ids)
      ? existing.linked_subtopic_ids.map((id) => String(id))
      : [];
    let levelCheckId = existing.level_check_id;
    if (hasLinked) {
      const validated = await validateLinkedSubtopicIdsForClass(
        existing.class_id,
        schoolId,
        existing.subject,
        req.body.linkedSubtopicIds
      );
      linkedSubtopicIds = validated.linkedIds;
      if (validated.primaryLevelCheckId) {
        levelCheckId = validated.primaryLevelCheckId;
      }
    }
    const patchCatalogId = String(req.body.catalogId || "").trim() || null;
    if (patchCatalogId && !linkedSubtopicIds.length) {
      const topicId = await firstLevelCheckIdForClassSubject(
        existing.class_id,
        schoolId,
        existing.subject,
        patchCatalogId
      );
      if (!topicId) {
        return res.json({
          success: false,
          message: "Dieser Levelplan ist der Klasse für dieses Fach nicht zugewiesen."
        });
      }
      levelCheckId = topicId;
    }

    const levelcheckLinkError = requireLinkedGoalsForLevelcheck(
      checkpointType,
      linkedSubtopicIds
    );
    if (levelcheckLinkError) {
      return res.json({ success: false, message: levelcheckLinkError });
    }

    const isLc = isLevelcheckCheckpointType(checkpointType);
    let title = existing.title || null;
    let checkLevel = normalizeCheckLevel(existing.check_level) || "rookie";
    let aufgaben = Number(existing.aufgaben) || DEFAULT_AUFGABEN;
    let schwelle = Number(existing.schwelle) || DEFAULT_SCHWELLE;
    if (hasTitle) {
      title = String(req.body.title ?? req.body.titel ?? "").trim() || null;
    }
    if (hasLevel) {
      checkLevel =
        normalizeCheckLevel(req.body.checkLevel || req.body.level) || "rookie";
    }
    if (hasAufgaben) {
      aufgaben = Math.max(1, Number(req.body.aufgaben) || DEFAULT_AUFGABEN);
    }
    if (hasSchwelle) {
      schwelle = Math.max(1, Number(req.body.schwelle) || DEFAULT_SCHWELLE);
    }

    const upd = await pool.query(
      `
      UPDATE level_check_checkpoints
      SET
        level_check_id = $1,
        checkpoint_date = $2,
        checkpoint_type = $3,
        checkpoint_type_label = $4,
        linked_subtopic_ids = $5::jsonb,
        selectable_as_day_goal = $6,
        title = $7,
        check_level = $8,
        aufgaben = $9,
        schwelle = $10
      WHERE id = $11
      RETURNING id, level_check_id, class_id, checkpoint_date, checkpoint_type, checkpoint_type_label,
                linked_subtopic_ids, selectable_as_day_goal, title, check_level, aufgaben, schwelle, freigegeben_am
    `,
      [
        levelCheckId,
        checkpointDate,
        checkpointType,
        checkpointTypeLabel,
        JSON.stringify(linkedSubtopicIds),
        selectableAsDayGoal,
        isLc ? title : null,
        isLc ? checkLevel : null,
        isLc ? aufgaben : null,
        isLc ? schwelle : null,
        checkpointId
      ]
    );

    const topicRes = await pool.query(
      "SELECT subject, name FROM level_checks WHERE id = $1",
      [levelCheckId]
    );

    res.json({
      success: true,
      checkpoint: checkpointPayloadFromRow({
        ...upd.rows[0],
        subject: topicRes.rows[0]?.subject || existing.subject,
        name: topicRes.rows[0]?.name || existing.name
      })
    });
  } catch (err) {
    console.error("❌ PATCH /api/teacher/levelcheck-checkpoints:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.delete("/api/teacher/levelcheck-checkpoints/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const checkpointId = req.params.id;
    const existing = await findCheckpointForSchool(checkpointId, schoolId);
    if (!existing) {
      return res.json({ success: false, message: "Checkpoint nicht gefunden." });
    }

    await pool.query("DELETE FROM level_check_checkpoints WHERE id = $1", [checkpointId]);
    res.json({ success: true, message: "Termin gelöscht." });
  } catch (err) {
    console.error("❌ DELETE /api/teacher/levelcheck-checkpoints:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/classes/:classId/reset-school-year", isAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.params.classId);
    const confirmClassName = String(req.body.confirmClassName || "").trim();
    const confirmPhrase = String(req.body.confirmPhrase || "").trim();

    if (!schoolId || !classId) {
      return res.json({ success: false, message: "Klasse fehlt." });
    }
    if (confirmPhrase !== "Schuljahr zurücksetzen") {
      return res.json({
        success: false,
        message: "Bitte zur Bestätigung genau „Schuljahr zurücksetzen“ schreiben."
      });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id = $1 AND school_id = $2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }
    if (confirmClassName !== classRes.rows[0].name) {
      return res.json({ success: false, message: "Klassenname stimmt nicht." });
    }

    const classTopics = await getLevelChecksForClass(classId, schoolId);
    const topicIds = classTopics.map((t) => t.id);

    await client.query("BEGIN");

    const cps = await client.query(
      `
      SELECT id
      FROM level_check_checkpoints
      WHERE (school_id = $2 OR school_id IS NULL)
        AND (
          class_id = $1
          OR (
            class_id IS NULL
            AND level_check_id IN (SELECT id FROM level_checks WHERE class_id = $1)
          )
        )
    `,
      [classId, schoolId]
    );
    const checkpointIds = cps.rows.map((row) => row.id);

    await client.query(
      `
      DELETE FROM level_check_unlocked_goals
      WHERE user_id IN (
        SELECT id FROM users WHERE class_id = $1 AND role = 'student'
      )
    `,
      [classId]
    );

    await client.query(
      `
      DELETE FROM level_check_checkpoint_evaluations
      WHERE user_id IN (
        SELECT id FROM users WHERE class_id = $1 AND role = 'student'
      )
         OR checkpoint_id = ANY($2::uuid[])
    `,
      [classId, checkpointIds]
    );

    if (checkpointIds.length) {
      await client.query("DELETE FROM level_check_checkpoints WHERE id = ANY($1::uuid[])", [
        checkpointIds
      ]);
    }

    if (topicIds.length) {
      await client.query(
        `
        DELETE FROM level_check_targets
        WHERE level_check_id = ANY($1::uuid[])
          AND user_id IN (
            SELECT id FROM users WHERE class_id = $2 AND role = 'student'
          )
      `,
        [topicIds, classId]
      );
    }

    await client.query("COMMIT");
    res.json({
      success: true,
      removedCheckpoints: checkpointIds.length,
      message: `${checkpointIds.length} Termin(e) gelöscht. Zielsetzung (vergangene Arbeiten, Zielnote, Feedback) der Klasse geleert. Levelplan, XP und Freiheitsränge bleiben.`
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    console.error("❌ POST /api/teacher/classes/:classId/reset-school-year:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Zurücksetzen." });
  } finally {
    client.release();
  }
});

async function syncLevelcheckUnlocksForEval(client, {
  schoolId,
  userId,
  checkpointId,
  status,
  linkedGoalIds
}) {
  await client.query(
    `
    DELETE FROM level_check_unlocked_goals
    WHERE user_id = $1
      AND unlocked_by_checkpoint_id = $2
  `,
    [userId, checkpointId]
  );

  if (status !== "passed") return [];

  const unlocked = [];
  for (const goalId of linkedGoalIds || []) {
    const ins = await client.query(
      `
      INSERT INTO level_check_unlocked_goals
        (school_id, user_id, goal_id, unlocked_by_checkpoint_id)
      VALUES ($1, $2, $3::uuid, $4::uuid)
      ON CONFLICT (user_id, goal_id)
      DO UPDATE SET
        unlocked_by_checkpoint_id = EXCLUDED.unlocked_by_checkpoint_id,
        unlocked_at = NOW()
      RETURNING goal_id
    `,
      [schoolId, userId, goalId, checkpointId]
    );
    if (ins.rows[0]) unlocked.push(String(ins.rows[0].goal_id));
  }
  return unlocked;
}

async function loadEvaluationsByCheckpointIds(userId, checkpointIds) {
  if (!checkpointIds.length) return {};
  const r = await pool.query(
    `
    SELECT checkpoint_id, status, percent, updated_at
    FROM level_check_checkpoint_evaluations
    WHERE user_id = $1
      AND checkpoint_id = ANY($2::uuid[])
  `,
    [userId, checkpointIds]
  );
  const map = {};
  for (const row of r.rows) {
    map[String(row.checkpoint_id)] = {
      status: row.status || "not_evaluated",
      statusLabel:
        LEVELCHECK_EVAL_STATUS_LABELS[row.status] ||
        LEVELCHECK_EVAL_STATUS_LABELS.not_evaluated,
      percent: row.percent == null ? null : Number(row.percent),
      updatedAt: row.updated_at
    };
  }
  return map;
}

app.get(
  "/api/teacher/levelcheck-checkpoints/:checkpointId/evaluations",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const checkpointId = req.params.checkpointId;

      const cp = await pool.query(
        `
        SELECT
          cp.id,
          cp.checkpoint_date,
          cp.checkpoint_type,
          cp.checkpoint_type_label,
          cp.linked_subtopic_ids,
          lc.class_id,
          lc.subject,
          lc.name AS topic_name
        FROM level_check_checkpoints cp
        JOIN level_checks lc ON lc.id = cp.level_check_id
        WHERE cp.id = $1
          AND (
            cp.school_id = $2
            OR lc.school_id = $2
            OR EXISTS (SELECT 1 FROM classes c WHERE c.id = lc.class_id AND c.school_id = $2)
          )
        LIMIT 1
      `,
        [checkpointId, schoolId]
      );

      if (!cp.rows.length) {
        return res.status(404).json({ success: false, message: "Checkpoint nicht gefunden." });
      }

      const row = cp.rows[0];
      const students = await pool.query(
        `
        SELECT u.id, u.name, u.xp, u.freedom_rank,
               e.status, e.percent, e.updated_at
        FROM users u
        LEFT JOIN level_check_checkpoint_evaluations e
          ON e.user_id = u.id AND e.checkpoint_id = $1
        WHERE u.role = 'student'
          AND u.class_id = $2
          AND u.school_id = $3
        ORDER BY u.name ASC
      `,
        [checkpointId, row.class_id, schoolId]
      );

      res.json({
        success: true,
        checkpoint: {
          id: row.id,
          date: row.checkpoint_date,
          type: normalizeCheckpointType(row.checkpoint_type),
          typeLabel: resolveCheckpointTypeLabel(row.checkpoint_type, row.checkpoint_type_label),
          subject: row.subject,
          topicName: row.topic_name,
          linkedSubtopicIds: Array.isArray(row.linked_subtopic_ids)
            ? row.linked_subtopic_ids.map(String)
            : []
        },
        statusOptions: LEVELCHECK_EVAL_STATUSES.map((id) => ({
          id,
          label: LEVELCHECK_EVAL_STATUS_LABELS[id]
        })),
        evaluations: students.rows.map((s) => ({
          studentId: s.id,
          name: s.name,
          xp: Number(s.xp || 0),
          freedomRank: serializeFreedomRank(s.freedom_rank).id,
          status: s.status || "not_evaluated",
          statusLabel:
            LEVELCHECK_EVAL_STATUS_LABELS[s.status] ||
            LEVELCHECK_EVAL_STATUS_LABELS.not_evaluated,
          percent: s.percent == null ? null : Number(s.percent),
          updatedAt: s.updated_at || null
        }))
      });
    } catch (err) {
      console.error("❌ GET checkpoint evaluations:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.get(
  "/api/teacher/levelcheck-checkpoints/:checkpointId/results",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const checkpointId = req.params.checkpointId;
      const existing = await findCheckpointForSchool(checkpointId, schoolId);
      if (!existing || !isLevelcheckCheckpointType(existing.checkpoint_type)) {
        return res.status(404).json({ success: false, message: "Levelcheck nicht gefunden." });
      }
      const classId = Number(existing.class_id);
      if (!classId) {
        return res.status(400).json({ success: false, message: "Keine Klasse am Levelcheck." });
      }
      const students = await pool.query(
        `
        SELECT
          u.id,
          u.name,
          COALESCE(u.is_test_account, FALSE) AS is_test_account,
          ch.image_url AS character_image,
          ch.name AS character_name
        FROM users u
        LEFT JOIN characters ch ON ch.id = u.character_id
        WHERE u.role = 'student'
          AND u.class_id = $1
          AND u.school_id = $2
          AND COALESCE(u.is_active, TRUE) = TRUE
        ORDER BY u.name ASC
      `,
        [classId, schoolId]
      );
      const resultsMap = await loadResultsForCheckpoints(pool, [checkpointId]);
      const today = todayIsoDate();
      const aufgaben = Number(existing.aufgaben) || DEFAULT_AUFGABEN;
      const schwelle = Number(existing.schwelle) || DEFAULT_SCHWELLE;
      const rows = [];
      for (const s of students.rows) {
        if (istTestkontoRow(s)) continue;
        const resRow = resultsMap.get(`${checkpointId}|${s.id}`) || null;
        const display = personDisplayStatus({
          date: normalizeIsoDate(existing.checkpoint_date),
          freigegebenAm: existing.freigegeben_am,
          result: resRow,
          today
        });
        rows.push({
          studentId: s.id,
          name: s.name,
          avatarUrl: s.character_image || null,
          characterName: s.character_name || null,
          richtig: resRow?.richtig == null ? null : Number(resRow.richtig),
          status: display,
          resultStatus: resRow?.status || null,
          enteredBy: resRow?.entered_by || null,
          nichtTeilgenommen: display === "nicht_teilgenommen" || resRow?.status === "nicht_teilgenommen"
        });
      }
      const eingetragen = rows.filter(
        (r) => r.richtig != null || r.nichtTeilgenommen
      ).length;
      return res.json({
        success: true,
        checkpoint: {
          ...checkpointPayloadFromRow(existing),
          title: existing.title || `Levelcheck · ${existing.name || ""}`,
          checkLevel: normalizeCheckLevel(existing.check_level) || "rookie",
          checkLevelApi: levelToApi(existing.check_level || "rookie"),
          aufgaben,
          schwelle,
          freigegebenAm: existing.freigegeben_am || null
        },
        counts: {
          total: rows.length,
          entered: eingetragen,
          missing: Math.max(0, rows.length - eingetragen)
        },
        results: rows
      });
    } catch (err) {
      console.error("❌ GET checkpoint results:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.patch(
  "/api/teacher/levelcheck-checkpoints/:checkpointId/results/:studentId",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const checkpointId = req.params.checkpointId;
      const studentId = Number(req.params.studentId);
      if (!Number.isFinite(studentId)) {
        return res.status(400).json({ success: false, message: "Ungültige Schüler-ID." });
      }
      const existing = await findCheckpointForSchool(checkpointId, schoolId);
      if (!existing || !isLevelcheckCheckpointType(existing.checkpoint_type)) {
        return res.status(404).json({ success: false, message: "Levelcheck nicht gefunden." });
      }
      const notTeilgenommen =
        req.body?.nichtTeilgenommen === true ||
        req.body?.notTeilgenommen === true ||
        String(req.body?.status || "") === "nicht_teilgenommen";
      const saved = await upsertStudentResult(pool, {
        schoolId,
        checkpointId,
        userId: studentId,
        richtig: notTeilgenommen ? null : req.body?.richtig,
        enteredBy: "teacher",
        notTeilgenommen
      });
      if (!saved.ok) {
        return res.status(saved.status || 400).json({
          success: false,
          message: saved.error || "Ungültiger Wert."
        });
      }
      const display = personDisplayStatus({
        date: normalizeIsoDate(existing.checkpoint_date),
        freigegebenAm: existing.freigegeben_am || saved.checkpoint?.freigegeben_am,
        result: { richtig: saved.row.richtig, status: saved.row.status },
        today: todayIsoDate()
      });
      return res.json({
        success: true,
        studentId,
        richtig: saved.row.richtig == null ? null : Number(saved.row.richtig),
        status: display,
        resultStatus: saved.row.status
      });
    } catch (err) {
      console.error("❌ PATCH checkpoint result:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.post(
  "/api/teacher/levelcheck-checkpoints/:checkpointId/release",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const checkpointId = req.params.checkpointId;
      const existing = await findCheckpointForSchool(checkpointId, schoolId);
      if (!existing || !isLevelcheckCheckpointType(existing.checkpoint_type)) {
        return res.status(404).json({ success: false, message: "Levelcheck nicht gefunden." });
      }
      const released = await releaseLevelcheck(pool, checkpointId);
      if (!released.ok) {
        return res.status(released.status || 500).json({ success: false, message: "Freigabe fehlgeschlagen." });
      }
      try {
        await pool.query(
          `UPDATE level_check_checkpoints SET teacher_locked = TRUE, pending_beamer_moment = TRUE WHERE id = $1`,
          [checkpointId]
        );
      } catch (_) {
        /* Spalte ggf. noch nicht migriert */
      }
      const classId = Number(existing.class_id);
      const treffer = Number(released.treffer) || 0;
      const overlay = `LEVELCHECK FREIGEGEBEN · ${treffer} TREFFER!`;
      if (classId) {
        try {
          const { recordCockpitEvent } = await import("./lib/cockpit-events.js");
          await recordCockpitEvent(pool, {
            schoolId,
            classId,
            typ: "levelcheck_freigegeben",
            data: {
              checkpointId,
              treffer,
              title: existing.title || existing.name || "Levelcheck",
              overlay
            }
          });
        } catch (evErr) {
          console.warn("cockpit event levelcheck_freigegeben:", evErr?.message || evErr);
        }
      }
      return res.json({
        success: true,
        freigegebenAm: released.checkpoint.freigegeben_am,
        enteredPassed: released.enteredPassed,
        treffer,
        overlay
      });
    } catch (err) {
      console.error("❌ POST checkpoint release:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.patch(
  "/api/teacher/levelcheck-checkpoints/:checkpointId/evaluations/:studentId",
  isTeacher,
  async (req, res) => {
    const client = await pool.connect();
    try {
      const schoolId = req.session.user.school_id;
      const adminId = req.session.user.id;
      const checkpointId = req.params.checkpointId;
      const studentId = Number(req.params.studentId);

      if (!Number.isFinite(studentId)) {
        return res.status(400).json({ success: false, message: "Ungültige Schüler-ID." });
      }

      const statusRes = resolveLevelcheckEvalStatus(req.body?.status);
      if (!statusRes.ok) {
        return res.status(400).json({ success: false, message: statusRes.error });
      }
      const percentRes = parseLevelcheckPercent(req.body?.percent);
      if (!percentRes.ok) {
        return res.status(400).json({ success: false, message: percentRes.error });
      }

      const cp = await client.query(
        `
        SELECT
          cp.id,
          cp.linked_subtopic_ids,
          lc.class_id,
          u.xp AS student_xp,
          u.freedom_rank
        FROM level_check_checkpoints cp
        JOIN level_checks lc ON lc.id = cp.level_check_id
        JOIN users u
          ON u.id = $3
         AND u.role = 'student'
         AND u.class_id = lc.class_id
         AND u.school_id = $2
        WHERE cp.id = $1
          AND (
            cp.school_id = $2
            OR lc.school_id = $2
            OR EXISTS (SELECT 1 FROM classes c WHERE c.id = lc.class_id AND c.school_id = $2)
          )
        LIMIT 1
      `,
        [checkpointId, schoolId, studentId]
      );

      if (!cp.rows.length) {
        return res.status(404).json({
          success: false,
          message: "Checkpoint oder Schüler:in nicht gefunden."
        });
      }

      const beforeXp = Number(cp.rows[0].student_xp || 0);
      const beforeRank = cp.rows[0].freedom_rank || FREEDOM_RANK_DEFAULT;
      const linkedGoalIds = Array.isArray(cp.rows[0].linked_subtopic_ids)
        ? cp.rows[0].linked_subtopic_ids.map(String)
        : [];

      await client.query("BEGIN");

      const upsert = await client.query(
        `
        INSERT INTO level_check_checkpoint_evaluations
          (school_id, checkpoint_id, user_id, status, percent, updated_by, updated_at)
        VALUES ($1, $2::uuid, $3, $4, $5, $6, NOW())
        ON CONFLICT (checkpoint_id, user_id)
        DO UPDATE SET
          status = EXCLUDED.status,
          percent = EXCLUDED.percent,
          updated_by = EXCLUDED.updated_by,
          updated_at = NOW()
        RETURNING status, percent, updated_at
      `,
        [
          schoolId,
          checkpointId,
          studentId,
          statusRes.status,
          percentRes.value,
          adminId
        ]
      );

      const unlockedGoalIds = await syncLevelcheckUnlocksForEval(client, {
        schoolId,
        userId: studentId,
        checkpointId,
        status: statusRes.status,
        linkedGoalIds
      });

      const after = await client.query(
        `SELECT xp, freedom_rank FROM users WHERE id = $1`,
        [studentId]
      );

      await client.query("COMMIT");

      const afterXp = Number(after.rows[0]?.xp || 0);
      const afterRank = after.rows[0]?.freedom_rank || FREEDOM_RANK_DEFAULT;

      res.json({
        success: true,
        evaluation: {
          studentId,
          status: upsert.rows[0].status,
          statusLabel: LEVELCHECK_EVAL_STATUS_LABELS[upsert.rows[0].status],
          percent:
            upsert.rows[0].percent == null ? null : Number(upsert.rows[0].percent),
          updatedAt: upsert.rows[0].updated_at
        },
        unlockedGoalIds,
        xpUnchanged: afterXp === beforeXp,
        freedomRankUnchanged: afterRank === beforeRank,
        xp: afterXp,
        freedomRank: serializeFreedomRank(afterRank)
      });
    } catch (err) {
      try {
        await client.query("ROLLBACK");
      } catch (_) {}
      console.error("❌ PATCH checkpoint evaluation:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    } finally {
      client.release();
    }
  }
);

async function findLevelCheckGoalForCatalog(catalogId, schoolId, fach, thema, unterthema) {
  const r = await pool.query(
    `
    SELECT g.id, g.level_check_id
    FROM level_check_goals g
    JOIN level_checks lc ON lc.id = g.level_check_id
    WHERE lc.catalog_id = $1
      AND lc.school_id = $2
      AND lower(trim(lc.subject)) = lower(trim($3))
      AND lower(trim(lc.name)) = lower(trim($4))
      AND lower(trim(g.goal_text)) = lower(trim($5))
    LIMIT 1
  `,
    [catalogId, schoolId, fach, thema, unterthema]
  );
  return r.rows[0] || null;
}

async function findOrCreateLevelCheckTopicForCatalog(catalogId, schoolId, fach, thema) {
  const existing = await pool.query(
    `
    SELECT id
    FROM level_checks
    WHERE catalog_id = $1
      AND school_id = $2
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
    FROM level_checks
    WHERE catalog_id = $1 AND subject = $2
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

async function deleteEmptyLevelChecksForCatalog(catalogId, schoolId) {
  const del = await pool.query(
    `
    DELETE FROM level_checks lc
    WHERE lc.catalog_id = $1
      AND lc.school_id = $2
      AND NOT EXISTS (
        SELECT 1 FROM level_check_goals g
        WHERE g.level_check_id = lc.id AND COALESCE(g.active, true) = true
      )
    RETURNING lc.id
  `,
    [catalogId, schoolId]
  );
  return del.rowCount;
}

async function importLevelplanRowsToCatalog(catalogId, schoolId, rows) {
  let created = 0;
  let updated = 0;
  const skipped = [];

  for (const row of rows) {
    if (row.status !== "OK") {
      skipped.push(row);
      continue;
    }

    const fach = String(row.fach || "").trim();
    const thema = String(row.thema || "").trim();
    const unterthema = String(row.unterthema || "").trim();
    const rookieZiel = String(row.rookieZiel || "").trim();
    const operatorZiel = String(row.operatorZiel || "").trim();
    const streetLegendZiel = String(row.streetLegendZiel || "").trim();

    if (!fach || !thema || !unterthema || !rookieZiel || !operatorZiel || !streetLegendZiel) {
      skipped.push({ ...row, status: "Unvollständig" });
      continue;
    }

    const levelCheckId = await findOrCreateLevelCheckTopicForCatalog(
      catalogId,
      schoolId,
      fach,
      thema
    );

    const existingGoal = await findLevelCheckGoalForCatalog(
      catalogId,
      schoolId,
      fach,
      thema,
      unterthema
    );

    if (existingGoal) {
      await pool.query(
        `
        UPDATE level_check_goals
        SET rookie_goal_text = $1,
            operator_goal_text = $2,
            street_legend_goal_text = $3,
            active = true,
            updated_at = NOW()
        WHERE id = $4
      `,
        [
          rookieZiel.slice(0, 500),
          operatorZiel.slice(0, 500),
          streetLegendZiel.slice(0, 500),
          existingGoal.id
        ]
      );
      updated++;
      continue;
    }

    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM level_check_goals
      WHERE level_check_id = $1
    `,
      [levelCheckId]
    );

    await pool.query(
      `
      INSERT INTO level_check_goals (
        school_id, level_check_id, goal_text, sort_order,
        rookie_goal_text, operator_goal_text, street_legend_goal_text, active, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW())
    `,
      [
        schoolId,
        levelCheckId,
        unterthema.slice(0, 300),
        orderRes.rows[0].next_order,
        rookieZiel.slice(0, 500),
        operatorZiel.slice(0, 500),
        streetLegendZiel.slice(0, 500)
      ]
    );
    created++;
  }

  const removedEmptyTopics = await deleteEmptyLevelChecksForCatalog(catalogId, schoolId);
  return { created, updated, skipped, removedEmptyTopics };
}

function catalogDisplayName(storedName, topicNames) {
  const topics = (Array.isArray(topicNames) ? topicNames : []).map((t) => String(t || "").trim()).filter(Boolean);
  if (topics.length) return topics.join(" · ");
  return String(storedName || "Levelplan").trim() || "Levelplan";
}

function suggestCatalogNameFromRows(rows, subject, gradeLevel) {
  const themes = [
    ...new Set(
      (rows || [])
        .filter((r) => r && r.status === "OK" && r.thema)
        .map((r) => String(r.thema).trim())
        .filter(Boolean)
    )
  ];
  if (themes.length === 1) return themes[0].slice(0, 120);
  if (themes.length > 1 && themes.length <= 4) return themes.join(" · ").slice(0, 120);
  const subjectHint = String(subject || "Levelplan").trim() || "Levelplan";
  return `${subjectHint} Klasse ${gradeLevel}`.slice(0, 120);
}

async function purgeEmptyLevelPlanCatalogs(schoolId, gradeLevel = null) {
  const params = [schoolId];
  let gradeFilter = "";
  if (gradeLevel) {
    params.push(String(gradeLevel));
    gradeFilter = " AND c.grade_level = $2";
  }
  const empty = await pool.query(
    `
    SELECT c.id
    FROM level_plan_catalogs c
    WHERE c.school_id = $1${gradeFilter}
      AND NOT EXISTS (
        SELECT 1 FROM level_checks lc WHERE lc.catalog_id = c.id
      )
  `,
    params
  );
  let removed = 0;
  for (const row of empty.rows) {
    const result = await deleteLevelPlanCatalogForSchool(row.id, schoolId);
    if (result.ok) removed += 1;
  }
  return removed;
}

function canManageLevelPlanCatalog(user, catalogRow) {
  if (!user?.id || !catalogRow) return false;
  if (user.role === "admin") return true;
  if (user.role !== "teacher") return false;
  // Lehrkräfte nur eigene Pläne (Legacy ohne created_by: nicht verwaltbar)
  return (
    catalogRow.created_by != null &&
    Number(catalogRow.created_by) === Number(user.id)
  );
}

async function fetchLevelPlanCatalogRow(catalogId, schoolId) {
  const r = await pool.query(
    `
    SELECT id, name, grade_level, created_by, created_at, school_id,
           COALESCE(is_shared, FALSE) AS is_shared
    FROM level_plan_catalogs
    WHERE id = $1 AND school_id = $2
    LIMIT 1
  `,
    [catalogId, schoolId]
  );
  return r.rows[0] || null;
}

function canViewSharedLevelPlanCatalog(user, catalogRow) {
  if (!user?.id || !catalogRow) return false;
  if (user.role === "admin") return true;
  if (canManageLevelPlanCatalog(user, catalogRow)) return true;
  return (
    user.role === "teacher" &&
    catalogRow.is_shared === true &&
    Number(catalogRow.school_id) === Number(user.school_id)
  );
}

async function copyLevelPlanCatalogForUser(sourceCatalogId, schoolId, user, nameOverride = null) {
  const source = await fetchLevelPlanCatalogRow(sourceCatalogId, schoolId);
  if (!source) {
    return { ok: false, notFound: true, message: "Levelplan nicht gefunden." };
  }
  if (!canViewSharedLevelPlanCatalog(user, source) && !canManageLevelPlanCatalog(user, source)) {
    return {
      ok: false,
      forbidden: true,
      message: "Diesen Levelplan kannst du nicht kopieren."
    };
  }
  // Lehrkraft: nur eigene oder explizit geteilte Pläne
  if (
    user.role === "teacher" &&
    !canManageLevelPlanCatalog(user, source) &&
    source.is_shared !== true
  ) {
    return {
      ok: false,
      forbidden: true,
      message: "Nur geteilte Pläne von Kolleg:innen können übernommen werden."
    };
  }

  const checks = await getLevelChecksForCatalog(sourceCatalogId, schoolId);
  const rows = [];
  for (const topic of checks) {
    const goals = Array.isArray(topic.goals) ? topic.goals : [];
    for (const g of goals) {
      rows.push({
        fach: topic.subject,
        thema: topic.name,
        unterthema: g.text,
        rookieZiel: g.rookieGoalText || "",
        operatorZiel: g.operatorGoalText || "",
        streetLegendZiel: g.streetLegendGoalText || "",
        status: "OK"
      });
    }
  }
  if (!rows.length) {
    return { ok: false, message: "Dieser Levelplan hat keine Themen zum Kopieren." };
  }

  const baseName = String(nameOverride || source.name || "Levelplan").trim().slice(0, 100);
  const copyName = `${baseName} (Kopie)`.slice(0, 120);
  const ins = await pool.query(
    `
    INSERT INTO level_plan_catalogs (school_id, grade_level, name, created_by, is_shared)
    VALUES ($1, $2, $3, $4, FALSE)
    RETURNING id, name, grade_level, created_at, created_by, is_shared
  `,
    [schoolId, source.grade_level, copyName, user.id]
  );
  const newId = ins.rows[0].id;
  try {
    const result = await importLevelplanRowsToCatalog(newId, schoolId, rows);
    if (!(result.created + result.updated)) {
      await deleteLevelPlanCatalogForSchool(newId, schoolId).catch(() => {});
      return { ok: false, message: "Kopie konnte nicht geschrieben werden." };
    }
    return {
      ok: true,
      catalog: {
        id: newId,
        name: ins.rows[0].name,
        gradeLevel: ins.rows[0].grade_level,
        createdAt: ins.rows[0].created_at,
        createdBy: Number(ins.rows[0].created_by),
        isShared: false
      },
      ...result,
      message: `„${ins.rows[0].name}“ angelegt (${result.created} Einträge). Der Plan gehört jetzt dir.`
    };
  } catch (err) {
    await deleteLevelPlanCatalogForSchool(newId, schoolId).catch(() => {});
    throw err;
  }
}

async function assertCanManageLevelPlanCatalog(user, catalogId, schoolId) {
  const row = await fetchLevelPlanCatalogRow(catalogId, schoolId);
  if (!row) return { ok: false, notFound: true, message: "Levelplan nicht gefunden." };
  if (!canManageLevelPlanCatalog(user, row)) {
    return {
      ok: false,
      forbidden: true,
      message: "Diesen Levelplan darfst du nicht bearbeiten oder löschen."
    };
  }
  return { ok: true, catalog: row };
}

async function fetchLevelPlanCatalogs(schoolId, gradeLevel = null, opts = {}) {
  // Leere Kataloge (ohne Themen) sofort aus der DB entfernen
  await purgeEmptyLevelPlanCatalogs(schoolId, gradeLevel);

  const params = [schoolId];
  let gradeFilter = "";
  let ownerFilter = "";
  if (gradeLevel) {
    params.push(String(gradeLevel));
    gradeFilter = ` AND c.grade_level = $${params.length}`;
  }
  // Lehrkraft: nur eigene Pläne. Admin: alle der Schule.
  if (opts.ownerUserId != null) {
    params.push(Number(opts.ownerUserId));
    ownerFilter = ` AND c.created_by = $${params.length}`;
  }
  let sharedFilter = "";
  if (opts.sharedOnly) {
    sharedFilter = " AND COALESCE(c.is_shared, FALSE) = TRUE";
    if (opts.excludeOwnerUserId != null) {
      params.push(Number(opts.excludeOwnerUserId));
      sharedFilter += ` AND (c.created_by IS NULL OR c.created_by <> $${params.length})`;
    }
  }

  const r = await pool.query(
    `
    SELECT
      c.id,
      c.grade_level,
      c.name,
      c.created_at,
      c.created_by,
      COALESCE(c.is_shared, FALSE) AS is_shared,
      u.name AS creator_name,
      COUNT(DISTINCT lc.id)::int AS topic_count,
      COALESCE(array_agg(DISTINCT lc.subject) FILTER (WHERE lc.subject IS NOT NULL), '{}') AS subjects,
      (
        SELECT COALESCE(array_agg(t.name ORDER BY t.sort_order ASC, t.name ASC), '{}')
        FROM level_checks t
        WHERE t.catalog_id = c.id
      ) AS topic_names
    FROM level_plan_catalogs c
    LEFT JOIN users u ON u.id = c.created_by
    LEFT JOIN level_checks lc ON lc.catalog_id = c.id
    WHERE c.school_id = $1${gradeFilter}${ownerFilter}${sharedFilter}
    GROUP BY c.id, u.name
    HAVING COUNT(DISTINCT lc.id) > 0
    ORDER BY c.grade_level ASC, c.name ASC
  `,
    params
  );
  return r.rows.map((row) => {
    const topicNames = Array.isArray(row.topic_names) ? row.topic_names.filter(Boolean) : [];
    return {
      id: row.id,
      gradeLevel: row.grade_level,
      name: row.name,
      displayName: catalogDisplayName(row.name, topicNames),
      topicNames,
      createdAt: row.created_at,
      createdBy: row.created_by != null ? Number(row.created_by) : null,
      creatorName: row.creator_name || null,
      isShared: row.is_shared === true,
      topicCount: row.topic_count || 0,
      subjects: Array.isArray(row.subjects) ? row.subjects.filter(Boolean) : []
    };
  });
}

async function getLevelChecksForCatalog(catalogId, schoolId) {
  if (!catalogId) return [];
  const checksRes = await pool.query(
    `
    SELECT lc.id, lc.subject, lc.name, lc.sort_order, lc.created_at, lc.catalog_id, lc.prep_school_days
    FROM level_checks lc
    WHERE lc.catalog_id = $1
      AND (
        lc.school_id = $2
        OR lc.school_id IS NULL
        OR EXISTS (
          SELECT 1 FROM level_plan_catalogs cat
          WHERE cat.id = lc.catalog_id AND cat.school_id = $2
        )
      )
    ORDER BY lc.subject ASC, lc.sort_order ASC, lc.name ASC
  `,
    [catalogId, schoolId]
  );
  if (!checksRes.rows.length) return [];

  const checkIds = checksRes.rows.map((c) => c.id);
  const goalsRes = await pool.query(
    `
    SELECT
      id, level_check_id, goal_text, sort_order,
      rookie_goal_text, operator_goal_text, street_legend_goal_text,
      practice_url, material_type, material_label, material_note, active,
      training_wz, strategien
    FROM level_check_goals
    WHERE level_check_id = ANY($1::uuid[])
    ORDER BY sort_order ASC, created_at ASC
  `,
    [checkIds]
  );

  const goalsByCheck = {};
  for (const g of goalsRes.rows) {
    if (!goalsByCheck[g.level_check_id]) goalsByCheck[g.level_check_id] = [];
    goalsByCheck[g.level_check_id].push({
      id: g.id,
      text: g.goal_text,
      sortOrder: g.sort_order,
      active: g.active !== false,
      rookieGoalText: g.rookie_goal_text || null,
      operatorGoalText: g.operator_goal_text || null,
      streetLegendGoalText: g.street_legend_goal_text || null,
      trainingWz: g.training_wz ? String(g.training_wz).trim() : null,
      strategien: resolveGoalStrategien(g.strategien, {
        trainingWz: g.training_wz,
        goalText: g.goal_text
      }),
      ...mapGoalMaterialFields(g),
      mark: null
    });
  }

  return checksRes.rows.map((c) => ({
    id: c.id,
    subject: c.subject,
    name: c.name,
    sortOrder: c.sort_order,
    createdAt: c.created_at,
    catalogId: c.catalog_id,
    prepSchoolDays: Number(c.prep_school_days) > 0 ? Number(c.prep_school_days) : 5,
    checkpoints: [],
    goals: goalsByCheck[c.id] || []
  }));
}

async function findLevelCheckGoalForImport(classId, schoolId, fach, thema, unterthema) {
  const r = await pool.query(
    `
    SELECT g.id, g.level_check_id
    FROM level_check_goals g
    JOIN level_checks lc ON lc.id = g.level_check_id
    WHERE lc.class_id = $1
      AND lc.catalog_id IS NULL
      AND (lc.school_id = $2 OR lc.school_id IS NULL)
      AND lower(trim(lc.subject)) = lower(trim($3))
      AND lower(trim(lc.name)) = lower(trim($4))
      AND lower(trim(g.goal_text)) = lower(trim($5))
    LIMIT 1
  `,
    [classId, schoolId, fach, thema, unterthema]
  );
  return r.rows[0] || null;
}

async function findOrCreateLevelCheckTopic(classId, schoolId, fach, thema) {
  const existing = await pool.query(
    `
    SELECT id
    FROM level_checks
    WHERE class_id = $1
      AND catalog_id IS NULL
      AND (school_id = $2 OR school_id IS NULL)
      AND lower(trim(subject)) = lower(trim($3))
      AND lower(trim(name)) = lower(trim($4))
    LIMIT 1
  `,
    [classId, schoolId, fach, thema]
  );

  if (existing.rows.length) {
    return existing.rows[0].id;
  }

  const orderRes = await pool.query(
    `
    SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
    FROM level_checks
    WHERE class_id = $1 AND subject = $2
  `,
    [classId, fach]
  );

  const ins = await pool.query(
    `
    INSERT INTO level_checks (school_id, class_id, subject, name, sort_order)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
  `,
    [schoolId, classId, fach, thema.slice(0, 120), orderRes.rows[0].next_order]
  );

  return ins.rows[0].id;
}

async function importLevelplanRows(classId, schoolId, rows) {
  let created = 0;
  let updated = 0;
  const skipped = [];

  for (const row of rows) {
    if (row.status !== "OK") {
      skipped.push(row);
      continue;
    }

    const levelCheckId = await findOrCreateLevelCheckTopic(
      classId,
      schoolId,
      row.fach,
      row.thema
    );

    const existingGoal = await findLevelCheckGoalForImport(
      classId,
      schoolId,
      row.fach,
      row.thema,
      row.unterthema
    );

    if (existingGoal) {
      await pool.query(
        `
        UPDATE level_check_goals
        SET rookie_goal_text = $1,
            operator_goal_text = $2,
            street_legend_goal_text = $3,
            active = true,
            updated_at = NOW()
        WHERE id = $4
      `,
        [
          row.rookieZiel.slice(0, 500),
          row.operatorZiel.slice(0, 500),
          row.streetLegendZiel.slice(0, 500),
          existingGoal.id
        ]
      );
      updated++;
      continue;
    }

    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM level_check_goals
      WHERE level_check_id = $1
    `,
      [levelCheckId]
    );

    await pool.query(
      `
      INSERT INTO level_check_goals (
        school_id, level_check_id, goal_text, sort_order,
        rookie_goal_text, operator_goal_text, street_legend_goal_text, active, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW())
    `,
      [
        schoolId,
        levelCheckId,
        row.unterthema.slice(0, 300),
        orderRes.rows[0].next_order,
        row.rookieZiel.slice(0, 500),
        row.operatorZiel.slice(0, 500),
        row.streetLegendZiel.slice(0, 500)
      ]
    );
    created++;
  }

  const removedEmptyTopics = await deleteEmptyLevelChecksForClass(classId, schoolId);

  return { created, updated, skipped, removedEmptyTopics };
}

// -------------------------------------------------------
// TEACHER: Levelplan importieren
// -------------------------------------------------------
app.post("/api/teacher/levelplan-import/preview", isTeacher, async (req, res) => {
  try {
    const text = String(req.body.text || "");
    if (!text.trim()) {
      return res.json({ success: false, message: "Bitte Levelplan-Text einfügen." });
    }

    const subjectOverride = String(req.body.subject || "").trim() || null;
    const rows = normalizeLevelplanImportRows(parseLevelplanImportText(text), subjectOverride);
    res.json({
      success: true,
      rows,
      summary: {
        total: rows.length,
        ok: rows.filter((r) => r.status === "OK").length,
        incomplete: rows.filter((r) => r.status === "Unvollständig").length,
        invalidSubject: rows.filter((r) => r.status === "Unbekanntes Fach").length
      }
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/levelplan-import/preview:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/levelplan-import/confirm", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    if (!schoolId) {
      return res.json({
        success: false,
        message: "Keine Schule in der Sitzung – bitte neu einloggen."
      });
    }

    const gradeLevel = String(req.body.gradeLevel || "").trim();
    let catalogId = String(req.body.catalogId || "").trim() || null;
    const catalogName = String(req.body.catalogName || "").trim();
    const subjectOverride = String(req.body.subject || "").trim() || null;
    const text = String(req.body.text || "");

    let rows = [];
    if (text.trim()) {
      rows = normalizeLevelplanImportRows(parseLevelplanImportText(text), subjectOverride);
    } else {
      rows = normalizeLevelplanImportRows(req.body.rows, subjectOverride);
    }

    if (!gradeLevel || !GRADE_LEVELS.includes(gradeLevel)) {
      return res.json({ success: false, message: "Bitte eine gültige Klassenstufe wählen." });
    }

    const okRows = rows.filter((r) => r.status === "OK");
    if (!okRows.length) {
      return res.json({
        success: false,
        message:
          "Keine gültigen Einträge zum Importieren. Bitte Fach wählen und Vorschau prüfen (alle Spalten müssen gefüllt sein).",
        rows,
        summary: {
          total: rows.length,
          ok: 0,
          incomplete: rows.filter((r) => r.status === "Unvollständig").length,
          invalidSubject: rows.filter((r) => r.status === "Unbekanntes Fach").length
        }
      });
    }

    let createdNewCatalog = false;
    if (catalogId) {
      const access = await assertCanManageLevelPlanCatalog(
        req.session.user,
        catalogId,
        schoolId
      );
      if (!access.ok) {
        return res.status(access.forbidden ? 403 : 404).json({
          success: false,
          message: access.message || "Levelplan nicht gefunden."
        });
      }
      if (String(access.catalog.grade_level) !== String(gradeLevel)) {
        return res.json({
          success: false,
          message: "Klassenstufe passt nicht zu diesem Levelplan."
        });
      }
    } else {
      const subjectHint = String(okRows.find((r) => r.fach)?.fach || subjectOverride || "Levelplan").trim();
      const name = catalogName || suggestCatalogNameFromRows(okRows, subjectHint, gradeLevel);
      const ins = await pool.query(
        `
        INSERT INTO level_plan_catalogs (school_id, grade_level, name, created_by, is_shared)
        VALUES ($1, $2, $3, $4, FALSE)
        RETURNING id
      `,
        [schoolId, gradeLevel, name.slice(0, 120), req.session.user.id]
      );
      catalogId = ins.rows[0].id;
      createdNewCatalog = true;
    }

    let result;
    try {
      result = await importLevelplanRowsToCatalog(catalogId, schoolId, okRows);
    } catch (importErr) {
      if (createdNewCatalog && catalogId) {
        await deleteLevelPlanCatalogForSchool(catalogId, schoolId).catch(() => {});
      }
      throw importErr;
    }

    if (!(result.created + result.updated)) {
      if (createdNewCatalog && catalogId) {
        await deleteLevelPlanCatalogForSchool(catalogId, schoolId).catch(() => {});
      }
      return res.json({
        success: false,
        message: "Import hat keine Einträge geschrieben. Bitte Vorschau und Fach prüfen.",
        catalogId: createdNewCatalog ? null : catalogId,
        ...result
      });
    }

    res.json({
      success: true,
      catalogId,
      ...result,
      message: `${result.created} neu angelegt, ${result.updated} aktualisiert${
        result.skipped.length ? `, ${result.skipped.length} übersprungen` : ""
      }.`
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/levelplan-import/confirm:", err);
    const hint =
      /null value.*class_id/i.test(String(err?.message || ""))
        ? " Datenbank: class_id muss für Katalog-Themen leer sein dürfen."
        : "";
    res.status(500).json({
      success: false,
      message: `Serverfehler beim Import.${hint}`
    });
  }
});

app.get("/api/teacher/level-plan-catalogs", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const gradeLevel = String(req.query.gradeLevel || "").trim() || null;
    const user = req.session.user;
    const catalogs = await fetchLevelPlanCatalogs(schoolId, gradeLevel, {
      ownerUserId: user.role === "teacher" ? user.id : null
    });
    const sharedCatalogs =
      user.role === "teacher"
        ? await fetchLevelPlanCatalogs(schoolId, gradeLevel, {
            sharedOnly: true,
            excludeOwnerUserId: user.id
          })
        : [];
    res.json({
      gradeLevels: GRADE_LEVELS,
      catalogs: catalogs.map((c) => ({
        ...c,
        canManage: canManageLevelPlanCatalog(user, {
          created_by: c.createdBy
        }),
        isMine:
          c.createdBy != null && Number(c.createdBy) === Number(user.id)
      })),
      sharedCatalogs: sharedCatalogs.map((c) => ({
        ...c,
        canManage: false,
        isMine: false,
        canCopy: true
      })),
      scope: user.role === "teacher" ? "own" : "school"
    });
  } catch (err) {
    console.error("❌ GET /api/teacher/level-plan-catalogs:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.get("/api/teacher/level-plan-catalogs/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const user = req.session.user;
    const catalogRes = await fetchLevelPlanCatalogRow(catalogId, schoolId);
    if (!catalogRes) {
      return res.status(404).json({ error: "Levelplan nicht gefunden." });
    }
    if (
      user.role === "teacher" &&
      !canManageLevelPlanCatalog(user, catalogRes) &&
      !canViewSharedLevelPlanCatalog(user, catalogRes)
    ) {
      return res.status(403).json({
        error: "Diesen Levelplan siehst du nicht – nur eigene oder geteilte Pläne."
      });
    }
    const checks = await getLevelChecksForCatalog(catalogId, schoolId);
    const assignments = await pool.query(
      `
      SELECT a.class_id, a.subject, cl.name AS class_name
      FROM class_level_plan_assignments a
      JOIN classes cl ON cl.id = a.class_id
      WHERE a.catalog_id = $1 AND cl.school_id = $2
      ORDER BY cl.name ASC, a.subject ASC
    `,
      [catalogId, schoolId]
    );
    const accessibleClasses = await listAccessibleClasses(pool, req.session.user);
    const canManage = canManageLevelPlanCatalog(user, catalogRes);
    res.json({
      catalog: {
        id: catalogRes.id,
        name: catalogRes.name,
        displayName: catalogDisplayName(
          catalogRes.name,
          checks.map((c) => c.name)
        ),
        gradeLevel: catalogRes.grade_level,
        createdAt: catalogRes.created_at,
        createdBy: catalogRes.created_by != null ? Number(catalogRes.created_by) : null,
        isShared: catalogRes.is_shared === true,
        canManage,
        canCopy: true,
        isMine:
          catalogRes.created_by != null &&
          Number(catalogRes.created_by) === Number(user.id)
      },
      canManage,
      subjects: LOG_SUBJECTS,
      levelChecks: checks,
      assignments: assignments.rows.map((r) => ({
        classId: r.class_id,
        className: r.class_name,
        subject: r.subject
      })),
      classes: accessibleClasses.map((c) => ({
        id: c.id,
        name: c.name,
        activeLevels: normalizeActiveLevels(c.activeLevels)
      })),
      levelTiers: ACTIVE_LEVEL_OPTIONS.map((id) => ({
        id,
        label: ACTIVE_LEVEL_LABELS[id]
      }))
    });
  } catch (err) {
    console.error("❌ GET /api/teacher/level-plan-catalogs/:id:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

async function deleteLevelPlanCatalogForSchool(catalogId, schoolId) {
  const catalogRes = await pool.query(
    "SELECT id, name FROM level_plan_catalogs WHERE id = $1 AND school_id = $2",
    [catalogId, schoolId]
  );
  if (!catalogRes.rows.length) {
    return { ok: false, notFound: true, message: "Levelplan nicht gefunden." };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Alle Themen dieses Katalogs – unabhängig vom school_id am Topic
    const topics = await client.query(
      "SELECT id FROM level_checks WHERE catalog_id = $1",
      [catalogId]
    );
    const topicIds = topics.rows.map((r) => r.id);

    if (topicIds.length) {
      await client.query(
        "DELETE FROM level_check_checkpoints WHERE level_check_id = ANY($1::uuid[])",
        [topicIds]
      );
      await client.query(
        "DELETE FROM level_check_targets WHERE level_check_id = ANY($1::uuid[])",
        [topicIds]
      );
      await client.query(
        "DELETE FROM level_check_proofs WHERE level_check_id = ANY($1::uuid[])",
        [topicIds]
      );
      await client.query(
        `
        DELETE FROM level_check_marks m
        USING level_check_goals g
        WHERE g.level_check_id = ANY($1::uuid[]) AND m.goal_id = g.id
      `,
        [topicIds]
      );
      await client.query(
        "DELETE FROM level_check_goals WHERE level_check_id = ANY($1::uuid[])",
        [topicIds]
      );
      await client.query("DELETE FROM level_checks WHERE id = ANY($1::uuid[])", [topicIds]);
    }

    await client.query("DELETE FROM class_level_plan_assignments WHERE catalog_id = $1", [
      catalogId
    ]);

    const del = await client.query(
      "DELETE FROM level_plan_catalogs WHERE id = $1 AND school_id = $2 RETURNING id",
      [catalogId, schoolId]
    );

    await client.query("COMMIT");

    if (!del.rowCount) {
      return { ok: false, notFound: true, message: "Levelplan nicht gefunden." };
    }

    return {
      ok: true,
      name: catalogRes.rows[0].name,
      removedTopics: topicIds.length
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

app.delete("/api/teacher/level-plan-catalogs/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const access = await assertCanManageLevelPlanCatalog(
      req.session.user,
      catalogId,
      schoolId
    );
    if (!access.ok) {
      return res.status(access.forbidden ? 403 : 404).json({
        success: false,
        message: access.message || "Löschen fehlgeschlagen."
      });
    }
    const result = await deleteLevelPlanCatalogForSchool(catalogId, schoolId);
    if (!result.ok) {
      return res.status(result.notFound ? 404 : 400).json({
        success: false,
        message: result.message || "Löschen fehlgeschlagen."
      });
    }
    res.json({
      success: true,
      message: `Levelplan „${result.name}“ gelöscht.`
    });
  } catch (err) {
    console.error("❌ DELETE /api/teacher/level-plan-catalogs/:id:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Löschen." });
  }
});

app.post("/api/teacher/level-plan-catalogs/:id/delete", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const access = await assertCanManageLevelPlanCatalog(
      req.session.user,
      catalogId,
      schoolId
    );
    if (!access.ok) {
      return res.status(access.forbidden ? 403 : 404).json({
        success: false,
        message: access.message || "Löschen fehlgeschlagen."
      });
    }
    const result = await deleteLevelPlanCatalogForSchool(catalogId, schoolId);
    if (!result.ok) {
      return res.status(result.notFound ? 404 : 400).json({
        success: false,
        message: result.message || "Löschen fehlgeschlagen."
      });
    }
    res.json({
      success: true,
      message: `Levelplan „${result.name}“ gelöscht.`
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/level-plan-catalogs/:id/delete:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Löschen." });
  }
});

app.patch("/api/teacher/level-plan-catalogs/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const hasName = Object.prototype.hasOwnProperty.call(req.body || {}, "name");
    const hasShared = Object.prototype.hasOwnProperty.call(req.body || {}, "shared")
      || Object.prototype.hasOwnProperty.call(req.body || {}, "isShared");
    if (!hasName && !hasShared) {
      return res.json({ success: false, message: "Keine Änderung übergeben." });
    }
    const access = await assertCanManageLevelPlanCatalog(
      req.session.user,
      catalogId,
      schoolId
    );
    if (!access.ok) {
      return res.status(access.forbidden ? 403 : 404).json({
        success: false,
        message: access.message || "Levelplan nicht gefunden."
      });
    }

    const updates = [];
    const params = [];
    if (hasName) {
      const name = String(req.body.name || "").trim().slice(0, 120);
      if (!name) return res.json({ success: false, message: "Name fehlt." });
      params.push(name);
      updates.push(`name = $${params.length}`);
    }
    if (hasShared) {
      const shared = !!(
        Object.prototype.hasOwnProperty.call(req.body || {}, "shared")
          ? req.body.shared
          : req.body.isShared
      );
      params.push(shared);
      updates.push(`is_shared = $${params.length}`);
    }
    params.push(catalogId, schoolId);
    const upd = await pool.query(
      `
      UPDATE level_plan_catalogs
      SET ${updates.join(", ")}
      WHERE id = $${params.length - 1} AND school_id = $${params.length}
      RETURNING id, name, grade_level, created_at, created_by, is_shared
    `,
      params
    );
    if (!upd.rows.length) {
      return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
    }
    res.json({
      success: true,
      catalog: {
        id: upd.rows[0].id,
        name: upd.rows[0].name,
        gradeLevel: upd.rows[0].grade_level,
        createdAt: upd.rows[0].created_at,
        createdBy:
          upd.rows[0].created_by != null ? Number(upd.rows[0].created_by) : null,
        isShared: upd.rows[0].is_shared === true
      },
      message: hasShared
        ? upd.rows[0].is_shared
          ? "Plan ist für Kolleg:innen sichtbar – sie können ihn kopieren."
          : "Plan ist nicht mehr geteilt."
        : "Name gespeichert."
    });
  } catch (err) {
    console.error("❌ PATCH /api/teacher/level-plan-catalogs/:id:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/level-plan-catalogs/:id/copy", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const nameOverride = String(req.body?.name || "").trim() || null;
    const result = await copyLevelPlanCatalogForUser(
      catalogId,
      schoolId,
      req.session.user,
      nameOverride
    );
    if (!result.ok) {
      return res.status(result.forbidden ? 403 : result.notFound ? 404 : 400).json({
        success: false,
        message: result.message || "Kopieren fehlgeschlagen."
      });
    }
    res.json({
      success: true,
      catalog: result.catalog,
      created: result.created,
      updated: result.updated,
      message: result.message
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/level-plan-catalogs/:id/copy:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Kopieren." });
  }
});

// -------------------------------------------------------
// TEACHER/ADMIN: bestehenden (auch aktiven/zugewiesenen) Levelplan direkt bearbeiten
// Thema / Unterthema ergänzen, umbenennen, Rookie/Operator/Street-Legend-Ziele ändern.
// Änderungen gelten sofort für alle Klassen, denen der Plan zugewiesen ist.
// -------------------------------------------------------
async function findOwnedCatalog(catalogId, schoolId, user = null) {
  const row = await fetchLevelPlanCatalogRow(catalogId, schoolId);
  if (!row) return null;
  if (user && !canManageLevelPlanCatalog(user, row)) return null;
  return row;
}

async function findTopicInCatalog(topicId, catalogId) {
  const r = await pool.query(
    "SELECT id, subject, name FROM level_checks WHERE id = $1 AND catalog_id = $2",
    [topicId, catalogId]
  );
  return r.rows[0] || null;
}

function readLevelplanGoalBody(body) {
  const text = String(body?.text || "").trim().slice(0, 300);
  const rookie = String(body?.rookieGoalText || "").trim().slice(0, 500);
  const operator = String(body?.operatorGoalText || "").trim().slice(0, 500);
  const streetLegend = String(body?.streetLegendGoalText || "").trim().slice(0, 500);
  const hasTrainingWz = body != null && Object.prototype.hasOwnProperty.call(body, "trainingWz");
  const trainingWz = hasTrainingWz ? String(body.trainingWz || "").trim().slice(0, 40) : "";
  const strategien = serializeStrategien(body?.strategien);
  return { text, rookie, operator, streetLegend, trainingWz, strategien };
}

app.post("/api/teacher/level-plan-catalogs/:id/topics", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const catalogId = String(req.params.id || "").trim();
    const subject = String(req.body.subject || "").trim();
    const name = String(req.body.name || "").trim().slice(0, 120);
    if (!name) return res.json({ success: false, message: "Bitte einen Namen für das Thema eingeben." });
    if (!LOG_SUBJECTS.includes(subject)) return res.json({ success: false, message: "Ungültiges Fach." });
    if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
      return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
    }
    const dup = await pool.query(
      `SELECT 1 FROM level_checks
       WHERE catalog_id = $1 AND subject = $2 AND lower(trim(name)) = lower(trim($3)) LIMIT 1`,
      [catalogId, subject, name]
    );
    if (dup.rows.length) {
      return res.json({ success: false, message: "Dieses Thema gibt es in diesem Fach schon." });
    }
    const topicId = await findOrCreateLevelCheckTopicForCatalog(catalogId, schoolId, subject, name);
    res.json({ success: true, topicId, message: "Thema angelegt." });
  } catch (err) {
    console.error("❌ POST /api/teacher/level-plan-catalogs/:id/topics:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch(
  "/api/teacher/level-plan-catalogs/:id/topics/:topicId",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      const name = String(req.body.name || "").trim().slice(0, 120);
      if (!name) return res.json({ success: false, message: "Bitte einen Namen eingeben." });
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const topic = await findTopicInCatalog(req.params.topicId, catalogId);
      if (!topic) return res.status(404).json({ success: false, message: "Thema nicht gefunden." });
      const dup = await pool.query(
        `SELECT 1 FROM level_checks
         WHERE catalog_id = $1 AND subject = $2 AND id <> $4 AND lower(trim(name)) = lower(trim($3)) LIMIT 1`,
        [catalogId, topic.subject, name, topic.id]
      );
      if (dup.rows.length) {
        return res.json({ success: false, message: "Dieses Thema gibt es in diesem Fach schon." });
      }
      await pool.query("UPDATE level_checks SET name = $1 WHERE id = $2", [name, topic.id]);
      res.json({ success: true, message: "Thema umbenannt." });
    } catch (err) {
      console.error("❌ PATCH level-plan-catalogs topic:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.post(
  "/api/teacher/level-plan-catalogs/:id/topics/:topicId/goals",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      const g = readLevelplanGoalBody(req.body);
      if (!g.text) return res.json({ success: false, message: "Bitte einen Namen für das Unterthema eingeben." });
      if (!g.rookie || !g.operator || !g.streetLegend) {
        return res.json({
          success: false,
          message: "Bitte Rookie-, Operator- und Street-Legend-Ziel ausfüllen."
        });
      }
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const topic = await findTopicInCatalog(req.params.topicId, catalogId);
      if (!topic) return res.status(404).json({ success: false, message: "Thema nicht gefunden." });
      const dup = await pool.query(
        `SELECT 1 FROM level_check_goals
         WHERE level_check_id = $1 AND COALESCE(active, true) = true
           AND lower(trim(goal_text)) = lower(trim($2)) LIMIT 1`,
        [topic.id, g.text]
      );
      if (dup.rows.length) {
        return res.json({ success: false, message: "Dieses Unterthema gibt es in diesem Thema schon." });
      }
      const orderRes = await pool.query(
        "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM level_check_goals WHERE level_check_id = $1",
        [topic.id]
      );
      const resolved = resolveTrainingWz(topic.name, g.text, g.trainingWz);
      if (!resolved.ok) {
        return res.json({
          success: false,
          message: "Training-Schlüssel ungültig. Beispiel: qg-06."
        });
      }
      const trainingWz = resolved.value;
      const ins = await pool.query(
        `INSERT INTO level_check_goals (
           school_id, level_check_id, goal_text, sort_order,
           rookie_goal_text, operator_goal_text, street_legend_goal_text,
           training_wz, strategien, active, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,NOW()) RETURNING id`,
        [
          schoolId,
          topic.id,
          g.text,
          orderRes.rows[0].next_order,
          g.rookie,
          g.operator,
          g.streetLegend,
          trainingWz,
          g.strategien
        ]
      );
      res.json({ success: true, goalId: ins.rows[0].id, message: "Unterthema hinzugefügt." });
    } catch (err) {
      console.error("❌ POST level-plan-catalogs goal:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.patch(
  "/api/teacher/level-plan-catalogs/:id/goals/:goalId",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      const g = readLevelplanGoalBody(req.body);
      if (!g.text) return res.json({ success: false, message: "Bitte einen Namen für das Unterthema eingeben." });
      if (!g.rookie || !g.operator || !g.streetLegend) {
        return res.json({
          success: false,
          message: "Bitte Rookie-, Operator- und Street-Legend-Ziel ausfüllen."
        });
      }
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const cur = await pool.query(
        `SELECT g.id, g.level_check_id
         FROM level_check_goals g
         JOIN level_checks lc ON lc.id = g.level_check_id
         WHERE g.id = $1 AND lc.catalog_id = $2`,
        [req.params.goalId, catalogId]
      );
      if (!cur.rows.length) {
        return res.status(404).json({ success: false, message: "Unterthema nicht gefunden." });
      }
      const dup = await pool.query(
        `SELECT 1 FROM level_check_goals
         WHERE level_check_id = $1 AND id <> $3 AND COALESCE(active, true) = true
           AND lower(trim(goal_text)) = lower(trim($2)) LIMIT 1`,
        [cur.rows[0].level_check_id, g.text, cur.rows[0].id]
      );
      if (dup.rows.length) {
        return res.json({ success: false, message: "Dieses Unterthema gibt es in diesem Thema schon." });
      }
      const topicMeta = await pool.query(`SELECT name FROM level_checks WHERE id = $1`, [
        cur.rows[0].level_check_id
      ]);
      const topicName = topicMeta.rows[0]?.name || "";
      const resolved = resolveTrainingWz(topicName, g.text, g.trainingWz);
      if (!resolved.ok) {
        return res.json({
          success: false,
          message: "Training-Schlüssel ungültig. Beispiel: qg-06."
        });
      }
      const trainingWz = resolved.value;
      await pool.query(
        `UPDATE level_check_goals
         SET goal_text = $1, rookie_goal_text = $2, operator_goal_text = $3,
             street_legend_goal_text = $4, training_wz = $5, strategien = $6, updated_at = NOW()
         WHERE id = $7`,
        [g.text, g.rookie, g.operator, g.streetLegend, trainingWz, g.strategien, cur.rows[0].id]
      );
      res.json({
        success: true,
        trainingWz,
        message: trainingWz
          ? `Unterthema gespeichert · Training ${trainingWz}.`
          : "Unterthema gespeichert · kein Trainingscenter-Halt für diesen Namen."
      });
    } catch (err) {
      console.error("❌ PATCH level-plan-catalogs goal:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.post(
  "/api/teacher/level-plan-catalogs/:id/goals/:goalId/active",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const active = req.body?.active !== false;
      const cur = await pool.query(
        `SELECT g.id
         FROM level_check_goals g
         JOIN level_checks lc ON lc.id = g.level_check_id
         WHERE g.id = $1 AND lc.catalog_id = $2`,
        [req.params.goalId, catalogId]
      );
      if (!cur.rows.length) {
        return res.status(404).json({ success: false, message: "Unterthema nicht gefunden." });
      }
      await pool.query(`UPDATE level_check_goals SET active = $1, updated_at = NOW() WHERE id = $2`, [
        active,
        cur.rows[0].id
      ]);
      res.json({ success: true, active });
    } catch (err) {
      console.error("❌ POST level-plan goal active:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.post(
  "/api/teacher/level-plan-catalogs/:id/topics/:topicId/prep-days",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const days = Math.max(1, Math.min(20, Number(req.body?.prepSchoolDays) || 5));
      const cur = await pool.query(
        `SELECT id FROM level_checks WHERE id = $1 AND catalog_id = $2`,
        [req.params.topicId, catalogId]
      );
      if (!cur.rows.length) {
        return res.status(404).json({ success: false, message: "Thema nicht gefunden." });
      }
      await pool.query(`UPDATE level_checks SET prep_school_days = $1 WHERE id = $2`, [days, cur.rows[0].id]);
      res.json({ success: true, prepSchoolDays: days });
    } catch (err) {
      console.error("❌ POST prep-days:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

/** Bekannte Trainings-IDs (qg-01, pw-01, py-01, …) jetzt für alle passenden Unterthemen setzen. */
app.post("/api/teacher/training-wz/sync", isTeacher, async (req, res) => {
  try {
    await assignTrainingGoalIds(pool);
    await assignPotenzenGoalIds(pool);
    await ensureQuadratischeMission6(pool);
    await ensurePythagorasMission5(pool);
    await deactivatePythagorasStartklar(pool);
    await ensureVorbereitungMissions(pool);
    await assignQuadratischeGoalIds(pool);
    await assignTrigonometrieGoalIds(pool);
    await assignPythagorasGoalIds(pool);
    res.json({
      success: true,
      message:
        "Trainings-IDs aktualisiert (Funktionen, Potenzen, Quadratische Gleichungen, Trigonometrie, Pythagoras)."
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/training-wz/sync:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

/** Unterthema innerhalb desselben Themas nach oben/unten schieben (sort_order tauschen). */
app.post(
  "/api/teacher/level-plan-catalogs/:id/goals/:goalId/move",
  isTeacher,
  async (req, res) => {
    try {
      const schoolId = req.session.user.school_id;
      const catalogId = String(req.params.id || "").trim();
      const goalId = String(req.params.goalId || "").trim();
      const direction = String(req.body?.direction || "").toLowerCase();
      if (direction !== "up" && direction !== "down") {
        return res.status(400).json({ success: false, message: "Richtung fehlt (up oder down)." });
      }
      if (!(await findOwnedCatalog(catalogId, schoolId, req.session.user))) {
        return res.status(404).json({ success: false, message: "Levelplan nicht gefunden." });
      }
      const cur = await pool.query(
        `
        SELECT g.id, g.level_check_id
        FROM level_check_goals g
        JOIN level_checks lc ON lc.id = g.level_check_id
        WHERE g.id = $1 AND lc.catalog_id = $2 AND COALESCE(g.active, true) = true
      `,
        [goalId, catalogId]
      );
      if (!cur.rows.length) {
        return res.status(404).json({ success: false, message: "Unterthema nicht gefunden." });
      }
      const topicId = cur.rows[0].level_check_id;
      const siblingsRes = await pool.query(
        `
        SELECT id, sort_order
        FROM level_check_goals
        WHERE level_check_id = $1 AND COALESCE(active, true) = true
        ORDER BY sort_order ASC, created_at ASC, id ASC
      `,
        [topicId]
      );
      const siblings = siblingsRes.rows;
      const index = siblings.findIndex((row) => String(row.id) === String(goalId));
      if (index < 0) {
        return res.status(404).json({ success: false, message: "Unterthema nicht gefunden." });
      }
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (swapWith < 0 || swapWith >= siblings.length) {
        return res.json({
          success: false,
          message: direction === "up" ? "Ist schon ganz oben." : "Ist schon ganz unten."
        });
      }
      const orderedIds = siblings.map((row) => row.id);
      const tmp = orderedIds[index];
      orderedIds[index] = orderedIds[swapWith];
      orderedIds[swapWith] = tmp;
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (let i = 0; i < orderedIds.length; i += 1) {
          await client.query(
            `UPDATE level_check_goals SET sort_order = $1, updated_at = NOW() WHERE id = $2`,
            [i + 1, orderedIds[i]]
          );
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
      res.json({ success: true, message: direction === "up" ? "Nach oben verschoben." : "Nach unten verschoben." });
    } catch (err) {
      console.error("❌ POST level-plan-catalogs goal move:", err);
      res.status(500).json({ success: false, message: "Serverfehler" });
    }
  }
);

app.get("/api/teacher/level-plan-assignments", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const user = req.session.user;
    const accessibleIds = await getAccessibleClassIds(pool, user);
    const r = await pool.query(
      `
      SELECT
        a.class_id,
        cl.name AS class_name,
        a.subject,
        a.catalog_id,
        cat.name AS catalog_name,
        cat.grade_level,
        cat.created_by,
        a.created_at,
        (
          SELECT COALESCE(array_agg(t.name ORDER BY t.sort_order ASC, t.name ASC), '{}')
          FROM level_checks t
          WHERE t.catalog_id = cat.id
        ) AS topic_names
      FROM class_level_plan_assignments a
      JOIN classes cl ON cl.id = a.class_id
      JOIN level_plan_catalogs cat ON cat.id = a.catalog_id
      WHERE cl.school_id = $1 AND cat.school_id = $1
        AND a.class_id = ANY($2::int[])
      ORDER BY cl.name ASC, a.subject ASC
    `,
      [schoolId, accessibleIds.length ? accessibleIds : [-1]]
    );

    const catalogs = await fetchLevelPlanCatalogs(schoolId, null, {
      ownerUserId: user.role === "teacher" ? user.id : null
    });
    const classes = await listAccessibleClasses(pool, user);

    res.json({
      assignments: r.rows.map((row) => {
        const topicNames = Array.isArray(row.topic_names) ? row.topic_names.filter(Boolean) : [];
        return {
          classId: row.class_id,
          className: row.class_name,
          subject: row.subject,
          catalogId: row.catalog_id,
          catalogName: row.catalog_name,
          catalogDisplayName: catalogDisplayName(row.catalog_name, topicNames),
          topicNames,
          gradeLevel: row.grade_level,
          createdAt: row.created_at,
          canManage: canManageLevelPlanCatalog(user, { created_by: row.created_by })
        };
      }),
      catalogs: catalogs.map((c) => ({
        ...c,
        canManage: canManageLevelPlanCatalog(user, { created_by: c.createdBy }),
        isMine: c.createdBy != null && Number(c.createdBy) === Number(user.id)
      })),
      classes: classes.map((c) => ({ id: c.id, name: c.name })),
      subjects: LOG_SUBJECTS,
      gradeLevels: GRADE_LEVELS,
      scope: user.role === "teacher" ? "own" : "school"
    });
  } catch (err) {
    console.error("❌ GET /api/teacher/level-plan-assignments:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.put("/api/teacher/level-plan-assignment", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.body.classId);
    const subject = String(req.body.subject || "").trim();
    const catalogId = String(req.body.catalogId || "").trim() || null;

    if (!classId || !subject) {
      return res.json({ success: false, message: "Klasse und Fach sind Pflicht." });
    }
    if (!LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Ungültiges Fach." });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id = $1 AND school_id = $2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    if (!catalogId) {
      return res.json({
        success: false,
        message: "Bitte einen Levelplan angeben (Zuweisung entfernen braucht catalogId)."
      });
    }

    const catalogRes = await fetchLevelPlanCatalogRow(catalogId, schoolId);
    if (!catalogRes) {
      return res.json({ success: false, message: "Levelplan nicht gefunden." });
    }

    const isUnassign = req.body.remove === true || req.body.unassign === true;
    // Zuweisen: Lehrkraft nur eigene Pläne. Entfernen von der eigenen Klasse: erlaubt.
    if (!isUnassign && !canManageLevelPlanCatalog(req.session.user, catalogRes)) {
      return res.status(403).json({
        success: false,
        message: "Du kannst nur eigene Levelpläne einer Klasse zuweisen."
      });
    }
    if (!isUnassign) {
      // Zuordnung nur für Fächer, die der Levelplan wirklich enthält – sonst bleibt Mein Tag
      // beim alten klassengebundenen Plan (alle Unterthemen) statt beim zugewiesenen Levelplan.
      const catalogSubjectsRes = await pool.query(
        `SELECT DISTINCT subject FROM level_checks WHERE catalog_id = $1 AND subject IS NOT NULL`,
        [catalogId]
      );
      const catalogSubjects = catalogSubjectsRes.rows.map((r) => r.subject).filter(Boolean);
      if (catalogSubjects.length && !catalogSubjects.includes(subject)) {
        return res.json({
          success: false,
          message: `Dieser Levelplan enthält keine Themen für ${subject} (enthält: ${catalogSubjects.join(", ")}). Bitte das passende Fach wählen.`
        });
      }
    }

    if (isUnassign) {
      await pool.query(
        `
        DELETE FROM class_level_plan_assignments
        WHERE class_id = $1 AND subject = $2 AND catalog_id = $3
      `,
        [classId, subject, catalogId]
      );
      return res.json({
        success: true,
        assignment: null,
        message: "Zuweisung entfernt."
      });
    }

    const ins = await pool.query(
      `
      INSERT INTO class_level_plan_assignments (class_id, subject, catalog_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (class_id, subject, catalog_id) DO NOTHING
      RETURNING class_id
    `,
      [classId, subject, catalogId]
    );

    const topicsRes = await pool.query(
      `
      SELECT name
      FROM level_checks
      WHERE catalog_id = $1
      ORDER BY sort_order ASC, name ASC
    `,
      [catalogId]
    );

    const display = catalogDisplayName(
      catalogRes.name,
      topicsRes.rows.map((t) => t.name)
    );

    res.json({
      success: true,
      alreadyAssigned: !ins.rowCount,
      assignment: {
        classId,
        className: classRes.rows[0].name,
        subject,
        catalogId,
        catalogName: catalogRes.name,
        catalogDisplayName: display,
        gradeLevel: catalogRes.grade_level
      },
      message: ins.rowCount
        ? `${classRes.rows[0].name} nutzt jetzt zusätzlich „${display}“ für ${subject}.`
        : `${classRes.rows[0].name} hatte „${display}“ für ${subject} bereits zugewiesen.`
    });
  } catch (err) {
    console.error("❌ PUT /api/teacher/level-plan-assignment:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// TEACHER: Levelplan auf andere Klasse kopieren
// -------------------------------------------------------
app.post("/api/teacher/levelplan-copy", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const sourceClassId = Number(req.body.sourceClassId);
    const targetClassId = Number(req.body.targetClassId);
    const subject = String(req.body.subject || "").trim();

    if (!sourceClassId || !targetClassId || !subject) {
      return res.json({ success: false, message: "Quellklasse, Zielklasse und Fach sind erforderlich." });
    }
    if (sourceClassId === targetClassId) {
      return res.json({ success: false, message: "Quell- und Zielklasse dürfen nicht identisch sein." });
    }

    const classCheck = await pool.query(
      "SELECT id FROM classes WHERE id = ANY($1) AND school_id = $2",
      [[sourceClassId, targetClassId], schoolId]
    );
    if (classCheck.rows.length < 2) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const topics = await pool.query(
      `SELECT id, subject, name FROM level_checks
       WHERE class_id = $1 AND (school_id = $2 OR school_id IS NULL)
         AND lower(trim(subject)) = lower(trim($3))
       ORDER BY sort_order, created_at`,
      [sourceClassId, schoolId, subject]
    );

    if (!topics.rows.length) {
      return res.json({ success: false, message: "Keine Themen für dieses Fach in der Quellklasse gefunden." });
    }

    const rows = [];
    for (const topic of topics.rows) {
      const goals = await pool.query(
        `SELECT goal_text, rookie_goal_text, operator_goal_text, street_legend_goal_text
         FROM level_check_goals
         WHERE level_check_id = $1 AND active = true
         ORDER BY sort_order`,
        [topic.id]
      );
      for (const g of goals.rows) {
        rows.push({
          fach: topic.subject,
          thema: topic.name,
          unterthema: g.goal_text,
          rookieZiel: g.rookie_goal_text || "",
          operatorZiel: g.operator_goal_text || "",
          streetLegendZiel: g.street_legend_goal_text || "",
          status: "OK"
        });
      }
    }

    if (!rows.length) {
      return res.json({ success: false, message: "Keine Ziele zum Kopieren gefunden." });
    }

    const result = await importLevelplanRows(targetClassId, schoolId, rows);
    res.json({
      success: true,
      ...result,
      message: `${result.created} neu angelegt, ${result.updated} aktualisiert.`
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/levelplan-copy:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// TEACHER: Wie-Ziele pro Fach
// -------------------------------------------------------
app.get("/api/teacher/subject-lesson-goals", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const goalsBySubject = await fetchCustomSubjectLessonGoals(schoolId);

    res.json({
      subjects: LOG_SUBJECTS,
      defaultGoals: LOG_HOW_GOALS,
      goalsBySubject
    });
  } catch (err) {
    console.error("❌ /api/teacher/subject-lesson-goals:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.post("/api/teacher/subject-lesson-goals", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const subject = String(req.body.subject || "").trim();
    const goalText = String(req.body.goalText || "").trim();

    if (!subject || !goalText) {
      return res.json({ success: false, message: "Fach und Zieltext sind Pflicht." });
    }

    if (!LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Ungültiges Fach." });
    }

    const orderRes = await pool.query(
      `
      SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
      FROM subject_lesson_goals
      WHERE school_id = $1 AND subject = $2
    `,
      [schoolId, subject]
    );

    const ins = await pool.query(
      `
      INSERT INTO subject_lesson_goals (school_id, subject, goal_text, sort_order)
      VALUES ($1, $2, $3, $4)
      RETURNING id, subject, goal_text, sort_order
    `,
      [schoolId, subject, goalText.slice(0, 300), orderRes.rows[0].next_order]
    );

    const row = ins.rows[0];
    res.json({
      success: true,
      goal: {
        id: row.id,
        subject: row.subject,
        text: row.goal_text,
        sortOrder: row.sort_order
      }
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/subject-lesson-goals:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/subject-lesson-goals/seed-defaults", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const subject = String(req.body.subject || "").trim();

    if (!subject || !LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Ungültiges Fach." });
    }

    const existing = await pool.query(
      `SELECT id FROM subject_lesson_goals WHERE school_id = $1 AND subject = $2 LIMIT 1`,
      [schoolId, subject]
    );
    if (existing.rows.length) {
      return res.json({
        success: false,
        message: "Für dieses Fach gibt es schon eigene Ziele."
      });
    }

    const goals = [];
    for (let i = 0; i < LOG_HOW_GOALS.length; i++) {
      const ins = await pool.query(
        `
        INSERT INTO subject_lesson_goals (school_id, subject, goal_text, sort_order)
        VALUES ($1, $2, $3, $4)
        RETURNING id, goal_text, sort_order
      `,
        [schoolId, subject, LOG_HOW_GOALS[i], i + 1]
      );
      const row = ins.rows[0];
      goals.push({
        id: row.id,
        text: row.goal_text,
        sortOrder: row.sort_order
      });
    }

    res.json({ success: true, goals });
  } catch (err) {
    console.error("❌ POST seed subject-lesson-goals:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.delete("/api/teacher/subject-lesson-goals/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const del = await pool.query(
      `
      DELETE FROM subject_lesson_goals
      WHERE id = $1 AND school_id = $2
      RETURNING id
    `,
      [req.params.id, schoolId]
    );

    if (!del.rows.length) {
      return res.json({ success: false, message: "Ziel nicht gefunden." });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE subject-lesson-goals:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

/** Alle eigenen Wie-Ziele eines Fachs löschen → Schüler sehen wieder die Standardliste */
app.delete("/api/teacher/subject-lesson-goals", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const subject = String(req.body?.subject || req.query?.subject || "").trim();

    if (!subject || !LOG_SUBJECTS.includes(subject)) {
      return res.json({ success: false, message: "Ungültiges Fach." });
    }

    const del = await pool.query(
      `
      DELETE FROM subject_lesson_goals
      WHERE school_id = $1 AND subject = $2
      RETURNING id
    `,
      [schoolId, subject]
    );

    res.json({ success: true, deleted: del.rowCount || 0 });
  } catch (err) {
    console.error("❌ DELETE subject-lesson-goals (subject):", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// TEACHER: Schüler:innen anlegen / Zugänge
// -------------------------------------------------------
app.get("/api/teacher/students", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);
    if (!Number.isFinite(classId) || classId <= 0) {
      return res.status(400).json({ success: false, message: "classId fehlt." });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }

    const classRes = await pool.query(
      `SELECT id, name FROM classes WHERE id = $1 AND school_id = $2 LIMIT 1`,
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.status(404).json({ success: false, message: "Klasse nicht gefunden." });
    }

    const r = await pool.query(
      `
      SELECT
        u.id,
        u.name,
        u.password,
        u.temp_password,
        COALESCE(u.first_login, FALSE) AS first_login,
        COALESCE(u.xp, 0) AS xp,
        COALESCE(u.is_test_account, FALSE) AS is_test_account
      FROM users u
      WHERE u.role = 'student'
        AND u.class_id = $1
        AND u.school_id = $2
      ORDER BY u.name ASC
    `,
      [classId, schoolId]
    );

    res.json({
      success: true,
      classId,
      className: classRes.rows[0].name,
      students: r.rows.map((row) => {
        const firstLogin = !!row.first_login;
        return {
          id: row.id,
          name: row.name,
          firstLogin,
          password: otpForDisplay(row),
          xp: Number(row.xp || 0),
          istTestkonto: istTestkontoRow(row)
        };
      })
    });
  } catch (err) {
    console.error("❌ GET /api/teacher/students:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/students", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const name = String(req.body?.name || "").trim();
    const classId = Number(req.body?.classId);

    if (!name || !Number.isFinite(classId) || classId <= 0) {
      return res.json({ success: false, message: "Name und Klasse sind Pflicht." });
    }
    if (name.length > 80) {
      return res.json({ success: false, message: "Name ist zu lang." });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }

    const temporaryPassword = generateTempPassword();
    const hashed = await hashPassword(temporaryPassword);
    const ins = await pool.query(
      `
      INSERT INTO users (name, password, role, class_id, school_id, xp, first_login, freedom_rank, temp_password)
      VALUES ($1, $2, 'student', $3, $4, 0, TRUE, $5, $6)
      RETURNING id, name
    `,
      [name, hashed, classId, schoolId, FREEDOM_RANK_DEFAULT, temporaryPassword]
    );

    res.json({
      success: true,
      student: {
        id: ins.rows[0].id,
        name: ins.rows[0].name,
        firstLogin: true,
        password: temporaryPassword
      },
      temporaryPassword,
      firstLogin: true
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/students:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/students/test-account", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const studentId = Number(req.body?.studentId);
    const flag = req.body?.istTestkonto === true;
    if (!Number.isFinite(studentId) || studentId <= 0) {
      return res.status(400).json({ success: false, message: "Schülerkonto fehlt." });
    }
    const found = await pool.query(
      `
      SELECT id, class_id
      FROM users
      WHERE id = $1 AND role = 'student' AND school_id = $2
      LIMIT 1
    `,
      [studentId, schoolId]
    );
    if (!found.rows.length) {
      return res.status(404).json({ success: false, message: "Schülerkonto nicht gefunden." });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, found.rows[0].class_id))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }
    await pool.query(`UPDATE users SET is_test_account = $1 WHERE id = $2`, [flag, studentId]);
    res.json({ success: true, studentId, istTestkonto: flag });
  } catch (err) {
    console.error("❌ POST /api/teacher/students/test-account:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/students/reset-password", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const studentId = Number(req.body?.studentId);
    if (!Number.isFinite(studentId) || studentId <= 0) {
      return res.json({ success: false, message: "studentId fehlt." });
    }
    if (!(await teacherCanAccessStudent(pool, req.session.user, studentId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung." });
    }

    const temporaryPassword = generateTempPassword();
    const hashed = await hashPassword(temporaryPassword);
    const r = await pool.query(
      `
      UPDATE users
      SET password = $1, first_login = TRUE, temp_password = $4
      WHERE id = $2 AND school_id = $3 AND role = 'student'
      RETURNING id, name
    `,
      [hashed, studentId, schoolId, temporaryPassword]
    );

    if (!r.rows.length) {
      return res.json({ success: false, message: "Schüler:in nicht gefunden." });
    }

    res.json({
      success: true,
      temporaryPassword,
      password: temporaryPassword,
      studentName: r.rows[0].name,
      firstLogin: true
    });
  } catch (err) {
    console.error("❌ POST /api/teacher/students/reset-password:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.delete("/api/teacher/students/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const studentId = Number(req.params.id);
    if (!Number.isFinite(studentId) || studentId <= 0) {
      return res.json({ success: false, message: "Ungültige ID." });
    }
    if (!(await teacherCanAccessStudent(pool, req.session.user, studentId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung." });
    }

    const del = await pool.query(
      `
      DELETE FROM users
      WHERE id = $1 AND school_id = $2 AND role = 'student'
      RETURNING id
    `,
      [studentId, schoolId]
    );

    if (!del.rows.length) {
      return res.json({ success: false, message: "Schüler:in nicht gefunden." });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /api/teacher/students:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/teacher/levelcheck-goals/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const goalId = req.params.id;
    const hasPracticeUrl = Object.prototype.hasOwnProperty.call(req.body, "practiceUrl");
    const hasMaterialType = Object.prototype.hasOwnProperty.call(req.body, "materialType");
    const hasMaterialLabel = Object.prototype.hasOwnProperty.call(req.body, "materialLabel");
    const hasMaterialNote = Object.prototype.hasOwnProperty.call(req.body, "materialNote");

    if (!hasPracticeUrl && !hasMaterialType && !hasMaterialLabel && !hasMaterialNote) {
      return res.json({ success: false, message: "Keine Felder zum Aktualisieren." });
    }

    const sets = [];
    const params = [];
    let paramIndex = 1;

    if (hasMaterialType) {
      sets.push(`material_type = $${paramIndex++}`);
      params.push(normalizeMaterialType(req.body.materialType));
    }
    if (hasMaterialLabel) {
      sets.push(`material_label = $${paramIndex++}`);
      const label = normalizeFeedbackText(req.body.materialLabel);
      params.push(label || null);
    }
    if (hasMaterialNote) {
      sets.push(`material_note = $${paramIndex++}`);
      const note = normalizeFeedbackText(req.body.materialNote);
      params.push(note || null);
    }
    if (hasPracticeUrl) {
      const normalized = normalizePracticeUrlInput(req.body.practiceUrl);
      if (normalized && !isValidPracticeUrl(normalized)) {
        return res.json({
          success: false,
          message: "Bitte gib eine vollständige Webadresse ein."
        });
      }
      sets.push(`practice_url = $${paramIndex++}`);
      params.push(normalized);
    }

    sets.push("updated_at = NOW()");
    const goalParam = paramIndex++;
    const schoolParam = paramIndex++;
    params.push(goalId, schoolId);

    const result = await pool.query(
      `
      UPDATE level_check_goals g
      SET ${sets.join(", ")}
      FROM level_checks lc
      LEFT JOIN classes c ON c.id = lc.class_id
      LEFT JOIN level_plan_catalogs cat ON cat.id = lc.catalog_id
      WHERE g.id = $${goalParam}
        AND g.level_check_id = lc.id
        AND (
          g.school_id = $${schoolParam}
          OR lc.school_id = $${schoolParam}
          OR c.school_id = $${schoolParam}
          OR cat.school_id = $${schoolParam}
        )
      RETURNING
        g.id,
        g.goal_text,
        g.practice_url,
        g.material_type,
        g.material_label,
        g.material_note
    `,
      params
    );

    if (!result.rows.length) {
      return res.json({ success: false, message: "Unterthema nicht gefunden." });
    }

    const row = result.rows[0];
    const materialFields = mapGoalMaterialFields(row);
    res.json({
      success: true,
      goal: {
        id: row.id,
        text: row.goal_text,
        ...materialFields
      }
    });
  } catch (err) {
    console.error("❌ PATCH levelcheck-goals:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/teacher/classes/:classId/active-levels", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.params.classId);
    if (!classId) {
      return res.json({ success: false, message: "classId fehlt." });
    }

    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }

    const activeLevels = normalizeActiveLevels(req.body.activeLevels);
    const result = await pool.query(
      `
      UPDATE classes
      SET active_levels = $1::jsonb
      WHERE id = $2 AND school_id = $3
      RETURNING id, name, active_levels
    `,
      [JSON.stringify(activeLevels), classId, schoolId]
    );

    if (!result.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const normalized = normalizeActiveLevels(result.rows[0].active_levels);
    res.json({
      success: true,
      classId: result.rows[0].id,
      className: result.rows[0].name,
      activeLevels: activeLevelsPayload(normalized)
    });
  } catch (err) {
    console.error("❌ PATCH classes active-levels:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.patch("/api/teacher/classes/:classId/feature-modules", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.params.classId);
    if (!classId) {
      return res.json({ success: false, message: "classId fehlt." });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ success: false, message: "Keine Berechtigung für diese Klasse." });
    }

    const existing = await pool.query(
      `
      SELECT feature_modules
      FROM classes
      WHERE id = $1 AND school_id = $2
      LIMIT 1
    `,
      [classId, schoolId]
    );
    if (!existing.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const patch = req.body?.featureModules || req.body?.modules || req.body || {};
    const next = mergeFeatureModules(existing.rows[0].feature_modules, patch);
    const result = await pool.query(
      `
      UPDATE classes
      SET feature_modules = $1::jsonb
      WHERE id = $2 AND school_id = $3
      RETURNING id, name, feature_modules
    `,
      [JSON.stringify(next), classId, schoolId]
    );

    res.json({
      success: true,
      classId: result.rows[0].id,
      className: result.rows[0].name,
      featureModules: normalizeFeatureModules(result.rows[0].feature_modules),
      featureModuleCatalog: featureModuleCatalog(),
      message: "App-Module gespeichert."
    });
  } catch (err) {
    console.error("❌ PATCH classes feature-modules:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

async function assertCanManageGoal(user, goalId, schoolId) {
  const r = await pool.query(
    `
    SELECT lc.catalog_id, lc.class_id
    FROM level_check_goals g
    JOIN level_checks lc ON lc.id = g.level_check_id
    WHERE g.id = $1
    LIMIT 1
  `,
    [goalId]
  );
  if (!r.rows.length) return { ok: false, notFound: true, message: "Unterthema nicht gefunden." };
  const row = r.rows[0];
  if (row.catalog_id) {
    return assertCanManageLevelPlanCatalog(user, row.catalog_id, schoolId);
  }
  if (user.role === "teacher" && row.class_id) {
    if (!(await teacherCanAccessClass(pool, user, row.class_id))) {
      return { ok: false, forbidden: true, message: "Keine Berechtigung." };
    }
  }
  return { ok: true };
}

app.delete("/api/teacher/levelcheck-goals/:id", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const access = await assertCanManageGoal(req.session.user, req.params.id, schoolId);
    if (!access.ok) {
      return res.status(access.forbidden ? 403 : 404).json({
        success: false,
        message: access.message || "Unterthema nicht gefunden."
      });
    }
    const result = await deleteLevelCheckGoalForSchool(req.params.id, schoolId, {
      keepTopic: ["1", "true"].includes(String(req.query.keepTopic || ""))
    });
    if (!result.deleted) {
      return res.json({ success: false, message: "Unterthema nicht gefunden." });
    }
    res.json({ success: true, topicRemoved: !!result.topicRemoved });
  } catch (err) {
    console.error("❌ DELETE goal:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/teacher/levelcheck-goals/:id/delete", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const access = await assertCanManageGoal(req.session.user, req.params.id, schoolId);
    if (!access.ok) {
      return res.status(access.forbidden ? 403 : 404).json({
        success: false,
        message: access.message || "Unterthema nicht gefunden."
      });
    }
    const result = await deleteLevelCheckGoalForSchool(req.params.id, schoolId, {
      keepTopic: ["1", "true"].includes(String(req.query.keepTopic || ""))
    });
    if (!result.deleted) {
      return res.json({ success: false, message: "Unterthema nicht gefunden." });
    }
    res.json({ success: true, topicRemoved: !!result.topicRemoved });
  } catch (err) {
    console.error("❌ DELETE goal:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// TEACHER: Klassenübersicht (Dashboard)
// -------------------------------------------------------
app.get("/api/teacher/dashboard", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);
    const date = await resolveSchoolDate(req, req.query.date);

    if (!classId) {
      return res.status(400).json({ error: "classId fehlt" });
    }
    if (!date) {
      return res.status(400).json({ error: "Ungültiges Datum" });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ error: "Kein Zugriff auf diese Klasse" });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.status(404).json({ error: "Klasse nicht gefunden" });
    }

    const weekday = weekdayFromIsoDate(date);
    const d = new Date(`${date}T12:00:00`);
    const weekdayLabels = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

    let timetable = [];
    if (weekday) {
      const rows = await fetchTimetableForClassDay(classId, weekday);
      timetable = rows.map((row, idx) => ({
        slot: idx + 1,
        timeslot: row.timeslot,
        subject: row.subject,
        room: row.room
      }));
    }

    const studentsRes = await pool.query(
      `
      SELECT id, name
      FROM users
      WHERE role='student' AND class_id=$1 AND school_id=$2
      ORDER BY name ASC
    `,
      [classId, schoolId]
    );

    const studentIds = studentsRes.rows.map((s) => s.id);

    let entriesByStudent = {};
    let streakByStudent = {};

    if (studentIds.length) {
      const entriesRes = await pool.query(
        `
        SELECT
          le.*,
          lr.goal_achieved,
          lr.confidence_after,
          lr.next_step,
          lr.id AS reflection_id
        FROM log_entries le
        LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
        WHERE le.user_id = ANY($1::int[])
          AND le.date = $2
        ORDER BY le.timeslot ASC NULLS LAST, le.subject ASC
      `,
        [studentIds, date]
      );

      for (const row of entriesRes.rows) {
        if (!entriesByStudent[row.user_id]) entriesByStudent[row.user_id] = [];
        entriesByStudent[row.user_id].push(row);
      }

      const streakRes = await pool.query(
        `
        SELECT le.user_id, lr.goal_achieved, le.date
        FROM log_reflections lr
        JOIN log_entries le ON le.id = lr.log_entry_id
        WHERE le.user_id = ANY($1::int[])
          AND le.date <= $2
        ORDER BY le.user_id ASC, le.date DESC, le.created_at DESC
      `,
        [studentIds, date]
      );

      for (const row of streakRes.rows) {
        if (!streakByStudent[row.user_id]) streakByStudent[row.user_id] = [];
        streakByStudent[row.user_id].push(row);
      }
    }

    const students = studentsRes.rows.map((student) => {
      const entries = entriesByStudent[student.id] || [];
      const streakRows = streakByStudent[student.id] || [];

      const dayReflections = entries
        .filter((e) => e.reflection_id)
        .map((e) => ({
          log_entry_id: e.id,
          goal_achieved: e.goal_achieved,
          confidence_after: e.confidence_after,
          next_step: e.next_step
        }));

      const threeJa = hasThreeJaStreak(streakRows);
      const hint = computeStudentHint(entries, dayReflections, threeJa);

      const primary = entries[0] || null;
      const primaryReflection = primary?.reflection_id
        ? {
            goal_achieved: primary.goal_achieved,
            confidence_after: primary.confidence_after,
            next_step: primary.next_step
          }
        : null;

      let goalAchievedLabel = "–";
      if (dayReflections.length) {
        const achieved = dayReflections.map((r) => r.goal_achieved);
        if (achieved.every((a) => a === "ja")) goalAchievedLabel = "✓";
        else if (achieved.some((a) => a === "ja")) goalAchievedLabel = "◐";
        else if (achieved.some((a) => a === "teilweise")) goalAchievedLabel = "◐";
        else if (achieved.some((a) => a === "nein")) goalAchievedLabel = "✗";
        else goalAchievedLabel = "○";
      }

      const confidenceBefore = primary?.confidence_before ?? null;
      const confidenceAfter = primary?.confidence_after ?? null;
      const nextStep = primary?.next_step || null;

      return {
        id: student.id,
        name: student.name,
        goalSet: entries.length > 0,
        goalCount: entries.length,
        goals: entries.map((e) => ({ subject: e.subject, goal: e.goal })),
        goalAchieved: goalAchievedLabel,
        hasReflection: dayReflections.length > 0,
        confidenceBefore,
        confidenceAfter,
        confidenceLabel:
          confidenceBefore != null && confidenceAfter != null
            ? `${confidenceBefore} → ${confidenceAfter}`
            : confidenceBefore != null
              ? `${confidenceBefore} → –`
              : "–",
        nextStep,
        nextStepLabel: nextStep ? LOG_NEXT_STEP_LABELS[nextStep] || nextStep : "–",
        hint
      };
    });

    res.json({
      classId,
      className: classRes.rows[0].name,
      date,
      weekday,
      weekdayLabel: weekdayLabels[d.getDay()],
      dateLabel: d.toLocaleDateString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }),
      timetable,
      students
    });
  } catch (err) {
    console.error("❌ /api/teacher/dashboard:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.get("/api/teacher/student-week", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const studentId = Number(req.query.studentId);
    const refDate = await resolveSchoolDate(req, req.query.date);
    if (!studentId || !refDate) {
      return res.status(400).json({ error: "Parameter fehlen" });
    }
    if (!(await teacherCanAccessStudent(pool, req.session.user, studentId))) {
      return res.status(403).json({ error: "Kein Zugriff" });
    }

    const studentRes = await pool.query(
      "SELECT id, name, class_id FROM users WHERE id=$1 AND role='student' AND school_id=$2",
      [studentId, schoolId]
    );
    if (!studentRes.rows.length) {
      return res.status(404).json({ error: "Schüler:in nicht gefunden" });
    }

    const weekStart = mondayOfWeek(refDate);
    const weekEnd = fridayOfWeek(weekStart);

    const entriesRes = await pool.query(
      `
      SELECT le.date, le.subject, le.goal, lr.goal_achieved,
             le.confidence_before, lr.confidence_after, lr.next_step
      FROM log_entries le
      LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
      WHERE le.user_id=$1 AND le.date >= $2 AND le.date <= $3
      ORDER BY le.date ASC, le.subject ASC
    `,
      [studentId, weekStart, weekEnd]
    );

    const weekdayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const rows = entriesRes.rows.map((row) => {
      const dateIso = normalizeIsoDate(row.date) || String(row.date).slice(0, 10);
      const d = new Date(`${dateIso}T12:00:00`);
      let achieved = "○";
      if (row.goal_achieved === "ja") achieved = "✓";
      else if (row.goal_achieved === "teilweise") achieved = "◐";
      else if (row.goal_achieved === "nein") achieved = "✗";

      return {
        date: dateIso,
        weekday: weekdayShort[d.getDay()],
        subject: row.subject,
        goal: row.goal,
        achieved,
        confidenceLabel:
          row.confidence_before != null && row.confidence_after != null
            ? `${row.confidence_before} → ${row.confidence_after}`
            : "–",
        nextStepLabel: row.next_step
          ? LOG_NEXT_STEP_LABELS[row.next_step] || row.next_step
          : "–"
      };
    });

    res.json({
      student: studentRes.rows[0],
      weekStart,
      weekEnd,
      rows
    });
  } catch (err) {
    console.error("❌ /api/teacher/student-week:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

// -------------------------------------------------------
// TEACHER: Stundenplan-Editor
// -------------------------------------------------------
const TIMETABLE_MAX_SLOTS_PER_DAY = 7;

app.get("/api/teacher/timetable", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);
    if (!classId) {
      return res.status(400).json({ error: "classId fehlt" });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ error: "Kein Zugriff auf diese Klasse" });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.status(404).json({ error: "Klasse nicht gefunden" });
    }

    const rowsRes = await pool.query(
      `
      SELECT id, weekday, timeslot, subject, room,
             COALESCE(requires_mid_check, FALSE) AS requires_mid_check
      FROM timetables
      WHERE class_id=$1 AND school_id=$2
      ORDER BY weekday ASC, timeslot ASC
    `,
      [classId, schoolId]
    );

    const weekdays = TIMETABLE_WEEKDAYS;

    const days = weekdays.map((day) => {
      const dayRows = rowsRes.rows.filter((r) => r.weekday === day.id);
      const slots = buildTimetableEditorSlots(dayRows);
      return { ...day, slots };
    });

    res.json({
      classId,
      className: classRes.rows[0].name,
      maxSlotsPerDay: TIMETABLE_MAX_SLOTS_PER_DAY,
      defaultTimeslots: TIMETABLE_DEFAULT_TIMES,
      freeSubject: TIMETABLE_FREE_SUBJECT,
      subjects: LOG_SUBJECTS,
      weekdays,
      days
    });
  } catch (err) {
    console.error("❌ /api/teacher/timetable:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.put("/api/teacher/timetable", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.body.classId);
    const entries = req.body.entries;

    if (!classId) {
      return res.json({ success: false, message: "classId fehlt." });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.json({ success: false, message: "Kein Zugriff auf diese Klasse." });
    }
    if (!Array.isArray(entries)) {
      return res.json({ success: false, message: "Ungültige Daten." });
    }

    const classRes = await pool.query(
      "SELECT id FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const perDay = {};
    const cleaned = [];

    for (const entry of entries) {
      const weekday = Number(entry.weekday);
      const timeslot = String(entry.timeslot || "").trim();
      const subject = String(entry.subject || "").trim();
      const room = String(entry.room || "").trim() || null;
      const requiresMidCheck = !!entry.requiresMidCheck || !!entry.requires_mid_check;

      if (!timeslot && !subject && !room) continue;

      if (timeslot && !subject) continue;

      if (!timeslot) {
        return res.json({
          success: false,
          message: "Zeitslot fehlt bei eingetragener Stunde."
        });
      }

      if (!subject) {
        return res.json({
          success: false,
          message: "Bitte Fach wählen oder „Frei“ markieren."
        });
      }

      if (!isTimetableWeekday(weekday)) {
        return res.json({ success: false, message: "Ungültiger Wochentag." });
      }

      perDay[weekday] = (perDay[weekday] || 0) + 1;
      if (perDay[weekday] > TIMETABLE_MAX_SLOTS_PER_DAY) {
        return res.json({
          success: false,
          message: `Maximal ${TIMETABLE_MAX_SLOTS_PER_DAY} Stunden pro Tag.`
        });
      }

      cleaned.push({
        weekday,
        timeslot,
        subject,
        room,
        requiresMidCheck: isTimetableFreeSubject(subject) ? false : requiresMidCheck
      });
    }

    await pool.query("BEGIN");
    try {
      await pool.query(
        "DELETE FROM timetables WHERE class_id=$1",
        [classId]
      );

      for (const row of cleaned) {
        await pool.query(
          `
          INSERT INTO timetables (class_id, school_id, weekday, timeslot, subject, room, requires_mid_check)
          VALUES ($1,$2,$3,$4,$5,$6,$7)
        `,
          [
            classId,
            schoolId,
            row.weekday,
            row.timeslot,
            row.subject,
            row.room,
            row.requiresMidCheck
          ]
        );
      }

      await pool.query("COMMIT");
    } catch (txErr) {
      await pool.query("ROLLBACK");
      throw txErr;
    }

    res.json({ success: true, saved: cleaned.length });
  } catch (err) {
    console.error("❌ /api/teacher/timetable:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

function activityLevelForDay(entryCount, hasCheck, hasReflection) {
  if (!entryCount) return 0;
  if (hasReflection) return 3;
  if (hasCheck) return 2;
  return 1;
}

// -------------------------------------------------------
// TEACHER: Wochenübersicht Klasse (Heatmap)
// -------------------------------------------------------
app.get("/api/teacher/week", isTeacher, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);
    const refDate =
      (await resolveSchoolDate(req, req.query.weekStart)) ||
      (await resolveSchoolDate(req, req.query.date));

    if (!classId) {
      return res.status(400).json({ error: "classId fehlt" });
    }
    if (!refDate) {
      return res.status(400).json({ error: "Ungültiges Datum" });
    }
    if (!(await teacherCanAccessClass(pool, req.session.user, classId))) {
      return res.status(403).json({ error: "Kein Zugriff auf diese Klasse" });
    }

    const classRes = await pool.query(
      "SELECT id, name FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    if (!classRes.rows.length) {
      return res.status(404).json({ error: "Klasse nicht gefunden" });
    }

    const weekStart = mondayOfWeek(refDate);
    const weekEnd = fridayOfWeek(weekStart);
    const weekNumber = isoWeekNumber(weekStart);

    const startLabel = new Date(`${weekStart}T12:00:00`).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit"
    });
    const endLabel = new Date(`${weekEnd}T12:00:00`).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });

    const weekdayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    const days = [];
    for (let i = 0; i < 5; i++) {
      const dateIso = addDaysIso(weekStart, i);
      const d = new Date(`${dateIso}T12:00:00`);
      days.push({
        date: dateIso,
        weekday: weekdayShort[d.getDay()],
        label: d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" })
      });
    }

    const studentsRes = await pool.query(
      `
      SELECT id, name
      FROM users
      WHERE role='student' AND class_id=$1 AND school_id=$2
      ORDER BY name ASC
    `,
      [classId, schoolId]
    );

    const studentIds = studentsRes.rows.map((s) => s.id);
    const activityMap = {};

    if (studentIds.length) {
      const actRes = await pool.query(
        `
        SELECT
          le.user_id,
          le.date,
          COUNT(le.id)::int AS entry_count,
          BOOL_OR(lc.id IS NOT NULL) AS has_check,
          BOOL_OR(lr.id IS NOT NULL) AS has_reflection
        FROM log_entries le
        LEFT JOIN log_checks lc ON lc.log_entry_id = le.id
        LEFT JOIN log_reflections lr ON lr.log_entry_id = le.id
        WHERE le.user_id = ANY($1::int[])
          AND le.date >= $2
          AND le.date <= $3
        GROUP BY le.user_id, le.date
      `,
        [studentIds, weekStart, weekEnd]
      );

      for (const row of actRes.rows) {
        const dateIso = normalizeIsoDate(row.date) || String(row.date).slice(0, 10);
        const key = `${row.user_id}_${dateIso}`;
        activityMap[key] = {
          entryCount: Number(row.entry_count),
          hasCheck: !!row.has_check,
          hasReflection: !!row.has_reflection,
          level: activityLevelForDay(
            Number(row.entry_count),
            !!row.has_check,
            !!row.has_reflection
          )
        };
      }
    }

    const students = studentsRes.rows.map((student) => {
      const cells = days.map((day) => {
        const key = `${student.id}_${day.date}`;
        const act = activityMap[key] || {
          entryCount: 0,
          hasCheck: false,
          hasReflection: false,
          level: 0
        };
        let detail = "Keine Aktivität";
        if (act.level === 1) detail = `${act.entryCount} Ziel(e) gesetzt`;
        else if (act.level === 2) detail = `${act.entryCount} Ziel(e), Check`;
        else if (act.level === 3) detail = `${act.entryCount} Ziel(e), Reflexion`;

        return {
          date: day.date,
          level: act.level,
          entryCount: act.entryCount,
          hasCheck: act.hasCheck,
          hasReflection: act.hasReflection,
          detail
        };
      });

      return { id: student.id, name: student.name, cells };
    });

    res.json({
      classId,
      className: classRes.rows[0].name,
      weekStart,
      weekEnd,
      weekNumber,
      weekLabel: `KW ${weekNumber} · ${startLabel}. – ${endLabel}`,
      days,
      students,
      legend: [
        { level: 0, label: "Keine Aktivität" },
        { level: 1, label: "Ziel gesetzt" },
        { level: 2, label: "Check" },
        { level: 3, label: "Reflexion" }
      ]
    });
  } catch (err) {
    console.error("❌ /api/teacher/week:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: Charakter-Liste
// -------------------------------------------------------
app.get("/api/student/characterList", isStudent, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    await ensureSystemCatalog(schoolId);

    const r = await pool.query(
      `
      SELECT id, name, image_url
      FROM characters
      WHERE school_id = $1
      ORDER BY id ASC
    `,
      [schoolId]
    );

    res.json(r.rows);
  } catch (err) {
    console.error("❌ /api/student/characterList:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

// Charakter auswählen
app.post("/api/student/selectCharacter", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;
    const characterId = Number(req.body.characterId);

    if (!characterId) {
      return res.json({ success: false, message: "Kein characterId" });
    }

    const allowed = await pool.query(
      `
      SELECT id
      FROM characters
      WHERE id = $1
        AND school_id = $2
    `,
      [characterId, schoolId]
    );
    if (!allowed.rows.length) {
      return res.json({
        success: false,
        message: "Charakter nicht gefunden."
      });
    }

    await pool.query("UPDATE users SET character_id=$1 WHERE id=$2", [
      characterId,
      studentId
    ]);

    res.json({ success: true });
  } catch (err) {
    console.error("❌ /api/student/selectCharacter:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// STUDENT: Uploads für Mission
// -------------------------------------------------------
app.post(
  "/api/student/uploadForMission",
  isStudent,
  upload.single("image"),
  async (req, res) => {
    const { missionId } = req.body;
    const studentId = req.session.user.id;
    const schoolId = req.session.user.school_id;

    const fileName = `uploads/${schoolId}_${studentId}_${missionId}_${Date.now()}_${req.file.originalname}`;

    await r2.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: fileName,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      })
    );

    const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;

    await pool.query(
      `
      INSERT INTO student_uploads (student_id,mission_id,image_url,school_id)
      VALUES ($1,$2,$3,$4)
    `,
      [studentId, missionId, url, schoolId]
    );

    res.json({ success: true, url });
  }
);

// -------------------------------------------------------
// STUDENT: Mission-Liste
// -------------------------------------------------------
app.get("/api/student/missions", isStudent, async (req, res) => {
  const schoolId = req.session.user.school_id;

  const r = await pool.query(
    "SELECT * FROM missions WHERE school_id=$1 ORDER BY id DESC",
    [schoolId]
  );

  res.json(r.rows);
});

// -------------------------------------------------------
// STUDENT: Bonuskarten
// -------------------------------------------------------
app.get("/api/student/rewards", isStudent, async (req, res) => {
  const schoolId = req.session.user.school_id;

  const r = await pool.query(
    "SELECT * FROM bonuscards WHERE school_id=$1 ORDER BY xp ASC",
    [schoolId]
  );

  res.json(r.rows);
});

app.post("/api/student/redeemReward", isStudent, async (req, res) => {
  const studentId = req.session.user.id;
  const schoolId = req.session.user.school_id;
  const { rewardId } = req.body;

  const r = await pool.query(
    "SELECT xp FROM bonuscards WHERE id=$1 AND school_id=$2",
    [rewardId, schoolId]
  );

  if (!r.rows.length)
    return res.json({ success: false, message: "Reward nicht gefunden" });

  const cost = Number(r.rows[0].xp);

  const u = (
    await pool.query("SELECT xp FROM users WHERE id=$1", [studentId])
  ).rows[0];

  if (u.xp < cost)
    return res.json({ success: false, message: "Nicht genug XP" });

  await pool.query(
    "UPDATE users SET xp=xp-$1 WHERE id=$2",
    [cost, studentId]
  );

  res.json({ success: true });
});

// -------------------------------------------------------
// STUDENT – Klassen-Challenge (Klassen-XP + Voting)
//  -> /api/student/classProgress
//  -> /api/student/classVote
// -------------------------------------------------------
function deriveClassRewardRoundStatus(roundRow) {
  if (roundRow.fixed_option_id) {
    return roundRow.is_active === false ? "completed" : "active";
  }
  if (roundRow.is_active === false) {
    return "voting_closed";
  }
  return "voting";
}

async function findClassRewardRoundForSchool(roundId, schoolId) {
  const r = await pool.query(
    `
    SELECT r.*
    FROM class_reward_rounds r
    LEFT JOIN classes c ON c.id = r.class_id
    WHERE r.id = $1 AND (r.school_id = $2 OR c.school_id = $2)
    LIMIT 1
  `,
    [roundId, schoolId]
  );
  return r.rows[0] || null;
}

function adminClassRewardPhaseLabel(roundRow) {
  const status = deriveClassRewardRoundStatus(roundRow);
  if (status === "voting") return "Voting läuft";
  if (status === "voting_closed") return "Voting beendet – Gewinner fehlt";
  if (status === "active") return "Belohnung aktiv – XP sammeln";
  return "Challenge abgeschlossen";
}

function findClassRewardWinningOption(options, fixedOptionId) {
  if (fixedOptionId == null || !Array.isArray(options)) return null;
  const fixed = Number(fixedOptionId);
  return (
    options.find((o) => Number(o.id) === fixed) ||
    options.find((o) => Number(o.reward_id) === fixed) ||
    null
  );
}

async function deleteClassRewardRoundForSchool(roundId, schoolId) {
  const round = await findClassRewardRoundForSchool(roundId, schoolId);
  if (!round) return false;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM class_reward_votes WHERE round_id = $1", [roundId]);
    await client.query(
      "UPDATE class_reward_rounds SET fixed_option_id = NULL WHERE id = $1",
      [roundId]
    );
    await client.query("DELETE FROM class_reward_options WHERE round_id = $1", [roundId]);
    await client.query("DELETE FROM class_reward_rounds WHERE id = $1", [roundId]);
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function finalizeClassRewardRoundByVotes(roundId, schoolId) {
  const roundRow = await findClassRewardRoundForSchool(roundId, schoolId);
  if (!roundRow) {
    return { success: false, message: "Runde nicht gefunden." };
  }
  if (roundRow.fixed_option_id) {
    return { success: false, message: "Gewinner ist bereits festgelegt." };
  }

  const votesRes = await pool.query(
    `
    SELECT o.id, COUNT(v.id)::int AS votes
    FROM class_reward_options o
    LEFT JOIN class_reward_votes v ON v.option_id = o.id
    WHERE o.round_id = $1
    GROUP BY o.id
    ORDER BY COUNT(v.id) DESC, o.id ASC
  `,
    [roundId]
  );
  if (!votesRes.rows.length) {
    return { success: false, message: "Keine Belohnungs-Optionen in dieser Runde." };
  }

  const winner = votesRes.rows[0];
  if (Number(winner.votes) <= 0) {
    return {
      success: false,
      message: "Noch keine Stimmen abgegeben – bitte Gewinner manuell festlegen."
    };
  }

  const nameRes = await pool.query(
    "SELECT name FROM class_reward_options WHERE id = $1",
    [winner.id]
  );

  await pool.query(
    `
    UPDATE class_reward_rounds
    SET fixed_option_id = $1, is_active = TRUE
    WHERE id = $2
  `,
    [winner.id, roundId]
  );

  return {
    success: true,
    optionId: winner.id,
    votes: Number(winner.votes),
    optionName: nameRes.rows[0]?.name || null
  };
}

app.get("/api/student/classProgress", isStudent, async (req, res) => {
  try {
    const user = req.session.user;
    if (!user) {
      return res.json({ success: false, message: "Nicht eingeloggt." });
    }

    const classId  = user.class_id;
    const schoolId = user.school_id;

    if (!classId) {
      return res.json({
        success: false,
        message: "Keine Klasse zugeordnet."
      });
    }

    // Klasse + Klassen-XP
    const classRes = await pool.query(
      "SELECT id,name FROM classes WHERE id=$1 AND school_id=$2",
      [classId, schoolId]
    );
    const clsRow  = classRes.rows[0] || null;
    const totalXP = await getClassTotalXP(classId, schoolId);

    const cls = clsRow
      ? { id: clsRow.id, name: clsRow.name, total_xp: totalXP }
      : { id: classId, name: "Unbekannte Klasse", total_xp: totalXP };

    // letzte Voting-Runde dieser Klasse
    const roundRes = await pool.query(
      `
      SELECT r.*
      FROM class_reward_rounds r
      LEFT JOIN classes c ON c.id = r.class_id
      WHERE r.class_id=$1 AND (r.school_id=$2 OR c.school_id=$2)
      ORDER BY r.created_at DESC
      LIMIT 1
      `,
      [classId, schoolId]
    );

    if (!roundRes.rows.length) {
      return res.json({
        success: true,
        class: cls,
        round: null,
        options: [],
        votes: [],
        myVote: null
      });
    }

    const roundRow = roundRes.rows[0];
    const status = deriveClassRewardRoundStatus(roundRow);

    if (status === "completed") {
      return res.json({
        success: true,
        class: cls,
        round: null,
        options: [],
        votes: [],
        myVote: null
      });
    }

    const round = {
      id: roundRow.id,
      title: roundRow.title,
      status,
      // WICHTIG: Option-ID, nicht Reward-ID
      selected_option_id: roundRow.fixed_option_id,
      // Ziel-XP der Runde (wie im Admin-Panel)
      xp_required: roundRow.target_xp || 0
    };

    // Optionen inkl. xp_required aus class_rewards (falls vorhanden)
    const optRes = await pool.query(
      `
      SELECT
        o.id,
        o.round_id,
        o.reward_id,
        o.name,
        COALESCE(
          NULLIF(TRIM(o.image_url), ''),
          NULLIF(TRIM(cr_direct.image_url), ''),
          NULLIF(TRIM(cr_by_name.image_url), '')
        ) AS image_url,
        COALESCE(cr_direct.xp_required, cr_by_name.xp_required) AS xp_required
      FROM class_reward_options o
      INNER JOIN class_reward_rounds rr ON rr.id = o.round_id
      LEFT JOIN class_rewards cr_direct ON cr_direct.id = o.reward_id
      LEFT JOIN class_rewards cr_by_name
        ON o.reward_id IS NULL
        AND cr_by_name.school_id = rr.school_id
        AND cr_by_name.name = o.name
      WHERE o.round_id=$1
      ORDER BY o.id ASC
      `,
      [roundRow.id]
    );

    const options = optRes.rows.map(o => ({
      id:          o.id,
      round_id:    o.round_id,
      reward_id:   o.reward_id,
      name:        o.name,
      image_url:   publicImageUrl(o.image_url),
      // fallback: wenn Reward keine eigene XP hat → Rundenziel
      xp_required: o.xp_required || round.xp_required || 0
    }));

    // Stimmen pro OPTION (nicht mehr pro reward_id)
    const votesRes = await pool.query(
      `
      SELECT
        o.id AS option_id,
        COUNT(v.id) AS votes
      FROM class_reward_options o
      LEFT JOIN class_reward_votes v
        ON v.option_id = o.id
      WHERE o.round_id=$1
      GROUP BY o.id
      `,
      [roundRow.id]
    );

    const votes = votesRes.rows.map(v => ({
      option_id: v.option_id,
      votes: Number(v.votes)
    }));

    // eigene Stimme → option_id
    const myVoteRes = await pool.query(
      `
      SELECT option_id
      FROM class_reward_votes
      WHERE round_id=$1 AND student_id=$2
      LIMIT 1
      `,
      [roundRow.id, user.id]
    );

    const myVote = myVoteRes.rows.length
      ? myVoteRes.rows[0].option_id
      : null;

    return res.json({
      success: true,
      class: cls,
      round,
      options,
      votes,
      myVote
    });
  } catch (err) {
    console.error("❌ /api/student/classProgress ERROR:", err);
    return res.json({
      success: false,
      message: "Serverfehler beim Laden der Klassen-Challenge."
    });
  }
});

// ======================================================
// STUDENT VOTING – 1x Stimme, nicht änderbar
// ======================================================
app.post("/api/student/classVote", isStudent, async (req, res) => {
  try {
    const studentId = req.session.user.id;
    const schoolId  = req.session.user.school_id;
    const { roundId, optionId } = req.body;

    // 1) Runde prüfen
    const r = await pool.query(
      "SELECT * FROM class_reward_rounds WHERE id=$1 AND school_id=$2",
      [roundId, schoolId]
    );
    if (!r.rows.length) {
      return res.json({ success: false, message: "Runde nicht gefunden." });
    }

    const roundRow = r.rows[0];

    if (roundRow.fixed_option_id) {
      return res.json({ success: false, message: "Voting ist beendet." });
    }

    if (!roundRow.is_active) {
      return res.json({ success: false, message: "Voting ist beendet." });
    }

    // 2) Prüfen: hat der Schüler schon abgestimmt?
    const existing = await pool.query(
      `
      SELECT id
      FROM class_reward_votes
      WHERE round_id=$1 AND student_id=$2
      `,
      [roundId, studentId]
    );

    if (existing.rows.length > 0) {
      return res.json({
        success: false,
        message: "Du hast bereits abgestimmt."
      });
    }

    // 3) Option prüfen
    const opt = await pool.query(
      `
      SELECT id, reward_id
      FROM class_reward_options
      WHERE id=$1 AND round_id=$2
      LIMIT 1
      `,
      [optionId, roundId]
    );

    if (!opt.rows.length) {
      return res.json({
        success: false,
        message: "Option ungültig."
      });
    }

    const rewardId = opt.rows[0].reward_id || null;

    // 4) Stimme speichern – einmalig
    await pool.query(
      `
      INSERT INTO class_reward_votes (round_id, student_id, option_id, reward_id)
      VALUES ($1,$2,$3,$4)
      `,
      [roundId, studentId, optionId, rewardId]
    );

    return res.json({ success: true });

  } catch (err) {
    console.error("❌ classVote ERROR:", err);
    return res.json({
      success: false,
      message: "Serverfehler bei der Abstimmung."
    });
  }
});


// -------------------------------------------------------
// ADMIN – Klassenfortschritt & Voting
// -------------------------------------------------------
app.get("/api/admin/class-progress", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const classId = Number(req.query.classId);

    if (!classId) {
      return res.json({ success: false, message: "classId fehlt" });
    }

    const totalXP = await getClassTotalXP(classId, schoolId);

    const roundRes = await pool.query(
      `
    SELECT r.*
    FROM class_reward_rounds r
    LEFT JOIN classes c ON c.id = r.class_id
    WHERE r.class_id=$1 AND (r.school_id=$2 OR c.school_id=$2)
    ORDER BY r.created_at DESC
    LIMIT 1
  `,
      [classId, schoolId]
    );

    if (!roundRes.rows.length) {
      return res.json({
        success: true,
        classId,
        total_xp: totalXP,
        round: null,
        options: []
      });
    }

    const round = roundRes.rows[0];
    const roundStatus = deriveClassRewardRoundStatus(round);

    const optRes = await pool.query(
      `
    SELECT
      o.id,
      o.reward_id,
      o.name,
      COALESCE(
        NULLIF(TRIM(o.image_url), ''),
        NULLIF(TRIM(cr_direct.image_url), ''),
        NULLIF(TRIM(cr_by_name.image_url), '')
      ) AS image_url,
      COUNT(v.id) AS votes
    FROM class_reward_options o
    INNER JOIN class_reward_rounds rr ON rr.id = o.round_id
    LEFT JOIN class_rewards cr_direct ON cr_direct.id = o.reward_id
    LEFT JOIN class_rewards cr_by_name
      ON o.reward_id IS NULL
      AND cr_by_name.school_id = rr.school_id
      AND cr_by_name.name = o.name
    LEFT JOIN class_reward_votes v ON v.option_id = o.id
    WHERE o.round_id=$1
    GROUP BY o.id, o.reward_id, o.name, o.image_url, cr_direct.image_url, cr_by_name.image_url
    ORDER BY o.id ASC
    `,
      [round.id]
    );

    const hasReachedTarget = totalXP >= round.target_xp;
    const phase = adminClassRewardPhaseLabel(round);

    res.json({
      success: true,
      classId,
      total_xp: totalXP,
      round: {
        id: round.id,
        title: round.title,
        target_xp: round.target_xp,
        is_active: round.is_active,
        fixed_option_id: round.fixed_option_id,
        hasReachedTarget,
        phase,
        status: roundStatus
      },
      hasCompletedRound: roundStatus === "completed",
      options: optRes.rows.map((o) => ({
        id: o.id,
        reward_id: o.reward_id,
        name: o.name,
        image_url: publicImageUrl(o.image_url),
        votes: Number(o.votes),
        is_selected:
          round.fixed_option_id != null &&
          (Number(round.fixed_option_id) === Number(o.id) ||
            Number(round.fixed_option_id) === Number(o.reward_id))
      }))
    });
  } catch (err) {
    console.error("❌ /api/admin/class-progress:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Laden." });
  }
});

// Neue Voting-Runde starten
app.post("/api/admin/class-reward-round", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user?.school_id;
    if (!schoolId) {
      return res.json({
        success: false,
        message: "Keine Schule in der Sitzung – bitte neu einloggen."
      });
    }

    const { classId, title, targetXp } = req.body;
    const cId = Number(classId);
    const tXp = Number(targetXp);

    if (!cId || !Number.isFinite(tXp) || tXp <= 0) {
      return res.json({
        success: false,
        message: "Bitte Klasse und Ziel-XP (größer als 0) angeben."
      });
    }

    const classCheck = await pool.query(
      "SELECT id FROM classes WHERE id = $1 AND school_id = $2",
      [cId, schoolId]
    );
    if (!classCheck.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `
        UPDATE class_reward_rounds r
        SET is_active = FALSE
        FROM classes c
        WHERE r.class_id = c.id
          AND r.class_id = $1
          AND (r.school_id = $2 OR c.school_id = $2)
      `,
        [cId, schoolId]
      );

      const ins = await client.query(
        `
        INSERT INTO class_reward_rounds (class_id, school_id, title, target_xp, is_active)
        VALUES ($1, $2, $3, $4, TRUE)
        RETURNING id
      `,
        [cId, schoolId, title?.trim() || "Voting-Runde", tXp]
      );

      await client.query("COMMIT");
      res.json({ success: true, roundId: ins.rows[0].id });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("❌ class-reward-round start:", err);
    res.status(500).json({
      success: false,
      message: "Serverfehler beim Starten der Runde."
    });
  }
});

// -------------------------------------------------------
// ADMIN – Klassenbelohnungen (Reward-Liste für Challenges)
// -------------------------------------------------------
let uploadedClassRewardImageUrl = null;

// Alle Klassenbelohnungen abrufen
app.get("/api/class/rewards", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user?.school_id;
    if (!schoolId) {
      return res.status(400).json({
        success: false,
        message: "Keine Schule in der Sitzung – bitte neu einloggen."
      });
    }

    // Orphans zurückholen: NULL oder Schule ohne Klassen (z.B. leeres ADSZ-Backfill)
    await pool.query(
      `
      UPDATE class_rewards cr
      SET school_id = $1
      WHERE cr.school_id IS NULL
         OR (
           cr.school_id IS DISTINCT FROM $1
           AND NOT EXISTS (
             SELECT 1 FROM classes c WHERE c.school_id = cr.school_id
           )
         )
      `,
      [schoolId]
    );

    const r = await pool.query(
      `
      SELECT id, name, xp_required AS xp, image_url
      FROM class_rewards
      WHERE school_id = $1
      ORDER BY xp_required ASC NULLS LAST, name ASC
      `,
      [schoolId]
    );

    res.json(r.rows);
  } catch (err) {
    console.error("❌ /api/class/rewards:", err);
    res.status(500).json({
      success: false,
      message: "Klassenbelohnungen konnten nicht geladen werden."
    });
  }
});

// Neue Klassenbelohnung anlegen
// VARIANTE C: xp ODER xpRequired ODER xp_required
app.post("/api/class/rewards", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user?.school_id;
    if (!schoolId) {
      return res.json({
        success: false,
        message: "Keine Schule in der Sitzung – bitte neu einloggen."
      });
    }

    const { name, xp, xpRequired, xp_required, imageUrl } = req.body;

    const xpVal = Number(
      xp !== undefined
        ? xp
        : xpRequired !== undefined
          ? xpRequired
          : xp_required
    );

    if (!name || !xpVal) {
      return res.json({ success: false, message: "name oder xp fehlt" });
    }

    const ins = await pool.query(
      `
      INSERT INTO class_rewards (name,xp_required,image_url,school_id)
      VALUES ($1,$2,$3,$4)
      RETURNING id
      `,
      [name, xpVal, imageUrl || null, schoolId]
    );

    res.json({ success: true, id: ins.rows[0].id });
  } catch (err) {
    console.error("❌ POST /api/class/rewards:", err);
    res.status(500).json({
      success: false,
      message: "Klassenbelohnung konnte nicht gespeichert werden."
    });
  }
});

// Bild-Upload für Klassenbelohnung
app.post(
  "/api/class/rewards/upload",
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    if (!req.file) return res.json({ success: false });

    const schoolId = req.session.user.school_id;
    const fileName = `class_rewards/${schoolId}_${Date.now()}_${req.file.originalname}`;

    await r2.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: fileName,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      })
    );

    const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
    uploadedClassRewardImageUrl = url;

    res.json({ success: true, url });
  }
);

// Klassenbelohnung löschen
app.delete("/api/class/rewards/:id", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const rewardId = Number(req.params.id);

  try {
    const r = await pool.query(
      "SELECT image_url FROM class_rewards WHERE id=$1 AND school_id=$2",
      [rewardId, schoolId]
    );

    if (r.rows.length && r.rows[0].image_url) {
      const prefix = (process.env.R2_PUBLIC_URL || "") + "/";
      const key = r.rows[0].image_url.replace(prefix, "");

      try {
        await r2.send(
          new DeleteObjectCommand({
            Bucket: process.env.R2_BUCKET,
            Key: key
          })
        );
      } catch (err) {
        console.error("R2 delete error (class_reward)", err);
      }
    }

    await pool.query(
      "DELETE FROM class_rewards WHERE id=$1 AND school_id=$2",
      [rewardId, schoolId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("Error deleting class_reward", err);
    res
      .status(500)
      .json({ success: false, message: "Fehler beim Löschen der Klassenbelohnung" });
  }
});

// Upload für Voting-Option
app.post(
  "/api/admin/class-reward-option/upload",
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    if (!req.file) return res.json({ success: false });

    const schoolId = req.session.user.school_id;
    const fileName = `class_rewards/${schoolId}_${Date.now()}_${req.file.originalname}`;

    await r2.send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: fileName,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    }));

    const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
    uploadedClassRewardImageUrl = url;

    res.json({ success: true, url });
  }
);

// Option hinzufügen – jetzt wahlweise mit rewardId oder mit Name/Bild
app.post("/api/admin/class-reward-option", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const { roundId, name, imageUrl, rewardId } = req.body;

  const rId = Number(roundId);
  const rewId = rewardId ? Number(rewardId) : null;

  if (!rId) {
    return res.json({ success: false, message: "roundId fehlt" });
  }

  let finalName = name || null;
  let finalImageUrl = imageUrl || uploadedClassRewardImageUrl || null;
  let finalRewardId = rewId;

  // Falls rewardId gesetzt ist, Daten aus class_rewards übernehmen
  if (rewId) {
    const r = await pool.query(
      "SELECT id,name,image_url FROM class_rewards WHERE id=$1 AND school_id=$2",
      [rewId, schoolId]
    );

    if (!r.rows.length) {
      return res.json({ success: false, message: "Klassenbelohnung nicht gefunden" });
    }

    finalRewardId = r.rows[0].id;
    if (!finalName) finalName = r.rows[0].name;
    if (!finalImageUrl) finalImageUrl = r.rows[0].image_url;
  }

  if (!finalName) {
    return res.json({
      success: false,
      message: "name oder rewardId fehlt"
    });
  }

  const ins = await pool.query(`
    INSERT INTO class_reward_options (round_id,reward_id,name,image_url)
    VALUES ($1,$2,$3,$4)
    RETURNING id
  `, [rId, finalRewardId, finalName, finalImageUrl]);

  uploadedClassRewardImageUrl = null;

  res.json({ success: true, optionId: ins.rows[0].id });
});

// Voting stoppen → Mehrheit auswerten, Gewinner festlegen, Challenge starten
app.post("/api/admin/class-reward-round/:id/stop", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    const result = await finalizeClassRewardRoundByVotes(id, schoolId);
    if (!result.success) {
      return res.json(result);
    }
    res.json(result);
  } catch (err) {
    console.error("❌ class-reward-round stop:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Stoppen." });
  }
});

// Gewinner fixieren → Challenge startet (XP sammeln)
app.post("/api/admin/class-reward-round/:id/fix", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const id = Number(req.params.id);
  const { optionId } = req.body;
  const oId = Number(optionId);

  if (!id || !oId) {
    return res.json({ success: false, message: "roundId/optionId fehlt" });
  }

  try {
    const round = await findClassRewardRoundForSchool(id, schoolId);
    if (!round) {
      return res.json({ success: false, message: "Runde nicht gefunden." });
    }

    const opt = await pool.query(
      `
      SELECT o.id
      FROM class_reward_options o
      WHERE o.id = $1 AND o.round_id = $2
    `,
      [oId, id]
    );
    if (!opt.rows.length) {
      return res.json({ success: false, message: "Option gehört nicht zu dieser Runde." });
    }

    await pool.query(
      `
      UPDATE class_reward_rounds
      SET fixed_option_id = $1, is_active = TRUE
      WHERE id = $2
    `,
      [oId, id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("❌ class-reward-round fix:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Speichern." });
  }
});

// Voting per Mehrheit abschließen
app.post("/api/admin/class-reward-round/:id/finalize", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const roundId = Number(req.params.id);
    const result = await finalizeClassRewardRoundByVotes(roundId, schoolId);
    if (!result.success) {
      return res.json(result);
    }
    res.json(result);
  } catch (err) {
    console.error("❌ class-reward-round finalize:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Abschließen." });
  }
});

// Aktive Challenge beenden (Ziel erreicht / manuell) – verschwindet bei Schüler:innen
app.post("/api/admin/class-reward-round/:id/complete", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    const round = await findClassRewardRoundForSchool(id, schoolId);

    if (!round) {
      return res.json({ success: false, message: "Runde nicht gefunden." });
    }
    if (!round.fixed_option_id) {
      return res.json({
        success: false,
        message: "Noch kein Gewinner festgelegt – zuerst Voting abschließen."
      });
    }

    await pool.query(
      `
      UPDATE class_reward_rounds
      SET is_active = FALSE
      WHERE id = $1
    `,
      [id]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("❌ class-reward-round complete:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Abschließen." });
  }
});

// Voting-Runde komplett löschen
async function handleDeleteClassRewardRound(req, res) {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    const deleted = await deleteClassRewardRoundForSchool(id, schoolId);
    if (!deleted) {
      return res.json({ success: false, message: "Runde nicht gefunden." });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE class-reward-round:", err);
    res.status(500).json({ success: false, message: "Serverfehler beim Löschen." });
  }
}

app.delete("/api/admin/class-reward-round/:id", isAdmin, handleDeleteClassRewardRound);
app.post("/api/admin/class-reward-round/:id/delete", isAdmin, handleDeleteClassRewardRound);
app.post("/api/admin/class-reward-round/:id/abort", isAdmin, handleDeleteClassRewardRound);

// -------------------------------------------------------
// ADMIN – Klassen
// -------------------------------------------------------
app.get("/api/class", isTeacher, async (req, res) => {
  try {
    const user = req.session.user;
    const schoolId = user?.school_id;
    if (!schoolId) {
      return res.status(400).json({
        success: false,
        message: "Keine Schule in der Sitzung – bitte neu einloggen."
      });
    }

    const rows = await listAccessibleClasses(pool, user);
    res.json(
      rows.map((c) => ({
        id: c.id,
        name: c.name,
        activeLevels: normalizeActiveLevels(c.activeLevels),
        accessLocked: c.accessLocked === true,
        featureModules: normalizeFeatureModules(c.featureModules)
      }))
    );
  } catch (err) {
    console.error("❌ /api/class:", err);
    res.status(500).json({
      success: false,
      message: "Klassen konnten nicht geladen werden."
    });
  }
});

app.post("/api/class", isAdmin, async (req, res) => {
  const { name } = req.body;
  const schoolId = req.session.user.school_id;

  if (!name) return res.json({ success: false });

  await pool.query(`
    INSERT INTO classes (name,school_id)
    VALUES ($1,$2)
    ON CONFLICT (name,school_id) DO NOTHING
  `, [name, schoolId]);

  res.json({ success: true });
});

app.patch("/api/class/:id", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const id = Number(req.params.id);
    const hasName = Object.prototype.hasOwnProperty.call(req.body || {}, "name");
    const hasLock = Object.prototype.hasOwnProperty.call(req.body || {}, "accessLocked");
    if (!hasName && !hasLock) {
      return res.json({ success: false, message: "Keine Änderung angegeben." });
    }

    const sets = [];
    const params = [];
    if (hasName) {
      const name = String(req.body.name || "").trim();
      if (!name) return res.json({ success: false, message: "Name darf nicht leer sein." });
      params.push(name);
      sets.push(`name = $${params.length}`);
    }
    if (hasLock) {
      params.push(req.body.accessLocked === true);
      sets.push(`access_locked = $${params.length}`);
    }
    params.push(id, schoolId);
    const r = await pool.query(
      `
      UPDATE classes
      SET ${sets.join(", ")}
      WHERE id = $${params.length - 1} AND school_id = $${params.length}
      RETURNING id, name, COALESCE(access_locked, FALSE) AS access_locked
    `,
      params
    );
    if (!r.rows.length) return res.json({ success: false, message: "Klasse nicht gefunden." });
    res.json({
      success: true,
      class: {
        id: r.rows[0].id,
        name: r.rows[0].name,
        accessLocked: r.rows[0].access_locked === true
      }
    });
  } catch (err) {
    if (err.code === "23505") {
      return res.json({ success: false, message: "Eine Klasse mit diesem Namen existiert bereits." });
    }
    console.error("❌ PATCH /api/class/:id:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.delete("/api/class/:id", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const id = Number(req.params.id);

  await pool.query(
    "DELETE FROM users WHERE class_id=$1 AND role='student' AND school_id=$2",
    [id, schoolId]
  );

  await pool.query(
    "DELETE FROM classes WHERE id=$1 AND school_id=$2",
    [id, schoolId]
  );

  res.json({ success: true });
});

// -------------------------------------------------------
// ADMIN – Schüler:innen
// -------------------------------------------------------
app.get("/api/student", isAdmin, async (req, res) => {
  const { classId } = req.query;
  const schoolId = req.session.user.school_id;

  if (!classId) return res.json([]);

  const classXp = await getClassTotalXP(classId, schoolId);

  const r = await pool.query(
    `
    SELECT
      u.id,
      u.name,
      u.password,
      u.temp_password,
      u.xp,
      u.freedom_rank,
      COALESCE(u.first_login, FALSE) AS first_login,
      COALESCE(
        (
          SELECT SUM(t.amount)
          FROM xp_transactions t
          WHERE t.student_id = u.id
            AND t.amount > 0
        ),
        u.xp
      ) AS earned_xp
    FROM users u
    WHERE u.role = 'student'
      AND u.class_id = $1
      AND u.school_id = $2
    ORDER BY u.name ASC
  `,
    [classId, schoolId]
  );
  r.rows.sort((a, b) =>
    String(a.name || "").localeCompare(String(b.name || ""), "de", { numeric: true, sensitivity: "base" })
  );

  const students = r.rows.map((row) => {
    const rank = serializeFreedomRank(row.freedom_rank);
    const firstLogin = !!row.first_login;
    return {
      id: row.id,
      name: row.name,
      firstLogin,
      // Einmalpasswort nur sichtbar, solange first_login noch aktiv ist
      password: otpForDisplay(row),
      xp: Number(row.xp || 0),
      earnedXp: Number(row.earned_xp || 0),
      freedomRank: rank.id,
      freedomRankLabel: rank.label,
      freedomRankIcon: rank.icon,
      freedomRankColor: rank.color,
      freedomRankSymbol: rank.symbol
    };
  });

  res.json({
    students,
    classXp,
    freedomRanks: FREEDOM_RANKS.map(serializeFreedomRank)
  });
});

app.patch("/api/student/:id/freedom-rank", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const adminId = req.session.user.id;
    if (String(req.params.id) === "me") {
      return res.status(403).json({
        success: false,
        message: "Freiheitsränge setzt nur die Lehrkraft für Schüler:innen."
      });
    }
    const studentId = Number(req.params.id);
    const nextRank = String(req.body?.freedomRank || req.body?.freedom_rank || "").trim();

    if (!Number.isFinite(studentId)) {
      return res.status(400).json({ success: false, message: "Ungültige Schüler-ID." });
    }
    if (!isValidFreedomRank(nextRank)) {
      return res.status(400).json({
        success: false,
        message: "Ungültiges Level.",
        allowed: FREEDOM_RANK_IDS
      });
    }

    const existing = await pool.query(
      `
      SELECT id, freedom_rank, xp
      FROM users
      WHERE id = $1
        AND school_id = $2
        AND role = 'student'
      LIMIT 1
    `,
      [studentId, schoolId]
    );

    if (!existing.rows.length) {
      return res.status(404).json({ success: false, message: "Schüler:in nicht gefunden." });
    }

    const prevRank = existing.rows[0].freedom_rank || FREEDOM_RANK_DEFAULT;
    const prevXp = Number(existing.rows[0].xp || 0);

    if (prevRank === nextRank) {
      const rank = serializeFreedomRank(nextRank);
      return res.json({
        success: true,
        unchanged: true,
        studentId,
        freedomRank: rank,
        xp: prevXp,
        message: "Level unverändert."
      });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const upd = await client.query(
        `
        UPDATE users
        SET freedom_rank = $1,
            freedom_rank_updated_at = NOW(),
            freedom_rank_updated_by = $2
        WHERE id = $3
          AND school_id = $4
          AND role = 'student'
        RETURNING id, freedom_rank, xp
      `,
        [nextRank, adminId, studentId, schoolId]
      );

      await client.query(
        `
        INSERT INTO freedom_rank_history
          (school_id, student_id, previous_rank, new_rank, changed_by)
        VALUES ($1, $2, $3, $4, $5)
      `,
        [schoolId, studentId, prevRank, nextRank, adminId]
      );

      await client.query("COMMIT");

      const row = upd.rows[0];
      res.json({
        success: true,
        studentId: row.id,
        previousRank: prevRank,
        freedomRank: serializeFreedomRank(row.freedom_rank),
        xp: Number(row.xp || 0),
        xpUnchanged: Number(row.xp || 0) === prevXp,
        message: "Level gespeichert."
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("❌ PATCH /api/student/:id/freedom-rank:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// ADMIN – Passwortkarten: nur offene Einmalpasswörter (first_login)
// -------------------------------------------------------
app.get("/api/exportPasswords", isAdmin, async (req, res) => {
  try {
    const classId = Number(req.query.classId);
    const schoolId = req.session.user.school_id;
    if (!classId) return res.json([]);

    const r = await pool.query(
      `
      SELECT id, name, password, temp_password,
             COALESCE(first_login, FALSE) AS first_login
      FROM users
      WHERE role = 'student'
        AND class_id = $1
        AND school_id = $2
        AND COALESCE(first_login, FALSE) = TRUE
      ORDER BY name ASC
    `,
      [classId, schoolId]
    );

    res.json(
      r.rows.map((row) => ({
        id: row.id,
        name: row.name,
        password: otpForDisplay(row)
      }))
    );
  } catch (err) {
    console.error("❌ GET /api/exportPasswords:", err);
    res.status(500).json([]);
  }
});

app.post("/api/student/reissuePasswords", isAdmin, async (req, res) => {
  try {
    const classId = Number(req.body.classId);
    const schoolId = req.session.user.school_id;
    if (!classId) {
      return res.json({ success: false, message: "classId fehlt." });
    }

    const classOk = await pool.query(
      `SELECT id FROM classes WHERE id = $1 AND school_id = $2`,
      [classId, schoolId]
    );
    if (!classOk.rows.length) {
      return res.json({ success: false, message: "Klasse nicht gefunden." });
    }

    const studentsRes = await pool.query(
      `
      SELECT id, name
      FROM users
      WHERE role = 'student'
        AND class_id = $1
        AND school_id = $2
      ORDER BY name ASC
    `,
      [classId, schoolId]
    );

    const issued = [];
    for (const student of studentsRes.rows) {
      const temporaryPassword = generateTempPassword();
      const hashed = await hashPassword(temporaryPassword);
      await pool.query(
        `
        UPDATE users
        SET password = $1, first_login = TRUE, temp_password = $4
        WHERE id = $2 AND school_id = $3 AND role = 'student'
      `,
        [hashed, student.id, schoolId, temporaryPassword]
      );
      issued.push({
        id: student.id,
        name: student.name,
        password: temporaryPassword
      });
    }

    res.json({ success: true, students: issued });
  } catch (err) {
    console.error("❌ POST /api/student/reissuePasswords:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.post("/api/student", isAdmin, async (req, res) => {
  const { name, classId } = req.body;
  const schoolId = req.session.user.school_id;

  if (!name || !classId)
    return res.json({ success: false });

  const temporaryPassword = generateTempPassword();
  const hashed = await hashPassword(temporaryPassword);

  await pool.query(`
    INSERT INTO users (name,password,role,class_id,school_id,xp,first_login,freedom_rank,temp_password)
    VALUES ($1,$2,'student',$3,$4,0,TRUE,$5,$6)
  `, [name, hashed, classId, schoolId, FREEDOM_RANK_DEFAULT, temporaryPassword]);

  res.json({ success: true, temporaryPassword, firstLogin: true });
});

app.delete("/api/student/:id", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;

  await pool.query(
    "DELETE FROM users WHERE id=$1 AND school_id=$2",
    [req.params.id, schoolId]
  );

  res.json({ success: true });
});

app.post("/api/student/resetPassword", isAdmin, async (req, res) => {
  const { studentId } = req.body;
  const schoolId = req.session.user.school_id;

  if (!studentId)
    return res.json({ success: false, message: "studentId fehlt" });

  const newPassword = generateTempPassword();
  const hashed = await hashPassword(newPassword);

  const r = await pool.query(`
    UPDATE users
    SET password=$1, first_login=TRUE, temp_password=$4
    WHERE id=$2 AND school_id=$3 AND role='student'
    RETURNING id, name
  `, [hashed, studentId, schoolId, newPassword]);

  if (!r.rows.length)
    return res.json({ success: false, message: "Schüler:in nicht gefunden" });

  res.json({
    success: true,
    temporaryPassword: newPassword,
    password: newPassword,
    studentName: r.rows[0].name,
    firstLogin: true
  });
});

// -------------------------------------------------------
// XP VERGABE
// -------------------------------------------------------
async function logXP(studentId, amount, missionId, source, adminId, schoolId) {
  await pool.query(`
    INSERT INTO xp_transactions (student_id,amount,mission_id,source,awarded_by,school_id)
    VALUES ($1,$2,$3,$4,$5,$6)
  `, [studentId, amount, missionId, source, adminId, schoolId]);
}

app.post("/api/xp", isAdmin, async (req, res) => {
  const { studentId, xp } = req.body;

  const delta = Number(xp);
  const adminId = req.session.user.id;
  const schoolId = req.session.user.school_id;

  await pool.query(
    "UPDATE users SET xp=xp+$1 WHERE id=$2",
    [delta, studentId]
  );

  await logXP(studentId, delta, null, "direct", adminId, schoolId);
  await updateStudentLevel(studentId);

  res.json({ success: true });
});

app.post("/api/xpmission", isAdmin, async (req, res) => {
  const { studentId, missionId } = req.body;

  const adminId = req.session.user.id;
  const schoolId = req.session.user.school_id;

  const m = await pool.query(`
    SELECT xp
    FROM missions
    WHERE id=$1 AND school_id=$2
  `, [missionId, schoolId]);

  if (!m.rows.length)
    return res.json({ success: false });

  const xp = m.rows[0].xp;

  await pool.query(
    "UPDATE users SET xp=xp+$1 WHERE id=$2",
    [xp, studentId]
  );

  await logXP(studentId, xp, missionId, "mission", adminId, schoolId);
  await updateStudentLevel(studentId);

  res.json({ success: true });
});

// -------------------------------------------------------
// ADMIN – Missionen
// -------------------------------------------------------
let uploadedMissionImageUrl = null;

app.post(
  "/api/missions/upload",
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    if (!req.file) return res.json({ success: false });

    const schoolId = req.session.user.school_id;
    const fileName = `missions/${schoolId}_${Date.now()}_${req.file.originalname}`;

    await r2.send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: fileName,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    }));

    const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
    uploadedMissionImageUrl = url;

    res.json({ success: true, url });
  }
);

app.post("/api/missions", isAdmin, async (req, res) => {
  const { name, xp, imageUrl, requireUpload } = req.body;

  const schoolId = req.session.user.school_id;

  await pool.query(`
    INSERT INTO missions (name,xp,image_url,require_upload,school_id)
    VALUES ($1,$2,$3,$4,$5)
  `, [
    name,
    Number(xp),
    imageUrl || uploadedMissionImageUrl,
    !!requireUpload,
    schoolId
  ]);

  uploadedMissionImageUrl = null;

  res.json({ success: true });
});

app.get("/api/missions", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;

  const r = await pool.query(`
    SELECT *
    FROM missions
    WHERE school_id=$1
    ORDER BY id DESC
  `, [schoolId]);

  res.json(r.rows);
});

app.delete("/api/missions/:id", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const missionId = Number(req.params.id);

  const r = await pool.query(`
    SELECT image_url
    FROM missions
    WHERE id=$1 AND school_id=$2
  `, [missionId, schoolId]);

  if (r.rows.length && r.rows[0].image_url) {
    const prefix = process.env.R2_PUBLIC_URL + "/";
    const key = r.rows[0].image_url.replace(prefix, "");

    try {
      await r2.send(new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key
      }));
    } catch (err) {}
  }

  await pool.query(
    "DELETE FROM student_uploads WHERE mission_id=$1 AND school_id=$2",
    [missionId, schoolId]
  );

  await pool.query(
    "UPDATE xp_transactions SET mission_id=NULL WHERE mission_id=$1 AND school_id=$2",
    [missionId, schoolId]
  );

  await pool.query(
    "DELETE FROM missions WHERE id=$1 AND school_id=$2",
    [missionId, schoolId]
  );

  res.json({ success: true });
});

// -------------------------------------------------------
// ADMIN – Bonuskarten
// -------------------------------------------------------
let uploadedBonusImageUrl = null;

app.post(
  "/api/bonus/upload",
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    if (!req.file) return res.json({ success: false });

    const schoolId = req.session.user.school_id;
    const fileName = `bonuscards/${schoolId}_${Date.now()}_${req.file.originalname}`;

    await r2.send(new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: fileName,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    }));

    const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
    uploadedBonusImageUrl = url;

    res.json({ success: true, url });
  }
);

app.post("/api/bonus", isAdmin, async (req, res) => {
  const { name, xp, imageUrl } = req.body;
  const schoolId = req.session.user.school_id;

  await pool.query(`
    INSERT INTO bonuscards (name,xp,image_url,school_id)
    VALUES ($1,$2,$3,$4)
  `, [name, Number(xp), imageUrl || uploadedBonusImageUrl, schoolId]);

  uploadedBonusImageUrl = null;

  res.json({ success: true });
});

app.get("/api/bonus", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;

  const r = await pool.query(`
    SELECT *
    FROM bonuscards
    WHERE school_id=$1
    ORDER BY id DESC
  `, [schoolId]);

  res.json(r.rows);
});

app.delete("/api/bonus/:id", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const bonusId = Number(req.params.id);

  const r = await pool.query(`
    SELECT image_url
    FROM bonuscards
    WHERE id=$1 AND school_id=$2
  `, [bonusId, schoolId]);

  if (r.rows.length && r.rows[0].image_url) {
    const prefix = process.env.R2_PUBLIC_URL + "/";
    const key = r.rows[0].image_url.replace(prefix, "");

    try {
      await r2.send(new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key
      }));
    } catch {}
  }

  await pool.query(
    "DELETE FROM bonuscards WHERE id=$1 AND school_id=$2",
    [bonusId, schoolId]
  );

  res.json({ success: true });
});

// -------------------------------------------------------
// ADMIN – Charaktere
// -------------------------------------------------------
let uploadedCharacterImageUrl = null;

app.post(
  "/api/character/upload",
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.file) return res.json({ success: false });

      const schoolId = req.session.user.school_id;
      const fileName = `characters/${schoolId}_${Date.now()}_${req.file.originalname}`;

      await r2.send(
        new PutObjectCommand({
          Bucket: process.env.R2_BUCKET,
          Key: fileName,
          Body: req.file.buffer,
          ContentType: req.file.mimetype
        })
      );

      const url = `${process.env.R2_PUBLIC_URL}/${fileName}`;
      uploadedCharacterImageUrl = url;

      res.json({ success: true, url });
    } catch (err) {
      console.error("❌ POST /api/character/upload:", err);
      res.status(500).json({ success: false, message: "Upload fehlgeschlagen" });
    }
  }
);

app.post("/api/character", isAdmin, async (req, res) => {
  try {
    const { name, imageUrl } = req.body;
    const schoolId = req.session.user.school_id;

    if (!name || !String(name).trim()) {
      return res.json({ success: false, message: "Name fehlt" });
    }

    const url = imageUrl || uploadedCharacterImageUrl;
    if (!url) {
      return res.json({ success: false, message: "Bitte zuerst ein Bild hochladen." });
    }

    await pool.query(
      `
      INSERT INTO characters (name, image_url, school_id)
      VALUES ($1, $2, $3)
    `,
      [String(name).trim(), url, schoolId]
    );

    uploadedCharacterImageUrl = null;

    res.json({ success: true });
  } catch (err) {
    console.error("❌ POST /api/character:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

app.get("/api/character", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;

    const r = await pool.query(
      `
      SELECT id, name, image_url
      FROM characters
      WHERE school_id = $1
      ORDER BY id ASC
    `,
      [schoolId]
    );

    res.json(r.rows);
  } catch (err) {
    console.error("❌ GET /api/character:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.delete("/api/character/:id", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    const charId = Number(req.params.id);

    const r = await pool.query(
      `
      SELECT image_url
      FROM characters
      WHERE id = $1 AND school_id = $2
    `,
      [charId, schoolId]
    );

    if (!r.rows.length) {
      return res.json({ success: false, message: "Charakter nicht gefunden" });
    }

    if (r.rows[0].image_url) {
      const prefix = process.env.R2_PUBLIC_URL + "/";
      const key = r.rows[0].image_url.replace(prefix, "");

      try {
        await r2.send(
          new DeleteObjectCommand({
            Bucket: process.env.R2_BUCKET,
            Key: key
          })
        );
      } catch {}
    }

    await pool.query(
      "UPDATE users SET character_id=NULL WHERE character_id=$1 AND school_id=$2",
      [charId, schoolId]
    );

    await pool.query("DELETE FROM characters WHERE id=$1 AND school_id=$2", [
      charId,
      schoolId
    ]);

    res.json({ success: true });
  } catch (err) {
    console.error("❌ DELETE /api/character:", err);
    res.status(500).json({ success: false, message: "Serverfehler" });
  }
});

// -------------------------------------------------------
// ADMIN – Level-System (festes App-Design, nur Lesen)
// -------------------------------------------------------
app.get("/api/levels", isAdmin, async (req, res) => {
  try {
    const schoolId = req.session.user.school_id;
    await ensureSystemCatalog(schoolId);

    const r = await pool.query(
      `
      SELECT id, name, min_xp
      FROM levels
      WHERE school_id = $1
      ORDER BY min_xp ASC
    `,
      [schoolId]
    );

    res.json({
      locked: true,
      designNote:
        "Freiheitsränge werden manuell durch die Lehrkraft vergeben und sind unabhängig von XP.",
      freedomRanks: FREEDOM_RANKS.map(serializeFreedomRank),
      // Legacy XP-Stufen bleiben intern (z. B. Social-Form-Unlock), UI zeigt Freiheitsränge
      levels: r.rows,
      catalog: SYSTEM_LEVELS
    });
  } catch (err) {
    console.error("❌ GET /api/levels:", err);
    res.status(500).json({ error: "Serverfehler" });
  }
});

app.get("/api/freedom-ranks", isAdmin, (_req, res) => {
  res.json({
    ranks: FREEDOM_RANKS.map(serializeFreedomRank),
    note:
      "Freiheitsränge werden unabhängig von XP vergeben. XP bleiben für persönliche Erfolge und Klassenchallenges erhalten."
  });
});

app.post("/api/levels", isAdmin, async (_req, res) => {
  res.status(403).json({
    success: false,
    message:
      "Level sind fest im Streets-of-Logic-Design verankert und können nicht angelegt werden."
  });
});

app.delete("/api/levels/:id", isAdmin, async (_req, res) => {
  res.status(403).json({
    success: false,
    message:
      "Level sind fest im Streets-of-Logic-Design verankert und können nicht gelöscht werden."
  });
});


// -------------------------------------------------------
// ADMIN – Klasse-Challenge (neues System)
// -------------------------------------------------------
app.get("/api/class/progress/status", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const classId = Number(req.query.classId);

  if (!classId)
    return res.json({ success: false, message: "classId fehlt" });

  const totalXP = await getClassTotalXP(classId, schoolId);

  const r = await pool.query(`
    SELECT cc.id,cc.target_xp,cc.is_active,
           cr.name AS reward_name
    FROM class_challenges cc
    JOIN class_rewards cr ON cr.id = cc.reward_id
    WHERE cc.class_id=$1 AND cc.school_id=$2
    ORDER BY cc.created_at DESC
    LIMIT 1
  `, [classId, schoolId]);

  if (!r.rows.length) {
    return res.json({
      success: true,
      classId,
      total_xp: totalXP,
      challenge: null
    });
  }

  const ch = r.rows[0];

  res.json({
    success: true,
    classId,
    total_xp: totalXP,
    challenge: {
      id: ch.id,
      reward_name: ch.reward_name,
      target_xp: ch.target_xp,
      current_xp: totalXP,
      is_active: ch.is_active
    }
  });
});

app.post("/api/class/challenge/start", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const { classId, rewardId, targetXp } = req.body;

  const cId = Number(classId);
  const rId = Number(rewardId);
  const tXp = Number(targetXp);

  if (!cId || !rId || !tXp) {
    return res.json({
      success: false,
      message: "classId, rewardId oder targetXp fehlt"
    });
  }

  const rewardRes = await pool.query(`
    SELECT id
    FROM class_rewards
    WHERE id=$1 AND school_id=$2
  `, [rId, schoolId]);

  if (!rewardRes.rows.length) {
    return res.json({ success: false, message: "Belohnung nicht gefunden" });
  }

  await pool.query(`
    UPDATE class_challenges
    SET is_active=FALSE
    WHERE class_id=$1 AND school_id=$2
  `, [cId, schoolId]);

  const ins = await pool.query(`
    INSERT INTO class_challenges (class_id,school_id,reward_id,target_xp,is_active)
    VALUES ($1,$2,$3,$4,TRUE)
  `, [cId, schoolId, rId, tXp]);

  res.json({ success: true, challengeId: ins.rows[0].id });
});

app.post("/api/class/challenge/stop", isAdmin, async (req, res) => {
  const schoolId = req.session.user.school_id;
  const { classId } = req.body;
  const cId = Number(classId);

  await pool.query(`
    UPDATE class_challenges
    SET is_active=FALSE
    WHERE class_id=$1 AND school_id=$2
  `, [cId, schoolId]);

  res.json({ success: true });
});

// -------------------------------------------------------
// SUPERADMIN – Schulen, Admins, Status, Reset
// -------------------------------------------------------

// Schulen-Liste
app.get("/api/superadmin/schools", isSuperadmin, async (_req, res) => {
  const r = await pool.query(
    "SELECT id,name,slug FROM schools ORDER BY name ASC"
  );
  res.json(r.rows);
});

// Schule anlegen
app.post("/api/superadmin/schools", isSuperadmin, async (req, res) => {
  const { name, slug } = req.body;
  if (!name || !slug) return res.json({ success: false });

  const ins = await pool.query(
    `
    INSERT INTO schools (name,slug)
    VALUES ($1,$2)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
  `,
    [name, slug]
  );

  if (ins.rows.length) {
    const newId = ins.rows[0].id;
    await seedSchoolDefaults(newId);
  }

  res.json({ success: true });
});

// Schule löschen (nur Eintrag, keine Kaskade)
app.delete("/api/superadmin/schools/:id", isSuperadmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM schools WHERE id=$1", [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error("Error deleting school", err);
    res
      .status(500)
      .json({ success: false, message: "Fehler beim Löschen der Schule" });
  }
});

// Admin-Liste
app.get("/api/superadmin/admins", isSuperadmin, async (_req, res) => {
  const r = await pool.query(
    `
    SELECT u.id, u.name, s.slug, s.name AS school_name
    FROM users u
    JOIN schools s ON u.school_id = s.id
    WHERE u.role='admin'
    ORDER BY s.name, u.name
  `
  );
  res.json(r.rows);
});

// Admin anlegen – ohne First-Login-Zwang
app.post("/api/superadmin/admins", isSuperadmin, async (req, res) => {
  const { name, slug } = req.body;
  if (!name || !slug) return res.json({ success: false });

  const s = await pool.query("SELECT id FROM schools WHERE slug=$1", [slug]);
  if (!s.rows.length) {
    return res.json({ success: false, message: "Schule nicht gefunden" });
  }
  const schoolId = s.rows[0].id;

  const temporaryPassword = generateTempPassword();
  const hashed = await hashPassword(temporaryPassword);

  const ins = await pool.query(
    `
    INSERT INTO users (name,password,role,school_id,first_login,temp_password)
    VALUES ($1,$2,'admin',$3,FALSE,NULL)
    ON CONFLICT (name,school_id) DO NOTHING
    RETURNING id
  `,
    [name, hashed, schoolId]
  );

  if (!ins.rows.length) {
    return res.json({ success: false, message: "Admin existiert bereits." });
  }

  res.json({
    success: true,
    temporaryPassword,
    password: temporaryPassword
  });
});

// Admin-Passwort zurücksetzen
app.post(
  "/api/superadmin/admins/reset/:id",
  isSuperadmin,
  async (req, res) => {
    const newPassword = generateTempPassword();
    const hashed = await hashPassword(newPassword);

    const r = await pool.query(
      "UPDATE users SET password=$1, temp_password=NULL WHERE id=$2 AND role='admin' RETURNING id",
      [hashed, req.params.id]
    );

    if (!r.rows.length) {
      return res.json({ success: false, message: "Admin nicht gefunden" });
    }

    res.json({
      success: true,
      temporaryPassword: newPassword,
      password: newPassword
    });
  }
);

// Admin löschen
app.delete(
  "/api/superadmin/admins/:id",
  isSuperadmin,
  async (req, res) => {
    try {
      await pool.query("DELETE FROM users WHERE id=$1 AND role='admin'", [
        req.params.id
      ]);
      res.json({ success: true });
    } catch (err) {
      console.error("Error deleting admin", err);
      res.status(500).json({
        success: false,
        message: "Fehler beim Löschen des Admins"
      });
    }
  }
);

// Systemstatus pro Schule
app.get("/api/superadmin/system-status", isSuperadmin, async (_req, res) => {
  const r = await pool.query(`
    SELECT
      s.id,
      s.name,
      s.slug,
      COUNT(*) FILTER (WHERE u.role='superadmin') AS superadmins,
      COUNT(*) FILTER (WHERE u.role='admin') AS admins,
      COUNT(*) FILTER (WHERE u.role='student') AS students,
      (SELECT COUNT(*) FROM classes c WHERE c.school_id = s.id) AS classes,
      (SELECT COUNT(*) FROM missions m WHERE m.school_id = s.id) AS missions,
      (SELECT COUNT(*) FROM bonuscards b WHERE b.school_id = s.id) AS bonuscards,
      (SELECT COUNT(*) FROM characters ch WHERE ch.school_id = s.id) AS characters,
      (SELECT COUNT(*) FROM levels lv WHERE lv.school_id = s.id) AS levels,
      (SELECT COUNT(*) FROM student_uploads su WHERE su.school_id = s.id) AS uploads,
      (SELECT COUNT(*) FROM xp_transactions xt WHERE xt.school_id = s.id) AS xp_entries
    FROM schools s
    LEFT JOIN users u ON u.school_id = s.id
    GROUP BY s.id,s.name,s.slug
    ORDER BY s.name;
  `);

  res.json(
    r.rows.map(row => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      superadmins: Number(row.superadmins),
      admins: Number(row.admins),
      students: Number(row.students),
      classes: Number(row.classes),
      missions: Number(row.missions),
      bonuscards: Number(row.bonuscards),
      characters: Number(row.characters),
      levels: Number(row.levels),
      uploads: Number(row.uploads),
      xp_entries: Number(row.xp_entries)
    }))
  );
});

// Reset einer Schule (Daten leeren, Admins/Superadmin bleiben)
app.post("/api/superadmin/reset-school", isSuperadmin, async (req, res) => {
  const { schoolId } = req.body;
  const id = Number(schoolId);
  if (!id) return res.json({ success: false, message: "schoolId fehlt" });

  try {
    // Referenzen entfernen
    await pool.query(
      "UPDATE users SET level_id=NULL, character_id=NULL WHERE school_id=$1",
      [id]
    );

    await pool.query("DELETE FROM xp_transactions WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM student_uploads WHERE school_id=$1", [id]);

    await pool.query(
      "DELETE FROM users WHERE school_id=$1 AND role='student'",
      [id]
    );

    await pool.query("DELETE FROM classes WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM missions WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM bonuscards WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM characters WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM levels WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM class_rewards WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM class_challenges WHERE school_id=$1", [id]);
    await pool.query("DELETE FROM class_reward_rounds WHERE school_id=$1", [id]);

    // Default-Daten nach Reset wieder setzen
    await seedSchoolDefaults(id);

    res.json({ success: true });
  } catch (err) {
    console.error("Error resetting school", err);
    res.status(500).json({
      success: false,
      message: "Fehler beim Zurücksetzen der Schule"
    });
  }
});
console.log("🚨 MARKER A2 – Upload-Endpunkte wurden geladen");


// -------------------------------------------------------
// ADMIN – Uploads eines Schülers abrufen
// -------------------------------------------------------
app.get("/api/admin/student-uploads", isAdmin, async (req, res) => {
  const studentId = Number(req.query.studentId);
  const schoolId = req.session.user.school_id;
  if (!studentId) return res.json({ success: false, message: "studentId fehlt" });
  const r = await pool.query(
    `
    SELECT su.*, m.name AS mission_name
    FROM student_uploads su
    LEFT JOIN missions m ON m.id = su.mission_id
    WHERE su.student_id=$1 AND su.school_id=$2
    ORDER BY su.created_at DESC
    `,
    [studentId, schoolId]
  );
  res.json({ success: true, uploads: r.rows });
});

// -------------------------------------------------------
// ADMIN – Einzelnen Upload löschen
// -------------------------------------------------------
app.delete("/api/admin/student-uploads/:id", isAdmin, async (req, res) => {
  const uploadId = Number(req.params.id);
  const schoolId = req.session.user.school_id;
  try {
    const r = await pool.query(
      `
      SELECT image_url
      FROM student_uploads
      WHERE id=$1 AND school_id=$2
      `,
      [uploadId, schoolId]
    );
    if (!r.rows.length) return res.json({ success: false, message: "Upload nicht gefunden" });

    const prefix = (process.env.R2_PUBLIC_URL || "") + "/";
    const key = r.rows[0].image_url.replace(prefix, "");

    try {
      await r2.send(new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key
      }));
    } catch (err) { console.error("Fehler beim Löschen in R2:", err); }

    await pool.query(
      "DELETE FROM student_uploads WHERE id=$1 AND school_id=$2",
      [uploadId, schoolId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error("Fehler beim Löschen eines Uploads:", err);
    res.json({ success: false, message: "Serverfehler" });
  }
});


// -------------------------------------------------------
// STATIC FRONTEND ROUTES
// -------------------------------------------------------
app.get("/login", sendToAppOrLogin);

app.get("/first-login", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "first-login.html"));
});

app.get(["/impressum", "/impressum.html"], (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(__dirname, "public", "impressum.html"));
});

app.get(["/datenschutz", "/datenschutz.html"], (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(__dirname, "public", "datenschutz.html"));
});

app.get("/admin", isAdmin, (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/teacher", isTeacherShell, (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(__dirname, "public", "teacher.html"));
});

const teacherAppPaths = [
  "/teacher/heute",
  "/teacher/cockpit",
  "/teacher/beamer",
  "/teacher/autopilot",
  "/teacher/testmodus",
  "/teacher/klasse",
  "/teacher/klassen",
  "/teacher/schuelerinnen",
  "/teacher/lernbegleitung",
  "/teacher/werkzeuge",
  "/teacher/verlauf",
  "/teacher/profil",
  "/teacher/schueler"
];

for (const route of teacherAppPaths) {
  app.get(route, isTeacherShell, (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.sendFile(path.join(__dirname, "public", "teacher.html"));
  });
}

const teacherSpaPaths = [
  "/teacher/dashboard",
  "/teacher/timetable",
  "/teacher/week",
  "/teacher/levelplan",
  "/teacher/levelplan-neu",
  "/teacher/levelplan-zuordnung",
  "/teacher/kompetenzraster",
  "/teacher/competencies",
  "/teacher/levelchecks",
  "/teacher/levelstatus",
  "/teacher/levelcheck-planen",
  "/teacher/termine",
  "/teacher/gruppenmodus",
  "/teacher/materialschrank",
  "/teacher/app-module",
  "/teacher/students",
  "/teacher/lesson-goals",
  "/teacher/was-goals",
  "/teacher/einstieg",
  "/teacher/levelplan-import"
];

for (const route of teacherSpaPaths) {
  app.get(route, isTeacherShell, (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.sendFile(path.join(__dirname, "public", "admin.html"));
  });
}

app.get("/student", (_req, res) => {
  res.redirect(302, "/student/hub");
});

const studentSpaPaths = [
  "/student/hub",
  "/student/today",
  "/student/plan",
  "/student/check",
  "/student/reflect",
  "/student/week",
  "/student/levelplan",
  "/student/taktik-deck",
  "/student/zielsetzung",
  "/student/checkpoint-plan",
  "/student/gruppenmodus",
  "/student/materialschrank",
  "/student/hausaufgaben",
  "/student/levelcheck",
  "/student/competencies",
  "/student/status",
  "/student/missionen",
  "/student/belohnungen",
  "/student/charakter",
  "/student/xp"
];

for (const route of studentSpaPaths) {
  app.get(route, isStudent, (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.sendFile(path.join(__dirname, "public", "student.html"));
  });
}

app.get("/superadmin", isSuperadmin, (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(__dirname, "public", "superadmin.html"));
});

// Optionale Seite für Charakterauswahl
app.get("/character-select", isStudent, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "character-select.html"));
});

// -------------------------------------------------------
// START SERVER
// -------------------------------------------------------
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "streets-of-logic" });
});

app.get("/health/db", async (_req, res) => {
  try {
    const info = await verifyDatabaseReady();
    res.json({
      ok: true,
      service: "streets-of-logic",
      database: true,
      sessions: true,
      dbNow: info.dbNow
    });
  } catch (err) {
    console.error("❌ /health/db:", err);
    res.status(500).json({
      ok: false,
      service: "streets-of-logic",
      database: false,
      sessions: false,
      message: err.message || "Datenbank nicht erreichbar"
    });
  }
});

const PORT = process.env.PORT || 8080;

async function boot() {
  try {
    await verifyDatabaseReady();
    console.log("✔️ Datenbank & Sessions schreibbereit");
    await migrate();
    if (isDemoEnabled()) {
      const demoResult = await ensureDemoSchool(pool);
      if (!demoResult.skipped) {
        console.log("🎮 Demo-Schule bereit (slug: demo)");
      }
    }
  } catch (err) {
    console.error("❌ Migration/DB-Check fehlgeschlagen:", err);
    console.error("Server startet trotzdem – bitte DATABASE_URL und Postgres-Region prüfen.");
  }

  app.listen(PORT, () => {
    console.log(
      `🚀 Server läuft auf Port ${PORT} (MULTI-SCHOOL + SUPERADMIN + Klassenbelohnungen)`
    );
  });
}

boot();
