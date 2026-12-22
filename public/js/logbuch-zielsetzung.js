/**
 * SRL-Logbuch – Zielsetzung / Mein Zielpfad (Zielnote, Aufgabenpfad, Reflexion, XP).
 * Fachliche Fortschritts- und Aufgabenzuordnung kommt aus der API (server.js).
 *
 * ANSICHTEN ändern: Liste ZIELE_VIEWS weiter unten.
 * ÜBERSICHTS-KACHELN ändern: Funktion renderZieleOverview().
 * Die Hülle mit den zwei Rädern liegt in public/js/spielfeld.js.
 */
(function () {
  const CUSTOM_OPTION = "__custom__";
  const C = window.LogbuchConstants || {};
  const LEVEL_CHECK_TIER_ORDER = C.LEVEL_CHECK_TIER_ORDER || ["rookie", "operator", "street_legend"];
  const LEVEL_CHECK_TIER_LABELS = C.LEVEL_CHECK_TIER_LABELS || {
    rookie: "Rookie",
    operator: "Operator",
    street_legend: "Street Legend"
  };
  const ZIELPFAD_PRIMARY_GRADES = C.ZIELPFAD_PRIMARY_GRADES || ["3", "2", "1"];
  const TIER_ACCENTS = { rookie: "var(--rk)", operator: "var(--op)", street_legend: "var(--sl)" };
  const TIER_SHORT = { rookie: "R", operator: "O", street_legend: "SL" };
  const PASS_PERCENT_DEFAULT = 70;

  const ZIELE_VIEWS = [
    { id: "uebersicht", slug: "", title: "Übersicht", icon: "ueb" },
    { id: "zielnote", slug: "zielnote", title: "Zielnote", icon: "zielnote" },
    { id: "zielprofil", slug: "zielprofil", title: "Zielprofil", icon: "zielprofil" },
    { id: "naechster-schritt", slug: "naechster-schritt", title: "Nächster Schritt", icon: "schritt" },
    { id: "lernziele", slug: "lernziele", title: "Lernziele", icon: "lernziele" }
  ];

  /** Fallback-Matrix – gleiche Werte wie server.js, falls Constants nicht geladen sind */
  const FALLBACK_GRADE_RULES = {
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
  const TARGET_GRADE_RULES = C.TARGET_GRADE_RULES || FALLBACK_GRADE_RULES;

  const state = {
    data: null,
    selectedSubject: "",
    loading: false,
    saving: null,
    modal: null,
    message: "",
    error: "",
    showVoluntary: false
  };

  let initPromise = null;
  let initGeneration = 0;
  let loadRequestId = 0;

  function normalizeGradeKey(raw) {
    let key = String(raw ?? "")
      .trim()
      .replace(",", ".")
      .replace("−", "-");
    if (!key) return null;
    if (TARGET_GRADE_RULES[key] || FALLBACK_GRADE_RULES[key]) return key;
    const num = Number(key);
    if (!Number.isFinite(num) || num < 1 || num > 6) return null;
    const halfStep = Math.round(num * 2) / 2;
    key = Number.isInteger(halfStep) ? String(halfStep) : halfStep.toFixed(1);
    return TARGET_GRADE_RULES[key] || FALLBACK_GRADE_RULES[key] ? key : null;
  }

  /** Zentrale Notenmatrix – immer mit Fallback, nie „keine Anforderungen“ bei gültiger Note */
  function getGradeRequirements(targetGrade) {
    const key = normalizeGradeKey(targetGrade);
    if (!key) return null;
    if (typeof C.getGradeRequirements === "function") {
      const fromConstants = C.getGradeRequirements(key);
      if (fromConstants) return fromConstants;
    }
    const rules = TARGET_GRADE_RULES[key] || FALLBACK_GRADE_RULES[key];
    if (!rules) return null;
    return {
      rookie: Number(rules.rookie) || 0,
      operator: Number(rules.operator) || 0,
      street_legend: Number(rules.street_legend) || 0
    };
  }

  /** Spiegel von server.js recommendedTierCounts – nur Anzeige */
  function recommendedTierCounts(totalGoals, targetGradeKey) {
    const total = Math.max(0, Number(totalGoals) || 0);
    const rules = getGradeRequirements(targetGradeKey);
    if (!rules || !total) return null;

    const out = {};
    for (const tier of LEVEL_CHECK_TIER_ORDER) {
      out[tier] = Math.ceil(total * rules[tier]);
    }
    return out;
  }

  async function fetchJson(url, options = {}, retries = 2) {
    let lastErr = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, options);
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          if (attempt < retries && (res.status === 403 || res.status >= 500)) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            continue;
          }
          throw err;
        }
        return await res.json();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
      }
    }

    throw lastErr || new Error("Anfrage fehlgeschlagen");
  }

  function isZielsetzungPayload(data) {
    return data && typeof data.hasClass === "boolean" && Array.isArray(data.grouped);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizePracticeUrl(raw) {
    if (raw == null) return "";
    return String(raw).trim();
  }

  function isValidPracticeUrl(url) {
    const value = normalizePracticeUrl(url);
    if (!value) return false;
    try {
      const parsed = new URL(value);
      return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  function resolvePracticeUrl(raw) {
    const value = normalizePracticeUrl(raw);
    const rewritten = window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(value) : value;
    return isValidPracticeUrl(rewritten) ? rewritten : null;
  }

  function resolvePracticeAction(practiceUrl) {
    const url = resolvePracticeUrl(practiceUrl);
    if (!url) return { kind: "fallback" };
    try {
      const parsed = url.startsWith("/") ? new URL(url, window.location.origin) : new URL(url);
      if (parsed.origin === window.location.origin) {
        return { kind: "internal", url: parsed.href, path: parsed.pathname + parsed.search + parsed.hash };
      }
      return { kind: "external", url: parsed.href };
    } catch {
      return { kind: "fallback" };
    }
  }

  function followPracticeUrl(practiceUrl) {
    const action = resolvePracticeAction(practiceUrl);
    if (action.kind === "external") {
      window.open(action.url, "_blank", "noopener,noreferrer");
      return;
    }
    if (action.kind === "internal") {
      const match = String(action.path || "").match(/^\/student\/([a-z0-9-]+)/i);
      if (match && window.StudentRouter?.navigateToSection) {
        window.StudentRouter.navigateToSection(match[1]);
        return;
      }
      window.location.assign(action.url);
      return;
    }
    window.StudentRouter?.navigateToSection("levelplan");
  }

  function renderPracticeLink(practiceUrl, label = "Übungsseite öffnen", className = "zielpfad-practice-link") {
    if (!resolvePracticeUrl(practiceUrl)) return "";
    return `<button type="button" class="${className}" data-zs-practice-url="${escapeHtml(resolvePracticeUrl(practiceUrl))}">${escapeHtml(label)}</button>`;
  }

  function groupItemsByGoal(items) {
    const groups = [];
    const seen = new Map();
    for (const item of items || []) {
      const key = String(item.goalId || item.goalText || "");
      if (!seen.has(key)) {
        const group = {
          goalId: item.goalId,
          goalText: item.goalText,
          practiceUrl: resolvePracticeUrl(item.practiceUrl),
          items: []
        };
        seen.set(key, group);
        groups.push(group);
      }
      seen.get(key).items.push(item);
    }
    return groups;
  }

  function formatGradeLabel(value) {
    return String(value ?? "").replace(".", ",");
  }

  function gradeOptions() {
    const fromApi = state.data?.gradeOptions;
    if (Array.isArray(fromApi) && fromApi.length) {
      return fromApi.map((g) =>
        typeof g === "object" ? g : { value: String(g), label: formatGradeLabel(g) }
      );
    }
    return ["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5", "5.5", "6"].map((g) => ({
      value: g,
      label: formatGradeLabel(g)
    }));
  }

  /** Endnote: Zehntelnoten 1,0–6,0 (Zielnote bleibt bei Halbschritten). */
  function achievedGradeOptions() {
    const fromApi = state.data?.achievedGradeOptions;
    if (Array.isArray(fromApi) && fromApi.length) {
      return fromApi.map((g) =>
        typeof g === "object" ? g : { value: String(g), label: formatGradeLabel(g) }
      );
    }
    const out = [];
    for (let i = 10; i <= 60; i++) {
      const num = i / 10;
      const value = Number.isInteger(num) ? String(num) : num.toFixed(1);
      out.push({ value, label: formatGradeLabel(value) });
    }
    return out;
  }

  function feedbackOptions(field) {
    const fromApi = state.data?.feedbackOptions?.[field];
    if (Array.isArray(fromApi) && fromApi.length) {
      return fromApi.map((item) =>
        typeof item === "object"
          ? item
          : { value: String(item), label: String(item) }
      );
    }
    return [];
  }

  function xpValue(field) {
    return state.data?.xpValues?.[field] ?? null;
  }

  function availableSubjects() {
    return state.data?.subjects?.length
      ? state.data.subjects
      : (state.data?.grouped || []).map((g) => g.subject);
  }

  function upcomingTopicMeta() {
    if (!state.selectedSubject) return null;
    return state.data?.upcomingBySubject?.[state.selectedSubject] || null;
  }

  function parseGradeValue(key) {
    if (key == null || key === "") return null;
    const n = Number(String(key).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }

  function passPercent() {
    const n = Number(state.data?.levelcheckPassPercent);
    return Number.isFinite(n) ? n : PASS_PERCENT_DEFAULT;
  }

  function hasLevelcheckResult(topic) {
    return topic?.levelcheckPercent != null && Number.isFinite(Number(topic.levelcheckPercent));
  }

  function isTargetGradeMet(topic) {
    // Ohne Note: Ziel gilt als „geschafft“, wenn Levelcheck-Ergebnis ≥ Schwelle
    if (!hasLevelcheckResult(topic)) return null;
    return !!topic.levelcheckPassed;
  }

  function isCheckpointPast(topic) {
    if (!topic?.checkpointDate) return false;
    const today = window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
    return topic.checkpointDate < today;
  }

  function isPastGradedArbeit(topic) {
    if (topic?.isPastArbeit === true && topic?.hasGradedCheckpoint) return true;
    return !!(topic?.hasGradedCheckpoint && isCheckpointPast(topic));
  }

  function splitTopicsForSubject(group) {
    const topics = group?.topics || [];
    const upcomingId = upcomingTopicMeta()?.id;
    let upcoming = upcomingId
      ? topics.find((t) => t.id === upcomingId && t.hasGradedCheckpoint) || null
      : null;
    if (!upcoming) {
      upcoming =
        topics.find((t) => t.hasGradedCheckpoint && !isCheckpointPast(t)) || null;
    }
    const past = topics
      .filter((t) => isPastGradedArbeit(t) && (!upcoming || t.id !== upcoming.id))
      .sort((a, b) => {
        const da = a.checkpointDate || "";
        const db = b.checkpointDate || "";
        if (da !== db) return db.localeCompare(da);
        return (b.sortOrder ?? 0) - (a.sortOrder ?? 0);
      });
    return { upcoming, past };
  }

  function visibleGroups() {
    if (!state.selectedSubject) return [];
    const group = (state.data?.grouped || []).find((g) => g.subject === state.selectedSubject);
    if (!group) return [];
    return [group];
  }

  function findTopic(topicId) {
    for (const group of state.data?.grouped || []) {
      const topic = (group.topics || []).find((t) => t.id === topicId);
      if (topic) return topic;
    }
    return null;
  }

  function resolveFeedbackSelectValue(value, options) {
    const text = String(value ?? "").trim();
    if (!text) return "";
    const preset = options.find((o) => o.value === text);
    return preset ? text : CUSTOM_OPTION;
  }

  /** Fortschritt für die aktuell gewählte Zielnote – aus API-tiers mit recommended */
  function topicTaskProgress(topic) {
    const tiers = (topic.tiers || []).filter((t) => t.recommended != null);
    if (!tiers.length) {
      return { completed: 0, total: topic.totalGoals || 0, hasRecommended: false };
    }
    const total = tiers.reduce((a, t) => a + t.recommended, 0);
    const completed = tiers.reduce((a, t) => a + Math.min(t.current ?? 0, t.recommended), 0);
    return { completed, total, hasRecommended: true };
  }

  function gradeRuleProfile(targetGrade) {
    return getGradeRequirements(targetGrade);
  }

  function levelProgressForTarget(topic, tier) {
    const profile = getGradeRequirements(topic?.targetGrade);
    const pctRequired = profile ? Math.round(profile[tier] * 100) : null;
    const totalGoals = Math.max(0, Number(topic?.totalGoals) || 0);
    const recommended = recommendedTierCounts(totalGoals, topic?.targetGrade || "");
    const requiredTasks = recommended?.[tier] ?? 0;
    const tierInfo = (topic?.tiers || []).find((t) => t.id === tier);
    const actualCurrent = tierInfo?.current ?? 0;
    const actualPct = totalGoals > 0 ? Math.round((actualCurrent / totalGoals) * 100) : 0;
    const minimumCompleted = Math.min(actualCurrent, requiredTasks);
    const minimumOpen = Math.max(0, requiredTasks - minimumCompleted);
    const goesBeyond = requiredTasks > 0 && actualCurrent > requiredTasks;
    return {
      pctRequired,
      requiredTasks,
      actualCurrent,
      actualPct,
      minimumOpen,
      totalGoals,
      hasProfile: !!profile,
      isVoluntaryTier: !requiredTasks,
      goesBeyond
    };
  }

  function tierPathLabel(isRequired) {
    return isRequired ? "Für dein Ziel erforderlich" : "Herausforderung";
  }

  function tierBadgeClassForItem(item) {
    if (item?.isMinimumPath || item?.pathSection === "required") return "zielpfad-badge--minimum";
    return "zielpfad-badge--challenge";
  }

  function taskIsOpen(item) {
    return item && item.status !== "sicher" && item.status !== "geschafft";
  }

  function itemIsRequired(item) {
    return !!(item?.isMinimumPath || item?.pathSection === "required" || item?.pathSection === "minimum");
  }

  function allWorkItemsForTopic(topic) {
    if (Array.isArray(topic?.allWorkItems) && topic.allWorkItems.length) {
      return topic.allWorkItems;
    }
    return topic?.workItems || [];
  }

  function pickChallengeNext(topic) {
    const open = allWorkItemsForTopic(topic)
      .filter((item) => !itemIsRequired(item) && taskIsOpen(item))
      .sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
    return (
      open.find((item) => item.tier === "operator") ||
      open.find((item) => item.tier === "street_legend") ||
      open[0] ||
      null
    );
  }

  function pickMinimumNext(topic) {
    const shared =
      window.LogbuchRecommend?.recForSubject(
        state.data?.nextStepsBySubject,
        state.selectedSubject || topic?.subject
      ) || null;
    if (!shared || shared.done) return null;
    return {
      goalId: shared.goalId,
      goalText: shared.goalText,
      taskText: shared.reason,
      tier: shared.tier,
      tierLabel: shared.tierLabel,
      practiceUrl: shared.practiceUrl,
      status: "offen"
    };
  }

  function renderWegZurNote(topic) {
    if (!topic?.targetGrade) return "";
    const shared =
      window.LogbuchRecommend?.recForSubject(
        state.data?.nextStepsBySubject,
        state.selectedSubject || topic.subject
      ) || null;
    const bars = shared?.progress || [];
    const grade = formatGradeLabel(topic.targetGradeLabel || topic.targetGrade);
    const rows = (bars.length ? bars : LEVEL_CHECK_TIER_ORDER.map((tier) => {
      const info = (topic.tiers || []).find((t) => t.id === tier) || {};
      return {
        tier,
        label: LEVEL_CHECK_TIER_LABELS[tier],
        current: info.current ?? 0,
        total: topic.totalGoals || 0,
        required: info.recommended ?? 0,
        voluntary: !(info.recommended > 0)
      };
    })).map((bar) => {
      const pct = bar.total ? Math.round((Math.min(bar.current, bar.total) / bar.total) * 100) : 0;
      const ziel = bar.voluntary ? "freiwillig" : `Ziel ${bar.required}`;
      const accent = TIER_ACCENTS[bar.tier] || "var(--rk)";
      return `
        <div class="zielpfad-weg-row" style="--grade-accent:${accent}">
          <p>${escapeHtml(bar.label)} ${bar.current} von ${bar.total} sicher, ${escapeHtml(ziel)}</p>
          <div class="zielpfad-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${escapeHtml(bar.label)}">
            <div class="zielpfad-bar__fill" style="width:${pct}%"></div>
          </div>
        </div>`;
    }).join("");
    const next = pickMinimumNext(topic);
    const nextGoal = next
      ? [next.tierLabel, next.goalText].filter(Boolean).join(" · ") || "Nächster Schritt"
      : "";
    const nextBtn = next
      ? resolvePracticeUrl(next.practiceUrl)
        ? `<button type="button" class="spielfeld-go" data-zs-practice-url="${escapeHtml(resolvePracticeUrl(next.practiceUrl))}">Für mein Ziel weiterarbeiten</button>`
        : `<button type="button" class="spielfeld-go" data-zs-goto-levelplan>Für mein Ziel weiterarbeiten</button>`
      : `<button type="button" class="spielfeld-go" data-zs-goto-levelplan>Zum Lernstand</button>`;
    const nextHtml = next
      ? `
          <div class="zielpfad-weg-next">
            <p class="zielpfad-weg-next__label">Als Nächstes</p>
            <p class="zielpfad-weg-next__goal">${escapeHtml(nextGoal)}</p>
            ${next.taskText ? `<p class="zielpfad-open-card__text">${escapeHtml(next.taskText)}</p>` : ""}
            <div class="zielpfad-actions">${nextBtn}</div>
          </div>`
      : `
          <div class="zielpfad-weg-next">
            <p class="zielpfad-open-card__text">${
              topic.onTrack
                ? "Ziel erreicht – stark gemacht!"
                : "Markiere deinen Fortschritt im Mein Lernstand."
            }</p>
            <div class="zielpfad-actions">${nextBtn}</div>
          </div>`;
    return `
      <section class="zielpfad-block">
        <article class="zielpfad-open-card">
          <h3 class="zielpfad-open-card__title">Dein Weg zur Note ${escapeHtml(grade)}</h3>
          ${
            topic.currentGradeLabel
              ? `<p class="zielpfad-open-card__text">Mit deinem Stand bist du gerade bei Note ${escapeHtml(topic.currentGradeLabel)}.</p>`
              : ""
          }
          <div class="zielpfad-weg-bars">${rows}</div>
          ${nextHtml}
        </article>
      </section>`;
  }

  function actionButtonForItem(item, labelFallback) {
    if (resolvePracticeUrl(item?.practiceUrl)) {
      return `<button type="button" class="zielpfad-btn" data-zs-practice-url="${escapeHtml(resolvePracticeUrl(item.practiceUrl))}">Jetzt üben</button>`;
    }
    return `<button type="button" class="zielpfad-btn" data-zs-goto-levelplan>${escapeHtml(labelFallback)}</button>`;
  }

  /**
   * Fortschrittsdaten für einen Zielnoten-Kreis.
   * Gewählte Zielnote: API-Werte (topicTaskProgress).
   * Andere Noten: gleiche Server-Regeln + tiers[].current (nur Anzeige-Vorschau).
   */
  function gradeGoalProgress(topic, gradeKey) {
    const grade = String(gradeKey);
    const totalGoals = topic?.totalGoals || 0;

    if (!totalGoals) {
      return {
        grade,
        percentage: null,
        completedTasks: 0,
        totalTasks: 0,
        openTasks: 0,
        unavailable: true
      };
    }

    const isSelected =
      topic.targetGrade != null && String(topic.targetGrade) === grade;

    if (isSelected) {
      const prog = topicTaskProgress(topic);
      if (!prog.hasRecommended || prog.total === 0) {
        return {
          grade,
          percentage: null,
          completedTasks: prog.completed,
          totalTasks: 0,
          openTasks: 0,
          unavailable: true
        };
      }
      const pct = Math.round((prog.completed / prog.total) * 100);
      return {
        grade,
        percentage: pct,
        completedTasks: prog.completed,
        totalTasks: prog.total,
        openTasks: Math.max(0, prog.total - prog.completed),
        unavailable: false
      };
    }

    if (!TARGET_GRADE_RULES[grade]) {
      return {
        grade,
        percentage: null,
        completedTasks: 0,
        totalTasks: 0,
        openTasks: 0,
        unavailable: true
      };
    }

    const recommended = recommendedTierCounts(totalGoals, grade);
    if (!recommended) {
      return {
        grade,
        percentage: null,
        completedTasks: 0,
        totalTasks: 0,
        openTasks: 0,
        unavailable: true
      };
    }

    const tierCurrent = {};
    for (const t of topic.tiers || []) {
      tierCurrent[t.id] = t.current ?? 0;
    }

    let total = 0;
    let completed = 0;
    for (const tier of LEVEL_CHECK_TIER_ORDER) {
      const req = recommended[tier];
      if (req == null) continue;
      total += req;
      completed += Math.min(tierCurrent[tier] ?? 0, req);
    }

    if (total === 0) {
      return {
        grade,
        percentage: null,
        completedTasks: 0,
        totalTasks: 0,
        openTasks: 0,
        unavailable: true
      };
    }

    const pct = Math.round((completed / total) * 100);
    return {
      grade,
      percentage: pct,
      completedTasks: completed,
      totalTasks: total,
      openTasks: Math.max(0, total - completed),
      unavailable: false
    };
  }

  function tierBadgeClass(tier) {
    if (tier === "rookie") return "zielpfad-badge--minimum";
    if (tier === "operator") return "zielpfad-badge--challenge";
    return "zielpfad-badge--bonus";
  }

  function taskOrderLabel(index) {
    if (index === 0) return "Jetzt";
    if (index === 1) return "Als Nächstes";
    if (index === 2) return "Danach";
    return "Später";
  }

  function statusBadgeForGoal(status) {
    if (status === "sicher") return "zielpfad-status--sicher";
    if (status === "geschafft") return "zielpfad-status--geschafft";
    if (status === "in_arbeit") return "zielpfad-status--arbeit";
    return "zielpfad-status--offen";
  }

  function statusLabelForGoal(status) {
    if (status === "sicher") return "Sicher";
    if (status === "geschafft") return "Geschafft";
    if (status === "in_arbeit") return "In Arbeit";
    return "Offen";
  }

  function renderXpHint(fieldKey, topic) {
    const awarded = topic?.xpAwarded?.[fieldKey];
    const amount = xpValue(fieldKey);
    if (awarded) {
      return `<span class="zs-xp-badge zs-xp-done">+${amount ?? "?"} XP ✓</span>`;
    }
    if (amount) {
      return `<span class="zs-xp-badge">+${amount} XP</span>`;
    }
    return "";
  }

  function renderAchievedGradeSelect(topicId, selected, saving) {
    return "";
  }

  function renderLevelcheckDial(topic, opts = {}) {
    const threshold = topic.unlockThreshold || passPercent();
    const pct =
      topic.levelcheckPercent != null ? Number(topic.levelcheckPercent) : Number(opts.draft ?? 0);
    const passed = pct >= threshold;
    const accent = passed ? "#22c55e" : "#f2c400";
    const editable = opts.editable !== false;

    return `
      <div
        class="lc-dial ${passed ? "is-pass" : ""} ${editable ? "is-editable" : ""}"
        data-lc-dial
        data-topic-id="${escapeHtml(topic.id)}"
        data-threshold="${threshold}"
        style="--pct:${pct}; --threshold:${threshold}; --accent:${accent}"
        role="slider"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="${pct}"
        aria-label="Levelcheck-Ergebnis in Prozent"
        tabindex="${editable ? "0" : "-1"}"
      >
        <div class="lc-dial__ring" aria-hidden="true"></div>
        <div class="lc-dial__threshold" aria-hidden="true" title="Check erreicht ab ${threshold} %"></div>
        <div class="lc-dial__knob" aria-hidden="true"></div>
        <div class="lc-dial__center">
          <strong data-lc-dial-value>${pct} %</strong>
          <span>richtig</span>
        </div>
      </div>
      <p class="lc-dial__hint">
        ${
          passed
            ? `Ab ${threshold} % gilt der Check als erreicht.`
            : `Drehen oder schieben · Markierung bei ${threshold} %.`
        }
      </p>
      ${
        editable
          ? `<div class="lc-dial__controls">
              <input type="range" class="lc-dial__range" min="0" max="100" step="1" value="${pct}" aria-label="Prozent-Schieberegler" />
              <button type="button" class="zielpfad-btn" data-lc-dial-save data-topic-id="${escapeHtml(topic.id)}">Ergebnis speichern</button>
            </div>`
          : ""
      }`;
  }

  function renderFeedbackField(topic, fieldKey, label, hint) {
    const options = feedbackOptions(fieldKey);
    const value = topic[fieldKey] || "";
    const selectValue = resolveFeedbackSelectValue(value, options);
    const isCustom = selectValue === CUSTOM_OPTION;
    const saving = state.saving === `${topic.id}_${fieldKey}`;
    const xpField = fieldKey === "nextGoal" ? "nextGoal" : fieldKey;

    return `
      <div class="zs-feedback-field" data-feedback-field="${escapeHtml(fieldKey)}">
        <label class="zs-feedback-label">
          <span>${escapeHtml(label)} ${renderXpHint(xpField, topic)}</span>
          ${hint ? `<span class="zs-feedback-hint">${escapeHtml(hint)}</span>` : ""}
        </label>
        <select
          class="zs-feedback-select"
          data-topic-id="${escapeHtml(topic.id)}"
          data-field="${escapeHtml(fieldKey)}"
          ${saving ? "disabled" : ""}
        >
          <option value="">– wählen –</option>
          ${options
            .map(
              (o) =>
                `<option value="${escapeHtml(o.value)}" ${selectValue === o.value ? "selected" : ""}>${escapeHtml(o.label)}</option>`
            )
            .join("")}
          <option value="${CUSTOM_OPTION}" ${isCustom ? "selected" : ""}>Eigene Antwort…</option>
        </select>
        <input
          type="text"
          class="zs-feedback-custom ${isCustom ? "" : "zs-feedback-custom-hidden"}"
          data-topic-id="${escapeHtml(topic.id)}"
          data-field="${escapeHtml(fieldKey)}"
          maxlength="500"
          placeholder="Eigene Antwort eingeben…"
          value="${isCustom ? escapeHtml(value) : ""}"
          ${saving || !isCustom ? "disabled" : ""}
        />
      </div>`;
  }

  function renderFeedbackBody(topic) {
    const V = window.LogbuchVisuals;
    if (!V) return "";

    const glowOptions = feedbackOptions("glow");
    const growOptions = feedbackOptions("grow");
    const nextOptions = feedbackOptions("nextGoal");

    function renderChoiceCard({ fieldKey, title, question, accent, options }) {
      const value = topic[fieldKey] || "";
      const activeValue = resolveFeedbackSelectValue(value, options);
      const isCustom = activeValue === CUSTOM_OPTION;
      const saving = state.saving === `${topic.id}_${fieldKey}`;

      const tiles = [
        ...options.map((o) => ({
          value: o.value,
          icon: "◆",
          title: o.label,
          desc: o.desc || "",
          accent
        })),
        {
          value: CUSTOM_OPTION,
          icon: "✍",
          title: "Eigene Antwort…",
          desc: "Freitext",
          accent
        }
      ];

      return `
        <article class="zielpfad-eval-card" style="--eval-accent:${accent}" data-zs-reflection-field="${escapeHtml(fieldKey)}" data-topic-id="${escapeHtml(topic.id)}">
          <h4 class="zielpfad-eval-card__title">${escapeHtml(title)}</h4>
          <p class="zielpfad-eval-card__question">${escapeHtml(question)}</p>
          ${V.strategyTileGrid(tiles, activeValue, "data-zs-select-reflection")}
          <input
            type="text"
            class="zs-feedback-custom ${isCustom ? "" : "zs-feedback-custom-hidden"}"
            data-topic-id="${escapeHtml(topic.id)}"
            data-field="${escapeHtml(fieldKey)}"
            maxlength="500"
            placeholder="Eigene Antwort eingeben…"
            value="${isCustom ? escapeHtml(value) : ""}"
            ${saving || !isCustom ? "disabled" : ""}
          />
        </article>`;
    }

    return `
      <div class="zielpfad-eval-grid zielpfad-eval-grid--modal">
        ${renderChoiceCard({
          fieldKey: "glow",
          title: "GLOW",
          question: "Was hat schon gut funktioniert und möchtest du beibehalten?",
          accent: "#22c55e",
          options: glowOptions
        })}
        ${renderChoiceCard({
          fieldKey: "grow",
          title: "GROW",
          question: "Woran kannst du noch wachsen?",
          accent: "#f2c400",
          options: growOptions
        })}
        ${renderChoiceCard({
          fieldKey: "nextGoal",
          title: "NEXT",
          question: "Was machst du bei der nächsten Arbeit besser oder anders?",
          accent: "#f2c400",
          options: nextOptions
        })}
      </div>`;
  }

  function renderReflectionModal() {
    if (!state.modal || state.modal.type !== "reflection") return "";
    const topic = findTopic(state.modal.topicId);
    if (!topic?.targetGrade || topic.requiresTargetGrade === false) return "";

    return `
      <div class="zielpfad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Auswertung">
        <div class="zielpfad-modal zielpfad-modal--reflect" data-zs-modal-panel>
          <div class="zielpfad-modal__head">
            <div class="zielpfad-modal__titles">
              <h3 class="zielpfad-modal__title">Glow · Grow · Next</h3>
              <p class="zielpfad-modal__sub">Kurze Auswertung nach der Arbeit – tippe deine Antworten an.</p>
            </div>
            <button type="button" class="zielpfad-modal__close" data-zs-close-grade-modal>Fertig</button>
          </div>
          ${renderFeedbackBody(topic)}
        </div>
      </div>`;
  }

  function renderZielpfadHero(topic) {
    const subject = escapeHtml(state.selectedSubject || topic?.subject || "");
    const name = topic ? escapeHtml(topic.name) : "–";
    const typePart = topic?.checkpointTypeLabel ? escapeHtml(topic.checkpointTypeLabel) : "Check";
    const datePart = topic?.checkpointDateLabel
      ? escapeHtml(topic.checkpointDateLabel)
      : "Termin folgt";
    const hasTarget = !!topic?.targetGrade;
    const goalPart = hasTarget
      ? formatGradeLabel(topic.targetGradeLabel || topic.targetGrade)
      : "–";
    const locked = !!topic?.locked;
    const showZielnote = topic?.requiresTargetGrade === true;

    return `
      <article class="zielpfad-hero-panel">
        <div class="zielpfad-hero-panel__meta">
          <p class="zielpfad-hero-panel__eyebrow">Mein Zielpfad</p>
          <h2 class="zielpfad-hero-panel__title">${subject} · ${name}</h2>
          <p class="zielpfad-hero-panel__sub">${typePart} · ${datePart}</p>
          ${
            !showZielnote
              ? `<p class="zielpfad-hero-panel__lock">Levelchecks ohne Zielnote – Ergebnis und geprüfte Ziele findest du im <b>Levelplan</b>.</p>`
              : ""
          }
        </div>
        ${
          topic && !locked && showZielnote
            ? `<div class="zielpfad-hero-panel__grades">
                <article class="zielpfad-grade-glow zielpfad-grade-glow--target">
                  <span class="zielpfad-grade-glow__label">Meine Zielnote</span>
                  <strong class="zielpfad-grade-glow__value">${escapeHtml(goalPart)}</strong>
                  <p class="zielpfad-grade-glow__hint">${
                    hasTarget
                      ? "Für Klassenarbeit oder Test."
                      : "Zielnote nur für Klassenarbeit / Test."
                  }</p>
                  <button
                    type="button"
                    class="zielpfad-btn"
                    data-zs-open-grade-modal="target"
                    data-topic-id="${escapeHtml(topic.id)}"
                  >${hasTarget ? "Zielnote ändern" : "Zielnote festlegen"}</button>
                </article>
              </div>`
              : ""
        }
      </article>`;
  }

  function renderLevelCards(topic) {
    if (!topic) return "";
    if (topic.requiresTargetGrade === false) return "";
    if (!topic.targetGrade) {
      return `
        <section class="zielpfad-block">
          <h3 class="zielpfad-block__title g-kicker">Dein Zielprofil</h3>
          <p class="zielpfad-block__sub">Lege zuerst oben eine Zielnote fest – dann siehst du hier die Kreise für Rookie, Operator und Street Legend.</p>
        </section>`;
    }
    const profile = getGradeRequirements(topic.targetGrade);
    if (!profile) {
      return `
        <section class="zielpfad-block">
          <h3 class="zielpfad-block__title g-kicker">Dein Zielprofil</h3>
          <p class="zielpfad-block__sub">Für die Zielnote ${escapeHtml(formatGradeLabel(topic.targetGrade))} sind noch keine Anforderungen hinterlegt.</p>
        </section>`;
    }

    return `
      <section class="zielpfad-block">
        <h3 class="zielpfad-block__title g-kicker">Dein Zielprofil</h3>
        <p class="zielpfad-block__sub">Die Kreise zeigen die Vorgabe für Zielnote ${escapeHtml(formatGradeLabel(topic.targetGrade))}.</p>
        ${renderZielprofilRings(topic)}
      </section>`;
  }

  function renderZielprofilRings(topic) {
    if (!topic?.targetGrade) return "";
    const profile = getGradeRequirements(topic.targetGrade);
    if (!profile) return "";

    let anyBeyond = false;
    const cards = LEVEL_CHECK_TIER_ORDER.map((tier) => {
      const p = levelProgressForTarget(topic, tier);
      if (p.goesBeyond) anyBeyond = true;
      const label = LEVEL_CHECK_TIER_LABELS[tier] || tier;
      const ringPct = p.isVoluntaryTier ? 0 : p.pctRequired || 0;
      const centerValue = p.isVoluntaryTier ? "frei" : `${p.pctRequired} %`;
      const pillClass = p.isVoluntaryTier ? "g-pill g-pill--free" : "g-pill g-pill--need";
      const pillText = p.isVoluntaryTier ? "Freiwillig" : `Für dein Ziel: ${p.pctRequired} %`;

      return `
        <article class="zielpfad-ring-card ${p.isVoluntaryTier ? "is-voluntary" : ""}" style="--grade-accent:${TIER_ACCENTS[tier]}">
          <div class="grade-goal-ring" style="--progress:${ringPct}; --accent:${TIER_ACCENTS[tier]}">
            <div class="grade-goal-ring__inside">
              <strong>${escapeHtml(centerValue)}</strong>
            </div>
          </div>
          <div class="zielpfad-ring-card__text">
            <strong class="g-tier-name">${escapeHtml(label)}</strong>
            <span class="${pillClass}">${escapeHtml(pillText)}</span>
          </div>
        </article>`;
    }).join("");

    return `${anyBeyond ? `<p class="zielpfad-beyond-hint">Stark – du gehst schon über dein Ziel hinaus!</p>` : ""}
      <div class="zielpfad-ring-grid">${cards}</div>`;
  }

  function renderTargetGradeModal() {
    if (!state.modal || state.modal.type !== "targetGrade") return "";
    const topic = findTopic(state.modal.topicId);
    if (!topic || topic.requiresTargetGrade === false) return "";

    const options = gradeOptions();
    const selected = topic.targetGrade != null ? String(topic.targetGrade) : "";

    const hasSelectedProfile = selected ? !!gradeRuleProfile(selected) : true;
    const selectedText = selected ? formatGradeLabel(selected) : "";

    return `
      <div class="zielpfad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Zielnote auswählen">
        <div class="zielpfad-modal" data-zs-modal-panel>
          <div class="zielpfad-modal__head">
            <div class="zielpfad-modal__titles">
              <h3 class="zielpfad-modal__title">Zielnote auswählen</h3>
              <p class="zielpfad-modal__sub">Tippe eine Note an. Die Zielnote wird gespeichert.</p>
            </div>
            <button type="button" class="zielpfad-modal__close" data-zs-close-grade-modal>Schließen</button>
          </div>

          <div class="zielpfad-grade-tile-grid">
            ${options
              .map((g) => {
                const val = String(g.value);
                const profile = gradeRuleProfile(val);
                const isMissing = !profile;
                const isSel = selected && val === selected;
                return `
                  <button
                    type="button"
                    class="zielpfad-grade-tile ${isSel ? "is-selected" : ""} ${isMissing ? "is-missing" : ""}"
                    data-zs-select-grade="target"
                    data-topic-id="${escapeHtml(topic.id)}"
                    data-grade="${escapeHtml(val)}"
                    aria-pressed="${isSel ? "true" : "false"}"
                  >
                    <span class="zielpfad-grade-tile__label">${escapeHtml(g.label)}</span>
                    ${
                      isMissing
                        ? `<span class="zielpfad-grade-tile__missing">Keine Anforderungen</span>`
                        : ""
                    }
                  </button>`;
              })
              .join("")}
          </div>

          ${
            selected && !hasSelectedProfile
              ? `<div class="zielpfad-modal__warn">Für die Zielnote ${escapeHtml(selectedText)} sind noch keine Anforderungen hinterlegt.</div>`
              : ""
          }

          <div class="zielpfad-modal__foot">
            <p class="zielpfad-modal__hint">Hinweis: XP für Zielsetzung wird nur beim ersten Festlegen vergeben.</p>
          </div>
        </div>
      </div>`;
  }

  function renderAchievedGradeModal() {
    if (!state.modal || state.modal.type !== "achievedGrade") return "";
    const topic = findTopic(state.modal.topicId);
    if (!topic || topic.requiresTargetGrade === false) return "";

    const options = achievedGradeOptions();
    const selected = topic.achievedGrade != null ? String(topic.achievedGrade) : "";

    return `
      <div class="zielpfad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Erreichte Note">
        <div class="zielpfad-modal" data-zs-modal-panel>
          <div class="zielpfad-modal__head">
            <div class="zielpfad-modal__titles">
              <h3 class="zielpfad-modal__title">Erreichte Note</h3>
              <p class="zielpfad-modal__sub">Welche Note hast du in der Arbeit bekommen? Zehntelnoten sind möglich. Danach kommt Glow · Grow · Next.</p>
            </div>
            <button type="button" class="zielpfad-modal__close" data-zs-close-grade-modal>Schließen</button>
          </div>
          <div class="zielpfad-grade-tile-grid zielpfad-grade-tile-grid--tenths">
            ${options
              .map((g) => {
                const val = String(g.value);
                const isSel = selected && val === selected;
                return `
                  <button
                    type="button"
                    class="zielpfad-grade-tile zielpfad-grade-tile--compact ${isSel ? "is-selected" : ""}"
                    data-zs-select-achieved-grade
                    data-topic-id="${escapeHtml(topic.id)}"
                    data-grade="${escapeHtml(val)}"
                    aria-pressed="${isSel ? "true" : "false"}"
                  >
                    <span class="zielpfad-grade-tile__label">${escapeHtml(g.label)}</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>
      </div>`;
  }

  function renderNextStep(topic) {
    if (!topic?.targetGrade) return "";

    const minimumNext = pickMinimumNext(topic);
    const challengeNext = pickChallengeNext(topic);

    if (!minimumNext && !challengeNext) {
      return `
        <section class="zielpfad-block zielpfad-next">
          <div class="zielpfad-next-dual">
            <article class="zielpfad-next-card zielpfad-next-card--done">
              <p class="zielpfad-next-card__eyebrow">Dein nächster Schritt</p>
              <p class="zielpfad-next-card__text">${
                topic.onTrack
                  ? "Ziel erreicht – stark gemacht!"
                  : "Markiere deinen Fortschritt im Mein Lernstand."
              }</p>
              <div class="zielpfad-actions">
                <button type="button" class="zielpfad-btn" data-zs-goto-levelplan>Aufgabenübersicht öffnen</button>
              </div>
            </article>
          </div>
        </section>`;
    }

    return `
      <section class="zielpfad-block zielpfad-next">
        <div class="zielpfad-next-dual">
          <article class="zielpfad-next-card">
            <p class="zielpfad-next-card__eyebrow">Dein nächster Schritt</p>
            ${
              minimumNext
                ? `
              <p class="zielpfad-next-card__meta">${escapeHtml(minimumNext.tierLabel)} · ${escapeHtml(minimumNext.goalText)}</p>
              <p class="zielpfad-next-card__text">${escapeHtml(minimumNext.taskText)}</p>
              <div class="zielpfad-actions">
                ${actionButtonForItem(minimumNext, "Für mein Ziel weiterarbeiten")}
              </div>`
                : `
              <p class="zielpfad-next-card__text">Ziel erreicht – stark gemacht!</p>
              <p class="zielpfad-next-card__hint">Du kannst freiwillig weitergehen.</p>`
            }
          </article>
          <article class="zielpfad-next-card zielpfad-next-card--challenge">
            <p class="zielpfad-next-card__eyebrow">Du möchtest weitergehen?</p>
            ${
              challengeNext
                ? `
              <p class="zielpfad-next-card__meta">${escapeHtml(challengeNext.tierLabel)} · ${escapeHtml(challengeNext.goalText)}</p>
              <p class="zielpfad-next-card__text">${escapeHtml(challengeNext.taskText)}</p>
              <div class="zielpfad-actions">
                ${actionButtonForItem(challengeNext, "Herausforderung ausprobieren")}
              </div>`
                : `
              <p class="zielpfad-next-card__text">Gerade keine offene Herausforderung.</p>
              <div class="zielpfad-actions">
                <button type="button" class="zielpfad-btn zielpfad-btn--ghost" data-zs-goto-levelplan>Aufgabenübersicht öffnen</button>
              </div>`
            }
          </article>
        </div>
      </section>`;
  }

  function renderOpenForGoalCard(topic) {
    if (!topic?.targetGrade) return "";

    const totalGoals = Math.max(0, Number(topic.totalGoals) || 0);
    const recommended = recommendedTierCounts(totalGoals, topic.targetGrade);
    if (!recommended) return "";

    const lines = [];
    for (const tier of LEVEL_CHECK_TIER_ORDER) {
      const required = recommended[tier] || 0;
      if (required <= 0) continue;
      const tierInfo = (topic.tiers || []).find((t) => t.id === tier);
      const current = tierInfo?.current ?? 0;
      const open = Math.max(0, required - current);
      if (open <= 0) continue;
      const label = LEVEL_CHECK_TIER_LABELS[tier] || tier;
      lines.push(`${open} ${label}-Aufgabe${open === 1 ? "" : "n"}`);
    }

    if (!lines.length) {
      return `
        <section class="zielpfad-block">
          <article class="zielpfad-open-card zielpfad-open-card--ok">
            <h3 class="zielpfad-open-card__title">Für dein Ziel noch offen</h3>
            <p class="zielpfad-open-card__text">Nichts mehr – dein Zielanteil ist geschafft. Stark – du kannst freiwillig weitergehen!</p>
          </article>
        </section>`;
    }

    return `
      <section class="zielpfad-block">
        <article class="zielpfad-open-card">
          <h3 class="zielpfad-open-card__title">Für dein Ziel noch offen</h3>
          <ul class="zielpfad-open-card__list">
            ${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
          </ul>
        </article>
      </section>`;
  }

  function renderGoalReachedBanner(topic) {
    if (!topic?.onTrack || !topic?.targetGrade) return "";
    return `
      <article class="zielpfad-goal-reached">
        <h4 class="zielpfad-goal-reached__title">Ziel erreicht – stark gemacht!</h4>
        <p class="zielpfad-goal-reached__text">Du kannst weiterhin Herausforderungen ausprobieren.</p>
      </article>`;
  }

  function taskActionLabel(item) {
    if (item.status === "in_arbeit") return "Weiterarbeiten";
    if (item.status === "sicher" || item.status === "geschafft") return "Aufgabe ansehen";
    return "Aufgabe starten";
  }

  function renderLevelTile(item, topicId) {
    const isRequired = itemIsRequired(item);
    const status = item.status || "offen";
    const tierLabel = item.tierLabel || LEVEL_CHECK_TIER_LABELS[item.tier] || item.tier || "Level";
    const accent = TIER_ACCENTS[item.tier] || "var(--sl)";
    const short = TIER_SHORT[item.tier] || "";
    const statusKey = status === "sicher" || status === "geschafft" ? "sicher" : status === "in_arbeit" ? "arbeit" : "offen";
    const pillClass = statusKey === "sicher" ? "g-pill g-pill--sicher" : statusKey === "arbeit" ? "g-pill g-pill--arbeit" : "g-pill g-pill--offen";
    const dotClass = item.tier === "operator" ? "g-tier-dot g-tier-dot--operator" : item.tier === "street_legend" ? "g-tier-dot g-tier-dot--legend" : "g-tier-dot";
    return `
      <button
        type="button"
        class="zs-goal-tile zs-goal-tile--level ${isRequired ? "is-required" : "is-challenge"} zs-goal-tile--${status === "sicher" || status === "geschafft" ? "done" : status === "in_arbeit" ? "arbeit" : "offen"}"
        style="--grade-accent:${accent}"
        data-zs-open-goal="${escapeHtml(topicId)}"
        data-zs-goal-key="${escapeHtml(String(item.goalId || item.goalText || ""))}"
        data-zs-tier="${escapeHtml(item.tier || "")}"
      >
        <span class="zs-goal-tile__level"><i class="${dotClass}" aria-hidden="true"></i>${escapeHtml(short)} ${escapeHtml(tierLabel)}</span>
        <span class="${pillClass}">${escapeHtml(statusLabelForGoal(status))}</span>
        <span class="zs-goal-tile__need ${isRequired ? "is-need" : "is-free"}">${isRequired ? "nötig" : "freiwillig"}</span>
      </button>`;
  }

  function renderLernzielRow(group, topicId) {
    const byTier = new Map((group.items || []).map((item) => [item.tier, item]));
    const levelTiles = LEVEL_CHECK_TIER_ORDER.map((tier) => byTier.get(tier))
      .filter(Boolean)
      .map((item) => renderLevelTile(item, topicId))
      .join("");

    if (!levelTiles) return "";

    return `
      <article class="zs-lernziel-row">
        <div class="zs-lernziel-row__head">
          <h4 class="zs-lernziel-row__title">${escapeHtml(group.goalText || "Lernziel")}</h4>
        </div>
        <div class="zs-goal-tile-grid zs-goal-tile-grid--levels">
          ${levelTiles}
        </div>
      </article>`;
  }

  function findWorkItem(topic, goalKey, tier) {
    const key = String(goalKey || "");
    return (
      allWorkItemsForTopic(topic).find(
        (item) =>
          String(item.goalId || item.goalText || "") === key &&
          (!tier || String(item.tier) === String(tier))
      ) || null
    );
  }

  function renderGoalDetailModal() {
    if (!state.modal || state.modal.type !== "goalDetail") return "";
    const topic = findTopic(state.modal.topicId);
    if (!topic) return "";
    const item = findWorkItem(topic, state.modal.goalKey, state.modal.tier);
    if (!item) return "";
    const isRequired = itemIsRequired(item);
    const tierLabel = item.tierLabel || LEVEL_CHECK_TIER_LABELS[item.tier] || item.tier || "";

    return `
      <div class="zielpfad-modal-backdrop" role="dialog" aria-modal="true" aria-label="Zielbeschreibung">
        <div class="zielpfad-modal zielpfad-modal--goal" data-zs-modal-panel>
          <div class="zielpfad-modal__head">
            <div class="zielpfad-modal__titles">
              <p class="zielpfad-modal__kicker">${escapeHtml(item.goalText || "Lernziel")} · ${escapeHtml(tierLabel)}</p>
              <h3 class="zielpfad-modal__title">${escapeHtml(tierLabel)}</h3>
              <p class="zielpfad-modal__sub">${escapeHtml(item.pathLabel || tierPathLabel(isRequired))} – das solltest du können:</p>
            </div>
            <button type="button" class="zielpfad-modal__close" data-zs-close-grade-modal>Schließen</button>
          </div>
          <p class="zs-goal-detail__text">${escapeHtml(item.taskText || "–")}</p>
          <p class="zs-goal-detail__status">Stand: ${escapeHtml(statusLabelForGoal(item.status))}</p>
          <div class="zielpfad-modal__foot zs-goal-detail__actions">
            ${actionButtonForItem(item, "Im Lernstand üben")}
            <button type="button" class="zielpfad-btn zielpfad-btn--ghost" data-zs-goto-levelplan>Zum Lernstand</button>
          </div>
        </div>
      </div>`;
  }

  function renderGoalTasks(topic) {
    if (!topic?.targetGrade) return "";

    const allItems = allWorkItemsForTopic(topic);
    if (!allItems.length) {
      return `
        <section class="zielpfad-block">
          <h3 class="zielpfad-block__title g-kicker">Lernziele</h3>
          <article class="zielpfad-task-empty">
            <p>Für dieses Thema sind noch keine Lernziele hinterlegt.</p>
          </article>
        </section>`;
    }

    const groups = groupItemsByGoal(allItems).sort(
      (a, b) =>
        (a.items[0]?.sortIndex ?? 0) - (b.items[0]?.sortIndex ?? 0) ||
        String(a.goalText || "").localeCompare(String(b.goalText || ""), "de")
    );

    return `
      <section class="zielpfad-block">
        ${renderGoalReachedBanner(topic)}
        <h3 class="zielpfad-block__title g-kicker">Lernziele</h3>
        <p class="zielpfad-block__sub">
          Pro Lernziel siehst du die Level in der Reihenfolge Rookie → Operator → Street Legend.
          Fortschritt eintragen und üben machst du im <b>Lernstand</b> – hier nur der Überblick für deine Zielnote.
        </p>
        <div class="zs-lernziel-list">
          ${groups.map((group) => renderLernzielRow(group, topic.id)).join("")}
        </div>
        <div class="zs-lernziel-footer">
          <button type="button" class="zielpfad-btn" data-zs-goto-levelplan>Im Lernstand weiterüben</button>
        </div>
      </section>`;
  }

  function renderGoalResultBadge(topic) {
    const met = isTargetGradeMet(topic);
    if (met === null) return "";
    const threshold = topic.unlockThreshold || passPercent();
    return met
      ? `<span class="zs-goal-badge zs-goal-badge-met">≥ ${threshold} % – Thema bestanden ✓</span>`
      : `<span class="zs-goal-badge zs-goal-badge-missed">Unter ${threshold} % – noch üben</span>`;
  }

  function renderResultSection(topic) {
    if (!topic?.targetGrade || topic.requiresTargetGrade === false) return "";
    const hasAchieved = topic.achievedGrade != null && topic.achievedGrade !== "";
    const achievedLabel = hasAchieved
      ? formatGradeLabel(topic.achievedGradeLabel || topic.achievedGrade)
      : null;
    const reflectionCount = ["glow", "grow", "nextGoal"].filter((k) =>
      String(topic[k] ?? "").trim()
    ).length;
    const targetLabel = formatGradeLabel(topic.targetGradeLabel || topic.targetGrade);

    return `
      <section class="zielpfad-block zielpfad-result">
        <h3 class="zielpfad-block__title">Nach der Klassenarbeit / dem Test</h3>
        <article class="zs-result-compact">
          <div class="zs-result-compact__grades">
            <div class="zs-result-compact__grade">
              <span>Zielnote</span>
              <strong>${escapeHtml(targetLabel)}</strong>
            </div>
            <div class="zs-result-compact__grade ${hasAchieved ? "is-set" : ""}">
              <span>Erreicht</span>
              <strong>${hasAchieved ? escapeHtml(achievedLabel) : "–"}</strong>
            </div>
          </div>
          <p class="zs-result-compact__hint">
            Trage deine Note ein – danach öffnet sich Glow · Grow · Next.
          </p>
          <div class="zs-result-compact__actions">
            <button
              type="button"
              class="zielpfad-btn"
              data-zs-open-achieved-grade-modal
              data-topic-id="${escapeHtml(topic.id)}"
            >
              ${hasAchieved ? "Erreichte Note ändern" : "Erreichte Note eintragen"}
            </button>
            ${
              hasAchieved
                ? `<button
                    type="button"
                    class="zielpfad-btn"
                    data-zs-open-reflection
                    data-topic-id="${escapeHtml(topic.id)}"
                  >
                    Glow · Grow · Next${reflectionCount ? ` (${reflectionCount}/3)` : ""}
                  </button>`
                : ""
            }
          </div>
        </article>
      </section>`;
  }

  function renderArchivedFeedback(topic) {
    const glow = topic.glow || "";
    const grow = topic.grow || "";
    const nextGoal = topic.nextGoal || "";
    const hasAny = [glow, grow, nextGoal].some((v) => String(v ?? "").trim());
    if (!hasAny) return "";

    return `
      <div class="zielpfad-eval-grid zielpfad-eval-grid--archived">
        <article class="zielpfad-eval-card zielpfad-eval-card--glow" style="--eval-accent:#22c55e">
          <h4 class="zielpfad-eval-card__title">GLOW</h4>
          <p class="zielpfad-eval-card__question">Was hat schon gut funktioniert?</p>
          <div class="zielpfad-eval-card__value">${glow ? escapeHtml(glow) : "—"}</div>
        </article>
        <article class="zielpfad-eval-card zielpfad-eval-card--grow" style="--eval-accent:#f2c400">
          <h4 class="zielpfad-eval-card__title">GROW</h4>
          <p class="zielpfad-eval-card__question">Woran kannst du noch wachsen?</p>
          <div class="zielpfad-eval-card__value">${grow ? escapeHtml(grow) : "—"}</div>
        </article>
        <article class="zielpfad-eval-card zielpfad-eval-card--next" style="--eval-accent:#f2c400">
          <h4 class="zielpfad-eval-card__title">NEXT</h4>
          <p class="zielpfad-eval-card__question">Was machst du bei der nächsten Arbeit anders?</p>
          <div class="zielpfad-eval-card__value">${nextGoal ? escapeHtml(nextGoal) : "—"}</div>
        </article>
      </div>`;
  }

  function renderArchivedTopicCard(topic) {
    const V = window.LogbuchVisuals;
    const datePart = topic.checkpointDateLabel
      ? escapeHtml(topic.checkpointDateLabel)
      : "ohne Termin";
    const typePart = topic.checkpointTypeLabel
      ? `${escapeHtml(topic.checkpointTypeLabel)} · `
      : "";
    const prog = topic.targetGrade ? topicTaskProgress(topic) : null;
    const pct =
      prog && prog.hasRecommended && prog.total > 0
        ? Math.round((prog.completed / prog.total) * 100)
        : null;
    const reflectionDone = ["glow", "grow", "nextGoal"].filter((k) =>
      String(topic[k] ?? "").trim()
    ).length;

    return `
      <article class="zielpfad-archived-card" data-topic-id="${escapeHtml(topic.id)}">
        <div class="zielpfad-archived-card__main">
          <div class="zielpfad-archived-card__copy">
            <p class="zielpfad-archived-card__title">${escapeHtml(topic.name)}</p>
            <p class="zielpfad-archived-card__meta">${typePart}${datePart}</p>
            <div class="zielpfad-archived-card__grades">
              <span>Ziel: ${escapeHtml(topic.targetGradeLabel || "–")}</span>
              <span>Erreicht: ${escapeHtml(
                topic.achievedGradeLabel ||
                  (topic.achievedGrade != null ? formatGradeLabel(topic.achievedGrade) : "–")
              )}</span>
            </div>
            ${renderGoalResultBadge(topic)}
            <p class="zielpfad-archived-card__reflection">
              Reflexion: ${reflectionDone}/3 ${reflectionDone === 3 ? "✓" : "offen"}
            </p>
          </div>
          ${
            V && pct != null
              ? V.circularProgress({
                  completed: prog.completed,
                  total: prog.total,
                  label: "Fortschritt",
                  size: 88,
                  accent: topic.onTrack ? "#22c55e" : "#f2c400"
                })
              : ""
          }
        </div>
        <div class="zielpfad-archived-card__body" hidden>
          ${renderArchivedFeedback(topic)}
        </div>
        <div class="zielpfad-actions">
          <button type="button" class="zielpfad-btn zielpfad-btn--ghost zielpfad-btn--sm" data-zs-toggle-archived="${escapeHtml(topic.id)}">
            Auswertung ansehen
          </button>
        </div>
      </article>`;
  }

  function wrapView(id, html) {
    return `<section class="spielfeld-view" data-view="${escapeHtml(id)}">${html || ""}</section>`;
  }

  function currentUpcomingTopic() {
    const group = visibleGroups()[0];
    if (!group) return null;
    return splitTopicsForSubject(group).upcoming;
  }

  function renderSpielfeldHead(topic) {
    const subject = state.selectedSubject || topic?.subject || "";
    const kicker = subject ? `Meine Ziele · ${subject}` : "Meine Ziele";
    const title = topic?.name || "Meine Ziele";
    return `
      <header class="spielfeld-head" data-kachel="zielsetzung">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="spielfeld-head__row">
          <div>
            <span class="g-kicker">${escapeHtml(kicker)}</span>
            <h1 class="spielfeld-head__title">${escapeHtml(title)}</h1>
          </div>
          <div class="spielfeld-head__where" data-spielfeld-where>Übersicht</div>
        </div>
      </header>`;
  }

  function lernzieleSicherCount(topic) {
    const items = allWorkItemsForTopic(topic);
    const total = items.length;
    const sicher = items.filter((item) => item.status === "sicher" || item.status === "geschafft").length;
    return { sicher, total };
  }

  /**
   * Kacheln der Übersicht. Nur vorhandene Ziele-Daten.
   * Texte, Zahlen und Links hier ändern.
   */
  function renderZieleOverview(topic) {
    const hasTarget = !!topic?.targetGrade;
    const gradeLabel = hasTarget
      ? formatGradeLabel(topic.targetGradeLabel || topic.targetGrade)
      : "–";
    const next = hasTarget ? pickMinimumNext(topic) : null;
    const nextText = !topic
      ? "Wähle zuerst ein Fach und eine Zielnote."
      : !hasTarget
        ? "Lege zuerst eine Zielnote fest."
        : next
          ? `${next.tierLabel || ""} · ${next.goalText || next.taskText || "Nächster Schritt"}`.replace(/^ · /, "")
          : topic.onTrack
            ? "Ziel erreicht – stark gemacht!"
            : "Markiere deinen Fortschritt im Mein Lernstand.";
    const nextBtn = next
      ? resolvePracticeUrl(next.practiceUrl)
        ? `<button type="button" class="spielfeld-go" data-zs-practice-url="${escapeHtml(resolvePracticeUrl(next.practiceUrl))}">Für mein Ziel weiterarbeiten</button>`
        : `<button type="button" class="spielfeld-go" data-zs-goto-levelplan>Für mein Ziel weiterarbeiten</button>`
      : `<button type="button" class="spielfeld-go" data-spielfeld-go="naechster-schritt">Für mein Ziel weiterarbeiten</button>`;
    const log = topic ? lernzieleSicherCount(topic) : { sicher: 0, total: 0 };
    const profilLead = hasTarget
      ? `Die Kreise zeigen die Vorgabe für Zielnote ${gradeLabel}.`
      : "Lege zuerst eine Zielnote fest.";
    const profilBody = hasTarget
      ? renderZielprofilRings(topic) || `<p>${escapeHtml(profilLead)}</p>`
      : "";
    return `
      <div class="spielfeld-grid">
        <div class="g-panel spielfeld-tile">
          <span class="g-kicker">Zielnote</span>
          <div class="spielfeld-big">${escapeHtml(gradeLabel)}</div>
          <p>${hasTarget ? "Für Klassenarbeit oder Test." : "Noch keine Zielnote gesetzt."}</p>
          <button type="button" class="spielfeld-link" data-spielfeld-go="zielnote">Zielnote ändern</button>
        </div>
        <div class="g-panel spielfeld-tile hot">
          <span class="g-kicker">Nächster Schritt</span>
          <h3>${escapeHtml(next?.goalText || "Nächster Schritt")}</h3>
          <p>${escapeHtml(nextText)}</p>
          <div>${nextBtn}</div>
        </div>
        <div class="g-panel spielfeld-tile spielfeld-tile--profil">
          <span class="g-kicker">Zielprofil</span>
          <h3>Zielprofil</h3>
          <p>${escapeHtml(profilLead)}</p>
          ${profilBody}
          <button type="button" class="spielfeld-link" data-spielfeld-go="zielprofil">Zielprofil ansehen</button>
        </div>
        <div class="g-panel spielfeld-tile spielfeld-tile--wide">
          <span class="g-kicker">Lernziele</span>
          <div class="spielfeld-big">${log.sicher}<small> von ${log.total} Stufen sicher</small></div>
          <p>Alle Missionen für deine Zielnote.</p>
          <button type="button" class="spielfeld-link" data-spielfeld-go="lernziele">Lernziele ansehen</button>
        </div>
      </div>`;
  }

  function renderZielnoteView(topic, past) {
    const V = window.LogbuchVisuals;
    const pastHtml = past.length
      ? V?.sectionBlock(
          "Vergangene Arbeiten",
          `<div class="zielpfad-archived-grid">${past.map(renderArchivedTopicCard).join("")}</div>`
        ) || ""
      : "";
    return `
      ${renderSubjectToolbar()}
      ${renderZielpfadHero(topic)}
      ${topic ? renderWegZurNote(topic) : ""}
      ${topic ? renderResultSection(topic) : ""}
      ${pastHtml}`;
  }

  function renderNaechsterSchrittView(topic) {
    if (!topic) {
      return `<p class="zielpfad-block__sub">Für dieses Fach ist noch keine anstehende Klassenarbeit hinterlegt.</p>`;
    }
    if (!topic.targetGrade) {
      return `<p class="zielpfad-block__sub">Lege zuerst eine Zielnote fest – dann siehst du hier den nächsten Schritt.</p>`;
    }
    return `${renderNextStep(topic)}${renderOpenForGoalCard(topic)}`;
  }

  function renderLernzieleView(topic) {
    if (!topic) {
      return `<p class="zielpfad-block__sub">Für dieses Fach ist noch keine anstehende Klassenarbeit hinterlegt.</p>`;
    }
    if (!topic.targetGrade) {
      return `<p class="zielpfad-block__sub">Lege zuerst eine Zielnote fest – dann siehst du hier die Lernziele.</p>`;
    }
    return renderGoalTasks(topic);
  }

  function renderTopicZielpfad(topic) {
    return `
      <div class="zielpfad-topic" data-topic-id="${escapeHtml(topic.id)}">
        ${renderLevelCards(topic)}
        ${
          topic.targetGrade && topic.requiresTargetGrade !== false
            ? `${renderNextStep(topic)}
               ${renderGoalTasks(topic)}
               ${renderResultSection(topic)}`
            : ""
        }
      </div>`;
  }

  function renderSubjectToolbar() {
    const subjects = availableSubjects();
    const V = window.LogbuchVisuals;
    if (!subjects.length || !V) return "";

    return V.chipBar(
      subjects.map((s) => ({ value: s, label: s })),
      state.selectedSubject,
      "data-zs-subject"
    );
  }

  function renderLoadError() {
    const V = window.LogbuchVisuals;
    return (
      V?.pageShell(
        V.emptyState({
          title: "Zielsetzung konnte nicht geladen werden.",
          text: "Bitte erneut versuchen – manchmal hilft ein kurzer Moment oder Tab-Wechsel.",
          hint: "Erneut laden"
        })
      ) || ""
    );
  }

  function emptyZiele(title, text) {
    const V = window.LogbuchVisuals;
    return (
      V?.emptyState({
        title,
        text
      }) || ""
    );
  }

  function renderGrouped() {
    if (!state.data?.hasClass) {
      return emptyZiele("Dir ist noch keine Klasse zugeordnet.", "Bitte wende dich an deine Lehrkraft.");
    }

    if (!state.selectedSubject) {
      return emptyZiele(
        "Bitte wähle zuerst ein Fach.",
        "Danach siehst du deinen Zielpfad für die anstehende Klassenarbeit."
      );
    }

    const groups = visibleGroups();
    if (!state.data?.grouped?.length) {
      return emptyZiele(
        "Noch keine Themen.",
        "Sobald deine Lehrkraft im Levelstatus Themen anlegt, kannst du hier deine Zielnote setzen."
      );
    }

    const group = groups[0];
    if (!group) {
      return emptyZiele(
        `Für ${state.selectedSubject} gibt es noch kein Klassenarbeit-Thema.`,
        "Deine Lehrkraft legt Themen im Levelstatus an – Termine im Checkpoint-Plan."
      );
    }

    const { upcoming, past } = splitTopicsForSubject(group);
    if (!upcoming && !past.length) {
      return emptyZiele(
        `Für ${state.selectedSubject} gibt es noch kein Klassenarbeit-Thema.`,
        "Deine Lehrkraft legt Themen im Levelstatus an – Termine im Checkpoint-Plan."
      );
    }

    const topic = upcoming;
    const missing = `<p class="goal-card__what">Für ${escapeHtml(state.selectedSubject)} ist noch keine anstehende Klassenarbeit hinterlegt.</p>`;
    return `
      ${wrapView("uebersicht", renderZieleOverview(topic))}
      ${wrapView("zielnote", renderZielnoteView(topic, past))}
      ${wrapView("zielprofil", topic ? renderLevelCards(topic) : missing)}
      ${wrapView("naechster-schritt", renderNaechsterSchrittView(topic))}
      ${wrapView("lernziele", renderLernzieleView(topic))}`;
  }

  function render() {
    const root = document.getElementById("zielsetzung-screen-root");
    if (!root) return;
    const V = window.LogbuchVisuals;

    if (state.loading && !state.data) {
      window.Spielfeld?.unmount?.();
      root.innerHTML = `<div class="logbuch-loading">Lade Zielsetzung…</div>`;
      return;
    }

    if (!state.data) {
      window.Spielfeld?.unmount?.();
      root.innerHTML = renderLoadError();
      root.querySelector(".empty-state-card")?.addEventListener("click", () => {
        state.error = "";
        loadData(initGeneration);
      });
      return;
    }

    const group = visibleGroups()[0];
    const split = group ? splitTopicsForSubject(group) : { upcoming: null, past: [] };
    const upcoming = split.upcoming;
    const canSplit = !!(state.data?.hasClass && upcoming) || !!(split.past && split.past.length);
    const views = canSplit ? ZIELE_VIEWS : [];

    window.Spielfeld?.mount({
      section: "zielsetzung",
      views,
      defaultView: "uebersicht"
    });

    root.innerHTML =
      V?.pageShell(`
        <div class="zielpfad-app spielfeld-page">
          ${renderSpielfeldHead(upcoming)}
          ${state.message ? `<div class="logbuch-msg logbuch-msg-ok">${escapeHtml(state.message)}</div>` : ""}
          ${state.error ? `<div class="logbuch-msg logbuch-msg-error">${escapeHtml(state.error)}</div>` : ""}
          ${
            canSplit
              ? renderGrouped()
              : `${renderSubjectToolbar()}${renderGrouped()}`
          }
          ${renderTargetGradeModal()}
          ${renderAchievedGradeModal()}
          ${renderGoalDetailModal()}
          ${renderReflectionModal()}
        </div>
      `) || "";

    bindHandlers(root);
    window.Spielfeld?.afterRender();
  }

  function bindHandlers(root) {
    root.querySelectorAll("[data-spielfeld-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.Spielfeld?.showView(btn.getAttribute("data-spielfeld-go"), { push: true });
      });
    });

    root.querySelectorAll("[data-zs-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSubject = btn.dataset.zsSubject;
        state.message = "";
        render();
      });
    });

    root.querySelectorAll("[data-zs-open-grade-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        if (!topicId) return;
        if (findTopic(topicId)?.requiresTargetGrade === false) return;
        state.modal = { type: "targetGrade", topicId };
        state.message = "";
        render();
      });
    });

    root.querySelectorAll("[data-zs-close-grade-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.modal = null;
        render();
      });
    });

    root.querySelectorAll(".zielpfad-modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target !== backdrop) return;
        state.modal = null;
        render();
      });
    });

    root.querySelectorAll("[data-zs-select-grade=\"target\"], [data-zs-select-grade]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        const grade = btn.dataset.grade;
        if (!topicId || !grade) return;
        if (findTopic(topicId)?.requiresTargetGrade === false) return;
        state.modal = null;
        saveField(topicId, "targetGradeKey", grade);
      });
    });

    root.querySelectorAll("[data-zs-open-achieved-grade-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        if (!topicId) return;
        if (findTopic(topicId)?.requiresTargetGrade === false) return;
        state.modal = { type: "achievedGrade", topicId };
        state.message = "";
        render();
      });
    });

    root.querySelectorAll("[data-zs-select-achieved-grade]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        const grade = btn.dataset.grade;
        if (!topicId || !grade) return;
        if (findTopic(topicId)?.requiresTargetGrade === false) return;
        state.modal = null;
        saveField(topicId, "achievedGradeKey", grade, { openReflection: true });
      });
    });

    root.querySelectorAll("[data-zs-open-reflection]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        if (!topicId) return;
        state.modal = { type: "reflection", topicId };
        state.message = "";
        render();
      });
    });

    root.querySelectorAll("[data-zs-open-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.zsOpenGoal;
        const goalKey = btn.dataset.zsGoalKey;
        const tier = btn.dataset.zsTier;
        if (!topicId || !goalKey) return;
        state.modal = { type: "goalDetail", topicId, goalKey, tier };
        state.message = "";
        render();
      });
    });
    // Reflection tiles (GLOW / GROW / NEXT) – wir speichern beim Tippen (Ausnahme: Eigene Antwort => Input anzeigen)
    root
      .querySelectorAll(".strategy-tile[data-zs-select-reflection]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const card = btn.closest("[data-zs-reflection-field]");
          if (!card) return;
          const topicId = card.dataset.topicId;
          const fieldKey = card.dataset.zsReflectionField;
          const val = btn.dataset.zsSelectReflection;
          if (!topicId || !fieldKey) return;

          if (val === CUSTOM_OPTION) {
            const input = card.querySelector(`.zs-feedback-custom[data-field="${fieldKey}"]`);
            if (input) {
              input.classList.remove("zs-feedback-custom-hidden");
              input.disabled = false;
              input.focus();
            }
            return;
          }

          saveField(topicId, mapFeedbackField(fieldKey), val);
        });
      });

    root.querySelectorAll(".zs-achieved-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        saveField(sel.dataset.topicId, sel.dataset.field, sel.value);
      });
    });

    root.querySelectorAll(".zs-feedback-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        const fieldWrap = sel.closest(".zs-feedback-field");
        const customInput = fieldWrap?.querySelector(".zs-feedback-custom");
        const isCustom = sel.value === CUSTOM_OPTION;

        if (customInput) {
          customInput.classList.toggle("zs-feedback-custom-hidden", !isCustom);
          customInput.disabled = !isCustom;
          if (!isCustom) customInput.value = "";
        }

        if (isCustom) {
          customInput?.focus();
          return;
        }

        saveField(sel.dataset.topicId, mapFeedbackField(sel.dataset.field), sel.value);
      });
    });

    root.querySelectorAll(".zs-feedback-custom").forEach((input) => {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          input.blur();
        }
      });
      input.addEventListener("blur", () => {
        if (input.disabled || input.classList.contains("zs-feedback-custom-hidden")) return;
        saveField(input.dataset.topicId, mapFeedbackField(input.dataset.field), input.value.trim());
      });
    });

    root.querySelectorAll("[data-zs-goto-levelplan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.StudentRouter?.navigateToSection("levelplan");
      });
    });

    root.querySelectorAll("[data-zs-toggle-voluntary]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.showVoluntary = !state.showVoluntary;
        render();
        if (state.showVoluntary) {
          root.querySelector(".zielpfad-voluntary")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    root.querySelectorAll("[data-zs-practice-url]").forEach((btn) => {
      btn.addEventListener("click", () => {
        followPracticeUrl(btn.dataset.zsPracticeUrl);
      });
    });

    root.querySelectorAll("[data-zs-toggle-archived]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".zielpfad-archived-card");
        const body = card?.querySelector(".zielpfad-archived-card__body");
        if (!body) return;
        const open = body.hidden;
        body.hidden = !open;
        btn.textContent = open ? "Auswertung schließen" : "Auswertung ansehen";
      });
    });
  }

  function mapFeedbackField(field) {
    if (field === "grow") return "growText";
    if (field === "glow") return "glowText";
    if (field === "nextGoal") return "nextGoalText";
    return field;
  }

  function feedbackFieldLabel(apiField) {
    if (apiField === "targetGradeKey") return "Zielnote";
    if (apiField === "achievedGradeKey") return "Erreichte Note";
    if (apiField === "levelcheckPercent") return "Levelcheck-Ergebnis";
    if (apiField === "growText") return "Grow";
    if (apiField === "glowText") return "Glow";
    if (apiField === "nextGoalText") return "Ziel für nächste Klassenarbeit";
    return "Eintrag";
  }

  function buildXpMessage(xpDetails) {
    if (!Array.isArray(xpDetails) || !xpDetails.length) return "";
    const parts = xpDetails.map((item) => {
      const label =
        item.field === "targetGrade"
          ? "Zielnote"
          : item.field === "achievedGrade"
            ? "Erreichte Note"
            : item.field === "levelcheckPercent"
            ? "Levelcheck"
            : item.field === "grow"
              ? "Grow"
              : item.field === "glow"
                ? "Glow"
                : item.field === "nextGoal"
                  ? "Ziel"
                  : "Feld";
      return `${label} +${item.amount} XP`;
    });
    return ` · ${parts.join(", ")}`;
  }

  function syncDialVisual(dial, pct) {
    const threshold = Number(dial.dataset.threshold) || passPercent();
    const passed = pct >= threshold;
    dial.style.setProperty("--pct", String(pct));
    dial.style.setProperty("--accent", passed ? "#22c55e" : "#f2c400");
    dial.classList.toggle("is-pass", passed);
    dial.setAttribute("aria-valuenow", String(pct));
    const valueEl = dial.querySelector("[data-lc-dial-value]");
    if (valueEl) valueEl.textContent = `${pct} %`;
    const range = dial.parentElement?.querySelector(".lc-dial__range") ||
      dial.closest(".lc-dial-modal-body, .zielpfad-result-dial")?.querySelector(".lc-dial__range");
    if (range && Number(range.value) !== pct) range.value = String(pct);
    const hint = dial.parentElement?.querySelector(".lc-dial__hint");
    if (hint) {
      hint.textContent = passed
        ? `Ab ${threshold} % gilt der Check als erreicht.`
        : `Drehen oder schieben · Markierung bei ${threshold} %.`;
    }
    if (state.modal?.type === "levelcheckResult" && state.modal.topicId === dial.dataset.topicId) {
      state.modal.draft = pct;
    }
  }

  function percentFromPointer(dial, clientX, clientY) {
    const rect = dial.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(clientY - cy, clientX - cx); // -PI..PI, 0 = east
    // Map: top (-PI/2) = 0%, clockwise to 100%
    let deg = ((angle + Math.PI / 2) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    return Math.max(0, Math.min(100, Math.round(deg / 3.6)));
  }

  function bindLevelcheckDials(root) {
    root.querySelectorAll("[data-lc-dial].is-editable").forEach((dial) => {
      let dragging = false;

      const setFromEvent = (e) => {
        const point = e.touches ? e.touches[0] : e;
        if (!point) return;
        const pct = percentFromPointer(dial, point.clientX, point.clientY);
        syncDialVisual(dial, pct);
      };

      dial.addEventListener("pointerdown", (e) => {
        dragging = true;
        dial.setPointerCapture?.(e.pointerId);
        setFromEvent(e);
        e.preventDefault();
      });
      dial.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        setFromEvent(e);
      });
      dial.addEventListener("pointerup", () => {
        dragging = false;
      });
      dial.addEventListener("pointercancel", () => {
        dragging = false;
      });
      dial.addEventListener("keydown", (e) => {
        const cur = Number(dial.getAttribute("aria-valuenow") || 0);
        let next = cur;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") next = Math.min(100, cur + 1);
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = Math.max(0, cur - 1);
        if (e.key === "PageUp") next = Math.min(100, cur + 10);
        if (e.key === "PageDown") next = Math.max(0, cur - 10);
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = 100;
        if (next !== cur) {
          e.preventDefault();
          syncDialVisual(dial, next);
        }
      });
    });

    root.querySelectorAll(".lc-dial__range").forEach((range) => {
      range.addEventListener("input", () => {
        const wrap =
          range.closest(".lc-dial-modal-body, .zielpfad-result-dial, .zielpfad-modal") ||
          range.parentElement;
        const dial = wrap?.querySelector("[data-lc-dial]");
        if (!dial) return;
        syncDialVisual(dial, Number(range.value) || 0);
      });
    });

    root.querySelectorAll("[data-lc-dial-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const topicId = btn.dataset.topicId;
        const wrap =
          btn.closest(".lc-dial-modal-body, .zielpfad-result-dial, .zielpfad-modal") ||
          btn.parentElement;
        const dial = wrap?.querySelector(`[data-lc-dial][data-topic-id="${topicId}"]`);
        const pct = Number(dial?.getAttribute("aria-valuenow") ?? 0);
        state.modal = null;
        saveField(topicId, "levelcheckPercent", pct);
      });
    });
  }

  async function saveField(topicId, field, value, options = {}) {
    state.saving =
      field.startsWith("grow") || field.startsWith("glow") || field.startsWith("nextGoal")
        ? `${topicId}_${field.replace("Text", "")}`
        : topicId;
    state.error = "";
    state.message = "";
    render();

    const body = { levelCheckId: topicId };
    body[field] = value;

    try {
      const res = await fetch("/api/student/zielsetzung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      state.saving = null;

      if (!data.success) {
        state.error = data.message || "Speichern fehlgeschlagen.";
        render();
        return;
      }

      const topic = findTopic(topicId);
      if (topic) {
        if (field === "targetGradeKey") {
          topic.targetGrade = data.targetGrade;
          topic.targetGradeLabel = data.targetGradeLabel || formatGradeLabel(data.targetGrade);
        }
        if (field === "levelcheckPercent") {
          topic.levelcheckPercent = data.levelcheckPercent;
          topic.levelcheckPassed = !!data.levelcheckPassed;
          if (topic.xpAwarded) topic.xpAwarded.achievedGrade = true;
        }
        if (field === "achievedGradeKey") {
          topic.achievedGrade = data.achievedGrade;
          topic.achievedGradeLabel = data.achievedGradeLabel;
        }
        if (field === "growText") topic.grow = data.grow;
        if (field === "glowText") topic.glow = data.glow;
        if (field === "nextGoalText") topic.nextGoal = data.nextGoal;
        if (data.xpAwardedFlags && topic.xpAwarded) {
          Object.assign(topic.xpAwarded, {
            targetGrade: data.xpAwardedFlags.targetGrade,
            achievedGrade: data.xpAwardedFlags.achievedGrade,
            grow: data.xpAwardedFlags.grow,
            glow: data.xpAwardedFlags.glow,
            nextGoal: data.xpAwardedFlags.nextGoal
          });
        }
      }

      const label = feedbackFieldLabel(field);
      const unlockMsg =
        field === "levelcheckPercent" && data.levelcheckPercent != null
          ? ` · ${data.levelcheckPercent} % gespeichert`
          : "";
      state.message = `${label} gespeichert${unlockMsg}${buildXpMessage(data.xpDetails)}`;
      if (options.openReflection) {
        state.modal = { type: "reflection", topicId };
      } else if (
        field === "glowText" ||
        field === "growText" ||
        field === "nextGoalText"
      ) {
        state.modal = { type: "reflection", topicId };
      }
      if (Number(data.xpAwarded) > 0 && typeof window.loadMe === "function") {
        await window.loadMe();
      }
      // Unlock-Status für alle Themen neu laden
      await loadData(initGeneration);
    } catch (err) {
      console.error(err);
      state.saving = null;
      state.error = "Netzwerkfehler beim Speichern.";
      render();
    }
  }

  async function loadData(generation = initGeneration) {
    const requestId = ++loadRequestId;
    state.loading = true;
    if (!state.data) render();

    try {
      const data = await fetchJson("/api/student/zielsetzung");
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      if (!isZielsetzungPayload(data)) throw new Error("Ungültige Zielsetzung-Antwort");

      state.data = data;
      state.error = "";
      const subjects = availableSubjects();
      if (state.selectedSubject && !subjects.includes(state.selectedSubject)) {
        state.selectedSubject = "";
      }
      if (!state.selectedSubject && subjects.length) {
        const primary = window.LogbuchRecommend?.primaryRec(state.data?.nextStepsBySubject);
        state.selectedSubject =
          primary?.subject && subjects.includes(primary.subject) ? primary.subject : subjects[0];
      }
      state.loading = false;
      render();
    } catch (err) {
      console.error(err);
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      state.loading = false;
      if (!state.data) state.data = null;
      state.error = state.data ? "Aktualisieren fehlgeschlagen." : "";
      render();
    }
  }

  async function initInternal() {
    const generation = ++initGeneration;
    state.loading = true;
    state.saving = null;
    state.message = "";
    state.error = "";
    if (!state.data) state.data = null;

    const root = document.getElementById("zielsetzung-screen-root");
    if (root && !state.data) {
      root.innerHTML = `<div class="logbuch-loading">Lade Zielsetzung…</div>`;
    }

    await loadData(generation);
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = initInternal().finally(() => {
      initPromise = null;
    });
    return initPromise;
  }

  window.LogbuchZielsetzung = { init, ZIELE_VIEWS };
})();
