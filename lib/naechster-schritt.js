/**
 * Gemeinsame Empfehlung für Tagesziel, Lernstand und Zielnote.
 * naechsterSchritt(schueler, thema)
 */

import {
  TARGET_GRADE_RULES,
  achievedGradeFromCounts,
  getGradeRequirements,
  gradeLabel,
  istPflichtMission,
  istVorbereitungMission,
  normalizeGradeKey,
  openPflichtStufen,
  pflichtGoals
} from "./grade-rules.js";
import { isPrepPhase, schoolDaysLeft } from "./school-calendar-bw.js";

const TIER_ORDER = ["rookie", "operator", "street_legend"];
const TIER_LABELS = {
  rookie: "Rookie",
  operator: "Operator",
  street_legend: "Street Legend"
};

const DEFAULT_RULES = TARGET_GRADE_RULES;

function tierStatus(goal, tier) {
  const entry = goal?.mark?.tiers?.[tier];
  if (!entry) return "offen";
  if (typeof entry === "object" && entry.status != null) {
    return String(entry.status);
  }
  return "sicher";
}

function isSicher(goal, tier) {
  return tierStatus(goal, tier) === "sicher";
}

function recommendedCounts(totalGoals, targetGradeKey, rulesTable) {
  const total = Math.max(0, Number(totalGoals) || 0);
  const key = normalizeGradeKey(targetGradeKey);
  const rules = (rulesTable && key && rulesTable[key]) || (key && DEFAULT_RULES[key]) || null;
  if (!rules || !total) return null;
  const out = {};
  for (const tier of TIER_ORDER) {
    out[tier] = Math.ceil(total * (Number(rules[tier]) || 0));
  }
  return out;
}

function checkpointDate(check) {
  const cps = Array.isArray(check?.checkpoints) ? check.checkpoints : [];
  const dates = cps
    .map((cp) => String(cp.checkpointDate || cp.date || "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (dates.length) return dates[dates.length - 1];
  const legacy = String(check?.checkpointDate || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(legacy) ? legacy : null;
}

export function istVergangeneKlassenarbeit(thema, todayIso) {
  if (!thema) return false;
  if (thema.isPastArbeit === true) return true;
  const date = checkpointDate(thema);
  if (!date || !todayIso) return false;
  const graded = (thema.checkpoints || []).some((cp) => {
    const type = String(cp.checkpointType || cp.type || "").toLowerCase();
    return type === "klassenarbeit" || type === "test" || type === "projektabgabe";
  });
  return graded && date < todayIso;
}

export function aktuellesThemaDerKlasse(themen, todayIso) {
  const list = (themen || []).filter((t) => (t.goals || []).length);
  if (!list.length) return null;
  const current = list.filter((t) => !istVergangeneKlassenarbeit(t, todayIso));
  const pool = current.length ? current : list;
  const upcoming = pool
    .map((t) => ({ t, date: checkpointDate(t) }))
    .filter((row) => row.date && (!todayIso || row.date >= todayIso))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (upcoming.length) return upcoming[0].t;
  return pool[0];
}

function goalHasTraining(goal) {
  return Boolean(String(goal?.trainingWz || goal?.training_wz || "").trim());
}

function goalsForRecommendation(goals) {
  const pflicht = pflichtGoals(goals);
  const list = pflicht.length ? pflicht : goals || [];
  const trainable = list.filter(goalHasTraining);
  return trainable.length ? trainable : list;
}

function sicherCountsFromGoals(goals) {
  const counts = { rookie: 0, operator: 0, street_legend: 0 };
  for (const goal of goals || []) {
    for (const tier of TIER_ORDER) {
      if (isSicher(goal, tier)) counts[tier] += 1;
    }
  }
  return counts;
}

function vorbereitungGoal(goals) {
  return (goals || []).find((goal) => istVorbereitungMission(goal) && goal?.active !== false) || null;
}

function firstUnsafePflicht(goals) {
  for (const goal of goals || []) {
    for (const tier of TIER_ORDER) {
      if (!isSicher(goal, tier)) return { goal, tier };
    }
  }
  return null;
}

function firstOpenGoal(goals, tier) {
  for (const goal of goals || []) {
    if (!isSicher(goal, tier)) return goal;
  }
  return (goals || [])[0] || null;
}

function daysUntilExamText(todayIso, examDate, daysToExam) {
  if (daysToExam == null) return "Bald ist die Klassenarbeit.";
  if (todayIso === examDate) return "Heute ist die Klassenarbeit.";
  if (daysToExam <= 0) return "Bald ist die Klassenarbeit.";
  if (daysToExam === 1) return "Noch 1 Schultag bis zur Klassenarbeit.";
  return `Noch ${daysToExam} Schultage bis zur Klassenarbeit.`;
}

function fitCheckDone(schueler, prep) {
  if (schueler?.fitCheckDone === true) return true;
  return Boolean(prep && isSicher(prep, "rookie"));
}

function fitCardPayload(prep) {
  if (!prep) return null;
  return {
    goalId: prep.id ? String(prep.id) : null,
    goalText: prep.text || prep.goal_text || "Fit für die Klassenarbeit",
    tier: "rookie",
    tierLabel: "Rookie",
    text: "Fit-Check: Wo stehst du vor der Klassenarbeit?",
    practiceUrl: prep.practiceUrl || prep.material?.url || null,
    trainingWz: prep.trainingWz || prep.training_wz || null
  };
}

function shouldRecommendFit({ inPrep, prep, done, daysToExam, pflichtOpen }) {
  if (!inPrep || !prep) return false;
  const lastSchoolDay = daysToExam === 1;
  if (lastSchoolDay && (pflichtOpen > 0 || !done)) return true;
  if (!done && daysToExam != null && daysToExam <= 3 && daysToExam >= 1) return true;
  return false;
}

function fitRecommendation({
  thema,
  prep,
  goals,
  counts,
  sicherByTier,
  gradeKey,
  currentGrade,
  todayIso,
  examDate,
  daysToExam
}) {
  const daysText = daysUntilExamText(todayIso, examDate, daysToExam);
  return {
    done: false,
    themaId: thema.id || null,
    themaName: thema.name || "",
    subject: thema.subject || "",
    goalId: prep.id ? String(prep.id) : null,
    goalText: prep.text || prep.goal_text || "Fit für die Klassenarbeit",
    tier: "rookie",
    tierLabel: "Rookie",
    ichKann: prep.rookieGoalText || "",
    reason: `${daysText} Heute: Fit für die Klassenarbeit.`,
    targetGrade: gradeKey,
    currentGrade,
    currentGradeLabel: gradeLabel(currentGrade),
    practiceUrl:
      prep.practiceUrl ||
      prep.material?.url ||
      firstUnsafePflicht(thema.goals || [])?.goal?.practiceUrl ||
      firstUnsafePflicht(thema.goals || [])?.goal?.material?.url ||
      null,
    trainingWz: prep.trainingWz || prep.training_wz || null,
    strategien: parseStrategien(prep.strategien),
    progress: progressBars(goals, counts, sicherByTier),
    prepPhase: true,
    daysToExam,
    fitCard: null
  };
}

function reasonSentence({ gradeKey, tier, goalText, requiredCount, total }) {
  const name = goalText || "diesem Unterthema";
  if (!gradeKey) {
    return `Empfohlen, weil du bei ${name} noch nicht sicher bist.`;
  }
  const note = gradeLabel(gradeKey);
  if (tier === "rookie" && requiredCount >= total) {
    return `Empfohlen, weil du für Note ${note} alle Rookie-Aufgaben sicher brauchst und bei ${name} noch nicht sicher bist.`;
  }
  if (tier === "rookie") {
    return `Empfohlen, weil du für Note ${note} die Rookie-Aufgaben sicher brauchst und bei ${name} noch nicht sicher bist.`;
  }
  if (tier === "operator") {
    return `Empfohlen, weil du für Note ${note} Operator-Aufgaben brauchst und bei ${name} noch nicht sicher bist.`;
  }
  return `Empfohlen, weil du für Note ${note} noch an Street-Legend-Aufgaben arbeiten kannst und bei ${name} noch nicht sicher bist.`;
}

/**
 * @param {object} schueler  { targetGrade, lastGoalId, lastGoalText }
 * @param {object} thema     aktuelles Thema mit goals[] und marks
 */
export function naechsterSchritt(schueler, thema) {
  if (!thema || !(thema.goals || []).length) return null;
  const goals = goalsForRecommendation(thema.goals || []);
  const gradeKey = normalizeGradeKey(
    schueler?.targetGrade || thema.targetGrade || thema.target?.targetGrade
  );
  const counts = recommendedCounts(goals.length, gradeKey, schueler?.gradeRules);
  const sicherByTier = sicherCountsFromGoals(goals);
  const currentGrade = achievedGradeFromCounts(goals.length, sicherByTier);
  const todayIso = schueler?.today || thema.today || null;
  const examDate = checkpointDate(thema);
  const prepDays = Number(thema.prepSchoolDays ?? thema.prep_school_days ?? schueler?.prepSchoolDays ?? 5) || 5;
  const inPrep = Boolean(todayIso && examDate && isPrepPhase(todayIso, examDate, prepDays));
  const daysToExam = todayIso && examDate ? schoolDaysLeft(todayIso, examDate) : null;
  const prep = vorbereitungGoal(thema.goals || []);
  const fitDone = fitCheckDone(schueler, prep);
  const pflichtOpen = openPflichtStufen(thema.goals || [], sicherByTier, gradeKey);
  const fitCard = inPrep && prep ? fitCardPayload(prep) : null;

  let chosenTier = null;
  if (counts) {
    for (const tier of TIER_ORDER) {
      const need = counts[tier] || 0;
      if (need <= 0) continue;
      if (sicherByTier[tier] < need) {
        chosenTier = tier;
        break;
      }
    }
  } else {
    for (const tier of TIER_ORDER) {
      if (sicherByTier[tier] < goals.length) {
        chosenTier = tier;
        break;
      }
    }
  }

  if (
    shouldRecommendFit({
      inPrep,
      prep,
      done: fitDone,
      daysToExam,
      pflichtOpen
    })
  ) {
    return fitRecommendation({
      thema,
      prep,
      goals,
      counts,
      sicherByTier,
      gradeKey,
      currentGrade,
      todayIso,
      examDate,
      daysToExam
    });
  }

  if (!chosenTier && inPrep) {
    const unsafe = firstUnsafePflicht(goals);
    if (prep && !fitDone && !chosenTier) {
      return fitRecommendation({
        thema,
        prep,
        goals,
        counts,
        sicherByTier,
        gradeKey,
        currentGrade,
        todayIso,
        examDate,
        daysToExam
      });
    }
    if (unsafe && !chosenTier) {
      chosenTier = unsafe.tier;
    }
  }

  if (!chosenTier) {
    return {
      done: true,
      themaId: thema.id || null,
      themaName: thema.name || "",
      subject: thema.subject || "",
      goalId: null,
      goalText: null,
      tier: null,
      tierLabel: null,
      reason: gradeKey
        ? `Für Note ${gradeLabel(gradeKey)} ist dein Weg geschafft.`
        : "In diesem Thema bist du schon sicher.",
      targetGrade: gradeKey,
      currentGrade,
      currentGradeLabel: gradeLabel(currentGrade),
      progress: progressBars(goals, counts, sicherByTier),
      prepPhase: inPrep,
      daysToExam,
      fitCard: inPrep && !fitDone ? fitCard : null
    };
  }

  const goal = firstOpenGoal(goals, chosenTier);
  const goalText = goal?.text || goal?.goal_text || "";
  let reason = reasonSentence({
    gradeKey,
    tier: chosenTier,
    goalText,
    requiredCount: counts?.[chosenTier] ?? goals.length,
    total: goals.length
  });
  if (inPrep && daysToExam != null) {
    const daysText = daysUntilExamText(todayIso, examDate, daysToExam);
    reason = `${daysText} Für Note ${gradeLabel(gradeKey)} fehlt dir noch ${TIER_LABELS[chosenTier]} in ${goalText}. Heute: ${goalText}, ${TIER_LABELS[chosenTier]}.`;
  }
  return {
    done: false,
    themaId: thema.id || null,
    themaName: thema.name || "",
    subject: thema.subject || "",
    goalId: goal?.id ? String(goal.id) : null,
    goalText,
    tier: chosenTier,
    tierLabel: TIER_LABELS[chosenTier] || chosenTier,
    ichKann:
      chosenTier === "operator"
        ? goal?.operatorGoalText || ""
        : chosenTier === "street_legend"
          ? goal?.streetLegendGoalText || ""
          : goal?.rookieGoalText || "",
    reason,
    targetGrade: gradeKey,
    currentGrade,
    currentGradeLabel: gradeLabel(currentGrade),
    practiceUrl: goal?.practiceUrl || goal?.material?.url || null,
    trainingWz: goal?.trainingWz || goal?.training_wz || null,
    strategien: parseStrategien(goal?.strategien),
    progress: progressBars(goals, counts, sicherByTier),
    prepPhase: inPrep,
    daysToExam,
    fitCard: inPrep && prep && !fitDone && String(goal?.id) !== String(prep.id) ? fitCard : null
  };
}

export function progressBars(goals, counts, sicherByTier) {
  const total = (goals || []).length;
  return TIER_ORDER.map((tier) => {
    const required = counts ? counts[tier] || 0 : total;
    const current = sicherByTier?.[tier] ?? (goals || []).filter((g) => isSicher(g, tier)).length;
    return {
      tier,
      label: TIER_LABELS[tier],
      current,
      total,
      required,
      voluntary: required <= 0
    };
  });
}

export function parseStrategien(raw) {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || "").trim()).filter(Boolean);
  }
  const text = String(raw || "").trim();
  if (!text) return [];
  if (text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed.map((s) => String(s || "").trim()).filter(Boolean);
      }
    } catch (_) {}
  }
  return text
    .split(/\n|·|;/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function serializeStrategien(list) {
  const items = parseStrategien(list);
  return items.length ? JSON.stringify(items) : null;
}

export { TIER_ORDER, TIER_LABELS, DEFAULT_RULES, getGradeRequirements, istPflichtMission };
