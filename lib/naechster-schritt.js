/**
 * Gemeinsame Empfehlung für Tagesziel, Lernstand und Zielnote.
 * naechsterSchritt(schueler, thema)
 */

const TIER_ORDER = ["rookie", "operator", "street_legend"];
const TIER_LABELS = {
  rookie: "Rookie",
  operator: "Operator",
  street_legend: "Street Legend"
};

const DEFAULT_RULES = {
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

function normalizeGradeKey(raw) {
  let key = String(raw ?? "")
    .trim()
    .replace(",", ".")
    .replace("−", "-");
  if (!key) return null;
  if (DEFAULT_RULES[key]) return key;
  const num = Number(key);
  if (!Number.isFinite(num) || num < 1 || num > 6) return null;
  const halfStep = Math.round(num * 2) / 2;
  key = Number.isInteger(halfStep) ? String(halfStep) : halfStep.toFixed(1);
  return DEFAULT_RULES[key] ? key : null;
}

function gradeLabel(key) {
  return key ? String(key).replace(".", ",") : "";
}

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
  const list = goals || [];
  const trainable = list.filter(goalHasTraining);
  return trainable.length ? trainable : list;
}

function firstOpenGoal(goals, tier) {
  for (const goal of goals || []) {
    if (!isSicher(goal, tier)) return goal;
  }
  return (goals || [])[0] || null;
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
  const sicherByTier = {};
  for (const tier of TIER_ORDER) {
    sicherByTier[tier] = goals.filter((g) => isSicher(g, tier)).length;
  }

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
      progress: progressBars(goals, counts, sicherByTier)
    };
  }

  const goal = firstOpenGoal(goals, chosenTier);
  const goalText = goal?.text || goal?.goal_text || "";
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
    reason: reasonSentence({
      gradeKey,
      tier: chosenTier,
      goalText,
      requiredCount: counts?.[chosenTier] ?? goals.length,
      total: goals.length
    }),
    targetGrade: gradeKey,
    practiceUrl: goal?.practiceUrl || goal?.material?.url || null,
    trainingWz: goal?.trainingWz || null,
    strategien: parseStrategien(goal?.strategien),
    progress: progressBars(goals, counts, sicherByTier)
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

export { TIER_ORDER, TIER_LABELS, DEFAULT_RULES };
