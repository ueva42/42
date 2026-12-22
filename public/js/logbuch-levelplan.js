/**
 * SRL-Logbuch – Lernstand als Strecke.
 * Eine Prozentzahl pro Thema, nur im Chip „Levelcheck“.
 * Offen, In Arbeit und Sicher speichern weiter über /api/student/levelcheck-mark.
 *
 * ANSICHTEN ändern: Liste LERNSTAND_VIEWS weiter unten.
 * ÜBERSICHTS-KACHELN ändern: Funktion renderLernstandOverview().
 * Die Hülle mit den zwei Rädern liegt in public/js/spielfeld.js.
 */
(function () {
  const TIER_META = [
    {
      id: "unterthema",
      label: "Unterthema",
      textKey: "text",
      colClass: "lp-col--unterthema"
    },
    { id: "rookie", label: "Rookie", textKey: "rookieGoalText", colClass: "lp-col--rookie" },
    { id: "operator", label: "Operator", textKey: "operatorGoalText", colClass: "lp-col--operator" },
    {
      id: "street_legend",
      label: "Street Legend",
      textKey: "streetLegendGoalText",
      colClass: "lp-col--legend"
    }
  ];

  const STATUS_META = {
    offen: { label: "Offen", icon: "○", cellClass: "lp-status-cell--offen" },
    in_arbeit: { label: "In Arbeit", icon: "◑", cellClass: "lp-status-cell--arbeit" },
    sicher: { label: "Sicher", icon: "✓", cellClass: "lp-status-cell--sicher" }
  };

  const DEFAULT_STATUS_OPTIONS = [
    { id: "offen", label: "Offen" },
    { id: "in_arbeit", label: "In Arbeit" },
    { id: "sicher", label: "Sicher" }
  ];

  const STATUS_FILTERS = [
    { id: "all", label: "Alle" },
    { id: "offen", label: "Offen" },
    { id: "in_arbeit", label: "In Arbeit" },
    { id: "sicher", label: "Sicher" }
  ];

  const state = {
    data: null,
    selectedSubject: null,
    selectedThemaId: null,
    statusFilter: "all",
    expandedGoalId: null,
    focusGoalId: null,
    coachEnabled: false,
    fromPlan: false,
    pendingSubject: null,
    pendingThemaId: null,
    pendingGoalId: null,
    popover: null,
    sheet: null,
    helpOpen: false,
    editingLcId: null,
    hintHidden: false,
    loading: false,
    saving: null,
    message: "",
    error: "",
    focusLevelcheckGoals: true,
    training: null,
    confirmSkip: null,
    redeemCode: "",
    selectedGoalId: null,
    focusSelect: null
  };

  let initPromise = null;
  let initGeneration = 0;
  let loadRequestId = 0;

  const V = () => window.LogbuchVisuals;

  async function fetchJson(url, options = {}, retries = 1) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, options);
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`);
          if (attempt < retries && (res.status === 403 || res.status >= 500)) {
            await new Promise((r) => setTimeout(r, 350));
            continue;
          }
          throw err;
        }
        return await res.json();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
      }
    }
    throw lastErr || new Error("Anfrage fehlgeschlagen");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function activeTiers() {
    const ids = (state.data?.activeLevels || []).map((t) => (typeof t === "string" ? t : t.id));
    const filtered = TIER_META.filter((t) => ids.includes(t.id));
    if (filtered.length) return filtered;
    // Fallback: klassische drei Stufen (ohne Unterthema-Spalte)
    return TIER_META.filter((t) => t.id !== "unterthema");
  }

  function statusOptions() {
    return Array.isArray(state.data?.statusOptions) && state.data.statusOptions.length
      ? state.data.statusOptions
      : DEFAULT_STATUS_OPTIONS;
  }

  function isUpcomingGradedThema(thema) {
    const t = thema?.target;
    if (!t) return false;
    if (t.isPastArbeit) return false;
    if (!t.checkpointDate) return false;
    if (t.hasGradedCheckpoint !== true && t.requiresTargetGrade !== true) return false;
    const type = String(t.checkpointType || "").toLowerCase();
    return !type || type === "klassenarbeit" || type === "test" || type === "projektabgabe";
  }

  function isDeepLinkedThema(thema) {
    const id = String(thema?.id || "");
    if (state.pendingThemaId && String(state.pendingThemaId) === id) return true;
    if (
      state.pendingGoalId &&
      (thema?.goals || []).some((g) => String(g.id) === String(state.pendingGoalId))
    ) {
      return true;
    }
    return false;
  }

  function subjectsWithData() {
    return (state.data?.grouped || []).filter((g) => levelChecksForSubject(g.subject).length);
  }

  function levelChecksForSubject(subject) {
    const group = (state.data?.grouped || []).find((g) => g.subject === subject);
    return (group?.levelChecks || []).filter((lc) => {
      if (!(lc.goals || []).length) return false;
      return isUpcomingGradedThema(lc) || isDeepLinkedThema(lc);
    });
  }

  function selectedThema() {
    if (!state.selectedThemaId) return null;
    return levelChecksForSubject(state.selectedSubject).find(
      (lc) => String(lc.id) === String(state.selectedThemaId)
    );
  }

  function tierGoalText(goal, tier) {
    const text = goal[tier.textKey];
    return text && String(text).trim() ? String(text).trim() : "–";
  }

  function tierStatus(goal, tierId) {
    const entry = goal.mark?.tiers?.[tierId];
    if (!entry) return "offen";
    if (typeof entry === "object" && entry.status) return entry.status;
    return "sicher";
  }

  const TIER_RANK = { rookie: 1, operator: 2, street_legend: 3 };
  const TRAINING_TIER_KEY = { rookie: "rookie", operator: "operator", street_legend: "streetLegend" };

  function trainingConfirmsTier(goal, tierId) {
    const thema = selectedThema();
    const item = trainingForGoal(thema, goal);
    const key = TRAINING_TIER_KEY[tierId];
    const stufe = key && item?.stufen ? item.stufen[key] : null;
    if (!stufe) return false;
    if (String(stufe.anzeige || "").trim() === "sicher") return true;
    return Number.isInteger(stufe.solved) && stufe.solved >= 6;
  }

  function checkLevelCoversTier(checkLevel, tierId) {
    const need = TIER_RANK[tierId] || 0;
    const got = TIER_RANK[checkLevel] || TIER_RANK.rookie;
    return need > 0 && got >= need;
  }

  function levelcheckConfirmsTier(goal, tierId) {
    const themaId = selectedThema()?.id;
    const records = levelcheckRecordsForThema(themaId);
    return records.some((lc) => {
      const linked = (lc.linkedGoalIds || []).map(String);
      if (linked.length && !linked.includes(String(goal.id))) return false;
      if (!linked.length) return false;
      const passed =
        String(lc.status || "") === "bestaetigt" ||
        lc.levelcheckPassed === true;
      if (!passed) return false;
      return checkLevelCoversTier(lc.checkLevel || "rookie", tierId);
    });
  }

  function isConfirmedSicher(goal, tierId) {
    if (!goal || tierStatus(goal, tierId) !== "sicher") return false;
    return trainingConfirmsTier(goal, tierId) || levelcheckConfirmsTier(goal, tierId);
  }

  function statusDisplayLabel(goal, tierId) {
    const status = tierStatus(goal, tierId);
    if (status !== "sicher") return STATUS_META[status]?.label || "Offen";
    return isConfirmedSicher(goal, tierId) ? "Sicher · bestätigt" : "Sicher · selbst eingeschätzt";
  }

  function lowerOpenTier(goal, tierId) {
    const rank = TIER_RANK[tierId] || 0;
    return markTiers().find((tier) => (TIER_RANK[tier.id] || 0) < rank && tierStatus(goal, tier.id) === "offen") || null;
  }

  function goalMatchesStatusFilter(goal) {
    if (state.statusFilter === "all") return true;
    return markTiers().some((tier) => tierStatus(goal, tier.id) === state.statusFilter);
  }

  function applyArrivalQuery(query) {
    const raw = query instanceof URLSearchParams ? query : new URLSearchParams(location.search || "");
    state.pendingSubject = raw.get("subject") || null;
    state.pendingThemaId = raw.get("thema") || raw.get("levelCheckId") || null;
    state.pendingGoalId = raw.get("goal") || raw.get("goalId") || null;
    state.fromPlan = raw.get("from") === "plan";
    if (!state.pendingGoalId) state.focusGoalId = null;
  }

  function ensureSelection() {
    const subjects = subjectsWithData();
    if (!subjects.length) {
      state.selectedSubject = null;
      state.selectedThemaId = null;
      state.pendingSubject = null;
      state.pendingThemaId = null;
      state.pendingGoalId = null;
      return;
    }
    if (state.pendingSubject && subjects.some((g) => g.subject === state.pendingSubject)) {
      state.selectedSubject = state.pendingSubject;
    } else if (!state.selectedSubject || !subjects.some((g) => g.subject === state.selectedSubject)) {
      const primary = window.LogbuchRecommend?.primaryRec(state.data?.nextStepsBySubject);
      const preferred = primary?.subject
        ? subjects.find((g) => g.subject === primary.subject)
        : null;
      state.selectedSubject = preferred?.subject || subjects[0].subject;
    }
    const themen = levelChecksForSubject(state.selectedSubject);
    if (!themen.length) {
      state.selectedThemaId = null;
      state.pendingSubject = null;
      state.pendingThemaId = null;
      state.pendingGoalId = null;
      return;
    }
    if (state.pendingThemaId && themen.some((t) => String(t.id) === String(state.pendingThemaId))) {
      state.selectedThemaId = state.pendingThemaId;
    } else if (
      !state.selectedThemaId ||
      !themen.some((t) => String(t.id) === String(state.selectedThemaId))
    ) {
      const shared = sharedNextStep({ subject: state.selectedSubject });
      const sharedThema = shared?.themaId
        ? themen.find((t) => String(t.id) === String(shared.themaId))
        : null;
      if (sharedThema) {
        state.selectedThemaId = sharedThema.id;
      } else {
        // Prefer theme with an upcoming/past scheduled levelcheck
        const lc = levelchecksForSubject(state.selectedSubject)[0];
        const match = lc
          ? themen.find((t) => String(t.id) === String(lc.levelCheckId))
          : null;
        state.selectedThemaId = match?.id || themen[0].id;
      }
    }
    if (state.pendingGoalId) {
      let found = (selectedThema()?.goals || []).some(
        (g) => String(g.id) === String(state.pendingGoalId)
      );
      if (!found) {
        const matchThema = themen.find((t) =>
          (t.goals || []).some((g) => String(g.id) === String(state.pendingGoalId))
        );
        if (matchThema) {
          state.selectedThemaId = matchThema.id;
          found = true;
        }
      }
      if (found) {
        state.expandedGoalId = state.pendingGoalId;
        state.focusGoalId = state.pendingGoalId;
        state.selectedGoalId = state.pendingGoalId;
      }
    }
    state.pendingSubject = null;
    state.pendingThemaId = null;
    state.pendingGoalId = null;
  }

  function passPercent() {
    const n = Number(state.data?.levelcheckPassPercent);
    return Number.isFinite(n) ? n : 70;
  }

  function levelchecksForSubject(subject) {
    return (state.data?.scheduledLevelchecks || []).filter(
      (lc) => !subject || lc.subject === subject
    );
  }

  function levelchecksForThema(themaId) {
    return levelchecksForSubject(state.selectedSubject).filter(
      (lc) => String(lc.levelCheckId) === String(themaId)
    );
  }

  function linkedGoalIdsForThema(themaId) {
    const ids = new Set();
    for (const lc of levelcheckRecordsForThema(themaId)) {
      for (const id of lc.linkedGoalIds || []) ids.add(String(id));
    }
    return ids;
  }

  function levelcheckRecordsForThema(themaId) {
    const scheduled = levelchecksForThema(themaId);
    if (scheduled.length) return scheduled;
    const thema = selectedThema();
    if (!thema || String(thema.id) !== String(themaId)) return [];
    const cp = thema.target?.levelcheckCheckpoint;
    if (!cp) return [];
    const pct = thema.target?.levelcheckPercent;
    const linked = Array.isArray(cp.linkedGoalIds) ? cp.linkedGoalIds.map(String) : [];
    return [
      {
        id: cp.id || thema.id,
        levelCheckId: thema.id,
        topicName: thema.name,
        date: cp.date || "",
        dateLabel: cp.dateLabel || "",
        linkedGoalIds: linked,
        linkedGoalLabels: [],
        isPast: false,
        isUpcoming: true,
        levelcheckPercent:
          pct == null || pct === "" || !Number.isInteger(Number(pct)) ? null : Number(pct),
        levelcheckPassed: !!thema.target?.levelcheckPassed,
        unlockThreshold: passPercent()
      }
    ];
  }

  function isLevelcheckLinkedGoal(goalId) {
    return linkedGoalIdsForThema(selectedThema()?.id).has(String(goalId));
  }

  function formatGradeLabel(key) {
    if (!key) return "–";
    return String(key).replace(".", ",");
  }

  function recommendedTierCounts(totalGoals, targetGradeKey) {
    const rules = window.LOGBUCH?.getGradeRequirements?.(targetGradeKey);
    const total = Math.max(0, Number(totalGoals) || 0);
    if (!rules || !total) return null;
    const out = {};
    for (const tier of TIER_META) {
      if (tier.id === "unterthema") continue;
      out[tier.id] = Math.ceil(total * (Number(rules[tier.id]) || 0));
    }
    return out;
  }

  function computeTopicProgress(thema) {
    const goals = (thema?.goals || []).filter((goal) => {
      const text = String(goal.text || "").toLowerCase();
      const wz = String(goal.trainingWz || "").toLowerCase();
      if (/^startklar\b/.test(text)) return false;
      if (/fit für die klassenarbeit/.test(text) || wz === "py-05" || wz === "qg-06") return false;
      return goal.active !== false;
    });
    const tiers = activeTiers();
    const targetGrade = thema?.target?.targetGrade || null;
    const recommended = targetGrade ? recommendedTierCounts(goals.length, targetGrade) : null;
    const hasClassicTiers = tiers.some((t) => t.id !== "unterthema");

    const required = { total: 0, sicher: 0, inArbeit: 0, offen: 0 };
    const challenge = { total: 0, sicher: 0, inArbeit: 0, offen: 0 };
    const all = { total: 0, sicher: 0, inArbeit: 0, offen: 0 };

    const bump = (bucket, status) => {
      bucket.total++;
      if (status === "sicher") bucket.sicher++;
      else if (status === "in_arbeit") bucket.inArbeit++;
      else bucket.offen++;
    };

    for (const tier of tiers) {
      const requiredCount =
        tier.id === "unterthema"
          ? targetGrade && !hasClassicTiers
            ? goals.length
            : 0
          : recommended?.[tier.id] ?? 0;
      goals.forEach((goal, index) => {
        const status = tierStatus(goal, tier.id);
        if (!targetGrade || !hasClassicTiers) {
          bump(all, status);
          return;
        }
        if (tier.id === "unterthema") {
          bump(all, status);
          return;
        }
        const isRequired = requiredCount > 0 && index < requiredCount;
        bump(isRequired ? required : challenge, status);
      });
    }

    const scope = targetGrade ? required : all;
    const pct = scope.total ? Math.round((scope.sicher / scope.total) * 100) : 0;

    return {
      goalCount: goals.length,
      targetGrade,
      targetGradeLabel: formatGradeLabel(thema?.target?.targetGradeLabel || targetGrade),
      achievedGradeLabel: formatGradeLabel(
        thema?.target?.achievedGradeLabel || thema?.target?.achievedGrade
      ),
      hasTarget: !!targetGrade,
      required,
      challenge,
      all,
      pct,
      recommended
    };
  }

  function computeProgress() {
    const thema = selectedThema();
    if (!thema) {
      return {
        total: 0,
        sicher: 0,
        inArbeit: 0,
        offen: 0,
        pct: 0,
        goalCount: 0,
        hasTarget: false
      };
    }
    const p = computeTopicProgress(thema);
    const bucket = p.hasTarget ? p.required : p.all;
    return {
      total: bucket.total,
      sicher: bucket.sicher,
      inArbeit: bucket.inArbeit,
      offen: bucket.offen,
      pct: p.pct,
      goalCount: p.goalCount,
      hasTarget: p.hasTarget,
      topicProgress: p
    };
  }

  function findGoal(goalId) {
    for (const group of state.data?.grouped || []) {
      for (const lc of group.levelChecks || []) {
        const goal = (lc.goals || []).find((g) => String(g.id) === String(goalId));
        if (goal) return goal;
      }
    }
    return null;
  }

  function applyStatusLocally(goalId, tier, status) {
    const goal = findGoal(goalId);
    if (!goal) return;
    if (!goal.mark) goal.mark = { tiers: {} };
    if (!goal.mark.tiers) goal.mark.tiers = {};
    if (status === "offen") {
      delete goal.mark.tiers[tier];
      if (!Object.keys(goal.mark.tiers).length) goal.mark = null;
    } else {
      goal.mark.tiers[tier] = { status };
    }
  }

  const HINT_KEY = "sol-levelplan-hint";
  const TIER_ACCENT = { rookie: "var(--rk)", operator: "var(--op)", street_legend: "var(--sl)" };

  /**
   * Ansichten der Lernstand-Seite (höchstens 7 inkl. Übersicht).
   * id = intern, slug = Adresse (#route), title = Name im Rad, icon = Symbol.
   * Inhalt der Ansicht: renderBody() weiter unten, Abschnitt mit data-view.
   */
  const LERNSTAND_VIEWS = [
    { id: "uebersicht", slug: "", title: "Übersicht", icon: "ueb" },
    { id: "route", slug: "route", title: "Route", icon: "route" },
    { id: "jetzt-dran", slug: "jetzt-dran", title: "Jetzt dran", icon: "jetzt" },
    { id: "pensum", slug: "pensum", title: "Pensum", icon: "pensum" },
    { id: "missionen", slug: "missionen", title: "Missionen", icon: "mis" },
    { id: "logbuch", slug: "logbuch", title: "Logbuch", icon: "log" },
    { id: "levelchecks", slug: "levelchecks", title: "Levelchecks", icon: "lc" }
  ];
  const lcResultSaveTimers = {};
  let sheetKeyHandler = null;
  let ignorePercentBlur = false;
  let percentCommitLock = false;

  function tierShort(id) {
    if (id === "rookie") return "R";
    if (id === "operator") return "O";
    if (id === "street_legend") return "SL";
    return "U";
  }

  function markTiers() {
    const active = activeTiers().filter((tier) => tier.id !== "unterthema");
    return active.length ? active : TIER_META.filter((tier) => tier.id !== "unterthema");
  }

  function onceHintVisible() {
    if (state.hintHidden) return false;
    try {
      return localStorage.getItem(HINT_KEY) !== "1";
    } catch (err) {
      return false;
    }
  }

  function dismissHint() {
    state.hintHidden = true;
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch (err) {
      /* Anzeige bleibt für diesen Besuch aus, auch ohne Speicher. */
    }
  }

  function kaLabel(thema) {
    const iso = String(thema?.target?.checkpointDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    const date = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const days = Math.round((date.getTime() - today.getTime()) / 86400000);
    const short = date.toLocaleDateString("de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit"
    });
    let when = `KA in ${days} Tagen`;
    if (days === 1) when = "KA morgen";
    else if (days === 0) when = "KA heute";
    else if (days === -1) when = "KA gestern";
    else if (days < 0) when = `KA vor ${Math.abs(days)} Tagen`;
    return `${when} · ${short}`;
  }

  function materialInfo(goal) {
    if (!goal) return { url: "", note: "" };
    const material = goal.material || null;
    const type = material?.type || goal.materialType || (goal.practiceUrl ? "url" : "none");
    const rawUrl = type === "url" ? String(material?.url || goal.practiceUrl || "").trim() : "";
    const url = window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawUrl) : rawUrl;
    let note = "";
    if (!url && (type === "reference" || type === "note")) {
      note = [material?.label || goal.materialLabel, material?.note || goal.materialNote]
        .filter(Boolean)
        .join(" · ");
    }
    return { url, note };
  }

  function tierCounts(thema, tierId) {
    const counts = { offen: 0, in_arbeit: 0, sicher: 0 };
    for (const goal of thema?.goals || []) {
      const status = tierStatus(goal, tierId);
      if (status === "sicher") counts.sicher += 1;
      else if (status === "in_arbeit") counts.in_arbeit += 1;
      else counts.offen += 1;
    }
    return counts;
  }

  function tierStand(thema, tierId, progress) {
    const goals = thema?.goals || [];
    const total = goals.length;
    const counts = tierCounts(thema, tierId);
    const server = (thema?.target?.tiers || []).find((tier) => tier.id === tierId) || {};
    const serverCurrent = Number(server.current);
    const current = Number.isFinite(serverCurrent) ? serverCurrent : counts.sicher;
    const recommendedRaw =
      server.recommended != null ? Number(server.recommended) : progress.recommended?.[tierId];
    const recommended = Number.isFinite(recommendedRaw) ? recommendedRaw : null;
    const rules = progress.hasTarget
      ? window.LOGBUCH?.getGradeRequirements?.(progress.targetGrade)
      : null;
    const pctRequired = rules ? Math.round((Number(rules[tierId]) || 0) * 100) : null;
    const needed = progress.hasTarget ? recommended ?? 0 : total;
    const free = progress.hasTarget && (pctRequired === 0 || needed <= 0);
    let fill = 0;
    if (!free && needed > 0) fill = Math.min(100, Math.round((current / needed) * 100));
    let stat;
    if (!progress.hasTarget) stat = `${current} von ${total} sicher`;
    else if (free) stat = "nicht nötig";
    else if (pctRequired == null) stat = `${current} von ${needed} sicher`;
    else if (pctRequired >= 100) stat = `${current} von ${needed} sicher · alle nötig`;
    else stat = `${current} von ${needed} · ${pctRequired} % nötig`;
    return { fill, stat, counts, current, needed, free };
  }

  function renderTierRow(thema, tier, progress, activeTierId) {
    const stand = tierStand(thema, tier.id, progress);
    const accent = TIER_ACCENT[tier.id] || "var(--rk)";
    const active = !stand.free && tier.id === activeTierId;
    const center = stand.free || stand.needed <= 0 ? "–" : `${stand.current}/${stand.needed}`;
    const goal = goalForTier(thema, tier.id);
    const open = !!(
      state.sheet &&
      state.sheet.via === "stage" &&
      state.sheet.tier === tier.id &&
      goal &&
      String(state.sheet.goalId) === String(goal.id)
    );
    const stateWord = stand.free ? "Noch nicht erforderlich" : active ? "In Arbeit" : stand.current > 0 && stand.needed > 0 && stand.current >= stand.needed ? "Geschafft" : "Offen";
    return `
      <button type="button" class="lp-tier ${active ? "is-active" : ""} ${stand.free ? "is-free" : ""} ${open ? "is-open" : ""}" style="--lp-accent:${accent}" data-lp-stage="${escapeHtml(tier.id)}" data-lp-stage-goal="${escapeHtml(goal?.id || "")}" aria-expanded="${open ? "true" : "false"}" aria-label="${escapeHtml(tier.label)}, ${escapeHtml(stateWord)}. Status setzen." ${goal ? "" : "disabled"}>
        <div class="lp-ring" style="--lp-progress:${stand.free ? 0 : stand.fill}" aria-hidden="true">
          <span class="lp-ring__value">${escapeHtml(center)}</span>
        </div>
        <div class="lp-tier__copy">
          <span class="lp-tier__name">${escapeHtml(tier.label)}</span>
          <span class="lp-tier__stat">${escapeHtml(stand.stat)} · ${escapeHtml(stateWord)}</span>
        </div>
      </button>`;
  }

  function renderVoluntaryLine(thema) {
    const counts = tierCounts(thema, "unterthema");
    const extra = counts.sicher > 0 ? ` · ${counts.sicher} sicher` : "";
    return `<p class="lp-voluntary">Unterthema frei · Freiwillige Vertiefung${extra}</p>`;
  }

  function trainingForThema(thema) {
    if (!thema || !state.training) return null;
    return (
      (state.training.topics || []).find(
        (topic) => String(topic.levelCheckId) === String(thema.id)
      ) || null
    );
  }

  function trainingForGoal(thema, goal) {
    const topic = trainingForThema(thema);
    if (!topic || !goal) return null;
    return (topic.goals || []).find((item) => String(item.goalId) === String(goal.id)) || null;
  }

  function formatTrainingTime(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  const TRAINING_METERS = [
    { id: "rookie", short: "R", label: "Rookie", accent: "rookie" },
    { id: "operator", short: "O", label: "Operator", accent: "operator" },
    { id: "streetLegend", short: "SL", label: "Street Legend", accent: "street_legend" }
  ];
  const RING_C = 87.96;

  function trainingSolved(stufe) {
    if (!stufe) return null;
    if (Number.isInteger(stufe.solved) && stufe.solved >= 0) return stufe.solved;
    const text = String(stufe.anzeige || "").trim();
    if (text === "sicher") return 6;
    const match = text.match(/^(\d+)\s+von\s+(\d+)$/);
    return match ? Number(match[1]) : null;
  }

  function renderTrainingRing(tier, solved) {
    const count = Math.max(0, Math.round(Number(solved) || 0));
    const ratio = Math.min(1, count / 6);
    const off = (RING_C * (1 - ratio)).toFixed(2);
    const accent = TIER_ACCENT[tier.accent] || "var(--rk)";
    const full = ratio >= 1 ? " is-full" : "";
    return `<span class="lp-ring${full}" style="--lp-tier:${accent};--lp-c:${RING_C};--lp-off:${off}" role="img" aria-label="${escapeHtml(tier.label)} ${count} von 6"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="lp-ring__track" cx="18" cy="18" r="14"></circle><circle class="lp-ring__arc" cx="18" cy="18" r="14"></circle></svg><span class="lp-ring__mid"><span class="lp-ring__n">${count}</span><span class="lp-ring__k">${escapeHtml(tier.short)}</span></span></span>`;
  }

  function trainingPensumLine(raw) {
    const text = String(raw || "").trim();
    if (!text) return "";
    if (text === "Pensum erfüllt") return "Training: Pensum erfüllt";
    return `Training: ${text.replace(/:\s+/g, " ")}`;
  }

  function renderTrainingGoal(item) {
    if (!item) return "";
    const rings = [];
    if (item.stufen) {
      for (const tier of TRAINING_METERS) {
        const solved = trainingSolved(item.stufen[tier.id]);
        if (solved == null) continue;
        rings.push(renderTrainingRing(tier, solved));
      }
    }
    const trainingHref = item.trainingUrl
      ? (window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(item.trainingUrl) : item.trainingUrl)
      : "";
    const link = trainingHref
      ? `<a class="lp-train__go" href="${escapeHtml(trainingHref)}" target="_blank" rel="noopener noreferrer">Training starten</a>`
      : "";
    if (!rings.length) {
      if (!link) return "";
      return `<div class="lp-train"><p class="lp-train__when">Noch kein Trainingsstand</p>${link}</div>`;
    }
    const when = formatTrainingTime(item.updatedAt);
    const line = when ? `aus dem Training · ${when}` : "aus dem Training";
    return `<div class="lp-train"><div class="lp-train__rings">${rings.join("")}</div><p class="lp-train__when">${escapeHtml(line)}</p>${link}</div>`;
  }

  function renderRedeem(thema) {
    if (!trainingForThema(thema)) return "";
    return `
      <form class="lp-redeem" data-lp-redeem>
        <label for="lp-redeem-code">Code einlösen</label>
        <input id="lp-redeem-code" name="code" type="text" maxlength="80" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="9-05B-R65-OP43-SL00-K1-I320-…" value="${escapeHtml(state.redeemCode || "")}">
        <button type="submit">Einlösen</button>
      </form>`;
  }

  function renderThemaControl(themen) {
    if (themen.length <= 1) {
      return `<span class="lp-chip lp-thema-chip g-chip">${escapeHtml(themen[0]?.name || "Thema")}</span>`;
    }
    const options = themen
      .map((thema) => {
        const selected = String(thema.id) === String(state.selectedThemaId) ? " selected" : "";
        return `<option value="${escapeHtml(thema.id)}"${selected}>${escapeHtml(thema.name)}</option>`;
      })
      .join("");
    return `<label class="lp-thema"><span class="lp-sr">Thema</span><select data-lp-thema="${escapeHtml(state.selectedThemaId || "")}">${options}</select></label>`;
  }

  function cityMapButtonText(source) {
    const text = String(source?.beschriftung || "").trim();
    return text || "Stadtkarte öffnen";
  }

  function renderCityMap(thema) {
    const topic = trainingForThema(thema);
    if (!topic?.showStadtkarte) return "";
    const label = escapeHtml(cityMapButtonText(topic));
    if (topic.stadtkarte) {
      const mapHref = window.rewriteTrainingscenterUrl
        ? window.rewriteTrainingscenterUrl(topic.stadtkarte)
        : topic.stadtkarte;
      return `<a class="lp-chip lp-chip--map g-chip" href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    }
    return `<button type="button" class="lp-chip lp-chip--map g-chip" disabled>${label}</button>`;
  }

  function renderBar(thema, progress, options) {
    const subjects = subjectsWithData();
    const themen = levelChecksForSubject(state.selectedSubject);
    const subjectButtons = subjects
      .map((group) => {
        const on = group.subject === state.selectedSubject;
        return `<button type="button" role="tab" class="${on ? "is-active" : ""}" data-lp-subject="${escapeHtml(group.subject)}" aria-selected="${on ? "true" : "false"}">${escapeHtml(group.subject)}</button>`;
      })
      .join("");
    const ka = options?.hideKa ? "" : kaLabel(thema);
    const ziel = progress.hasTarget ? `Ziel: Note ${progress.targetGradeLabel}` : "Zielnote setzen";
    const map = renderCityMap(thema);
    return `
      <div class="lp-bar">
        <div class="lp-seg g-chip" role="tablist" aria-label="Fach">${subjectButtons}</div>
        ${renderThemaControl(themen)}
        ${ka ? `<span class="lp-chip lp-chip--ka g-chip" title="${escapeHtml(ka)}">${escapeHtml(ka)}</span>` : ""}
        <div class="lp-bar__ziel">
          ${map}
          <button type="button" class="lp-chip lp-chip--ziel g-chip" data-lp-ziel>${escapeHtml(ziel)}</button>
          <button type="button" class="lp-help g-chip" data-lp-help aria-expanded="${state.helpOpen ? "true" : "false"}" aria-label="Hinweis zum Lernstand">?</button>
        </div>
      </div>`;
  }

  function renderProgressCard(thema, progress, activeTierId) {
    const title = progress.hasTarget
      ? `Dein Weg zur Note ${progress.targetGradeLabel}`
      : "Dein Lernstand";
    const stand = thema?.target?.currentGradeLabel
      ? `<p class="lp-card__lead">Mit deinem Stand bist du gerade bei Note ${escapeHtml(thema.target.currentGradeLabel)}.</p>`
      : "";
    const lead = progress.hasTarget
      ? stand
      : `<p class="lp-card__lead">Zielnote noch nicht gesetzt.</p>${stand}`;
    const rows = markTiers()
      .map((tier) => renderTierRow(thema, tier, progress, activeTierId))
      .join("");
    let stagePanel = "";
    if (state.sheet?.via === "stage") {
      const goal = findGoal(state.sheet.goalId);
      const tier = markTiers().find((entry) => entry.id === state.sheet.tier);
      stagePanel = renderStatusPanel(goal, tier);
    }
    const pensumLine = trainingPensumLine(trainingForThema(thema)?.pensum);
    return `
      <section class="lp-block" aria-labelledby="lp-progress-title">
        <h2 id="lp-progress-title" class="lp-kicker g-kicker">${escapeHtml(title)}</h2>
        <div class="lp-card lp-path">
          ${pensumLine ? `<p class="lp-train-pensum">${escapeHtml(pensumLine)}</p>` : ""}
          ${lead}
          <div class="lp-tiers">${rows}</div>
          ${stagePanel}
          ${renderVoluntaryLine(thema)}
        </div>
      </section>`;
  }

  function sharedNextStep(thema) {
    const subject = state.selectedSubject || thema?.subject;
    return window.LogbuchRecommend?.recForSubject(state.data?.nextStepsBySubject, subject) || null;
  }

  function nextStepModel(thema) {
    const shared = sharedNextStep(thema);
    if (shared) {
      if (shared.done) return null;
      if (shared.themaId && thema?.id && String(shared.themaId) !== String(thema.id)) {
        return {
          title: shared.goalText || "Nächstes Unterthema",
          detail: shared.reason || shared.ichKann || "",
          goalId: shared.goalId || "",
          tierId: shared.tier || "",
          tierLabel: shared.tierLabel || "",
          url: shared.practiceUrl || "",
          status: "offen"
        };
      }
      const goal = (thema.goals || []).find((entry) => String(entry.id) === String(shared.goalId)) || null;
      const info = goal ? materialInfo(goal) : { url: "", note: "" };
      const status = goal && shared.tier ? tierStatus(goal, shared.tier) : "offen";
      return {
        title: shared.goalText || goal?.text || "Nächstes Unterthema",
        detail: shared.reason || shared.ichKann || "",
        goalId: shared.goalId || goal?.id || "",
        tierId: shared.tier || "",
        tierLabel: shared.tierLabel || "",
        url: info.url || shared.practiceUrl || "",
        status: status === "in_arbeit" ? "in_arbeit" : "offen"
      };
    }
    return null;
  }

  function renderNextStep(step) {
    if (!step) return "";
    const detail = step.detail && step.detail !== step.title && step.detail !== "–" ? step.detail : "";
    const actionLabel = step.status === "in_arbeit" ? "Weiterarbeiten →" : "Mission starten →";
    const go = step.url
      ? `<a class="lp-next__go" href="${escapeHtml(step.url)}" target="_blank" rel="noopener noreferrer">${actionLabel}</a>`
      : `<p class="lp-next__miss">Für diesen Schritt ist noch kein Material hinterlegt.</p>`;
    return `
      <section class="lp-next" aria-labelledby="lp-next-title">
        <h2 id="lp-next-title" class="lp-kicker g-kicker">Nächste Mission</h2>
        ${step.tierLabel ? `<p class="lp-next__tier">${escapeHtml(step.tierLabel)}</p>` : ""}
        <p class="lp-next__title">${escapeHtml(step.title)}</p>
        ${detail ? `<p class="lp-next__detail">${escapeHtml(detail)}</p>` : ""}
        ${go}
      </section>`;
  }

  function renderOnceHint() {
    if (!onceHintVisible()) return "";
    return `
      <div class="lp-once">
        <p>Tippe eine Stufe an und wähle Offen, In Arbeit oder Sicher. Ein Punkt am Titel heißt: das Unterthema gehört zu einem Levelcheck.</p>
        <button type="button" data-lp-once-dismiss>Verstanden</button>
      </div>`;
  }

  function renderLive() {
    const text = state.error || state.message || "";
    const cls = state.error ? "is-error" : text ? "is-ok" : "";
    return `<p class="lp-live ${cls}" role="status">${escapeHtml(text)}</p>`;
  }

  function goalHasStatus(goal, status) {
    return markTiers().some((tier) => tierStatus(goal, tier.id) === status);
  }

  function renderStatusFilters(goals) {
    const buttons = STATUS_FILTERS.map((filter) => {
      const count =
        filter.id === "all" ? goals.length : goals.filter((goal) => goalHasStatus(goal, filter.id)).length;
      const on = state.statusFilter === filter.id;
      return `<button type="button" class="${on ? "is-active" : ""}" data-lp-status-filter="${escapeHtml(filter.id)}" aria-pressed="${on ? "true" : "false"}">${escapeHtml(filter.label)} ${count}</button>`;
    }).join("");
    return `<div class="lp-filters" role="group" aria-label="Status filtern">${buttons}</div>`;
  }

  function renderGoalRow(goal, linked, allLinked, nextGoalId) {
    const sheetForGoal = state.sheet && String(state.sheet.goalId) === String(goal.id);
    const showDot = !allLinked && linked.has(String(goal.id));
    const focus = String(state.focusGoalId) === String(goal.id);
    const isNext = nextGoalId && String(goal.id) === String(nextGoalId);
    const pills = markTiers()
      .map((tier) => {
        const raw = tierStatus(goal, tier.id);
        const status = STATUS_META[raw] ? raw : "offen";
        const meta = STATUS_META[status];
        const open = !!(sheetForGoal && state.sheet.via !== "stage" && state.sheet.tier === tier.id);
        const busy = state.saving === `${goal.id}_${tier.id}`;
        const label = statusDisplayLabel(goal, tier.id);
        const confirmed = status === "sicher" && isConfirmedSicher(goal, tier.id);
        return `<button type="button" class="lp-pill lp-pill--${tier.id} lp-pill--${status} ${confirmed ? "is-confirmed" : ""} ${open ? "is-open" : ""} ${busy ? "is-busy" : ""}" data-lp-pill="${escapeHtml(goal.id)}" data-lp-tier="${escapeHtml(tier.id)}" aria-expanded="${open ? "true" : "false"}" aria-label="${escapeHtml(tier.label)}: ${escapeHtml(label)}. Status setzen." ${busy ? "disabled" : ""}><span class="lp-pill__tier">${tierShort(tier.id)}</span><span aria-hidden="true">·</span><span class="lp-pill__status">${escapeHtml(status === "sicher" ? "Sicher" : meta.label)}</span>${status === "sicher" ? `<span class="lp-pill__kind">${confirmed ? "bestätigt" : "selbst eingeschätzt"}</span>` : ""}${status === "sicher" ? `<span class="lp-pill__icon" aria-hidden="true">${meta.icon}</span>` : ""}</button>`;
      })
      .join("");
    let panel = "";
    if (sheetForGoal && state.sheet.via !== "stage") {
      const tier = markTiers().find((entry) => entry.id === state.sheet.tier) || markTiers()[0];
      panel = renderStatusPanel(goal, tier);
    }
    return `
      <article class="lp-goal ${focus ? "is-plan-focus" : ""} ${isNext ? "is-next" : ""}" data-lp-goal="${escapeHtml(goal.id)}">
        <div class="lp-goal__head">
          ${showDot ? `<span class="lp-dot" aria-hidden="true"></span><span class="lp-sr">Im Levelcheck</span>` : ""}
          <h3 class="lp-goal__title">${escapeHtml(goal.text)}</h3>
          ${isNext ? `<span class="lp-goal__badge">Nächste Mission</span>` : ""}
        </div>
        <div class="lp-pills">${pills}</div>
        ${renderTrainingGoal(trainingForGoal(selectedThema(), goal))}
        ${panel}
      </article>`;
  }

  function renderGoalList(thema, nextGoalId) {
    const allGoals = thema?.goals || [];
    const linked = linkedGoalIdsForThema(thema?.id);
    const allLinked = allGoals.length > 0 && allGoals.every((goal) => linked.has(String(goal.id)));
    let goals = allGoals.filter(goalMatchesStatusFilter);
    if (state.focusLevelcheckGoals && linked.size) {
      goals = [...goals].sort((a, b) => {
        const aLinked = linked.has(String(a.id)) ? 0 : 1;
        const bLinked = linked.has(String(b.id)) ? 0 : 1;
        return aLinked - bLinked;
      });
    }
    const note = allLinked
      ? `<p class="lp-list-note">Alle Unterthemen sind einem Levelcheck zugeordnet.</p>`
      : "";
    const rows = goals.length
      ? `<div class="lp-list">${goals.map((goal) => renderGoalRow(goal, linked, allLinked, nextGoalId)).join("")}</div>`
      : `<p class="lp-empty">${allGoals.length ? "Für diesen Status gibt es hier keine Unterthemen." : "Für dieses Thema gibt es noch keine Unterthemen."}</p>`;
    return `
      <section class="lp-block" aria-labelledby="lp-goals-title">
        <h2 id="lp-goals-title" class="lp-kicker g-kicker">Unterthemen</h2>
        ${note}
        ${rows}
      </section>`;
  }

  const DIGITAL_LC_STATUSES = new Set([
    "geplant",
    "offen",
    "eingetragen",
    "bestaetigt",
    "nicht_bestanden",
    "nicht_teilgenommen"
  ]);

  function storedPercent(lc) {
    if (lc?.levelcheckPercent == null || lc.levelcheckPercent === "") return null;
    const n = Number(lc.levelcheckPercent);
    if (!Number.isInteger(n) || n < 0 || n > 100) return null;
    return n;
  }

  function usesDigitalLc(lc) {
    if (!lc) return false;
    if (DIGITAL_LC_STATUSES.has(String(lc.status || ""))) return true;
    if (lc.richtig != null && Number.isFinite(Number(lc.richtig))) return true;
    return false;
  }

  function lcAufgaben(lc) {
    const n = Number(lc?.aufgaben);
    return Number.isFinite(n) && n > 0 ? n : Number(state.data?.levelcheckAufgaben) || 10;
  }

  function formatLcShortDate(lc) {
    const iso = String(lc?.date || "").slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const d = new Date(`${iso}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString("de-DE", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit"
        });
      }
    }
    const label = String(lc?.dateLabel || "").trim();
    if (!label) return "–";
    return label.replace(/\.\d{4}$/, ".").replace(/\s+\d{4}$/, "");
  }

  function lcMissionsLine(lc) {
    return (lc?.linkedGoalLabels || []).filter(Boolean).join(", ");
  }

  function lcLevelLabel(lc) {
    return lc?.checkLevelLabel || "Rookie";
  }

  function isActiveDigitalLc(lc) {
    const st = String(lc?.status || "");
    return st === "geplant" || st === "offen" || st === "eingetragen";
  }

  function sortLevelchecksForDisplay(checks) {
    const next = [];
    const past = [];
    for (const lc of checks) {
      if (usesDigitalLc(lc) ? isActiveDigitalLc(lc) : !lc.isPast) next.push(lc);
      else past.push(lc);
    }
    next.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    past.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    return [...next, ...past];
  }

  function renderPercentControl(lc, pct, hasValue) {
    const editing = String(state.editingLcId) === String(lc.id);
    if (editing) {
      return `<input class="lp-lc__input" type="number" inputmode="numeric" min="0" max="100" step="1" value="${hasValue ? pct : ""}" data-topic-id="${escapeHtml(lc.levelCheckId)}" aria-label="Ergebnis in Prozent, gilt für das ganze Thema">`;
    }
    const label = hasValue
      ? `${pct} % <span class="lp-lc__unit">richtig</span>`
      : "Ergebnis eintragen";
    return `<button type="button" class="lp-lc__value ${hasValue ? "" : "is-empty"}" data-lp-pct-edit data-lc-id="${escapeHtml(lc.id)}" aria-label="Ergebnis direkt eingeben">${label}</button>`;
  }

  function renderLegacyPercentCard(lc) {
    const pct = storedPercent(lc);
    const hasValue = pct != null;
    const shown = hasValue ? pct : 0;
    const names = (lc.linkedGoalLabels || []).filter(Boolean);
    const chips = names.length
      ? `<ul class="lp-lc__chips">${names
          .map((name) => `<li class="lp-lc__chip">${escapeHtml(name)}</li>`)
          .join("")}</ul>`
      : "";
    const passed = hasValue && pct >= (lc.unlockThreshold || passPercent());
    return `
      <article class="lp-lc ${passed ? "is-pass" : ""} ${hasValue ? "" : "is-empty"}" data-lp-lc-result data-topic-id="${escapeHtml(lc.levelCheckId)}" data-lc-id="${escapeHtml(lc.id)}" data-threshold="${lc.unlockThreshold || passPercent()}" aria-label="Levelcheck ${escapeHtml(lc.dateLabel || lc.date || "")}">
        <p class="lp-lc__date">${escapeHtml(lc.dateLabel || lc.date || "Levelcheck")}</p>
        ${chips}
        <div class="lp-lc__result">
          ${renderPercentControl(lc, pct, hasValue)}
          <input type="range" class="lp-lc__range" min="0" max="100" step="1" value="${shown}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${shown}" aria-valuetext="${hasValue ? `${pct} Prozent richtig` : "Ergebnis eintragen"}" aria-label="Ergebnis Levelcheck in Prozent, gilt für das ganze Thema">
        </div>
      </article>`;
  }

  function renderDigitalRichtigForm(lc, aufgaben, richtig) {
    const saving = state.saving === `lc_${lc.id}`;
    const val = richtig == null ? "" : String(richtig);
    return `
      <form class="lp-lc__form" data-lp-lc-form data-lc-id="${escapeHtml(lc.id)}">
        <label class="lp-lc__form-label" for="lp-lc-in-${escapeHtml(lc.id)}">Wie viele von ${aufgaben} hast du richtig?</label>
        <div class="lp-lc__form-row">
          <input id="lp-lc-in-${escapeHtml(lc.id)}" class="lp-lc__score" type="number" inputmode="numeric" min="0" max="${aufgaben}" step="1" value="${escapeHtml(val)}" required ${saving ? "disabled" : ""} aria-label="Richtige Aufgaben von ${aufgaben}">
          <button type="submit" class="lp-lc__submit" ${saving ? "disabled" : ""}>${saving ? "…" : "Eintragen"}</button>
        </div>
      </form>`;
  }

  function renderDigitalLcCard(lc, isNext) {
    const status = String(lc.status || "");
    const aufgaben = lcAufgaben(lc);
    const richtig = lc.richtig == null || lc.richtig === "" ? null : Number(lc.richtig);
    const hasRichtig = Number.isInteger(richtig) && richtig >= 0;
    const level = lcLevelLabel(lc);
    const missions = lcMissionsLine(lc);
    const dateShort = formatLcShortDate(lc);
    const title = lc.title || lc.dateLabel || "Levelcheck";
    const names = (lc.linkedGoalLabels || []).filter(Boolean);
    const chips = names.length
      ? `<ul class="lp-lc__chips">${names
          .map((name) => `<li class="lp-lc__chip">${escapeHtml(name)}</li>`)
          .join("")}</ul>`
      : "";
    const editing =
      String(state.editingLcId) === String(lc.id) &&
      (status === "offen" || status === "eingetragen");
    let body = "";
    let cardClass = "lp-lc lp-lc--digital";
    if (isNext) cardClass += " is-next";
    if (status === "bestaetigt") cardClass += " is-pass";
    if (status === "nicht_bestanden") cardClass += " is-soft";
    if (status === "offen" || editing) cardClass += " is-empty";

    if (status === "geplant") {
      const parts = [`Am ${dateShort}`, level];
      if (missions) parts.push(missions);
      body = `<p class="lp-lc__line">${escapeHtml(parts.join(" · "))}</p>`;
    } else if (status === "offen" || editing) {
      body = `${chips}${renderDigitalRichtigForm(lc, aufgaben, hasRichtig ? richtig : null)}`;
    } else if (status === "eingetragen") {
      body = `
        ${chips}
        <button type="button" class="lp-lc__status-btn" data-lp-lc-edit data-lc-id="${escapeHtml(lc.id)}" aria-label="Ergebnis ändern">
          <span class="lp-lc__score-text">${hasRichtig ? richtig : "–"} von ${aufgaben}</span>
          <span class="lp-lc__unit">wartet auf Freigabe</span>
        </button>`;
    } else if (status === "bestaetigt") {
      body = `${chips}<p class="lp-lc__line lp-lc__line--ok"><span class="lp-lc__score-text">${hasRichtig ? richtig : "–"} von ${aufgaben}</span> · bestanden ✓</p>`;
    } else if (status === "nicht_bestanden") {
      body = `
        ${chips}
        <p class="lp-lc__line"><span class="lp-lc__score-text">${hasRichtig ? richtig : "–"} von ${aufgaben}</span> · noch nicht geschafft</p>
        <p class="lp-lc__hint">Übe weiter im Trainingscenter, der nächste Levelcheck ist deine Chance.</p>`;
    } else if (status === "nicht_teilgenommen") {
      body = `${chips}<p class="lp-lc__line">Nicht teilgenommen · Nachschreiben möglich</p>`;
    } else {
      body = `${chips}${renderDigitalRichtigForm(lc, aufgaben, hasRichtig ? richtig : null)}`;
    }

    return `
      <article class="${cardClass}" data-lp-lc-digital data-lc-id="${escapeHtml(lc.id)}" data-status="${escapeHtml(status)}" aria-label="Levelcheck ${escapeHtml(title)}">
        <p class="lp-lc__date">${escapeHtml(status === "geplant" ? title : [dateShort, level].filter(Boolean).join(" · ") || title)}</p>
        ${status !== "geplant" && lc.title ? `<p class="lp-lc__title">${escapeHtml(lc.title)}</p>` : ""}
        ${body}
      </article>`;
  }

  function renderLevelchecks(thema) {
    const checks = sortLevelchecksForDisplay(levelcheckRecordsForThema(thema?.id));
    if (!checks.length) return "";
    const cards = checks
      .map((lc, index) => {
        if (usesDigitalLc(lc)) return renderDigitalLcCard(lc, index === 0 && isActiveDigitalLc(lc));
        return renderLegacyPercentCard(lc);
      })
      .join("");
    return `
      <section class="lp-block lp-block--lc" aria-labelledby="lp-lc-title">
        <h2 id="lp-lc-title" class="lp-kicker g-kicker">Levelchecks · ${checks.length}</h2>
        <div class="lp-lc-list">${cards}</div>
      </section>`;
  }

  function coachAllowed(tierId) {
    if (!state.coachEnabled || !window.LogbuchCoach?.isEnabled?.()) return false;
    // isMathSubject lebt im Coach, nicht in dieser Datei. Ein nackter Aufruf wirft
    // und bricht das Neuzeichnen ab – der Tipp auf den Status wirkt dann tot.
    if (typeof window.LogbuchCoach?.isMathSubject === "function" && !window.LogbuchCoach.isMathSubject(state.selectedSubject)) {
      return false;
    }
    return tierId === "rookie" || tierId === "operator" || tierId === "street_legend";
  }

  function goalForTier(thema, tierId) {
    const goals = thema?.goals || [];
    if (!goals.length || !tierId) return null;
    const step = nextStepModel(thema);
    if (step?.tierId === tierId && step.goalId) {
      const match = goals.find((goal) => String(goal.id) === String(step.goalId));
      if (match) return match;
    }
    return goals.find((goal) => tierStatus(goal, tierId) !== "sicher") || goals[0];
  }

  function renderStatusPanel(goal, tier) {
    if (!goal || !tier) return "";
    const status = tierStatus(goal, tier.id);
    const info = materialInfo(goal);
    const thema = selectedThema();
    const goalText = tierGoalText(goal, tier);
    const options = statusOptions()
      .map((opt) => {
        const meta = STATUS_META[opt.id] || STATUS_META.offen;
        const on = opt.id === status;
        return `<button type="button" class="lp-sheet__opt ${on ? "is-active" : ""}" data-lp-pick="${escapeHtml(opt.id)}" data-lp-pick-goal="${escapeHtml(goal.id)}" data-lp-pick-tier="${escapeHtml(tier.id)}" aria-pressed="${on ? "true" : "false"}">${meta.icon} ${escapeHtml(opt.label)}</button>`;
      })
      .join("");
    const coach = coachAllowed(tier.id)
      ? `<button type="button" class="lp-sheet__action" data-lp-coach="${escapeHtml(goal.id)}" data-lp-level="${escapeHtml(tier.id)}" data-lp-label="${escapeHtml(goal.text || "")}" data-lp-thema="${escapeHtml(thema?.name || "")}">Coach fragen</button>`
      : "";
    const material = info.url
      ? `<a class="lp-sheet__action" href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Material öffnen</a>`
      : info.note
        ? `<p class="lp-sheet__note">${escapeHtml(info.note)}</p>`
        : "";
    const learn = goalText && goalText !== "–" && goalText !== String(goal.text || "").trim()
      ? `<p class="lp-status-pick__goal">${escapeHtml(goalText)}</p>`
      : "";
    return `
      <div class="lp-status-pick" role="group" aria-label="Status für ${escapeHtml(tier.label)}: ${escapeHtml(goal.text || "")}">
        <p class="lp-status-pick__label">Status setzen · ${escapeHtml(tier.label)}</p>
        <p class="lp-status-pick__topic">${escapeHtml(goal.text || "")}</p>
        ${learn}
        <div class="lp-status-pick__opts">${options}</div>
        ${coach}
        ${material}
        <button type="button" class="lp-sheet__close" data-lp-sheet-close>Schließen</button>
      </div>`;
  }

  function renderHelp() {
    return `
      <div class="lp-sheet-root">
        <button type="button" class="lp-sheet-backdrop" data-lp-sheet-close aria-label="Hinweis schließen"></button>
        <div class="lp-sheet lp-sheet--help" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="lp-help-title">
          <div class="lp-sheet__grab" aria-hidden="true"></div>
          <h2 id="lp-help-title">So geht der Lernstand</h2>
          <div class="lp-helpbox">
            <p>Die Straße zeigt deine Missionen. DU steht auf der Mission, die für deine Zielnote als Nächstes dran ist. PLAN zeigt den nächsten Levelcheck.</p>
            <p>Unter „Jetzt dran“ startest du das Training und meldest die Stufe als sicher.</p>
            <p>Im Logbuch tippst du eine Stufe an. Sie wechselt von Offen zu In Arbeit zu Sicher und wird gespeichert. Die Straße zieht sofort mit.</p>
            <p>Pensum zeigt, wie viele Stufen deine Zielnote verlangt.</p>
            <p>Die Prozentzahl im Chip Levelcheck gilt für das ganze Thema. Sie wird hier nur angezeigt.</p>
          </div>
          <button type="button" class="lp-sheet__close" data-lp-sheet-close>Schließen</button>
        </div>
      </div>`;
  }

  function renderSheet() {
    const goal = findGoal(state.sheet?.goalId);
    const tiers = markTiers();
    const tier = tiers.find((entry) => entry.id === state.sheet?.tier) || tiers[0];
    if (!goal || !tier) return "";
    const status = tierStatus(goal, tier.id);
    const info = materialInfo(goal);
    const thema = selectedThema();
    const goalText = tierGoalText(goal, tier);
    const tabs = tiers
      .map((entry) => {
        const on = entry.id === tier.id;
        const accent = TIER_ACCENT[entry.id] || "#94a3b8";
        return `<button type="button" role="tab" class="${on ? "is-active" : ""}" style="--lp-tier:${accent}" data-lp-sheet-tier="${escapeHtml(entry.id)}" aria-selected="${on ? "true" : "false"}">${tierShort(entry.id)} ${escapeHtml(entry.label)}</button>`;
      })
      .join("");
    const options = statusOptions()
      .map((opt) => {
        const meta = STATUS_META[opt.id] || STATUS_META.offen;
        const on = opt.id === status;
        return `<button type="button" class="lp-sheet__opt ${on ? "is-active" : ""}" data-lp-pick="${escapeHtml(opt.id)}" data-lp-pick-goal="${escapeHtml(goal.id)}" data-lp-pick-tier="${escapeHtml(tier.id)}" aria-pressed="${on ? "true" : "false"}">${meta.icon} ${escapeHtml(opt.label)}</button>`;
      })
      .join("");
    const coach = coachAllowed(tier.id)
      ? `<button type="button" class="lp-sheet__action" data-lp-coach="${escapeHtml(goal.id)}" data-lp-level="${escapeHtml(tier.id)}" data-lp-label="${escapeHtml(goal.text || "")}" data-lp-thema="${escapeHtml(thema?.name || "")}">Coach fragen</button>`
      : "";
    const material = info.url
      ? `<a class="lp-sheet__action" href="${escapeHtml(info.url)}" target="_blank" rel="noopener noreferrer">Material öffnen</a>`
      : info.note
        ? `<p class="lp-sheet__note">${escapeHtml(info.note)}</p>`
        : "";
    return `
      <div class="lp-sheet-root">
        <button type="button" class="lp-sheet-backdrop" data-lp-sheet-close aria-label="Schließen"></button>
        <div class="lp-sheet" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="lp-sheet-title">
          <div class="lp-sheet__grab" aria-hidden="true"></div>
          <h3 id="lp-sheet-title">${escapeHtml(goal.text)}</h3>
          <div class="lp-sheet__tiers" role="tablist" aria-label="Stufe">${tabs}</div>
          ${goalText && goalText !== "–" ? `<p class="lp-sheet__goal">${escapeHtml(goalText)}</p>` : ""}
          <div class="lp-sheet__status" role="group" aria-label="Status">${options}</div>
          ${coach}
          ${material}
          <button type="button" class="lp-sheet__close" data-lp-sheet-close>Schließen</button>
        </div>
      </div>`;
  }

  function renderOverlay() {
    if (state.helpOpen) return renderHelp();
    return "";
  }

  function openZiele() {
    if (window.StudentRouter?.navigateToSection) {
      window.StudentRouter.navigateToSection("zielsetzung");
      return;
    }
    window.location.assign("/student/zielsetzung");
  }

  function todayIsoLocal() {
    return window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function topicLevelcheckPercent(thema) {
    const direct = storedPercent({ levelcheckPercent: thema?.target?.levelcheckPercent });
    if (direct != null) return direct;
    for (const lc of levelcheckRecordsForThema(thema?.id)) {
      const n = storedPercent(lc);
      if (n != null) return n;
    }
    return null;
  }

  const ROUTE_STACK_WIDTH = 1100;
  const NEXT_STATUS = { offen: "in_arbeit", in_arbeit: "sicher", sicher: "offen" };

  function routeStackWidth() {
    const section = document.getElementById("levelplan-section");
    const measured = section?.getBoundingClientRect?.().width || 0;
    if (measured > 0) return measured;
    return window.innerWidth || 1280;
  }

  function routeIsNarrow() {
    const next = routeStackWidth() < ROUTE_STACK_WIDTH;
    ensureRouteResize.narrow = next;
    return next;
  }

  function ensureRouteResize() {
    if (ensureRouteResize.bound) return;
    ensureRouteResize.bound = true;
    let timer = 0;
    window.addEventListener("resize", () => {
      const next = routeStackWidth() < ROUTE_STACK_WIDTH;
      if (next === ensureRouteResize.narrow) return;
      ensureRouteResize.narrow = next;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.getElementById("levelplan-screen-root") && state.data) render();
      }, 80);
    });
  }

  function levelchecksSorted(thema) {
    return levelcheckRecordsForThema(thema?.id)
      .slice()
      .sort((a, b) => {
        const da = String(a.date || "");
        const db = String(b.date || "");
        if (da && db) return da.localeCompare(db);
        if (da) return -1;
        if (db) return 1;
        return 0;
      });
  }

  function kaDaysChip(thema) {
    const iso = String(thema?.target?.checkpointDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const date = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(date.getTime())) return null;
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const days = Math.round((date.getTime() - today.getTime()) / 86400000);
    if (days > 1) return { label: "KA in", value: `${days} Tagen` };
    if (days === 1) return { label: "KA in", value: "1 Tag" };
    if (days === 0) return { label: "KA", value: "heute" };
    if (days === -1) return { label: "KA", value: "gestern" };
    return { label: "KA", value: `vor ${Math.abs(days)} Tagen` };
  }

  function buildRouteModel(thema, progress) {
    const api = window.LogbuchLevelplanRoute;
    const goals = thema?.goals || [];
    if (!api || !goals.length) return null;
    const rules = progress.hasTarget
      ? window.LOGBUCH?.getGradeRequirements?.(progress.targetGrade) || null
      : null;
    const statusOf = (goal, tierId) => tierStatus(goal, tierId);
    let cur = api.currentMissionIndex(goals, rules, statusOf);
    const shared = sharedNextStep(thema);
    if (shared && !shared.done && shared.goalId) {
      const sharedIndex = goals.findIndex((goal) => String(goal.id) === String(shared.goalId));
      if (sharedIndex >= 0) cur = sharedIndex;
    }
    const narrow = routeIsNarrow();
    const layout = api.routeLayout(goals.length, narrow ? { direction: "up" } : null);
    if (!layout) return null;
    const plan = api.planState({
      goalIds: goals.map((goal) => goal.id),
      levelchecks: levelcheckRecordsForThema(thema.id),
      today: todayIsoLocal(),
      kaDate: thema?.target?.checkpointDate || "",
      currentIndex: cur
    });
    const checks = levelchecksSorted(thema);
    const checkIndexByGoal = new Map();
    checks.forEach((lc, index) => {
      for (const id of lc.linkedGoalIds || []) {
        const key = String(id);
        if (!checkIndexByGoal.has(key)) checkIndexByGoal.set(key, index);
      }
    });
    const sel = api.selectedMissionIndex(
      goals.map((goal) => goal.id),
      state.selectedGoalId,
      cur
    );
    let focus = api.focusTier({
      goal: goals[sel],
      index: sel,
      total: goals.length,
      rules,
      statusOf,
      allowed: markTiers().map((tier) => tier.id)
    });
    if (shared && !shared.done && shared.tier && String(goals[sel]?.id) === String(shared.goalId)) {
      focus = { id: shared.tier, extra: false };
    }
    return {
      api,
      goals,
      rules,
      statusOf,
      cur,
      sel,
      focus,
      layout,
      plan,
      checks,
      checkIndexByGoal,
      narrow
    };
  }

  function levelcheckPhrase(model, goalId) {
    const index = model.checkIndexByGoal.get(String(goalId));
    if (index == null) return "";
    const lc = model.checks[index];
    const when = model.api.formatShortDate(lc?.date);
    return when ? `Levelcheck ${index + 1} · ${when}` : `Levelcheck ${index + 1}`;
  }

  function missionTag(model, index, done) {
    if (index === model.cur) return { text: "DU", kind: "now" };
    if (model.plan.showPin && index === model.plan.planIndex) return { text: "PLAN", kind: "plan" };
    if (done) return { text: "GESCHAFFT", kind: "done" };
    const lc = model.checkIndexByGoal.get(String(model.goals[index]?.id));
    if (lc == null) return { text: "", kind: "none" };
    return { text: `LC ${lc + 1}`, kind: "lc" };
  }

  function missionShortLabel(text, count) {
    const raw = String(text || "").trim() || "Mission";
    const max = count >= 16 ? 12 : 18;
    if (raw.length <= max) return raw;
    return `${raw.slice(0, max - 1).trimEnd()}…`;
  }

  function renderRouteMap(thema, progress, model) {
    const ctx = model || buildRouteModel(thema, progress);
    if (!ctx) return "";
    const { api, goals, rules, statusOf, cur, sel, layout, plan } = ctx;
    const up = layout.direction === "up";
    const etappen = progress.hasTarget ? api.etappenCounts(goals, rules, statusOf) : { sicher: 0, all: 0 };
    const pct = topicLevelcheckPercent(thema);
    const tiers = [
      { id: "rookie", label: "Rookie", color: TIER_ACCENT.rookie },
      { id: "operator", label: "Operator", color: TIER_ACCENT.operator },
      { id: "street_legend", label: "Street Legend", color: TIER_ACCENT.street_legend }
    ];
    const chips = [];
    if (etappen.all > 0) {
      chips.push(
        `<span class="lp-route__chip lp-route__chip--etappen"><span>Etappen</span><strong>${etappen.sicher}/${etappen.all}</strong></span>`
      );
    }
    if (plan.showPace) {
      chips.push(
        `<span class="lp-route__chip lp-route__chip--pace${String(plan.paceLabel || "").startsWith("−") ? " is-behind" : ""}"><span>Pace</span><strong>${escapeHtml(plan.paceLabel)}</strong></span>`
      );
    }
    const kaChip = kaDaysChip(thema);
    if (kaChip) {
      chips.push(
        `<span class="lp-route__chip lp-route__chip--ka"><span>${escapeHtml(kaChip.label)}</span><strong>${escapeHtml(kaChip.value)}</strong></span>`
      );
    }
    chips.push(
      `<span class="lp-route__chip lp-route__chip--check"><span>Levelcheck</span><strong data-lp-route-pct data-topic-id="${escapeHtml(thema.id)}">${pct == null ? "–" : `${pct} %`}</strong></span>`
    );
    const legend =
      tiers
        .map(
          (tier) =>
            `<li><i class="lp-route__swatch" style="border-color:${tier.color}"></i>${escapeHtml(tier.label)}</li>`
        )
        .join("") + `<li><i class="lp-route__dot"></i>Training bereit</li>`;
    const nodes = goals
      .map((goal, i) => {
        const point = layout.missions[i];
        const done = api.missionIsDone(goal, i, goals.length, rules, statusOf);
        const need = new Set(api.requiredTiersForMission(i, goals.length, rules));
        const rings = tiers
          .map((tier) => {
            const raw = statusOf(goal, tier.id);
            const [a0, a1] = api.TIER_ARCS[tier.id];
            const d = api.nodeArc(21, a0, a1);
            if (raw === "sicher") return `<path d="${d}" stroke="${tier.color}" stroke-width="6.5"></path>`;
            if (raw === "in_arbeit") return `<path d="${d}" stroke="${tier.color}" stroke-width="3.5"></path>`;
            if (need.has(tier.id)) {
              return `<path d="${d}" stroke="${tier.color}" stroke-width="3" stroke-dasharray="3.5 3"></path>`;
            }
            return `<path d="${d}" stroke="rgba(255,255,255,0.28)" stroke-width="2" stroke-opacity="0.8" stroke-dasharray="1 4"></path>`;
          })
          .join("");
        const name = String(goal.text || "").trim() || "Mission";
        const detail = tiers
          .map((tier) => {
            const raw = statusOf(goal, tier.id);
            const st = STATUS_META[raw] ? raw : "offen";
            return `${tier.label} ${statusDisplayLabel(goal, tier.id)}`;
          })
          .join(", ");
        const hasTraining = !!trainingForGoal(thema, goal)?.trainingUrl;
        const isSel = i === sel;
        const nameAttrs = up ? `x="32" y="5" text-anchor="start"` : `y="48" text-anchor="middle"`;
        const where = i === cur ? " Du bist hier." : "";
        return `<g class="lp-node${isSel ? " is-selected" : ""}${i === cur ? " is-now" : ""}${done ? " is-done" : ""}" transform="translate(${point.x} ${point.y})" role="button" tabindex="0" data-lp-select="${escapeHtml(goal.id)}" data-lp-src="route" aria-pressed="${isSel ? "true" : "false"}" aria-label="Mission ${i + 1}: ${escapeHtml(name)}. ${escapeHtml(detail)}.${where} Antippen zum Üben."><title>Mission ${i + 1} ${escapeHtml(name)}</title><circle class="lp-node__hit" r="34" fill="transparent"></circle>${i === cur ? `<circle class="lp-here" r="30" fill="none" stroke="#f2c400" stroke-width="3"></circle>` : ""}${isSel && i !== cur ? `<circle class="lp-node__sel" r="30" fill="none" stroke="#f2c400" stroke-width="3"></circle>` : ""}<g fill="none" stroke-linecap="round">${rings}</g><circle r="15" fill="rgba(8,10,18,0.82)" stroke="#ffffff" stroke-width="2.5"></circle><text y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">${i + 1}</text>${hasTraining && !done ? `<circle cx="12" cy="-12" r="5" fill="#f2c400" stroke="#11131c" stroke-width="1.4"></circle>` : ""}<text class="lp-node__name" ${nameAttrs} font-size="12.5" font-weight="600" stroke="#061018" stroke-width="4" paint-order="stroke">${escapeHtml(missionShortLabel(name, goals.length))}</text></g>`;
      })
      .join("");
    const records = levelchecksSorted(thema);
    const brackets = [];
    records.forEach((lc, recordIndex) => {
      const linked = new Set((lc.linkedGoalIds || []).map(String));
      const found = [];
      goals.forEach((goal, i) => {
        if (linked.has(String(goal.id))) found.push(i);
      });
      if (!found.length) return;
      const leftPoint = layout.missions[found[0]];
      const rightPoint = layout.missions[found[found.length - 1]];
      let x1 = leftPoint.x;
      let x2 = rightPoint.x;
      if (x2 - x1 < 56) {
        const mid = (x1 + x2) / 2;
        x1 = mid - 28;
        x2 = mid + 28;
      }
      const when = api.formatShortDate(lc.date);
      const text = when
        ? `Levelcheck ${recordIndex + 1} · ${when}`
        : `Levelcheck ${recordIndex + 1}`;
      brackets.push({
        x1,
        x2,
        y1: leftPoint.y,
        y2: rightPoint.y,
        title: `Levelcheck ${recordIndex + 1}`,
        when: when || "",
        text
      });
    });
    const bracketText = `fill="#ffffff" font-size="11.5" font-weight="700" stroke="#061018" stroke-width="3.5" paint-order="stroke"`;
    let height = layout.height;
    let bracketSvg = "";
    if (up) {
      const x = Math.max(336, layout.width - 124);
      let textY = -999;
      bracketSvg = brackets
        .map((bracket) => {
          let top = Math.min(bracket.y1, bracket.y2);
          let bot = Math.max(bracket.y1, bracket.y2);
          if (bot - top < 32) {
            const mid = (top + bot) / 2;
            top = mid - 16;
            bot = mid + 16;
          }
          let labelY = (top + bot) / 2 - (bracket.when ? 6 : 0);
          if (labelY < textY + 30) labelY = textY + 30;
          textY = labelY + (bracket.when ? 14 : 0);
          const date = bracket.when
            ? `<tspan x="${x + 12}" dy="14">${escapeHtml(bracket.when)}</tspan>`
            : "";
          return `<path d="M${x} ${roundRoute(bot)} H${x + 8} V${roundRoute(top)} H${x}" fill="none" stroke="#ffffff" stroke-width="2.5"></path><text x="${x + 12}" y="${roundRoute(labelY)}" ${bracketText} text-anchor="start">${escapeHtml(bracket.title)}${date}</text>`;
        })
        .join("");
    } else {
      const lanes = [];
      brackets.forEach((bracket) => {
        const left = Math.min(bracket.x1, bracket.x2) - 90;
        const right = Math.max(bracket.x1, bracket.x2) + 90;
        let lane = lanes.findIndex((segs) => segs.every((seg) => right < seg.left || left > seg.right));
        if (lane < 0) {
          lane = lanes.length;
          lanes.push([]);
        }
        lanes[lane].push({ left, right });
        bracket.lane = lane;
      });
      const lowY = Math.max(...layout.missions.map((m) => m.y), layout.start.y);
      const bracketBase = lowY + 68;
      const laneCount = Math.max(1, lanes.length);
      height = Math.max(layout.height, bracketBase + 28 + Math.max(0, laneCount - 1) * 32 + 8);
      bracketSvg = brackets
        .map((bracket) => {
          const y = bracketBase + bracket.lane * 32;
          const mid = roundRoute((bracket.x1 + bracket.x2) / 2);
          return `<path d="M${roundRoute(bracket.x1)} ${y} V${y + 8} H${roundRoute(bracket.x2)} V${y}" fill="none" stroke="#ffffff" stroke-width="2.5"></path><text x="${mid}" y="${y + 22}" ${bracketText} text-anchor="middle">${escapeHtml(bracket.text)}</text>`;
        })
        .join("");
    }
    const curPct = api.missionFraction(layout, cur);
    const planPct = plan.showPin ? api.missionFraction(layout, plan.planIndex) : 0;
    const routeProgressSegs = goals
      .map((goal, i) => {
        if (i > cur) return "";
        const from = i === 0 ? 0 : api.missionFraction(layout, i - 1);
        const to = api.missionFraction(layout, i);
        const focus = api.focusTier({
          goal,
          index: i,
          total: goals.length,
          rules,
          statusOf,
          allowed: tiers.map((tier) => tier.id)
        });
        const need = api.requiredTiersForMission(i, goals.length, rules);
        const tierId = focus?.id || need[need.length - 1] || "rookie";
        const color = TIER_ACCENT[tierId] || "var(--rk)";
        const dash = `0 ${from.toFixed(1)} ${Math.max(0, to - from).toFixed(1)} 200`;
        return `<path d="${layout.path}" stroke="${color}" stroke-width="7" pathLength="100" stroke-dasharray="${dash}"></path>`;
      })
      .join("");
    const du = layout.missions[cur];
    let planPin = "";
    if (plan.showPin && layout.missions[plan.planIndex]) {
      const point = layout.missions[plan.planIndex];
      const same = plan.planIndex === cur;
      const lift = !up && Math.abs(point.x - du.x) < 40 ? 72 : 0;
      const w = Math.max(112, Math.round(20 + plan.pinLabel.length * 6.6));
      const half = w / 2;
      const boxX = up ? -w - 18 : -half;
      const boxY = up && same ? 18 : -82 - lift;
      const textY = boxY + 18;
      const subY = boxY + 34;
      const tipY = up && same ? 8 : -30 - lift;
      const tipBase = up && same ? -6 : -42 - lift;
      planPin = `<g class="lp-pin" transform="translate(${point.x} ${point.y})"><path d="M0 ${tipY} L-8 ${tipBase} L8 ${tipBase} Z" fill="#f2c400"></path><rect x="${boxX}" y="${boxY}" width="${w}" height="40" rx="8" fill="rgba(8,10,18,0.82)" stroke="#f2c400" stroke-width="2"></rect><text class="lp-svg-shout" x="${boxX + half}" y="${textY}" fill="#ffffff" font-size="15" text-anchor="middle">PLAN</text><text x="${boxX + half}" y="${subY}" fill="#ffffff" font-size="11" font-weight="600" text-anchor="middle">${escapeHtml(plan.pinLabel)}</text></g>`;
    }
    const kaShort = api.formatShortDate(thema?.target?.checkpointDate || "");
    const flagWhen = kaShort ? `KA · ${kaShort}` : "KA";
    const duSign = up
      ? `<path d="M-40 -8 L-29 0 L-40 8 Z" fill="#f2c400"></path><rect x="-152" y="-15" width="112" height="30" rx="8" fill="rgba(8,10,18,0.82)" stroke="#f2c400" stroke-width="2"></rect><text x="-96" y="5" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">DU BIST HIER</text>`
      : `<path d="M-8 -44 L0 -31 L8 -44 Z" fill="#f2c400"></path><rect x="-60" y="-74" width="120" height="30" rx="8" fill="rgba(8,10,18,0.82)" stroke="#f2c400" stroke-width="2"></rect><text y="-54" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">DU BIST HIER</text>`;
    const checker = `<rect x="-11" y="-11" width="22" height="22" rx="3" fill="#ffffff" stroke="#000000" stroke-width="2"></rect><path d="M-11 -11h7.3v7.3h-7.3zM3.7 -11h7.3v7.3h-7.3zM-3.7 -3.7h7.4v7.4h-7.4zM-11 3.7h7.3v7.3h-7.3zM3.7 3.7h7.3v7.3h-7.3z" fill="#000000"></path>`;
    const flagText = up
      ? `<text class="lp-svg-shout" x="20" y="0" fill="#ffffff" font-size="18" text-anchor="start" stroke="#000000" stroke-width="4" paint-order="stroke">ZIEL</text><text x="20" y="16" fill="#ffffff" font-size="12" font-weight="600" text-anchor="start" stroke="#061018" stroke-width="3.5" paint-order="stroke">${escapeHtml(flagWhen)}</text>`
      : `<text class="lp-svg-shout" y="36" fill="#ffffff" font-size="18" text-anchor="middle" stroke="#000000" stroke-width="4" paint-order="stroke">ZIEL</text><text y="52" fill="#ffffff" font-size="12" font-weight="600" text-anchor="middle" stroke="#061018" stroke-width="3.5" paint-order="stroke">${escapeHtml(flagWhen)}</text>`;
    const flagMarkup = `<g class="lp-flag" transform="translate(${layout.flag.x} ${layout.flag.y})">${checker}${flagText}</g>`;
    const startText = up
      ? `<text x="20" y="5" text-anchor="start" font-size="13" font-weight="700" fill="#ffffff" stroke="#061018" stroke-width="3.5" paint-order="stroke">START</text>`
      : `<text y="34" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff" stroke="#061018" stroke-width="3.5" paint-order="stroke">START</text>`;
    const startMarkup = `<g class="lp-flag" transform="translate(${layout.start.x} ${layout.start.y})"><circle r="11" fill="#ffffff" stroke="#11131c" stroke-width="2"></circle>${startText}</g>`;
    const city = api.cityBackdrop(layout, height);
    const minor = city.streets.filter((s) => !s.major).map((s) => s.d).join("");
    const major = city.streets.filter((s) => s.major).map((s) => s.d).join("");
    const pad = city.pad;
    const subject = state.selectedSubject || "";
    const aria = [
      `Route ${thema.name || ""}, ${goals.length} Missionen.`,
      `Du bist bei Mission ${cur + 1}.`,
      sel !== cur ? `Gewählt ist Mission ${sel + 1}.` : "",
      plan.showPin ? `Plan ${plan.pinLabel}, Mission ${plan.planIndex + 1}.` : "",
      "Tippe auf eine Mission, um sie zu üben."
    ]
      .filter(Boolean)
      .join(" ");
    return `
      <section class="lp-route g-panel${up ? " is-up" : ""}" aria-label="Route ${escapeHtml(thema.name || "Thema")}">
        <div class="lp-route__head">
          <div class="lp-route__titles">
            <p class="lp-route__kicker">Mein Lernstand${subject ? ` · ${escapeHtml(subject)}` : ""}</p>
            <h2 class="lp-route__title">${escapeHtml(thema.name || "Thema")}</h2>
            <div class="lp-route__chips">${chips.join("")}</div>
          </div>
          <p class="lp-route__now">
            <span class="lp-route__now-kicker">Du bist bei</span>
            <span class="lp-route__now-num">Mission ${cur + 1}<span> / ${goals.length}</span></span>
          </p>
        </div>
        <div class="lp-route__road"${up ? "" : ` style="--lp-route-min:${layout.width}px"`}>
          <svg viewBox="0 0 ${layout.width} ${height}" role="group" aria-label="${escapeHtml(aria)}">
            <defs>
              <clipPath id="lpCityClip"><rect x="${pad}" y="${pad}" width="${layout.width - pad * 2}" height="${height - pad * 2}" rx="26"></rect></clipPath>
            </defs>
            <g clip-path="url(#lpCityClip)" aria-hidden="true">
              <g fill="none" stroke-linecap="round">
                <path d="${minor}" stroke="rgba(255,255,255,0.06)" stroke-width="2"></path>
                <path d="${major}" stroke="rgba(255,255,255,0.06)" stroke-width="3"></path>
              </g>
            </g>
            <g fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="${layout.path}" stroke="rgba(8,10,18,0.55)" stroke-width="28"></path>
              <path d="${layout.path}" stroke="rgba(255,255,255,0.25)" stroke-width="6" stroke-dasharray="8 8"></path>
              <path d="${layout.path}" stroke="rgba(255,255,255,0.45)" stroke-width="4" pathLength="100" stroke-dasharray="${api.planDash(curPct, planPct)}"></path>
              ${routeProgressSegs}
            </g>
            <g aria-hidden="true">${bracketSvg}${startMarkup}${flagMarkup}</g>
            ${nodes}
            <g class="lp-signs" aria-hidden="true">
              ${planPin}
              <g transform="translate(${du.x} ${du.y})">${duSign}</g>
            </g>
          </svg>
        </div>
        <div class="lp-route__foot">
          <p class="lp-route__hint">Tippe auf eine Mission, um sie zu üben.</p>
          <ul class="lp-route__legend">${legend}</ul>
        </div>
      </section>`;
  }

  function roundRoute(n) {
    return Math.round(n * 10) / 10;
  }

  function renderJetzt(thema, model) {
    const goal = model.goals[model.sel];
    const picked = model.sel !== model.cur;
    const tier = markTiers().find((entry) => entry.id === model.focus?.id) || null;
    const extra = !!model.focus?.extra;
    const lcIndex = model.checkIndexByGoal.get(String(goal.id));
    const after = lcIndex == null ? "" : ` · danach Levelcheck ${lcIndex + 1}`;
    const raw = tier ? model.statusOf(goal, tier.id) : "sicher";
    const status = STATUS_META[raw] ? raw : "offen";
    const nowStatusLabel = tier ? statusDisplayLabel(goal, tier.id) : "Sicher";
    const chip = tier
      ? `<span class="lp-now__chip"><i class="g-tier-dot" aria-hidden="true"></i>${escapeHtml(tier.label)}</span>${extra ? `<span class="lp-now__bonus">Bonus</span>` : ""}<span class="lp-now__status">${escapeHtml(nowStatusLabel)}</span>`
      : `<span class="lp-now__chip lp-now__chip--done">Sicher</span>`;
    const blurb = !tier
      ? "Alle Stufen dieser Mission sind sicher. Im Logbuch kannst du eine Stufe weiter anpassen."
      : extra
        ? `Für deine Zielnote ist diese Mission schon sicher. Wenn du willst, trainierst du ${tier.label} als Bonus.`
        : `Trainiere im Trainingscenter, bis du die ${tier.label}-Aufgaben ohne Hilfe schaffst. Dann meldest du die Stufe als sicher.`;
    const flag = picked ? "Deine Wahl" : "Jetzt dran";
    const back = picked
      ? `<button type="button" class="lp-now__back" data-lp-select="${escapeHtml(model.goals[model.cur].id)}" data-lp-src="now">Zurück zu Mission ${model.cur + 1} (du bist hier)</button>`
      : "";
    const rawNowUrl = trainingForGoal(thema, goal)?.trainingUrl || "";
    const url = rawNowUrl && window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawNowUrl) : rawNowUrl;
    const train = url
      ? `<a class="lp-now__go" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Training starten →</a>`
      : `<p class="lp-now__miss">Für diese Mission ist noch kein Training hinterlegt.</p>`;
    const busy = !!(tier && state.saving === `${goal.id}_${tier.id}`);
    const safe = tier
      ? `<button type="button" class="lp-now__safe" data-lp-mark-safe="${escapeHtml(goal.id)}" data-lp-tier="${escapeHtml(tier.id)}" ${busy ? "disabled" : ""}>${escapeHtml(tier.label)} als sicher melden</button>`
      : "";
    return `
      <section class="lp-now g-panel${picked ? " is-picked" : ""}" aria-labelledby="lp-now-title" aria-live="polite">
        <div class="lp-now__stripe" aria-hidden="true"></div>
        <div class="lp-now__copy">
          <span class="lp-now__flag">${flag}</span>
          <div class="lp-now__meta">${chip}</div>
          <p class="lp-now__where">Mission ${model.sel + 1} von ${model.goals.length}${escapeHtml(after)}</p>
          <h2 id="lp-now-title" class="lp-now__title">${escapeHtml(goal.text || "Mission")}</h2>
          <p class="lp-now__text">${escapeHtml(blurb)}</p>
        </div>
        <div class="lp-now__actions">
          ${train}
          ${safe}
          ${back}
        </div>
      </section>`;
  }

  function pensumTierStats(thema, progress) {
    const total = (thema?.goals || []).length;
    const rules = progress.hasTarget
      ? window.LOGBUCH?.getGradeRequirements?.(progress.targetGrade)
      : null;
    return markTiers().map((tier) => {
      const sicher = tierCounts(thema, tier.id).sicher;
      const ratio = rules ? Number(rules[tier.id]) || 0 : 1;
      const needed = progress.hasTarget ? Math.ceil(total * ratio) : total;
      const free = progress.hasTarget && needed <= 0;
      const fill = !free && needed > 0 ? Math.min(100, Math.round((sicher / needed) * 100)) : 0;
      const center = free ? "frei" : `${sicher}/${needed || total}`;
      const hint = free
        ? "freiwillig"
        : needed < total
          ? `${needed} nötig · ${sicher} von ${total}`
          : `${sicher} von ${total} sicher`;
      return {
        id: tier.id,
        label: tier.label,
        color: TIER_ACCENT[tier.id] || "var(--rk)",
        free,
        fill,
        center,
        hint
      };
    });
  }

  function renderPensumRings(thema, progress) {
    const cards = pensumTierStats(thema, progress)
      .map((stat) => {
        const pillClass = stat.free ? "g-pill g-pill--free" : "g-pill g-pill--need";
        return `
          <article class="zielpfad-ring-card ${stat.free ? "is-voluntary" : ""}" style="--grade-accent:${stat.color}">
            <div class="grade-goal-ring" style="--progress:${stat.fill}; --accent:${stat.color}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stat.fill}" aria-label="${escapeHtml(stat.label)}">
              <div class="grade-goal-ring__inside">
                <strong>${escapeHtml(stat.center)}</strong>
              </div>
            </div>
            <div class="zielpfad-ring-card__text">
              <strong class="g-tier-name">${escapeHtml(stat.label)}</strong>
              <span class="${pillClass}">${escapeHtml(stat.hint)}</span>
            </div>
          </article>`;
      })
      .join("");
    return `<div class="zielpfad-ring-grid">${cards}</div>`;
  }

  function renderPensum(thema, progress) {
    const title = progress.hasTarget ? `Pensum Note ${progress.targetGradeLabel}` : "Pensum";
    const change = progress.hasTarget ? "Ziel ändern" : "Ziel setzen";
    return `
      <section class="lp-pensum lp-pensum--rings" aria-labelledby="lp-pensum-title">
        <div class="lp-pensum__head">
          <h2 id="lp-pensum-title" class="lp-kicker g-kicker">${escapeHtml(title)}</h2>
          <button type="button" class="lp-pensum__change" data-lp-ziel>${change}</button>
        </div>
        ${renderPensumRings(thema, progress)}
      </section>`;
  }

  function renderMissionRail(thema, model) {
    const tiers = markTiers();
    const rows = model.goals
      .map((goal, index) => {
        const done = model.api.missionIsDone(goal, index, model.goals.length, model.rules, model.statusOf);
        const tag = missionTag(model, index, done);
        const dots = tiers
          .map((tier) => {
            const raw = model.statusOf(goal, tier.id);
            const st = STATUS_META[raw] ? raw : "offen";
            return `<span class="lp-mdot lp-mdot--${tier.id} lp-mdot--${st}"></span>`;
          })
          .join("");
        const aria = tiers
          .map((tier) => {
            const raw = model.statusOf(goal, tier.id);
            const st = STATUS_META[raw] ? raw : "offen";
            return `${tier.label} ${statusDisplayLabel(goal, tier.id)}`;
          })
          .join(", ");
        const tagHtml = tag.text
          ? `<span class="lp-mission__tag lp-mission__tag--${tag.kind}">${escapeHtml(tag.text)}</span>`
          : "";
        const name = goal.text || "Mission";
        const isSel = index === model.sel;
        const rawMissionUrl = trainingForGoal(thema, goal)?.trainingUrl || "";
        const url = rawMissionUrl && window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawMissionUrl) : rawMissionUrl;
        const train = url
          ? `<a class="lp-mission__train" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="Mission ${index + 1} im Trainingscenter trainieren">Trainieren →</a>`
          : "";
        return `
          <div class="lp-mission${index === model.cur ? " is-now" : ""}${isSel ? " is-selected" : ""}${done && index !== model.cur ? " is-done" : ""}">
            <button type="button" class="lp-mission__pick" data-lp-select="${escapeHtml(goal.id)}" data-lp-src="rail" aria-pressed="${isSel ? "true" : "false"}" aria-label="Mission ${index + 1}: ${escapeHtml(name)}. ${escapeHtml(aria)}. Auswählen.">
              <span class="lp-mission__n">${index + 1}</span>
              <span class="lp-mission__body">
                <span class="lp-mission__name" title="${escapeHtml(name)}">${escapeHtml(name)}</span>
                <span class="lp-mission__meta"><span class="lp-mission__dots" aria-hidden="true">${dots}</span>${tagHtml}</span>
              </span>
            </button>
            ${train}
          </div>`;
      })
      .join("");
    return `
      <section class="lp-missions g-panel" aria-labelledby="lp-missions-title">
        <h2 id="lp-missions-title" class="lp-kicker g-kicker">Deine Missionen</h2>
        ${rows}
      </section>`;
  }

  function renderLogbook(model) {
    const tiers = markTiers();
    const rows = model.goals
      .map((goal, index) => {
        const done = model.api.missionIsDone(goal, index, model.goals.length, model.rules, model.statusOf);
        const phrase = levelcheckPhrase(model, goal.id) || "Ohne Levelcheck";
        const buttons = tiers
          .map((tier) => {
            const raw = model.statusOf(goal, tier.id);
            const st = STATUS_META[raw] ? raw : "offen";
            const busy = state.saving === `${goal.id}_${tier.id}`;
            return `<button type="button" class="lp-log__btn lp-log__btn--${tier.id} lp-log__btn--${st}" data-lp-cycle="${escapeHtml(goal.id)}" data-lp-tier="${escapeHtml(tier.id)}" data-lp-status="${st}" aria-label="${escapeHtml(tier.label)}: ${escapeHtml(statusDisplayLabel(goal, tier.id))}. Antippen zum Ändern." ${busy ? "disabled" : ""}><span class="lp-mdot lp-mdot--${tier.id} lp-mdot--${st}" aria-hidden="true"></span>${tierShort(tier.id)} · ${escapeHtml(st === "sicher" ? statusDisplayLabel(goal, tier.id) : STATUS_META[st].label)}</button>`;
          })
          .join("");
        return `
          <div class="lp-log__row${index === model.cur ? " is-now" : ""}${index === model.sel ? " is-selected" : ""}" data-lp-goal="${escapeHtml(goal.id)}">
            <button type="button" class="lp-log__pick" data-lp-select="${escapeHtml(goal.id)}" data-lp-src="log" aria-pressed="${index === model.sel ? "true" : "false"}" aria-label="Mission ${index + 1}: ${escapeHtml(goal.text || "Mission")}. Auswählen zum Üben.">
              <span class="lp-log__n${index === model.cur ? " is-now" : ""}${done && index !== model.cur ? " is-done" : ""}">${index + 1}</span>
              <span class="lp-log__copy">
                <span class="lp-log__name">${escapeHtml(goal.text || "Mission")}</span>
                <span class="lp-log__lc">${escapeHtml(phrase)}</span>
              </span>
            </button>
            <div class="lp-log__tiers">${buttons}</div>
          </div>`;
      })
      .join("");
    return `
      <section class="lp-log" aria-labelledby="lp-log-title">
        <div>
          <h2 id="lp-log-title" class="lp-kicker g-kicker">Logbuch · Stufen eintragen</h2>
          <p class="lp-log__lead">Tippe auf eine Mission, um sie oben zum Üben zu wählen. Tippe auf eine Stufe, um sie auf Offen, In Arbeit oder Sicher zu stellen. Die Route oben zieht sofort mit.</p>
        </div>
        ${rows}
      </section>`;
  }

  function wrapView(id, html) {
    const current = window.Spielfeld?.currentView?.() || "uebersicht";
    const hidden = current === id ? "" : " hidden";
    return `<section class="spielfeld-view" data-view="${escapeHtml(id)}"${hidden}>${html || ""}</section>`;
  }

  function renderSpielfeldHead(thema, progress, model) {
    const subject = state.selectedSubject || "";
    const kicker = subject ? `Mein Lernstand · ${subject}` : "Mein Lernstand";
    const title = thema?.name || "Mein Lernstand";
    const filters = thema && progress ? renderBar(thema, progress, { hideKa: !!model }) : "";
    return `
      <header class="spielfeld-head" data-kachel="lernstand">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="spielfeld-head__row">
          <div>
            <span class="g-kicker">${escapeHtml(kicker)}</span>
            <h1 class="spielfeld-head__title">${escapeHtml(title)}</h1>
          </div>
          <div class="spielfeld-head__where" data-spielfeld-where>Übersicht</div>
        </div>
        ${filters ? `<div class="spielfeld-head__filters">${filters}</div>` : ""}
      </header>`;
  }

  function logbuchSicherCount(thema) {
    const goals = thema?.goals || [];
    const tiers = markTiers();
    let sicher = 0;
    let total = 0;
    for (const goal of goals) {
      for (const tier of tiers) {
        total += 1;
        if (tierStatus(goal, tier.id) === "sicher") sicher += 1;
      }
    }
    return { sicher, total };
  }

  /**
   * Kacheln der Übersicht. Nur vorhandene Lernstand-Daten.
   * Texte, Zahlen und Links hier ändern.
   */
  function renderLernstandOverview(thema, progress, model) {
    if (!model) {
      return `<p class="lp-empty">Für dieses Thema gibt es noch keine Missionen.</p>`;
    }
    const goal = model.goals[model.cur] || model.goals[0];
    const tier = markTiers().find((entry) => entry.id === model.focus?.id) || null;
    const raw = tier && goal ? model.statusOf(goal, tier.id) : "sicher";
    const status = STATUS_META[raw] ? raw : "offen";
    const statusLabel = tier && goal ? statusDisplayLabel(goal, tier.id) : "Sicher";
    const meta = [
      tier ? tier.label : "",
      statusLabel,
      `Mission ${model.cur + 1} von ${model.goals.length}`
    ]
      .filter(Boolean)
      .join(" · ");
    const rawTrainUrl = goal ? trainingForGoal(thema, goal)?.trainingUrl || "" : "";
    const url = rawTrainUrl && window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawTrainUrl) : rawTrainUrl;
    const train = url
      ? `<a class="spielfeld-go" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Training starten</a>`
      : `<button type="button" class="spielfeld-go" data-spielfeld-go="jetzt-dran">Jetzt dran</button>`;
    const ka = kaDaysChip(thema);
    const kaText = ka ? `${ka.label} ${ka.value}` : "";
    const planText = model.plan?.showPin ? `Plan: Mission ${model.plan.planIndex + 1}` : "";
    const routeLead = [kaText, planText].filter(Boolean).join(" · ");
    const pensumTitle = progress.hasTarget ? `Pensum Note ${progress.targetGradeLabel}` : "Pensum";
    const log = logbuchSicherCount(thema);
    const routePct = model.goals.length ? Math.round(((model.cur + 1) / model.goals.length) * 100) : 0;
    const logPct = log.total ? Math.round((log.sicher / log.total) * 100) : 0;
    return `
      <div class="spielfeld-grid">
        <div class="g-panel spielfeld-tile hot">
          <p class="spielfeld-card-label">Jetzt dran</p>
          <h3>${escapeHtml(goal?.text || "Mission")}</h3>
          <p>${escapeHtml(meta)}</p>
          <div>${train}</div>
        </div>
        <div class="g-panel spielfeld-tile">
          <h3>Route</h3>
          <p>${model.cur + 1} / ${model.goals.length} Missionen</p>
          <span class="spielfeld-meter" aria-hidden="true"><span style="width:${routePct}%"></span></span>
          ${routeLead ? `<p>${escapeHtml(routeLead)}</p>` : `<p>Dein Weg durch die Missionen.</p>`}
          <button type="button" class="spielfeld-link" data-spielfeld-go="route">Route ansehen</button>
        </div>
        <div class="g-panel spielfeld-tile spielfeld-tile--profil">
          <h3>${escapeHtml(pensumTitle)}</h3>
          <p>${progress.hasTarget ? "Die Kreise zeigen, wie weit du bei deiner Zielnote bist." : "Lege zuerst eine Zielnote fest."}</p>
          ${renderPensumRings(thema, progress)}
          <button type="button" class="spielfeld-link" data-spielfeld-go="pensum">Pensum ansehen</button>
        </div>
        <div class="g-panel spielfeld-tile spielfeld-tile--wide">
          <h3>Logbuch</h3>
          <p>${log.sicher} von ${log.total} Stufen sicher</p>
          <span class="spielfeld-meter" aria-hidden="true"><span style="width:${logPct}%"></span></span>
          <p>Trag ein, was du schon kannst.</p>
          <button type="button" class="spielfeld-link" data-spielfeld-go="logbuch">Logbuch öffnen</button>
        </div>
      </div>`;
  }

  function renderBody() {
    const visuals = V();
    if (!state.data?.hasClass) {
      return `
        ${renderSpielfeldHead(null, null, null)}
        ${
          visuals?.emptyState({
            title: "Dir ist noch keine Klasse zugeordnet.",
            text: "Bitte wende dich an deine Lehrkraft.",
            heroSrc: ""
          }) || ""
        }`;
    }
    if (!subjectsWithData().length) {
      return `
        ${renderSpielfeldHead(null, null, null)}
        ${
          visuals?.emptyState({
            title: "Noch keine Klassenarbeit geplant.",
            text: "Hier erscheinen nur Themen mit Klassenarbeit, Test oder ähnlichem Termin. Deine Lehrkraft legt die Termine im Checkpoint-Plan an."
          }) || ""
        }`;
    }
    ensureSelection();
    const thema = selectedThema();
    if (!thema) {
      return `
        ${renderSpielfeldHead(null, null, null)}
        ${
          visuals?.emptyState({
            title: "Noch kein Thema.",
            text: "Für dieses Fach ist gerade kein Thema mit Termin ausgewählt."
          }) || ""
        }`;
    }
    const progress = computeTopicProgress(thema);
    const model = buildRouteModel(thema, progress);
    const training = trainingForThema(thema);
    const missing = (training?.abweichungen || []).map((item) => item.name).filter(Boolean);
    const missingLine = missing.length
      ? `<p class="lp-train-miss">Ohne Trainingsknopf: ${escapeHtml(missing.join(", "))}</p>`
      : "";
    const emptyMissions = `<p class="lp-empty">Für dieses Thema gibt es noch keine Missionen.</p>`;
    return `
      ${renderSpielfeldHead(thema, progress, model)}
      <div class="lp-top">
        ${missingLine}
        ${renderLive()}
      </div>
      ${wrapView("uebersicht", renderLernstandOverview(thema, progress, model))}
      ${wrapView("route", model ? renderRouteMap(thema, progress, model) : emptyMissions)}
      ${wrapView("jetzt-dran", model ? renderJetzt(thema, model) : emptyMissions)}
      ${wrapView("pensum", renderPensum(thema, progress))}
      ${wrapView("missionen", model ? renderMissionRail(thema, model) : emptyMissions)}
      ${wrapView("logbuch", model ? renderLogbook(model) : emptyMissions)}
      ${wrapView("levelchecks", `${renderLevelchecks(thema)}${renderRedeem(thema)}`)}
      ${renderOverlay()}`;
  }

  function selectMission(goalId, src) {
    if (!goalId) return;
    const thema = selectedThema();
    const model = thema ? buildRouteModel(thema, computeTopicProgress(thema)) : null;
    const curId = model ? String(model.goals[model.cur]?.id) : "";
    state.selectedGoalId = String(goalId) === curId ? null : String(goalId);
    state.focusSelect = { goalId: String(goalId), src: src || "" };
    state.focusGoalId = null;
    closeOverlay();
    window.Spielfeld?.showView("jetzt-dran", { push: true, animate: false, scroll: false });
    render();
  }

  function restoreSelection(root, roadScroll) {
    const road = root.querySelector(".lp-route__road");
    if (road && roadScroll) {
      road.scrollLeft = roadScroll.left;
      road.scrollTop = roadScroll.top;
    }
    const pending = state.focusSelect;
    if (!pending) return;
    state.focusSelect = null;
    const id = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(pending.goalId) : pending.goalId.replace(/"/g, "");
    const src = pending.src === "now" ? "rail" : pending.src;
    const target =
      root.querySelector(`[data-lp-select="${id}"][data-lp-src="${src}"]`) ||
      root.querySelector(`[data-lp-select="${id}"]`);
    try {
      target?.focus({ preventScroll: true });
    } catch (err) {
      target?.focus();
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (window.Spielfeld?.currentView?.() === "jetzt-dran") {
      root.querySelector(".lp-now")?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    }
  }

  function render() {
    ensureRouteResize();
    const root = document.getElementById("levelplan-screen-root");
    if (!root) return;
    const oldRoad = root.querySelector(".lp-route__road");
    const roadScroll = oldRoad ? { left: oldRoad.scrollLeft, top: oldRoad.scrollTop } : null;
    const visuals = V();
    if (state.loading && !state.data) {
      root.innerHTML = `<div class="logbuch-loading">Lade Levelplan…</div>`;
      return;
    }
    if (!state.data) {
      root.innerHTML = `<div class="logbuch-msg logbuch-msg-error">Levelplan konnte nicht geladen werden.</div>`;
      return;
    }
    if (state.data?.hasClass && subjectsWithData().length) ensureSelection();
    const thema = selectedThema();
    const progress = thema ? computeTopicProgress(thema) : null;
    const model = thema && progress ? buildRouteModel(thema, progress) : null;
    const views = model ? LERNSTAND_VIEWS : [];
    window.Spielfeld?.mount({
      section: "levelplan",
      views,
      defaultView: "uebersicht"
    });
    root.innerHTML = visuals?.pageShell(`<div class="lp-wrap spielfeld-page">${skipConfirmHtml()}${renderBody()}</div>`) || "";
    bindHandlers(root);
    window.Spielfeld?.afterRender();
    restoreSelection(root, roadScroll);
    scrollFocusGoalIntoView();
    scrollOpenPanel();
    placeSheet(root);
    focusOverlay(root);
    if (render.posted) return;
    render.posted = true;
    requestAnimationFrame(() => {
      render.posted = false;
      const next = routeStackWidth() < ROUTE_STACK_WIDTH;
      if (next === ensureRouteResize.narrow) return;
      ensureRouteResize.narrow = next;
      if (document.getElementById("levelplan-screen-root") && state.data) render();
    });
  }

  function scrollOpenPanel() {
    if (!state.sheet || state.helpOpen) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    requestAnimationFrame(() => {
      document.querySelector("#levelplan-screen-root .lp-status-pick")?.scrollIntoView({
        block: "nearest",
        behavior: reduce ? "auto" : "smooth"
      });
    });
  }

  function scrollFocusGoalIntoView() {
    if (!state.focusGoalId) return;
    const id = String(state.focusGoalId);
    const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/"/g, "");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-lp-goal="${escaped}"]`);
      el?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    });
  }

  function placeSheet(root) {
    const sheet = root.querySelector(".lp-sheet:not(.lp-sheet--help)");
    if (!sheet || !state.sheet) return;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    if (!wide) {
      sheet.classList.remove("is-popover");
      sheet.style.left = "";
      sheet.style.top = "";
      sheet.style.width = "";
      return;
    }
    const anchor =
      state.sheet.via === "more"
        ? root.querySelector(".lp-more.is-open")
        : root.querySelector(".lp-pill.is-open");
    sheet.classList.add("is-popover");
    const width = Math.min(320, window.innerWidth - 32);
    const rect = anchor ? anchor.getBoundingClientRect() : null;
    let left = rect ? rect.left : 16;
    left = Math.max(16, Math.min(left, window.innerWidth - width - 16));
    const height = sheet.offsetHeight || 280;
    let top = rect ? rect.bottom + 8 : 80;
    if (top + height > window.innerHeight - 16) {
      top = Math.max(16, (rect ? rect.top : 80) - height - 8);
    }
    sheet.style.left = `${left}px`;
    sheet.style.top = `${top}px`;
    sheet.style.width = `${width}px`;
  }

  function focusOverlay(root) {
    if (state.editingLcId) {
      const input = root.querySelector(".lp-lc__input");
      input?.focus();
      input?.select();
      return;
    }
    if (state.sheet && !state.helpOpen) {
      const option = root.querySelector(".lp-status-pick .lp-sheet__opt.is-active") || root.querySelector(".lp-status-pick .lp-sheet__opt");
      try {
        option?.focus({ preventScroll: true });
      } catch (err) {
        option?.focus();
      }
      return;
    }
    if (!state.helpOpen) return;
    root.querySelector(".lp-sheet")?.focus();
  }

  function closeOverlay() {
    state.sheet = null;
    state.helpOpen = false;
    state.popover = null;
  }

  function bindEscape() {
    if (sheetKeyHandler) {
      document.removeEventListener("keydown", sheetKeyHandler);
      sheetKeyHandler = null;
    }
    if (!state.sheet && !state.helpOpen) return;
    sheetKeyHandler = (event) => {
      if (event.key !== "Escape") return;
      closeOverlay();
      document.removeEventListener("keydown", sheetKeyHandler);
      sheetKeyHandler = null;
      render();
    };
    document.addEventListener("keydown", sheetKeyHandler);
  }

  function bindHandlers(root) {
    root.querySelector("[data-lp-skip-yes]")?.addEventListener("click", () => {
      const pending = state.confirmSkip;
      state.confirmSkip = null;
      if (pending) setStatus(pending.goalId, pending.tier, pending.status);
      else render();
    });
    root.querySelector("[data-lp-skip-no]")?.addEventListener("click", () => {
      state.confirmSkip = null;
      render();
    });

    root.querySelectorAll("[data-lp-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSubject = btn.dataset.lpSubject;
        state.selectedThemaId = null;
        state.selectedGoalId = null;
        state.expandedGoalId = null;
        state.focusGoalId = null;
        closeOverlay();
        state.editingLcId = null;
        state.message = "";
        state.error = "";
        ensureSelection();
        render();
      });
    });

    root.querySelectorAll("[data-lp-thema]").forEach((el) => {
      const apply = () => {
        const id = el.tagName === "SELECT" ? el.value : el.dataset.lpThema;
        state.selectedThemaId = id;
        state.selectedGoalId = null;
        state.expandedGoalId = null;
        state.focusGoalId = null;
        closeOverlay();
        state.editingLcId = null;
        state.message = "";
        state.error = "";
        render();
      };
      if (el.tagName === "SELECT") el.addEventListener("change", apply);
      else el.addEventListener("click", apply);
    });

    root.querySelectorAll("[data-lp-status-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.statusFilter = btn.dataset.lpStatusFilter;
        state.sheet = null;
        state.editingLcId = null;
        render();
      });
    });

    root.querySelectorAll("[data-lp-ziel]").forEach((btn) => {
      btn.addEventListener("click", () => openZiele());
    });

    const redeemForm = root.querySelector("[data-lp-redeem]");
    if (redeemForm) {
      const redeemInput = redeemForm.querySelector("input[name=code]");
      redeemInput?.addEventListener("input", () => {
        state.redeemCode = redeemInput.value;
      });
      redeemForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = new FormData(redeemForm).get("code");
        state.redeemCode = String(text || "");
        redeemTraining(state.redeemCode);
      });
    }

    root.querySelectorAll("[data-spielfeld-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.Spielfeld?.showView(btn.getAttribute("data-spielfeld-go"), { push: true });
      });
    });

    root.querySelectorAll("[data-lp-help]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.helpOpen = !state.helpOpen;
        state.sheet = null;
        render();
      });
    });

    root.querySelectorAll("[data-lp-once-dismiss]").forEach((btn) => {
      btn.addEventListener("click", () => {
        dismissHint();
        render();
      });
    });

    root.querySelectorAll("[data-lp-cycle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goalId = btn.dataset.lpCycle;
        const tier = btn.dataset.lpTier;
        const current = btn.dataset.lpStatus || "offen";
        requestSetStatus(goalId, tier, NEXT_STATUS[current] || "offen");
      });
    });

    root.querySelectorAll("[data-lp-select]").forEach((el) => {
      el.addEventListener("click", () => selectMission(el.dataset.lpSelect, el.dataset.lpSrc));
      if (el.tagName === "BUTTON") return;
      el.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        selectMission(el.dataset.lpSelect, el.dataset.lpSrc);
      });
    });

    root.querySelectorAll("[data-lp-mark-safe]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!btn.dataset.lpMarkSafe || !btn.dataset.lpTier) return;
        requestSetStatus(btn.dataset.lpMarkSafe, btn.dataset.lpTier, "sicher");
      });
    });

    root.querySelectorAll("[data-lp-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goalId = btn.dataset.lpPill;
        const tier = btn.dataset.lpTier;
        if (state.sheet && String(state.sheet.goalId) === String(goalId) && state.sheet.tier === tier && state.sheet.via !== "stage") {
          state.sheet = null;
        } else {
          state.sheet = { goalId, tier, via: "pill" };
        }
        state.helpOpen = false;
        render();
      });
    });

    root.querySelectorAll("[data-lp-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goalId = btn.dataset.lpStageGoal;
        const tier = btn.dataset.lpStage;
        if (!goalId || !tier) return;
        if (state.sheet && state.sheet.via === "stage" && String(state.sheet.goalId) === String(goalId) && state.sheet.tier === tier) {
          state.sheet = null;
        } else {
          state.sheet = { goalId, tier, via: "stage" };
        }
        state.helpOpen = false;
        render();
      });
    });

    root.querySelectorAll("[data-lp-more]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goalId = btn.dataset.lpMore;
        const tier = markTiers()[0]?.id || "rookie";
        if (state.sheet && state.sheet.goalId === goalId && state.sheet.via === "more") state.sheet = null;
        else state.sheet = { goalId, tier, via: "more" };
        state.helpOpen = false;
        render();
      });
    });

    root.querySelectorAll("[data-lp-sheet-tier]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.sheet) return;
        state.sheet = { ...state.sheet, tier: btn.dataset.lpSheetTier, via: "pill" };
        render();
      });
    });

    root.querySelectorAll("[data-lp-sheet-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeOverlay();
        render();
      });
    });

    root.querySelectorAll("[data-lp-coach]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        closeOverlay();
        window.LogbuchCoach?.open({
          source: "levelplan",
          autostart: true,
          competenceId: btn.dataset.lpCoach || "",
          level: btn.dataset.lpLevel || "",
          kompetenzLabel: btn.dataset.lpLabel || "",
          themaLabel: btn.dataset.lpThema || ""
        });
        render();
      });
    });

    root.querySelectorAll("[data-lp-pick]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const goalId = btn.dataset.lpPickGoal;
        const tier = btn.dataset.lpPickTier;
        const status = btn.dataset.lpPick;
        closeOverlay();
        requestSetStatus(goalId, tier, status);
      });
    });

    root.querySelectorAll("[data-lp-pct-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.editingLcId = btn.dataset.lcId || null;
        closeOverlay();
        render();
      });
    });

    root.querySelectorAll("[data-lp-lc-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.editingLcId = btn.dataset.lcId || null;
        closeOverlay();
        render();
        const id = String(btn.dataset.lcId || "");
        const safe = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/"/g, "");
        document
          .querySelector(`#levelplan-screen-root [data-lp-lc-form][data-lc-id="${safe}"] .lp-lc__score`)
          ?.focus?.();
      });
    });

    root.querySelectorAll("[data-lp-lc-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const checkpointId = form.dataset.lcId;
        const input = form.querySelector(".lp-lc__score");
        const raw = String(input?.value ?? "").trim();
        if (!checkpointId) return;
        const n = Number(raw);
        const max = Number(input?.max) || 10;
        if (!Number.isInteger(n) || n < 0 || n > max) {
          state.error = `Bitte eine ganze Zahl von 0 bis ${max}.`;
          state.message = "";
          flashLive(state.error, true);
          return;
        }
        saveLevelcheckRichtig(checkpointId, n);
      });
    });

    root.querySelectorAll(".lp-lc__input").forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          ignorePercentBlur = true;
          state.editingLcId = null;
          render();
        } else if (event.key === "Enter") {
          event.preventDefault();
          input.blur();
        }
      });
      input.addEventListener("blur", () => {
        if (ignorePercentBlur) {
          ignorePercentBlur = false;
          return;
        }
        commitPercentEdit(input.value.trim(), input.dataset.topicId);
      });
    });

    bindEscape();
    bindLevelcheckSliders(root);
  }

  function paintTopicPercent(root, topicId, pct, hasValue, source) {
    const passed = hasValue && pct >= passPercent();
    root.querySelectorAll("[data-lp-lc-result]").forEach((card) => {
      if (card.dataset.topicId !== String(topicId)) return;
      card.classList.toggle("is-pass", !!passed);
      card.classList.toggle("is-empty", !hasValue);
      const range = card.querySelector(".lp-lc__range");
      if (range && range !== source) range.value = String(hasValue ? pct : 0);
      if (range) {
        range.setAttribute("aria-valuenow", String(hasValue ? pct : 0));
        range.setAttribute("aria-valuetext", hasValue ? `${pct} Prozent richtig` : "Ergebnis eintragen");
      }
      const button = card.querySelector("[data-lp-pct-edit]");
      if (button) {
        button.classList.toggle("is-empty", !hasValue);
        button.innerHTML = hasValue
          ? `${pct} % <span class="lp-lc__unit">richtig</span>`
          : "Ergebnis eintragen";
      }
    });
    const chip = root.querySelector("[data-lp-route-pct]");
    if (chip && chip.dataset.topicId === String(topicId)) {
      chip.textContent = hasValue ? `${pct} %` : "–";
    }
  }

  function syncTopicPercent(topicId) {
    const root = document.getElementById("levelplan-screen-root");
    if (!root) return;
    let value = null;
    for (const lc of state.data?.scheduledLevelchecks || []) {
      if (String(lc.levelCheckId) === String(topicId)) {
        value = lc.levelcheckPercent;
        break;
      }
    }
    if (value == null) {
      const thema = selectedThema();
      if (thema && String(thema.id) === String(topicId)) value = thema.target?.levelcheckPercent ?? null;
    }
    const has = value != null && value !== "" && Number.isInteger(Number(value));
    paintTopicPercent(root, topicId, has ? Number(value) : 0, has, null);
  }

  function commitPercentEdit(raw, topicId) {
    if (percentCommitLock) return;
    percentCommitLock = true;
    state.editingLcId = null;
    try {
      if (raw === "") {
        render();
        return;
      }
      const pct = Number(raw);
      if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
        state.error = "Bitte eine ganze Zahl von 0 bis 100.";
        state.message = "";
        render();
        return;
      }
      state.error = "";
      saveLevelcheckPercent(topicId, pct);
      render();
    } finally {
      percentCommitLock = false;
    }
  }

  function bindLevelcheckSliders(root) {
    root.querySelectorAll("[data-lp-lc-result]").forEach((card) => {
      const topicId = card.dataset.topicId;
      const range = card.querySelector(".lp-lc__range");
      if (!topicId || !range || range.dataset.bound === "1") return;
      range.dataset.bound = "1";
      const commit = () => {
        const pct = Number(range.value);
        if (!Number.isInteger(pct) || pct < 0 || pct > 100) return;
        saveLevelcheckPercent(topicId, pct);
      };
      range.addEventListener("input", () => {
        const pct = Number(range.value);
        paintTopicPercent(root, topicId, pct, true, range);
        clearTimeout(lcResultSaveTimers[topicId]);
        lcResultSaveTimers[topicId] = setTimeout(commit, 400);
      });
      range.addEventListener("change", () => {
        clearTimeout(lcResultSaveTimers[topicId]);
        commit();
      });
    });
  }

  function applyLevelcheckPercentLocally(topicId, percent, passed) {
    const id = String(topicId);
    for (const lc of state.data?.scheduledLevelchecks || []) {
      if (String(lc.levelCheckId) === id) {
        lc.levelcheckPercent = percent;
        if (passed != null) lc.levelcheckPassed = !!passed;
      }
    }
    const thema = selectedThema();
    if (thema?.target && String(thema.id) === id) {
      thema.target.levelcheckPercent = percent;
      if (passed != null) thema.target.levelcheckPassed = !!passed;
    }
  }

  function flashLive(text, isError) {
    const el = document.querySelector("#levelplan-screen-root .lp-live");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!isError && !!text);
    el.classList.toggle("is-ok", !isError && !!text);
  }

  function applyDigitalResultLocally(checkpointId, payload) {
    const id = String(checkpointId);
    for (const lc of state.data?.scheduledLevelchecks || []) {
      if (String(lc.id) !== id) continue;
      if (payload.richtig != null) lc.richtig = Number(payload.richtig);
      if (payload.status) lc.status = payload.status;
      if (payload.aufgaben != null) lc.aufgaben = Number(payload.aufgaben);
      if (payload.schwelle != null) lc.schwelle = Number(payload.schwelle);
      const aufgaben = lcAufgaben(lc);
      if (lc.richtig != null && aufgaben > 0) {
        lc.levelcheckPercent = Math.round((Number(lc.richtig) / aufgaben) * 100);
      }
      lc.levelcheckPassed = lc.status === "bestaetigt";
      if (lc.levelCheckId) {
        applyLevelcheckPercentLocally(
          lc.levelCheckId,
          lc.levelcheckPercent,
          lc.levelcheckPassed
        );
      }
    }
  }

  async function saveLevelcheckRichtig(checkpointId, richtig) {
    state.saving = `lc_${checkpointId}`;
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch("/api/student/levelcheck-result", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkpointId, richtig })
      });
      const data = await res.json();
      state.saving = null;
      if (!data.success) {
        const message = data.message || "Speichern fehlgeschlagen.";
        state.error = message;
        state.message = "";
        flashLive(message, true);
        render();
        return;
      }
      applyDigitalResultLocally(checkpointId, data);
      state.editingLcId = null;
      state.error = "";
      state.message = "Eingetragen.";
      flashLive("Eingetragen – wartet auf Freigabe.", false);
      render();
    } catch (err) {
      console.error(err);
      state.saving = null;
      state.error = "Netzwerkfehler beim Speichern.";
      state.message = "";
      flashLive(state.error, true);
      render();
    }
  }

  async function saveLevelcheckPercent(topicId, percent) {
    applyLevelcheckPercentLocally(topicId, percent);
    try {
      const res = await fetch("/api/student/zielsetzung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ levelCheckId: topicId, levelcheckPercent: percent })
      });
      const data = await res.json();
      if (!data.success) {
        const message = data.message || "Speichern fehlgeschlagen.";
        state.error = message;
        state.message = "";
        flashLive(message, true);
        return;
      }
      const stored =
        data.levelcheckPercent != null ? Number(data.levelcheckPercent) : percent;
      applyLevelcheckPercentLocally(topicId, stored, data.levelcheckPassed);
      state.error = "";
      state.message = "Gespeichert.";
      flashLive("Gespeichert.", false);
      syncTopicPercent(topicId);
    } catch (err) {
      console.error(err);
      state.error = "Netzwerkfehler beim Speichern.";
      state.message = "";
      flashLive(state.error, true);
    }
  }

  function skipConfirmHtml() {
    const pending = state.confirmSkip;
    if (!pending) return "";
    const lower = pending.lowerLabel || "die niedrigere Stufe";
    const higher = pending.tierLabel || "diese Stufe";
    return `
      <div class="lp-confirm" role="alertdialog" aria-labelledby="lp-confirm-title">
        <p id="lp-confirm-title">${escapeHtml(lower)} ist noch offen. Willst du ${escapeHtml(higher)} trotzdem als sicher eintragen?</p>
        <div class="lp-confirm__actions">
          <button type="button" class="lp-now__safe" data-lp-skip-yes>Ja, trotzdem eintragen</button>
          <button type="button" class="lp-sheet__close" data-lp-skip-no>Nein, erst ${escapeHtml(lower)}</button>
        </div>
      </div>`;
  }

  function requestSetStatus(goalId, tier, status) {
    if (status === "sicher") {
      const goal = findGoal(goalId);
      const lower = goal ? lowerOpenTier(goal, tier) : null;
      if (lower) {
        const tierMeta = markTiers().find((entry) => entry.id === tier);
        state.confirmSkip = {
          goalId,
          tier,
          status,
          lowerLabel: lower.label,
          tierLabel: tierMeta?.label || tier
        };
        render();
        return;
      }
    }
    setStatus(goalId, tier, status);
  }

  async function setStatus(goalId, tier, status) {
    state.confirmSkip = null;
    state.saving = `${goalId}_${tier}`;
    state.error = "";
    state.message = "";
    applyStatusLocally(goalId, tier, status);
    render();

    try {
      const res = await fetch("/api/student/levelcheck-mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId, tier, status })
      });
      const data = await res.json();
      state.saving = null;
      if (!data.success) {
        state.error = data.message || "Speichern fehlgeschlagen.";
        await loadData(initGeneration);
        return;
      }
      state.message = data.statusLabel ? `Status: ${data.statusLabel}` : "Status gespeichert.";
      render();
    } catch (err) {
      console.error(err);
      state.saving = null;
      state.error = "Netzwerkfehler.";
      await loadData(initGeneration);
    }
  }

  async function redeemTraining(text) {
    const trimmed = String(text || "").trim();
    state.redeemCode = trimmed;
    if (!trimmed) {
      state.error = "Bitte den Nachweis-Code eintragen.";
      state.message = "";
      render();
      return;
    }
    state.message = "";
    state.error = "";
    try {
      const res = await fetch("/api/student/training/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        state.error = data.hinweis || "Der Code ist nicht gültig.";
        state.message = "";
        render();
        return;
      }
      state.redeemCode = "";
      state.message = "Trainingsstand gespeichert.";
      state.error = "";
      try {
        const [plan, training] = await Promise.all([
          fetchJson("/api/student/levelplan"),
          fetchJson("/api/student/training")
        ]);
        if (plan && typeof plan.hasClass === "boolean" && Array.isArray(plan.grouped)) {
          state.data = plan;
        }
        state.training = training;
      } catch (err) {
        /* Der gespeicherte Stand kommt beim nächsten Öffnen. */
      }
      render();
    } catch (err) {
      state.error = "Der Code ist nicht gültig.";
      state.message = "";
      render();
    }
  }

  async function loadData(generation = initGeneration) {
    const requestId = ++loadRequestId;
    try {
      const coachPromise = window.LogbuchCoach?.refreshStatus?.() || Promise.resolve(false);
      const trainingPromise = fetchJson("/api/student/training").catch(() => null);
      const data = await fetchJson("/api/student/levelplan");
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      if (!data || typeof data.hasClass !== "boolean" || !Array.isArray(data.grouped)) {
        throw new Error("Ungültige Levelplan-Antwort");
      }
      state.coachEnabled = (await coachPromise) === true;
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      state.data = data;
      state.loading = false;
      ensureSelection();
      if (!state.training) render();
      const training = await trainingPromise;
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      state.training = training || null;
      ensureSelection();
      render();
    } catch (err) {
      console.error(err);
      if (requestId !== loadRequestId || generation !== initGeneration) return;
      state.loading = false;
      state.data = null;
      render();
    }
  }

  async function initInternal() {
    const generation = ++initGeneration;
    state.loading = true;
    state.saving = null;
    state.message = "";
    state.error = "";
    state.popover = null;
    state.sheet = null;
    state.helpOpen = false;
    state.editingLcId = null;
    const root = document.getElementById("levelplan-screen-root");
    if (root) root.innerHTML = `<div class="logbuch-loading">Lade Levelplan…</div>`;
    await loadData(generation);
  }

  function init(query) {
    applyArrivalQuery(query);
    if (initPromise) return initPromise;
    initPromise = initInternal().finally(() => {
      initPromise = null;
    });
    return initPromise;
  }

  window.LogbuchLevelplan = { init, LERNSTAND_VIEWS };
})();
