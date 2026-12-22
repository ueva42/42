/**
 * Eine Notenregel für Empfehlung, Tagesabschluss, Lernstand und Cockpit.
 * Anteil der Pflicht-Missionen, in denen die Stufe sicher sein muss.
 */

export const TARGET_GRADE_RULES = {
  "1": { rookie: 1, operator: 1, street_legend: 0.8 },
  "1.5": { rookie: 1, operator: 1, street_legend: 0.65 },
  "2": { rookie: 1, operator: 1, street_legend: 0.5 },
  "2.5": { rookie: 1, operator: 1, street_legend: 0.25 },
  "3": { rookie: 1, operator: 0.8, street_legend: 0 },
  "3.5": { rookie: 1, operator: 0.5, street_legend: 0 },
  "4": { rookie: 0.8, operator: 0, street_legend: 0 },
  "4.5": { rookie: 0.6, operator: 0, street_legend: 0 },
  "5": { rookie: 0.4, operator: 0, street_legend: 0 },
  "5.5": { rookie: 0.2, operator: 0, street_legend: 0 },
  "6": { rookie: 0, operator: 0, street_legend: 0 }
};

export const GRADE_ORDER = [];
for (let i = 2; i <= 12; i += 1) {
  const num = i / 2;
  GRADE_ORDER.push(Number.isInteger(num) ? String(num) : num.toFixed(1));
}

export function normalizeGradeKey(raw) {
  let key = String(raw ?? "")
    .trim()
    .replace(",", ".")
    .replace("−", "-");
  if (!key) return null;
  if (TARGET_GRADE_RULES[key]) return key;
  const num = Number(key);
  if (!Number.isFinite(num) || num < 1 || num > 6) return null;
  const halfStep = Math.round(num * 2) / 2;
  key = Number.isInteger(halfStep) ? String(halfStep) : halfStep.toFixed(1);
  return TARGET_GRADE_RULES[key] ? key : null;
}

export function getGradeRequirements(targetGrade) {
  const key = normalizeGradeKey(targetGrade);
  if (!key) return null;
  const rules = TARGET_GRADE_RULES[key];
  return {
    rookie: Number(rules.rookie) || 0,
    operator: Number(rules.operator) || 0,
    street_legend: Number(rules.street_legend) || 0
  };
}

export function istVorbereitungMission(goal) {
  const wz = String(goal?.trainingWz || goal?.training_wz || "")
    .trim()
    .toLowerCase();
  const kind = String(goal?.kind || goal?.goalKind || goal?.goal_kind || "")
    .trim()
    .toLowerCase();
  const text = String(goal?.text || goal?.goal_text || goal?.goalText || "")
    .trim()
    .toLowerCase();
  if (kind === "vorbereitung") return true;
  if (wz === "py-05" || wz === "qg-06") return true;
  return /fit für die klassenarbeit/.test(text);
}

export function istStartklarMission(goal) {
  const text = String(goal?.text || goal?.goal_text || goal?.goalText || "")
    .trim()
    .toLowerCase();
  return /^startklar\b/.test(text);
}

export function istPflichtMission(goal) {
  if (goal?.active === false) return false;
  if (istVorbereitungMission(goal)) return false;
  if (istStartklarMission(goal)) return false;
  return true;
}

export function pflichtGoals(goals) {
  return (goals || []).filter(istPflichtMission);
}

/** Offene Pflicht-Stufen für die Zielnote: dieselbe Zahl in Mein Tag, Cockpit und Profil. */
export function openPflichtStufen(goals, sicherByTier, targetGrade) {
  const total = pflichtGoals(goals).length;
  const counts = recommendedCounts(total, targetGrade);
  if (!counts) return 0;
  let open = 0;
  for (const tier of ["rookie", "operator", "street_legend"]) {
    open += Math.max(0, (counts[tier] || 0) - (Number(sicherByTier?.[tier]) || 0));
  }
  return open;
}

export function recommendedCounts(totalGoals, targetGradeKey) {
  const total = Math.max(0, Number(totalGoals) || 0);
  const rules = getGradeRequirements(targetGradeKey);
  if (!rules || !total) return null;
  return {
    rookie: Math.ceil(total * rules.rookie),
    operator: Math.ceil(total * rules.operator),
    street_legend: Math.ceil(total * rules.street_legend)
  };
}

export function gradeRequirementsMet(totalGoals, markCounts, gradeKey) {
  const total = Math.max(0, Number(totalGoals) || 0);
  const rules = getGradeRequirements(gradeKey);
  if (!total || !rules) return false;
  for (const tier of ["rookie", "operator", "street_legend"]) {
    const required = Math.ceil(total * rules[tier]);
    if ((markCounts?.[tier] ?? 0) < required) return false;
  }
  return true;
}

export function achievedGradeFromCounts(totalGoals, markCounts) {
  const total = Math.max(0, Number(totalGoals) || 0);
  const sum =
    Number(markCounts?.rookie || 0) +
    Number(markCounts?.operator || 0) +
    Number(markCounts?.street_legend || 0);
  if (!total || sum <= 0) return null;
  for (const key of GRADE_ORDER) {
    if (gradeRequirementsMet(total, markCounts, key)) return key;
  }
  return null;
}

export function gradeLabel(key) {
  return key ? String(key).replace(".", ",") : "";
}
