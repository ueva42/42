/**
 * Gemeinsame Anzeige für Empfehlung, Status und „Mein Weg zum Ziel“.
 * Alle Schüler-Seiten lesen dieselbe Empfehlung aus nextStepsBySubject.
 */
(function () {
  function lookup(map, subject) {
    if (!map || !subject) return undefined;
    if (Object.prototype.hasOwnProperty.call(map, subject)) return map[subject];
    const key = Object.keys(map).find(
      (name) => String(name).trim().toLowerCase() === String(subject).trim().toLowerCase()
    );
    return key ? map[key] : undefined;
  }

  function recForSubject(map, subject) {
    return lookup(map, subject) || null;
  }

  function hasGoals(map, subject) {
    const value = lookup(map, subject);
    return value !== false;
  }

  function recLabel(rec) {
    if (!rec || rec.done) return "";
    return [rec.goalText, rec.tierLabel].filter(Boolean).join(", ");
  }

  function subjectOrder() {
    const fromApp = window.LOGBUCH && Array.isArray(window.LOGBUCH.SUBJECTS) ? window.LOGBUCH.SUBJECTS : [];
    return fromApp.length ? fromApp : [];
  }

  function primaryRec(map, hasGoalsMap) {
    if (!map) return null;
    const seen = {};
    const subjects = [];
    subjectOrder().forEach((subject) => {
      subjects.push(subject);
      seen[String(subject).trim().toLowerCase()] = true;
    });
    Object.keys(map).forEach((subject) => {
      const key = String(subject).trim().toLowerCase();
      if (!seen[key]) {
        subjects.push(subject);
        seen[key] = true;
      }
    });
    for (const subject of subjects) {
      if (hasGoalsMap && !hasGoals(hasGoalsMap, subject)) continue;
      const rec = recForSubject(map, subject);
      if (!rec || rec.done) continue;
      if (!rec.goalText && !rec.goalId) continue;
      return Object.assign({ subject: rec.subject || subject }, rec);
    }
    return null;
  }

  function recLine(rec) {
    const label = recLabel(rec);
    if (!label) return "";
    const subject = String(rec?.subject || "").trim();
    return subject ? `${subject}: ${label}` : label;
  }

  function parseList(raw) {
    if (Array.isArray(raw)) {
      return raw.map((item) => String(item || "").trim()).filter(Boolean);
    }
    const text = String(raw || "").trim();
    if (!text) return [];
    if (text.startsWith("[")) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item || "").trim()).filter(Boolean);
        }
      } catch (_) {}
    }
    return text
      .split(/\s*·\s*/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function field(entry, snake, camel) {
    if (!entry) return "";
    const value = entry[snake] != null ? entry[snake] : entry[camel];
    return value == null ? "" : value;
  }

  function isIchKann(entry, text) {
    const value = String(text || "").trim();
    if (!value) return true;
    const kann = String(field(entry, "level_goal_text", "levelGoalText") || "").trim();
    const thema = String(field(entry, "what_goal_text", "whatGoalText") || "").trim();
    return (kann && value === kann) || (thema && value === thema);
  }

  function learnStrategy(entry) {
    const how = String(field(entry, "how_goal_text", "howGoalText") || "").trim();
    if (how && !isIchKann(entry, how)) return how;
    const goal = String(entry?.goal || "").trim();
    if (goal && !isIchKann(entry, goal)) return goal;
    return "";
  }

  function workStyle(entry) {
    return parseList(entry?.work_goals || entry?.workGoals).join(", ");
  }

  function planB(entry) {
    return String(field(entry, "plan_b_strategy_text", "planB") || "").trim();
  }

  function pathLines(entry) {
    const lines = [];
    const learn = learnStrategy(entry);
    const work = workStyle(entry);
    const fallback = planB(entry);
    if (learn) lines.push(`So lerne ich: ${learn}`);
    if (work) lines.push(`So arbeite ich: ${work}`);
    if (fallback) lines.push(`Plan B: ${fallback}`);
    return lines;
  }

  function pathText(entry) {
    return pathLines(entry).join(" · ");
  }

  function isClosed(entry) {
    return !!(entry && (entry.hasReflection || entry.has_reflection));
  }

  window.LogbuchRecommend = {
    lookup,
    recForSubject,
    hasGoals,
    recLabel,
    primaryRec,
    recLine,
    parseList,
    isIchKann,
    learnStrategy,
    workStyle,
    planB,
    pathLines,
    pathText,
    isClosed
  };
})();
