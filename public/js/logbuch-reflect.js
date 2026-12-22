/**
 * SRL-Logbuch – TAGESABSCHLUSS / Reflexion (App-Flow mit Kacheln).
 */
(function () {
  const C = () => window.LOGBUCH;
  const UI = () => window.LogbuchUI;
  const V = () => window.LogbuchVisuals;

  const LEGACY_GOAL_MAP = { ja: "ja_sicher", teilweise: "teilweise_uebung", nein: "nein_nicht" };
  const LEGACY_WORK_MAP = {
    konzentriert: "ja_geplant",
    mit_hilfe: "teilweise_abgewichen",
    unruhig: "teilweise_abgewichen",
    abgelenkt: "nein_anders"
  };
  const LEGACY_NEXT_MAP = {
    weiterüben: "weiter_gleiches_ziel",
    hilfe_holen: "hilfestellung",
    levelcheck_machen: "nachweis_vorbereiten",
    test_vorbereiten: "nachweis_vorbereiten",
    neues_thema: "naechstes_level"
  };

  const DISTURB_LEVELS = ["selten", "manchmal", "oft"];

  const state = {
    entryId: null,
    entry: null,
    existingReflection: null,
    usedStrategyName: null,
    goalReachedAnswer: null,
    helpedItems: [],
    disturbItems: {},
    workPathAnswer: null,
    workPathNote: "",
    strategyHelpedAnswer: null,
    nextStepAnswer: null,
    confidenceAfter: null,
    learnedToday: "",
    submitting: false,
    errorMsg: "",
    activeStep: 1,
    missionSeen: false,
    disturbDone: false,
    groupContext: null,
    handoffNotice: null,
    /** Shared-Tablet: Person gewählt / Handoff bestätigt → Wizard starten */
    personConfirmed: false,
    pickerFocusEntryId: null,
    practice: false,
    nextStepsBySubject: {},
    hasGoalsBySubject: {},
    topicGoals: [],
    trainingStand: null,
    examPrep: null,
    prepChoice: "",
    nextMathDay: null,
    newGoalId: null,
    newGoalText: "",
    savedFeedback: null,
    lernstandMark: null,
    lernstandAsk: false,
    lernstandBusy: false
  };

  const ASK_TOTAL = 6;
  const SAVE_STEP = 7;
  const STRATEGY_HELPED_ASK = [
    { id: "ja_geholfen", label: "ja" },
    { id: "ein_bisschen", label: "teilweise" },
    { id: "nein_andere", label: "nein" }
  ];

  function goHomeFromReflect() {
    teardownAskModal();
    if (state.practice || state.entry?.isPractice || state.entry?.entry_kind === "practice") {
      window.StudentRouter?.navigateToSection("ueben");
      return;
    }
    const q = new URLSearchParams();
    const date = isoDatePart(state.entry?.date);
    if (date) q.set("date", date);
    window.StudentRouter?.navigateToSection("today", { query: q });
  }

  function groupMembers() {
    return (state.groupContext?.members || []).filter((m) => m && m.entryId);
  }

  function isSharedReflect() {
    const gc = state.groupContext;
    return !!(
      gc?.enabled &&
      String(gc.deviceMode || "shared") !== "personal" &&
      groupMembers().length >= 2
    );
  }

  function pendingReflectMembers() {
    return groupMembers().filter((m) => !m.hasReflection);
  }

  function nextPendingReflect(currentUserId) {
    const members = groupMembers();
    const cur = Number(currentUserId);
    const idx = members.findIndex((m) => Number(m.userId) === cur);
    const ordered =
      idx >= 0
        ? members.slice(idx + 1).concat(members.slice(0, idx))
        : members.filter((m) => Number(m.userId) !== cur);
    return ordered.find((m) => m.entryId && !m.hasReflection) || null;
  }

  function reflectHandoffStyles() {
    return `<style>
      .plan-handoff-strip{margin:0 0 14px;padding:12px;border-radius:14px;border:1px solid rgba(242, 196, 0,.45);background:rgba(8,10,18,.55)}
      .plan-handoff-strip__label{margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#ffffff}
      .plan-handoff-strip__row{display:flex;flex-wrap:wrap;gap:8px}
      .plan-handoff-strip__btn{min-height:44px;padding:8px 14px;border-radius:12px;border:2px solid rgba(148,163,184,.4);background:rgba(15,23,42,.45);color:#cbd5e1;font-weight:800;font-size:14px;cursor:pointer}
      .plan-handoff-strip__btn.is-active{border-color:#f2c400;background:linear-gradient(145deg,rgba(14,116,144,.95),rgba(8,10,18,.98));color:#fff;box-shadow:0 0 0 2px rgba(242, 196, 0,.3)}
      .plan-handoff-strip__btn.is-done:not(.is-active){border-color:rgba(52,211,153,.55);color:#a7f3d0}
      .plan-handoff-strip__hint{margin:8px 0 0;font-size:12px;line-height:1.45;color:#94a3b8}
      .pq-handoff{text-align:center}
      .pq-handoff__name{margin:6px 0 14px;font-family:Orbitron,system-ui,sans-serif;font-size:clamp(22px,4vw,30px);font-weight:700;line-height:1.15;letter-spacing:.04em;color:#f2c400}
      .pq-handoff .today-app-btn{width:100%;min-height:58px;font-size:14px}
      .pq-dots{display:flex;justify-content:center;gap:8px;margin:10px 0 16px}
      .pq-dots span{width:12px;height:12px;border-radius:50%;background:rgba(148,163,184,.35)}
      .pq-dots span.is-done{background:#34d399}
      .pq-dots span.is-next{background:#f2c400;box-shadow:0 0 0 3px rgba(242, 196, 0,.35)}
      .reflect-pick__row{display:flex;flex-direction:column;gap:10px;margin:12px 0 18px}
      .reflect-pick__btn{min-height:56px;padding:12px 16px;border-radius:14px;border:2px solid rgba(148,163,184,.4);background:rgba(15,23,42,.55);color:#e2e8f0;font-weight:800;font-size:14px;cursor:pointer;text-align:left}
      .reflect-pick__btn.is-focus{border-color:#f2c400;background:linear-gradient(145deg,rgba(14,116,144,.95),rgba(8,10,18,.98));color:#fff}
      .reflect-pick__btn.is-done{border-color:rgba(52,211,153,.5);color:#a7f3d0;opacity:.85}
    </style>`;
  }

  function renderReflectHandoffStrip(ui) {
    const members = groupMembers();
    if (!isSharedReflect() || members.length < 2) return "";
    const activeId = Number(state.entry?.user_id);
    return `
      <div class="plan-handoff-strip" role="group" aria-label="Person am Tablet">
        <p class="plan-handoff-strip__label">Tagesabschluss für</p>
        <div class="plan-handoff-strip__row">
          ${members
            .map((m) => {
              const active = Number(m.userId) === activeId;
              const done = !!m.hasReflection;
              return `<button type="button" class="plan-handoff-strip__btn${active ? " is-active" : ""}${
                done ? " is-done" : ""
              }" data-reflect-handoff="${ui.escapeHtml(String(m.entryId))}" aria-pressed="${
                active ? "true" : "false"
              }">${ui.escapeHtml(m.displayName || "Person")}${done ? " ✓" : ""}</button>`;
            })
            .join("")}
        </div>
        <p class="plan-handoff-strip__hint">Andere Person tippen = Tablet weitergeben</p>
      </div>
      ${reflectHandoffStyles()}`;
  }

  function renderReflectPersonPicker(ui) {
    const members = groupMembers();
    const pending = pendingReflectMembers();
    const focusId = Number(
      state.pickerFocusEntryId ||
        pending[0]?.entryId ||
        state.entryId ||
        members[0]?.entryId
    );
    const focus = members.find((m) => Number(m.entryId) === focusId) || pending[0] || members[0];
    const done = members.filter((m) => m.hasReflection).length;
    return `
      ${reflectHandoffStyles()}
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Person wählen">
        <div class="plan-next-modal plan-next-modal--ask">
          <p class="plan-next-modal__kicker">Tagesabschluss · ${done}/${members.length} fertig</p>
          <h3 class="plan-next-modal__title">Wer macht den Abschluss?</h3>
          <p class="plan-next-modal__text">Person tippen, dann Tagesabschluss setzen – danach kommt die nächste Person.</p>
          <div class="reflect-pick__row" role="group" aria-label="Gruppenmitglieder">
            ${members
              .map((m) => {
                const isFocus = Number(m.entryId) === Number(focus?.entryId);
                const doneM = !!m.hasReflection;
                return `<button type="button" class="reflect-pick__btn${isFocus ? " is-focus" : ""}${
                  doneM ? " is-done" : ""
                }" data-reflect-pick="${ui.escapeHtml(String(m.entryId))}" ${
                  doneM ? "disabled" : ""
                }>${ui.escapeHtml(m.displayName || "Person")}${doneM ? " ✓ fertig" : ""}</button>`;
              })
              .join("")}
          </div>
          <button type="button" class="btn-primary logbuch-submit today-app-btn" id="reflectPickGo" ${
            focus && !focus.hasReflection ? "" : "disabled"
          }>${
            focus && !focus.hasReflection
              ? `${ui.escapeHtml(focus.displayName || "Person")} startet →`
              : "Alle fertig"
          }</button>
          <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="reflectPickBack" style="margin-top:10px;width:100%">Zurück zu Mein Tag</button>
        </div>
      </div>`;
  }

  function renderReflectHandoffPopup(ui) {
    const n = state.handoffNotice;
    if (!n) return "";
    const members = groupMembers();
    const done = members.filter((m) => m.hasReflection).length;
    return `
      ${reflectHandoffStyles()}
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Tablet weitergeben">
        <div class="plan-next-modal plan-next-modal--ask pq-handoff">
          <p class="plan-next-modal__kicker">✓ ${ui.escapeHtml(n.savedName || "Gespeichert")} gespeichert</p>
          <div class="pq-dots" aria-label="${done} von ${members.length} fertig">
            ${members
              .map((m) => {
                const isNext = Number(m.userId) === Number(n.nextUserId);
                return `<span class="${m.hasReflection ? "is-done" : isNext ? "is-next" : ""}"></span>`;
              })
              .join("")}
          </div>
          <h3 class="plan-next-modal__title">Gib das Tablet jetzt an</h3>
          <p class="pq-handoff__name">${ui.escapeHtml(n.nextName || "nächste Person")}</p>
          <button type="button" class="btn-primary logbuch-submit today-app-btn" id="reflectHandoffGo">${ui.escapeHtml(
            n.nextName || "Weiter"
          )} ist dran →</button>
        </div>
      </div>`;
  }

  function resetReflectForm() {
    state.goalReachedAnswer = null;
    state.helpedItems = [];
    state.disturbItems = {};
    state.workPathAnswer = null;
    state.workPathNote = "";
    state.strategyHelpedAnswer = null;
    state.nextStepAnswer = null;
    state.confidenceAfter = null;
    state.learnedToday = "";
    state.prepChoice = "";
    state.usedStrategyName = null;
    state.existingReflection = null;
    state.errorMsg = "";
    state.activeStep = 1;
    state.missionSeen = false;
    state.disturbDone = false;
    state.submitting = false;
    state.savedFeedback = null;
    state.lernstandAsk = false;
    state.lernstandBusy = false;
    state.newGoalId = null;
    state.newGoalText = "";
  }

  async function hydratePlanFields(entry) {
    if (!entry?.id) return entry;
    const needsPlanB = !entry.plan_b_strategy_text;
    const needsWork = !window.LogbuchRecommend?.workStyle(entry);
    const needsHow = !window.LogbuchRecommend?.learnStrategy(entry);
    if (!needsPlanB && !needsWork && !needsHow) return entry;
    try {
      const date = String(entry.date || "").slice(0, 10);
      const res = await fetch(`/api/student/log/today?date=${encodeURIComponent(date)}`, {
        cache: "no-store"
      });
      if (!res.ok) return entry;
      const data = await res.json();
      const match = (data.entries || []).find((row) => String(row.id) === String(entry.id));
      if (!match) return entry;
      return {
        ...entry,
        how_goal_text: entry.how_goal_text || match.how_goal_text || null,
        plan_b_strategy_text: entry.plan_b_strategy_text || match.plan_b_strategy_text || null,
        work_goals: entry.work_goals || match.work_goals || [],
        level_goal_text: entry.level_goal_text || match.level_goal_text || null,
        what_goal_text: entry.what_goal_text || match.what_goal_text || null
      };
    } catch (_) {
      return entry;
    }
  }

  async function loadReflectEntry(entryId) {
    const res = await fetch(
      `/api/student/log/reflect-context?entryId=${encodeURIComponent(entryId)}`
    );
    const data = await res.json();
    if (!data.entry) {
      state.entry = null;
      state.entryId = entryId;
      return false;
    }
    state.entryId = entryId;
    state.entry = await hydratePlanFields(data.entry);
    if (data.entry?.isPractice || data.entry?.entry_kind === "practice") {
      state.practice = true;
    }
    state.groupContext = data.groupContext || state.groupContext;
    state.usedStrategyName =
      data.entry.used_strategy_name ||
      data.existingCheck?.selected_strategy_name ||
      null;
    state.existingReflection = data.existingReflection || null;
    state.lernstandMark = data.lernstandMark || null;
    state.trainingStand = data.trainingStand || null;
    if (state.existingReflection?.canEdit) applyReflectionToState(state.existingReflection);
    await loadRecommendation(state.entry);
    await loadTopicGoals(state.entry);
    return true;
  }

  async function loadTopicGoals(entry) {
    state.topicGoals = [];
    try {
      const res = await fetch("/api/student/levelplan", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const subject = String(entry?.subject || "").trim().toLowerCase();
      const groups = data.grouped || [];
      const group = groups.find((item) => String(item.subject || "").trim().toLowerCase() === subject) || groups[0];
      const checks = group?.levelChecks || [];
      const goals = [];
      for (const check of checks) {
        for (const goal of check.goals || []) {
          const text = goal.text || goal.goal_text || "";
          if (/^startklar\b/i.test(text)) continue;
          const marks = goal.mark?.tiers || goal.marks || {};
          const sicher = ["rookie", "operator", "street_legend"].every((tier) => {
            const entry = marks[tier];
            const status = typeof entry === "object" ? entry?.status : entry;
            return String(status || "") === "sicher";
          });
          if (sicher) continue;
          goals.push({
            id: String(goal.id),
            text
          });
        }
      }
      state.topicGoals = goals.filter((goal) => goal.id && goal.text);
    } catch (_) {}
  }

  async function loadRecommendation(entry) {
    state.nextStepsBySubject = {};
    state.hasGoalsBySubject = {};
    const date = isoDatePart(entry?.date);
    if (!date) return;
    try {
      const res = await fetch(`/api/student/log/today?date=${encodeURIComponent(date)}`, {
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = await res.json();
      state.nextStepsBySubject = data.nextStepsBySubject || {};
      state.hasGoalsBySubject = data.hasGoalsBySubject || {};
      state.nextMathDay = data.nextMathDay || data.nextSchoolDay || null;
      state.examPrep = data.examPrep || null;
      state.todayPayload = data;
    } catch (_) {}
  }

  function chosenLearnStrategy() {
    return (
      window.LogbuchRecommend?.learnStrategy(state.entry) ||
      state.usedStrategyName ||
      ""
    );
  }

  function needsStrategyAsk() {
    return !!chosenLearnStrategy();
  }

  function confidenceScale() {
    const fromConst = C().CONFIDENCE_SCALE;
    if (Array.isArray(fromConst) && fromConst.length) return fromConst;
    return [
      { value: 1, label: "Ich weiß noch nicht, wie das geht" },
      { value: 2, label: "Ich brauche noch Hilfe" },
      { value: 3, label: "Mit Beispiel schaffe ich es" },
      { value: 4, label: "Ich schaffe es meist allein" },
      { value: 5, label: "Ich kann es jemandem erklären" }
    ];
  }

  function confidenceLabel(value) {
    const hit = confidenceScale().find((item) => Number(item.value) === Number(value));
    return hit?.label || "";
  }

  function mapOptions(items) {
    return items.map((item) => ({
      value: item.id ?? item.value ?? item,
      label: item.label ?? item
    }));
  }

  function labelForOption(items, id) {
    const hit = items.find((item) => (item.id ?? item.value) === id);
    return hit?.label ?? id ?? "–";
  }

  function labelForNextStep(id) {
    const hit = C().NEXT_STEPS.find((item) => item.id === id);
    if (hit) return hit.label;
    const legacy = {
      weiterüben: "Weiterüben",
      hilfe_holen: "Hilfe holen",
      levelcheck_machen: "Zielsetzung prüfen",
      test_vorbereiten: "Test vorbereiten",
      neues_thema: "Neues Thema"
    };
    return legacy[id] || id || "–";
  }

  function isoDatePart(dateStr) {
    if (!dateStr) return null;
    if (dateStr instanceof Date) {
      return (
        window.LogbuchDate?.isoDateOnly?.(dateStr) ||
        dateStr.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" })
      );
    }
    const match = String(dateStr).match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }

  function formatMetaLine(entry) {
    const iso = isoDatePart(entry?.date);
    const d = iso ? new Date(`${iso}T12:00:00`) : null;
    const dateLabel =
      d && Number.isFinite(d.getTime())
        ? d.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit" })
        : "Heute";
    return entry?.timeslot ? `${dateLabel} · ${entry.timeslot}` : dateLabel;
  }

  function levelLabel(value, entry) {
    if (entry?.level_label) return entry.level_label;
    if (value === "rookie") return "Rookie";
    if (value === "operator") return "Operator";
    if (value === "street_legend") return "Street Legend";
    return value || "–";
  }

  function goalStepCard(step, title, bodyHtml, wide = false) {
    return `
      <article class="goal-step-card ${wide ? "goal-step-card--wide" : ""}">
        <header class="goal-step-card__head">
          <span class="goal-step-card__step">${step}</span>
          <h3 class="goal-step-card__title">${title}</h3>
        </header>
        <div class="goal-step-card__body">${bodyHtml}</div>
      </article>`;
  }

  function step1Complete() {
    return !!state.missionSeen;
  }

  function step2Complete() {
    if (!state.goalReachedAnswer) return false;
    if (state.goalReachedAnswer === "ziel_geaendert") return Boolean(state.newGoalText);
    return true;
  }

  function step3Complete() {
    return !needsStrategyAsk() || !!state.strategyHelpedAnswer;
  }

  function step4Complete() {
    return state.helpedItems.length > 0;
  }

  function step5Complete() {
    return !!state.disturbDone;
  }

  function step6Complete() {
    return !!(state.nextStepAnswer && state.confidenceAfter != null);
  }

  function requiredComplete() {
    return step2Complete() && step3Complete() && step4Complete() && step6Complete();
  }

  function syncActiveStep() {
    if (state.activeStep >= 2 && !step1Complete()) {
      state.activeStep = 1;
      return;
    }
    if (state.activeStep >= 3 && !step2Complete()) {
      state.activeStep = 2;
      return;
    }
    if (state.activeStep >= 4 && !step3Complete()) {
      state.activeStep = 3;
      return;
    }
    if (state.activeStep >= 5 && !step4Complete()) {
      state.activeStep = 4;
      return;
    }
    if (state.activeStep >= 6 && !step5Complete()) {
      state.activeStep = 5;
      return;
    }
    if (state.activeStep >= SAVE_STEP && !step6Complete()) {
      state.activeStep = 6;
      return;
    }
    if (state.activeStep === 2 && step2Complete()) {
      state.activeStep = needsStrategyAsk() ? 3 : 4;
    }
    if (state.activeStep === 3 && step3Complete() && needsStrategyAsk()) state.activeStep = 4;
  }

  function openStep(step) {
    state.activeStep = Number(step);
    render();
  }

  function continueRow(id, label, enabled = true) {
    return `<div class="plan-acc__continue">
      <button type="button" class="today-app-btn" id="${id}" ${enabled ? "" : "disabled"}>${label}</button>
    </div>`;
  }

  function teardownAskModal() {
    document.querySelectorAll("body > .plan-next-modal-backdrop").forEach((el) => el.remove());
  }

  function portalAskModal(root) {
    teardownAskModal();
    root?.querySelectorAll(".plan-next-modal-backdrop").forEach((modal) => {
      document.body.appendChild(modal);
    });
  }

  function askModalScope(root) {
    return document.querySelector("body > .plan-next-modal-backdrop") || root;
  }

  function renderAskProgress(step, total = ASK_TOTAL) {
    const current = Math.min(step, total);
    return `<div class="plan-ask__progress" role="navigation" aria-label="Schritte">
      ${Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const done = n < current || step > total;
        const isCurrent = n === current && step <= total;
        const locked = n > current;
        return `<button type="button" class="plan-ask__dot${done ? " is-done" : ""}${isCurrent ? " is-current" : ""}" data-plan-open="${n}" ${locked ? "disabled" : ""} aria-label="Schritt ${n}"></button>`;
      }).join("")}
    </div>`;
  }

  function renderStepPopup({ step, title, hint, body, showBack = true, total = ASK_TOTAL }) {
    const ui = UI();
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="${ui.escapeHtml(title)}">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(step, total)}
          <p class="plan-next-modal__kicker">Schritt ${step} von ${total}</p>
          <h3 class="plan-next-modal__title">${ui.escapeHtml(title)}</h3>
          ${hint ? `<p class="plan-next-modal__text">${hint}</p>` : ""}
          ${state.errorMsg ? `<p class="plan-next-modal__text" style="color:#fca5a5">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
          <div class="plan-ask__body">${body}</div>
          <div class="plan-next-modal__actions">
            ${
              showBack
                ? `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="reflectAskBack">Zurück</button>`
                : `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="reflectBackBtn">Abbrechen</button>`
            }
          </div>
        </div>
      </div>`;
  }

  function renderSavePopup(ui) {
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Das nehme ich mit">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(SAVE_STEP, ASK_TOTAL)}
          <p class="plan-next-modal__kicker">Bereit</p>
          <h3 class="plan-next-modal__title">Das nehme ich mit</h3>
          <p class="plan-next-modal__text">Prüfe kurz, dann speichern. Danach siehst du, was sich heute verändert hat.</p>
          <div id="reflectSummaryCard">${renderReflectSummary(ui)}</div>
          ${state.errorMsg ? ui.msg(state.errorMsg) : ""}
          <div class="plan-next-modal__actions">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="reflectSubmitBtn" ${
              state.submitting || !requiredComplete() ? "disabled" : ""
            }>${
              state.submitting
                ? "Speichern…"
                : state.existingReflection?.canEdit
                  ? "Tagesabschluss speichern"
                  : "Tagesabschluss speichern · +3 XP"
            }</button>
            <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="reflectAskBack">Zurück</button>
          </div>
        </div>
      </div>`;
  }

  function renderAccordionStep(step, title, summary, bodyHtml, opts = {}) {
    const isOpen = state.activeStep === step;
    const isDone = !!opts.done;
    const canOpen = opts.canOpen !== false;
    const statusClass = isOpen ? "is-open" : isDone ? "is-done" : "is-locked";

    return `
      <article class="plan-acc ${statusClass}" data-plan-step="${step}">
        <button
          type="button"
          class="plan-acc__header"
          data-plan-open="${step}"
          ${!canOpen && !isOpen ? "disabled" : ""}
          aria-expanded="${isOpen ? "true" : "false"}"
        >
          <span class="plan-acc__step ${isDone && !isOpen ? "is-done" : ""}">${
            isDone && !isOpen ? "✓" : step
          }</span>
          <span class="plan-acc__titles">
            <span class="plan-acc__title">${title}</span>
            ${
              !isOpen
                ? `<span class="plan-acc__summary">${summary}</span>`
                : `<span class="plan-acc__hint">${opts.hint || "Jetzt ausfüllen"}</span>`
            }
          </span>
          <span class="plan-acc__chevron" aria-hidden="true">${isOpen ? "▾" : "▸"}</span>
        </button>
        ${isOpen ? `<div class="plan-acc__body">${bodyHtml}</div>` : ""}
      </article>`;
  }

  function missionSummaryLine(entry) {
    const parts = [
      entry?.what_goal_text,
      levelLabel(entry?.selected_level, entry),
      entry?.subject
    ].filter(Boolean);
    return parts.join(" · ") || "Mission ansehen";
  }

  function afterChoiceChange(root) {
    const prev = state.activeStep;
    syncActiveStep();
    if (state.activeStep !== prev) {
      render();
      return;
    }
    updatePreview(root);
  }

  function renderMissionCard(ui, entry) {
    const items = [
      ["Unterthema", entry.what_goal_text || "–"],
      ...(entry.role_goal_text
        ? [[entry.role_goal_role_name ? `Was-Ziel (${entry.role_goal_role_name})` : "Was-Ziel zur Rolle", entry.role_goal_text]]
        : []),
      ["Level", levelLabel(entry.selected_level, entry)],
      ["Fachliches Ziel", entry.level_goal_text || "–"],
      ["Lernstrategie", window.LogbuchRecommend?.learnStrategy(entry) || "–"],
      ["Arbeitsweise", window.LogbuchRecommend?.workStyle(entry) || "–"],
      ["Plan B", window.LogbuchRecommend?.planB(entry) || entry.plan_b_strategy_text || "–"]
    ];
    return `
      <div class="mission-facts">
        ${items
          .map(
            ([label, value]) => `
          <div class="mission-fact">
            <span class="mission-fact__label">${ui.escapeHtml(label)}</span>
            <span class="mission-fact__value">${ui.escapeHtml(value)}</span>
          </div>`
          )
          .join("")}
      </div>`;
  }

  function renderDailyGoalCard(ui, entry) {
    return `
      <section class="check-daily-goal">
        <h3 class="check-daily-goal-title">Heutiges Ziel</h3>
        <div class="check-daily-goal-card">
          <p><strong>Unterthema:</strong><br>${ui.escapeHtml(entry.what_goal_text || "–")}</p>
          ${
            entry.role_goal_text
              ? `<p><strong>Was-Ziel zur Rolle${entry.role_goal_role_name ? ` (${ui.escapeHtml(entry.role_goal_role_name)})` : ""}:</strong><br>${ui.escapeHtml(entry.role_goal_text)}</p>`
              : ""
          }
          <p><strong>Level:</strong><br>${ui.escapeHtml(levelLabel(entry.selected_level, entry))}</p>
          <p><strong>Fachliches Ziel:</strong><br>${ui.escapeHtml(entry.level_goal_text || "–")}</p>
          <p><strong>Lernstrategie:</strong><br>${ui.escapeHtml(window.LogbuchRecommend?.learnStrategy(entry) || "–")}</p>
          <p><strong>Arbeitsweise:</strong><br>${ui.escapeHtml(window.LogbuchRecommend?.workStyle(entry) || "–")}</p>
          <p><strong>Plan B, wenn ich hänge:</strong><br>${ui.escapeHtml(window.LogbuchRecommend?.planB(entry) || entry.plan_b_strategy_text || "–")}</p>
        </div>
      </section>`;
  }

  function parseStoredExtras(note) {
    const text = String(note || "");
    const helped = [];
    const disturb = {};
    const helpedMatch = text.match(/Geholfen:\s*([^\n|]+)/i);
    if (helpedMatch) {
      helpedMatch[1]
        .split("·")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((label) => {
          const hit = (C().REFLECT_HELPED || []).find((h) => h.label === label);
          if (hit) helped.push(hit.id);
        });
    }
    const disturbMatch = text.match(/Gestört:\s*([^\n]+)/i);
    if (disturbMatch) {
      disturbMatch[1].split(";").forEach((part) => {
        const m = part.trim().match(/^(.+?)\s*\((selten|manchmal|oft)\)$/i);
        if (m) disturb[m[1].trim()] = m[2].toLowerCase();
      });
    }
    return { helped, disturb };
  }

  function buildWorkPathNote() {
    const helpedLabels = state.helpedItems
      .map((id) => (C().REFLECT_HELPED || []).find((h) => h.id === id)?.label)
      .filter(Boolean);
    const disturbParts = Object.entries(state.disturbItems).map(
      ([name, level]) => `${name} (${level})`
    );
    const chunks = [];
    if (helpedLabels.length) chunks.push(`Geholfen: ${helpedLabels.join(" · ")}`);
    if (disturbParts.length) chunks.push(`Gestört: ${disturbParts.join("; ")}`);
    if (state.workPathNote && !state.workPathNote.startsWith("Geholfen:")) {
      chunks.push(state.workPathNote);
    }
    return chunks.join(" | ").slice(0, 500);
  }

  function syncDerivedAnswers() {
    if (state.helpedItems.includes("mein_weg")) state.workPathAnswer = "ja_geplant";
    else if (state.helpedItems.length) state.workPathAnswer = "teilweise_abgewichen";
    else state.workPathAnswer = "nein_anders";

    if (!needsStrategyAsk() && !state.strategyHelpedAnswer) {
      state.strategyHelpedAnswer = "keine_genutzt";
    }

    if (!state.usedStrategyName) {
      state.usedStrategyName = chosenLearnStrategy() || state.entry?.how_goal_text || state.entry?.goal || null;
    }
  }

  function resolveGoalReachedId(reflection) {
    if (reflection.goal_reached_answer) {
      const byLabel = C().GOAL_ACHIEVED.find((x) => x.label === reflection.goal_reached_answer);
      if (byLabel) return byLabel.id;
      const legacyLabels = {
        "Ja, ich bin sicher.": "ja_sicher",
        "Teilweise, ich brauche noch Übung.": "teilweise_uebung",
        "Nein, ich habe es noch nicht verstanden.": "nein_nicht"
      };
      if (legacyLabels[reflection.goal_reached_answer]) {
        return legacyLabels[reflection.goal_reached_answer];
      }
    }
    const direct = C().GOAL_ACHIEVED.find((x) => x.id === reflection.goal_achieved);
    if (direct) return direct.id;
    return LEGACY_GOAL_MAP[reflection.goal_achieved] || reflection.goal_achieved;
  }

  function resolveWorkPathId(reflection) {
    if (reflection.work_path_answer) return reflection.work_path_answer;
    return LEGACY_WORK_MAP[reflection.how_worked] || reflection.how_worked;
  }

  function resolveNextStepId(reflection) {
    return LEGACY_NEXT_MAP[reflection.next_step] || reflection.next_step;
  }

  function applyReflectionToState(reflection) {
    if (!reflection) return false;
    state.goalReachedAnswer = resolveGoalReachedId(reflection);
    state.workPathAnswer = resolveWorkPathId(reflection);
    state.workPathNote = reflection.work_path_note || "";
    const extras = parseStoredExtras(reflection.work_path_note);
    state.helpedItems = extras.helped;
    state.disturbItems = extras.disturb;
    state.strategyHelpedAnswer = reflection.strategy_helped_answer || null;
    state.nextStepAnswer = resolveNextStepId(reflection);
    state.confidenceAfter = reflection.confidence_after;
    state.learnedToday = reflection.learned_today || "";
    state.newGoalId = reflection.new_goal_id || null;
    state.newGoalText = reflection.new_goal_text || "";
    state.usedStrategyName =
      reflection.used_strategy_name || state.usedStrategyName || null;
    state.missionSeen = true;
    state.disturbDone = true;
    if (!needsStrategyAsk() && !state.strategyHelpedAnswer) {
      state.strategyHelpedAnswer = reflection.strategy_helped_answer || "keine_genutzt";
    }
    if (requiredComplete()) state.activeStep = SAVE_STEP;
    else syncActiveStep();
    return true;
  }

  function currentMemberName() {
    const uid = Number(state.entry?.user_id);
    const m = groupMembers().find((x) => Number(x.userId) === uid);
    return m?.displayName || "";
  }

  function renderHero(ui, e) {
    const who = currentMemberName();
    const chips = [formatMetaLine(e), e.subject, who ? `für ${who}` : null].filter(Boolean);

    return `
      <article class="plan-app-hero plan-app-hero--compact plan-app-hero--reflect" data-kachel="lernstand">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="plan-app-hero__content">
          <div class="plan-app-hero__icon hub-line-icon-wrap" aria-hidden="true">
            <svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>
          </div>
          <div class="plan-app-hero__copy">
            <p class="plan-app-hero__eyebrow">Schritt 3 von 3 · Abschluss${who ? ` · ${ui.escapeHtml(who)}` : ""}</p>
            <h2 class="plan-app-hero__title">Mein Tagesabschluss</h2>
            <p class="plan-app-hero__meta">Was hat heute funktioniert und was ist dein nächster Schritt?</p>
            ${
              chips.length
                ? `<div class="plan-app-hero__chips">${chips
                    .map((c) => `<span class="plan-app-hero__chip">${ui.escapeHtml(c)}</span>`)
                    .join("")}</div>`
                : ""
            }
          </div>
        </div>
        <nav class="phase-rail" aria-label="Lernschritte">
          <span class="phase-rail__item is-done">1 · Tagesziel</span>
          <span class="phase-rail__item is-done">2 · Check</span>
          <span class="phase-rail__item is-active">3 · Abschluss</span>
        </nav>
      </article>`;
  }

  function newGoalPicker(ui) {
    const goals = state.topicGoals || [];
    if (!goals.length) {
      return `<p class="way-to-goal__intro">Wähle unten dein neues Ziel, sobald die Missionen geladen sind.</p>`;
    }
    return `
      <p class="way-section__title">Was ist jetzt dein neues Ziel?</p>
      <div class="goal-step-card__stack">
        ${goals
          .map(
            (goal) => `
          <button type="button" class="tz-ask__card${
            String(state.newGoalId) === String(goal.id) ? " is-selected" : ""
          }" data-new-goal="${ui.escapeHtml(goal.id)}" data-new-goal-text="${ui.escapeHtml(goal.text)}">
            <span class="tz-ask__card-title">${ui.escapeHtml(goal.text)}</span>
          </button>`
          )
          .join("")}
      </div>`;
  }

  function goalTiles() {
    return (C().GOAL_ACHIEVED || []).map((g, i) => ({
      value: g.id,
      title: g.label.replace(/\.$/, ""),
      desc: g.label,
      icon: ["✓", "◑", "◌", "✎"][i] || "◆",
      accent: ["#22c55e", "#f2c400", "#f472b6", "#f2c400"][i] || "#f2c400"
    }));
  }

  function helpedTiles() {
    return (C().REFLECT_HELPED || []).map((h) => ({
      value: h.id,
      title: h.label,
      desc: h.desc || "",
      icon: "◈",
      accent: "#f2c400"
    }));
  }

  function disturbTiles() {
    return (C().TIME_WASTERS || []).map((name) => ({
      value: name,
      title: name.replace("Handy / Social Media", "Handy oder Social Media").replace("Gespräche mit Nachbarn", "Gespräche"),
      desc: state.disturbItems[name] ? `Stufe: ${state.disturbItems[name]}` : "Tippen zum Auswählen",
      icon: "!",
      accent: "#f472b6"
    }));
  }

  function nextMissionTiles() {
    return (C().NEXT_STEPS || [])
      .filter((s) =>
        [
          "weiter_gleiches_ziel",
          "operator_weiter",
          "naechstes_level",
          "andere_strategie",
          "nachweis_vorbereiten",
          "hilfestellung"
        ].includes(s.id)
      )
      .map((s, i) => ({
        value: s.id,
        title: s.label,
        desc: "Nächste Mission wählen",
        icon: ["↺", "═", "↑", "↻", "▣", "?"][i] || "◆",
        accent: "#f2c400"
      }));
  }

  function renderDisturbLevels(ui) {
    const selected = Object.keys(state.disturbItems);
    if (!selected.length) return "";
    return `
      <div class="disturb-levels">
        ${selected
          .map((name) => {
            const level = state.disturbItems[name];
            return `
            <div class="disturb-level-row">
              <span class="disturb-level-row__name">${ui.escapeHtml(name)}</span>
              <div class="disturb-level-segs" role="group" aria-label="${ui.escapeHtml(name)}">
                ${DISTURB_LEVELS.map(
                  (lv) => `
                  <button type="button" class="disturb-seg ${level === lv ? "is-active" : ""}" data-disturb-name="${ui.escapeHtml(name)}" data-disturb-level="${lv}">${lv}</button>`
                ).join("")}
              </div>
            </div>`;
          })
          .join("")}
      </div>`;
  }

  function renderReflectSummary(ui) {
    if (!state.goalReachedAnswer || !state.nextStepAnswer || state.confidenceAfter == null) {
      return `<p class="plan-summary-empty">Wähle Zielstatus und nächsten Schritt – hier siehst du dann deine Zusammenfassung.</p>`;
    }
    const helped =
      state.helpedItems
        .map((id) => (C().REFLECT_HELPED || []).find((h) => h.id === id)?.label)
        .filter(Boolean)
        .join(", ") || "–";
    const disturb =
      Object.entries(state.disturbItems)
        .map(([n, l]) => `${n} (${l})`)
        .join(", ") || "–";

    return `
      <div class="mission-summary">
        <div class="mission-summary__block">
          <p class="mission-summary__label">Zielstatus</p>
          <p class="mission-summary__value">${ui.escapeHtml(labelForOption(C().GOAL_ACHIEVED, state.goalReachedAnswer))}</p>
        </div>
        <div class="mission-summary__block">
          <p class="mission-summary__label">Was hat geholfen</p>
          <p class="mission-summary__value">${ui.escapeHtml(helped)}</p>
        </div>
        <div class="mission-summary__block">
          <p class="mission-summary__label">Was hat gestört</p>
          <p class="mission-summary__value">${ui.escapeHtml(disturb)}</p>
        </div>
        <div class="mission-summary__block">
          <p class="mission-summary__label">Nächster Schritt</p>
          <p class="mission-summary__value">${ui.escapeHtml(labelForNextStep(state.nextStepAnswer))}</p>
        </div>
        <div class="mission-summary__reward">
          <span class="mission-summary__reward-label">Belohnung</span>
          <span class="mission-summary__reward-value">${state.existingReflection?.canEdit ? "Kein zusätzliches XP" : "+3 XP"}</span>
        </div>
      </div>`;
  }

  function renderReflectionDetails(ui, r) {
    const goalLabel = r.goal_reached_answer || labelForOption(C().GOAL_ACHIEVED, resolveGoalReachedId(r));
    const workLabel =
      labelForOption(C().HOW_WORKED, resolveWorkPathId(r)) ||
      r.work_path_answer ||
      r.how_worked;
    const rows = [
      ["Ziel erreicht?", goalLabel],
      ["Mein Weg zum Ziel eingehalten?", workLabel],
      ...(r.work_path_note ? [["Details", r.work_path_note]] : []),
      ...(r.used_strategy_name ? [["Genutzte Strategie", r.used_strategy_name]] : []),
      ...(r.strategy_helped_answer
        ? [["Strategie geholfen?", labelForOption(C().REFLECT_STRATEGY_HELPED, r.strategy_helped_answer)]]
        : []),
      ["Nächster Schritt", labelForNextStep(resolveNextStepId(r))],
      [
        "Sicherheit vorher",
        state.entry?.confidence_before != null
          ? `${state.entry.confidence_before} · ${confidenceLabel(state.entry.confidence_before)}`
          : "–"
      ],
      [
        "Sicherheit jetzt",
        r.confidence_after != null
          ? `${r.confidence_after} · ${confidenceLabel(r.confidence_after)}`
          : "–"
      ],
      ["Mitgenommen", r.learned_today || "–"]
    ];
    return `
      <dl class="plan-readonly-list">
        ${rows
          .map(
            ([label, value]) => `
          <div class="plan-readonly-row">
            <dt>${ui.escapeHtml(label)}</dt>
            <dd>${ui.escapeHtml(value)}</dd>
          </div>`
          )
          .join("")}
      </dl>`;
  }

  function renderReadOnly() {
    teardownAskModal();
    const root = document.getElementById("reflect-screen-root");
    if (!root) return;
    const ui = UI();
    root.innerHTML = `
      <div class="plan-app">
        <p class="logbuch-meta">${ui.escapeHtml(formatMetaLine(state.entry))}</p>
        ${renderDailyGoalCard(ui, state.entry)}
        <div class="logbuch-msg logbuch-msg-info">
          Deine Reflexion für <b>${ui.escapeHtml(state.entry.subject)}</b> (nur Ansicht)
        </div>
        ${renderReflectionDetails(ui, state.existingReflection)}
        ${ui.btnGhost("Zurück zu Mein Tag", "reflectBackBtn", "today-app-btn today-app-btn--ghost")}
      </div>`;
    root.querySelector("#reflectBackBtn")?.addEventListener("click", goHomeFromReflect);
  }

  function renderMissing() {
    teardownAskModal();
    const root = document.getElementById("reflect-screen-root");
    if (!root) return;
    const ui = UI();
    root.innerHTML = `
      <div class="plan-app">
        ${ui.msg("Kein Lern-Eintrag gefunden. Bitte zuerst ein Tagesziel setzen.")}
        ${ui.btnGhost("Zurück", "reflectBackBtn", "today-app-btn today-app-btn--ghost")}
      </div>`;
    root.querySelector("#reflectBackBtn")?.addEventListener("click", goHomeFromReflect);
  }


  function updatePreview(root) {
    const box = root.querySelector("#reflectSummaryCard");
    if (box) box.innerHTML = renderReflectSummary(UI());
    const submitBtn = root.querySelector("#reflectSubmitBtn");
    if (submitBtn) submitBtn.disabled = state.submitting || !requiredComplete();
    const helpedBtn = root.querySelector("#reflectHelpedContinue");
    if (helpedBtn) helpedBtn.disabled = !step4Complete();
    const nextBtn = root.querySelector("#reflectNextContinue");
    if (nextBtn) nextBtn.disabled = !step6Complete();
  }

  function helpedPhrase() {
    const spoken = {
      mein_weg: "dein Weg zum Ziel",
      plan_b: "dein Plan B",
      beispiel: "die Beispielaufgabe",
      hilfe: "Hilfe von anderen",
      leichter: "eine leichtere Aufgabe",
      muster: "die Musterlösung",
      fokus: "konzentriertes Arbeiten",
      andere: "eine andere Strategie",
      nichts: "nichts davon"
    };
    const labels = state.helpedItems.map((id) => spoken[id] || "").filter(Boolean);
    if (!labels.length) return "";
    if (labels.length === 1) return labels[0];
    return `${labels.slice(0, -1).join(", ")} und ${labels[labels.length - 1]}`;
  }

  function currentMissionTitle() {
    return state.entry?.what_goal_text || state.entry?.goal || "";
  }

  function currentTierLabel() {
    const label = levelLabel(state.entry?.selected_level, state.entry);
    return label && label !== "–" ? label : "";
  }

  function nextTierLabel(current) {
    const order = ["Rookie", "Operator", "Street Legend", "Unterthema"];
    const i = order.indexOf(current);
    if (i < 0) return "nächstes Level";
    if (i >= order.length - 1) return current;
    return order[i + 1];
  }

  function nextRecommendationLine() {
    const rec = window.LogbuchRecommend?.recForSubject(
      state.nextStepsBySubject,
      state.entry?.subject
    );
    const topic = currentMissionTitle();
    const tier = currentTierLabel();
    if (state.goalReachedAnswer === "ziel_geaendert" && state.newGoalText) {
      return `${nextMathDayLabel()}: weiter mit ${state.newGoalText}.`;
    }
    const dayWord = nextMathDayLabel();
    if (rec && !rec.done) {
      const recTier = rec.tierLabel || "";
      const recTopic = rec.goalText || "";
      if (recTopic && recTier) return `${dayWord}: weiter mit ${recTopic}, ${recTier}.`;
      if (recTier) return `${dayWord}: weiter mit ${recTier}.`;
      if (recTopic) return `${dayWord}: weiter mit ${recTopic}.`;
    }
    if (state.nextStepAnswer === "naechstes_level" && topic) {
      return `${dayWord}: weiter mit ${topic}, ${nextTierLabel(tier) || "nächstes Level"}.`;
    }
    if (
      (state.nextStepAnswer === "weiter_gleiches_ziel" || state.nextStepAnswer === "operator_weiter") &&
      topic
    ) {
      return tier ? `${dayWord}: weiter mit ${topic}, ${tier}.` : `${dayWord}: weiter mit ${topic}.`;
    }
    if (rec?.done) return `${dayWord}: dieses Thema ist geschafft.`;
    const chosen = labelForNextStep(state.nextStepAnswer);
    return chosen && chosen !== "–" ? `${dayWord}: ${chosen}.` : "";
  }

  function trainingGoalHint() {
    const stand = state.trainingStand;
    if (!stand) return "";
    const solved = Number(stand.solved) || 0;
    const first = Number(stand.first) || 0;
    const fails = Math.max(0, solved - first);
    const bits = [];
    if (stand.safe) bits.push(`${stand.tierLabel || "Rookie"} sicher ✓`);
    else bits.push(`${solved} von 6 gelöst`);
    if (fails > 0) bits.push(`${fails} Fehlversuche`);
    if (stand.kontrolle) bits.push("Musterlösung angesehen");
    if (!stand.safe && solved <= 0 && fails <= 0 && !stand.kontrolle) return "";
    return `Laut Training: ${bits.join(", ")}. Stimmt das für dich?`;
  }

  function nextMathDayLabel() {
    const iso = state.nextMathDay || state.todayPayload?.nextMathDay;
    if (!iso) return "Beim nächsten Mal";
    const names = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
    const day = new Date(`${iso}T12:00:00`).getDay();
    return `Am ${names[day] || "nächsten Schultag"}`;
  }

  function buildFeedbackSentence() {
    const before = state.entry?.confidence_before;
    const after = state.confidenceAfter;
    const parts = [];
    if (before != null && after != null) {
      parts.push(`Heute: von ${before} auf ${after}.`);
    } else if (after != null) {
      parts.push(`Heute: Sicherheit ${after}.`);
    }
    const helped = helpedPhrase();
    if (helped) parts.push(`Geholfen hat dir ${helped}.`);
    else if (state.helpedItems.includes("nichts")) parts.push("Diesmal hat nichts geholfen.");
    const next = nextRecommendationLine();
    if (next) parts.push(next);
    return parts.join(" ");
  }

  function shouldAskLernstandInArbeit() {
    const mark = state.lernstandMark;
    if (!mark?.goalId || !mark?.tier) return false;
    if (String(mark.status || "offen") !== "offen") return false;
    const reached = state.goalReachedAnswer;
    return reached === "ja_sicher" || reached === "teilweise_uebung";
  }

  function lernstandAskLabel() {
    return state.lernstandMark?.tierLabel || "diese Stufe";
  }

  async function markLernstandInArbeit() {
    const mark = state.lernstandMark;
    if (!mark?.goalId || !mark?.tier || state.lernstandBusy) return;
    state.lernstandBusy = true;
    render();
    try {
      const res = await fetch("/api/student/levelcheck-mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: mark.goalId, tier: mark.tier, status: "in_arbeit" })
      });
      const data = await res.json().catch(() => ({}));
      state.lernstandBusy = false;
      if (!data.success) {
        state.errorMsg = data.message || "Lernstand konnte nicht geändert werden.";
        render();
        return;
      }
      state.lernstandMark = { ...mark, status: "in_arbeit" };
      state.lernstandAsk = false;
      render();
    } catch (err) {
      console.error(err);
      state.lernstandBusy = false;
      state.errorMsg = "Netzwerkfehler – Lernstand unverändert.";
      render();
    }
  }

  function renderSavedFeedback(ui) {
    const sentence = state.savedFeedback || buildFeedbackSentence();
    const homeLabel =
      state.practice || state.entry?.isPractice || state.entry?.entry_kind === "practice"
        ? "Weiter zu Üben"
        : "Weiter zu Mein Tag";
    const ask = state.lernstandAsk
      ? `<p class="plan-next-modal__text">Willst du ${ui.escapeHtml(lernstandAskLabel())} jetzt als in Arbeit markieren?</p>
          <div class="plan-next-modal__actions">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="reflectLernstandYes" ${state.lernstandBusy ? "disabled" : ""}>Ja, als in Arbeit markieren</button>
            <button type="button" class="today-app-btn today-app-btn--ghost" id="reflectLernstandNo">Nein, so lassen</button>
          </div>`
      : `<div class="plan-next-modal__actions">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="reflectFeedbackHome">${ui.escapeHtml(homeLabel)}</button>
          </div>`;
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Rückmeldung">
        <div class="plan-next-modal plan-next-modal--ask">
          <p class="plan-next-modal__kicker">Gespeichert</p>
          <h3 class="plan-next-modal__title">Dein Blick zurück</h3>
          <p class="plan-next-modal__text reflect-feedback-sentence">${ui.escapeHtml(sentence)}</p>
          ${state.errorMsg ? `<p class="plan-next-modal__text">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
          ${ask}
        </div>
      </div>`;
  }

  function render() {
    const root = document.getElementById("reflect-screen-root");
    if (!root) return;

    if (!state.entry && !state.handoffNotice) {
      renderMissing();
      return;
    }

    const ui = UI();

    if (state.savedFeedback) {
      teardownAskModal();
      root.innerHTML = `<div class="plan-app reflect-app plan-app--ask"></div>${renderSavedFeedback(ui)}`;
      portalAskModal(root);
      const scope = askModalScope(root);
      scope.querySelector("#reflectFeedbackHome")?.addEventListener("click", goHomeFromReflect);
      scope.querySelector("#reflectLernstandYes")?.addEventListener("click", () => {
        markLernstandInArbeit();
      });
      scope.querySelector("#reflectLernstandNo")?.addEventListener("click", () => {
        state.lernstandAsk = false;
        render();
      });
      return;
    }

    // Shared: nach Speichern Tablet weitergeben
    if (state.handoffNotice) {
      teardownAskModal();
      root.innerHTML = `<div class="plan-app reflect-app plan-app--ask"></div>${renderReflectHandoffPopup(ui)}`;
      portalAskModal(root);
      bindHandoffHandlers();
      return;
    }

    // Shared: zuerst Person wählen (wie beim Tagesziel)
    if (isSharedReflect() && !state.personConfirmed && pendingReflectMembers().length) {
      teardownAskModal();
      root.innerHTML = `<div class="plan-app reflect-app plan-app--ask"></div>${renderReflectPersonPicker(ui)}`;
      portalAskModal(root);
      bindPickerHandlers();
      return;
    }

    if (!state.entry) {
      renderMissing();
      return;
    }

    if (state.existingReflection && !state.existingReflection.canEdit) {
      renderReadOnly();
      return;
    }

    const visuals = V();
    const e = state.entry;
    const tile = (tiles, active, attr, multi) =>
      visuals ? visuals.strategyTileGrid(tiles, active, attr, { multi: !!multi }) : "";

    const confOptions = confidenceScale().map((item) => ({
      value: item.value,
      label: item.label,
      icon: String(item.value),
      accent: Number(item.value) <= 2 ? "#f472b6" : Number(item.value) >= 5 ? "#22c55e" : "#f2c400"
    }));

    const missionBody = `
      ${renderMissionCard(ui, e)}
      ${continueRow("reflectMissionContinue", "Weiter zum Abschluss")}`;

    const strategyName = chosenLearnStrategy();
    const strategyBody = `
      <div class="tz-ask__grid reflect-strategy-ask">
        ${STRATEGY_HELPED_ASK.map(
          (opt) => `
          <button type="button" class="tz-ask__card${
            state.strategyHelpedAnswer === opt.id ? " is-selected" : ""
          }" data-strategy-helped="${opt.id}">
            <span class="tz-ask__card-title">${ui.escapeHtml(opt.label)}</span>
          </button>`
        ).join("")}
      </div>`;

    const helpedBody = `
      <p class="way-to-goal__intro">Mehrfachauswahl – inkl. <strong>Mein Weg zum Ziel</strong>.</p>
      ${tile(helpedTiles(), state.helpedItems, "data-helped", true)}
      ${continueRow("reflectHelpedContinue", "Weiter", step4Complete())}`;

    const disturbBody = `
      <p class="way-to-goal__intro">Optional · Mehrfachauswahl</p>
      ${tile(disturbTiles(), Object.keys(state.disturbItems), "data-disturb", true)}
      ${renderDisturbLevels(ui)}
      ${continueRow(
        "reflectDisturbContinue",
        Object.keys(state.disturbItems).length ? "Weiter" : "Ohne Angabe weiter"
      )}`;

    const nextBody = `
      <div class="goal-step-card__stack">
        ${tile(nextMissionTiles(), state.nextStepAnswer, "data-next")}
        <p class="way-section__title">Wie sicher fühlst du dich jetzt?</p>
        ${visuals ? visuals.confidenceSelector(confOptions, state.confidenceAfter) : ""}
        ${ui.fieldWrap(
          ui.fieldLabel("Das nehme ich mir für das nächste Mal vor.", { optional: true }),
          `<input type="text" class="logbuch-input app-input" id="reflectLearned" maxlength="200"
            placeholder="Kurz notieren …" value="${ui.escapeHtml(state.learnedToday)}">
           <div class="logbuch-char-count"><span id="reflectLearnedCount">${state.learnedToday.length}</span>/200</div>`,
          "",
          { wide: true }
        )}
        ${
          state.examPrep?.prepPhase
            ? `<p class="way-section__title">${
                state.examPrep.examTomorrow
                  ? `Morgen ist die Klassenarbeit. ${state.examPrep.onTrack ? `Du bist auf Kurs für Note ${state.examPrep.currentGradeLabel || ""}.` : "Was willst du bis zur Klassenarbeit noch sicher können?"}`
                  : state.examPrep.daysToExam === 1
                    ? `Am ${state.examPrep.examWeekday || "nächsten Schultag"} ist die Klassenarbeit · noch 1 Schultag. Was willst du bis zur Klassenarbeit noch sicher können?`
                    : "Was willst du bis zur Klassenarbeit noch sicher können?"
              }</p>
              <div class="goal-step-card__stack">
                ${(state.topicGoals || [])
                  .map(
                    (goal) => `<button type="button" class="tz-ask__card${
                      state.prepChoice === String(goal.id) ? " is-selected" : ""
                    }" data-prep-goal="${ui.escapeHtml(goal.id)}" data-prep-text="${ui.escapeHtml(goal.text)}">
                      <span class="tz-ask__card-title">${ui.escapeHtml(goal.text)}</span>
                    </button>`
                  )
                  .join("")}
              </div>`
            : ""
        }
        ${continueRow("reflectNextContinue", "Weiter", step6Complete())}
      </div>`;

    if (!needsStrategyAsk() && state.activeStep === 3) state.activeStep = 4;

    const stepPopup = state.activeStep >= SAVE_STEP
      ? renderSavePopup(ui)
      : state.activeStep === 1
        ? renderStepPopup({
            step: 1,
            title: "Meine Mission",
            hint: "Kurz ansehen, dann weiter.",
            body: missionBody,
            showBack: false
          })
        : state.activeStep === 2
          ? renderStepPopup({
              step: 2,
              title: trainingGoalHint() || "Ziel erreicht?",
              hint: state.goalReachedAnswer === "ziel_geaendert" ? "Was ist jetzt dein Ziel?" : "Eine Karte wählen.",
              body:
                tile(goalTiles(), state.goalReachedAnswer, "data-goal") +
                (state.goalReachedAnswer === "ziel_geaendert" ? newGoalPicker(ui) : "")
            })
          : state.activeStep === 3
            ? renderStepPopup({
                step: 3,
                title: `Hat dir '${strategyName}' geholfen?`,
                hint: "ja, teilweise oder nein.",
                body: strategyBody
              })
            : state.activeStep === 4
              ? renderStepPopup({
                  step: 4,
                  title: "Was hat geholfen?",
                  hint: "Mindestens eine Auswahl.",
                  body: helpedBody
                })
              : state.activeStep === 5
                ? renderStepPopup({
                    step: 5,
                    title: "Was hat mich gestört?",
                    hint: "Optional – auch ohne Angabe weiter.",
                    body: disturbBody
                  })
                : renderStepPopup({
                    step: 6,
                    title: "Meine nächste Mission",
                    hint: "Nächster Schritt und Sicherheit.",
                    body: nextBody
                  });

    root.innerHTML = `
      <div class="plan-app reflect-app plan-app--ask">
        ${renderHero(ui, e)}
        ${renderReflectHandoffStrip(ui)}
        ${
          state.existingReflection?.canEdit
            ? `<div class="logbuch-msg logbuch-msg-info">Du bearbeitest deine Reflexion – beim Speichern gibt es kein zusätzliches XP.</div>`
            : ""
        }
      </div>
      ${stepPopup}`;

    portalAskModal(root);
    bindHandlers(root);
  }

  async function switchReflectPerson(entryId, { confirm = true } = {}) {
    if (!entryId) return false;
    resetReflectForm();
    state.handoffNotice = null;
    state.personConfirmed = !!confirm;
    state.pickerFocusEntryId = entryId;
    const rootEl = document.getElementById("reflect-screen-root");
    if (rootEl) rootEl.innerHTML = `<div class="logbuch-loading">Lade Tagesabschluss…</div>`;
    try {
      const ok = await loadReflectEntry(entryId);
      if (!ok) {
        renderMissing();
        return false;
      }
      if (confirm) state.personConfirmed = true;
      render();
      return true;
    } catch (err) {
      console.error(err);
      if (rootEl) rootEl.innerHTML = UI().msg("Tagesabschluss konnte nicht geladen werden.");
      return false;
    }
  }

  function bindPickerHandlers() {
    const scope = askModalScope();
    scope.querySelectorAll("[data-reflect-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-reflect-pick");
        if (!id) return;
        state.pickerFocusEntryId = id;
        render();
      });
    });
    scope.querySelector("#reflectPickGo")?.addEventListener("click", () => {
      const id = state.pickerFocusEntryId || pendingReflectMembers()[0]?.entryId;
      if (!id) return;
      switchReflectPerson(id, { confirm: true });
    });
    scope.querySelector("#reflectPickBack")?.addEventListener("click", goHomeFromReflect);
  }

  function bindHandoffHandlers() {
    const scope = askModalScope();
    scope.querySelector("#reflectHandoffGo")?.addEventListener("click", () => {
      const nextId = state.handoffNotice?.nextEntryId;
      state.handoffNotice = null;
      if (nextId) {
        switchReflectPerson(nextId, { confirm: true });
        return;
      }
      goHomeFromReflect();
    });
  }

  function bindHandlers(root) {
    const scope = askModalScope(root);

    root.querySelectorAll("[data-reflect-handoff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextId = btn.getAttribute("data-reflect-handoff");
        if (!nextId || String(nextId) === String(state.entryId)) return;
        switchReflectPerson(nextId, { confirm: true });
      });
    });

    scope.querySelectorAll("[data-plan-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.planOpen);
        if (!step) return;
        if (step >= 2 && !step1Complete() && state.activeStep !== step) return;
        if (step >= 3 && !step2Complete() && state.activeStep !== step) return;
        if (step >= 4 && !step3Complete() && state.activeStep !== step) return;
        if (step >= 5 && !step4Complete() && state.activeStep !== step) return;
        if (step >= 6 && !step5Complete() && state.activeStep !== step) return;
        if (step >= SAVE_STEP && !step6Complete() && state.activeStep !== step) return;
        if (step === 3 && !needsStrategyAsk()) return;
        openStep(step);
      });
    });

    scope.querySelector("#reflectAskBack")?.addEventListener("click", () => {
      let prev = Math.max(1, Number(state.activeStep) - 1);
      if (prev === 3 && !needsStrategyAsk()) prev = 2;
      if (state.activeStep >= SAVE_STEP) prev = 6;
      state.activeStep = prev;
      render();
    });

    scope.querySelector("#reflectMissionContinue")?.addEventListener("click", () => {
      state.missionSeen = true;
      state.activeStep = 2;
      render();
    });

    scope.querySelector("#reflectHelpedContinue")?.addEventListener("click", () => {
      if (!step4Complete()) return;
      state.activeStep = 5;
      render();
    });

    scope.querySelector("#reflectDisturbContinue")?.addEventListener("click", () => {
      state.disturbDone = true;
      state.activeStep = 6;
      render();
    });

    scope.querySelector("#reflectNextContinue")?.addEventListener("click", () => {
      if (!step6Complete()) return;
      if (state.examPrep?.prepPhase && state.prepChoice && !state.learnedToday) {
        const goal = (state.topicGoals || []).find((item) => String(item.id) === String(state.prepChoice));
        if (goal?.text) state.learnedToday = `Bis zur Klassenarbeit: ${goal.text}`.slice(0, 200);
      }
      state.activeStep = SAVE_STEP;
      render();
    });

    scope.querySelectorAll("[data-prep-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.prepChoice = btn.dataset.prepGoal || "";
        render();
      });
    });

    scope.querySelectorAll("[data-strategy-helped]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.strategyHelpedAnswer = btn.getAttribute("data-strategy-helped");
        state.activeStep = 4;
        render();
      });
    });

    scope.querySelectorAll("[data-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.goalReachedAnswer = btn.dataset.goal;
        if (state.goalReachedAnswer !== "ziel_geaendert") {
          state.newGoalId = null;
          state.newGoalText = "";
        }
        scope.querySelectorAll("[data-goal]").forEach((c) => {
          c.classList.toggle("is-active", c.dataset.goal === state.goalReachedAnswer);
        });
        if (state.goalReachedAnswer === "ziel_geaendert") {
          render();
          return;
        }
        const stand = state.trainingStand;
        if (
          stand &&
          ((state.goalReachedAnswer === "ja_sicher" && !stand.safe) ||
            (state.goalReachedAnswer === "nein_nicht" && stand.safe))
        ) {
          const ok = window.confirm(
            stand.safe
              ? "Das Training sagt sicher. Trotzdem als noch nicht geschafft speichern?"
              : "Das Training sagt noch nicht sicher. Trotzdem als geschafft speichern?"
          );
          if (!ok) {
            state.goalReachedAnswer = null;
            render();
            return;
          }
        }
        afterChoiceChange(scope);
      });
    });

    scope.querySelectorAll("[data-new-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.newGoalId = btn.dataset.newGoal;
        state.newGoalText = btn.dataset.newGoalText || "";
        afterChoiceChange(scope);
      });
    });

    scope.querySelectorAll("[data-helped]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.helped;
        if (id === "nichts") {
          state.helpedItems = state.helpedItems.includes("nichts") ? [] : ["nichts"];
        } else {
          state.helpedItems = state.helpedItems.filter((item) => item !== "nichts");
          const idx = state.helpedItems.indexOf(id);
          if (idx >= 0) state.helpedItems.splice(idx, 1);
          else state.helpedItems.push(id);
        }
        syncDerivedAnswers();
        scope.querySelectorAll("[data-helped]").forEach((c) => {
          c.classList.toggle("is-active", state.helpedItems.includes(c.dataset.helped));
        });
        afterChoiceChange(scope);
      });
    });

    scope.querySelectorAll("[data-disturb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.disturb;
        if (state.disturbItems[name]) delete state.disturbItems[name];
        else state.disturbItems[name] = "manchmal";
        render();
      });
    });

    scope.querySelectorAll("[data-disturb-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.disturbName;
        state.disturbItems[name] = btn.dataset.disturbLevel;
        scope.querySelectorAll(`[data-disturb-name="${name}"]`).forEach((c) => {
          c.classList.toggle("is-active", c.dataset.disturbLevel === state.disturbItems[name]);
        });
        updatePreview(scope);
      });
    });

    scope.querySelectorAll("[data-next]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.nextStepAnswer = btn.dataset.next;
        scope.querySelectorAll("[data-next]").forEach((c) => {
          c.classList.toggle("is-active", c.dataset.next === state.nextStepAnswer);
        });
        afterChoiceChange(scope);
      });
    });

    scope.querySelectorAll("[data-confidence]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.confidenceAfter = Number(btn.dataset.confidence);
        scope.querySelectorAll("[data-confidence]").forEach((c) => {
          c.classList.toggle(
            "is-active",
            Number(c.dataset.confidence) === state.confidenceAfter
          );
        });
        afterChoiceChange(scope);
      });
    });

    const learned = scope.querySelector("#reflectLearned");
    learned?.addEventListener("input", () => {
      state.learnedToday = learned.value.slice(0, 200);
      const count = scope.querySelector("#reflectLearnedCount");
      if (count) count.textContent = String(state.learnedToday.length);
    });

    scope.querySelector("#reflectSubmitBtn")?.addEventListener("click", submitReflect);
    scope.querySelector("#reflectBackBtn")?.addEventListener("click", goHomeFromReflect);
  }

  async function submitReflect() {
    if (state.submitting) return;
    syncDerivedAnswers();

    function fail(msg, step) {
      state.errorMsg = msg;
      if (step) state.activeStep = step;
      render();
    }

    if (!step1Complete()) {
      fail("Bitte sieh dir zuerst deine Mission an.", 1);
      return;
    }
    if (!state.goalReachedAnswer) {
      fail("Bitte wähle, ob du dein Ziel erreicht hast.", 2);
      return;
    }
    if (state.goalReachedAnswer === "ziel_geaendert" && !state.newGoalText) {
      fail("Bitte wähle, was jetzt dein neues Ziel ist.", 2);
      return;
    }
    if (!step3Complete()) {
      fail("Bitte sag, ob dir deine Lernstrategie geholfen hat.", 3);
      return;
    }
    if (!state.helpedItems.length) {
      fail("Bitte wähle mindestens etwas unter „Was hat geholfen?“.", 4);
      return;
    }
    if (!step5Complete()) {
      fail("Bitte bestätige den Schritt „Was hat mich gestört?“ (auch ohne Auswahl).", 5);
      return;
    }
    if (!state.nextStepAnswer) {
      fail("Bitte wähle deine nächste Mission.", 6);
      return;
    }
    if (state.confidenceAfter == null) {
      fail("Bitte wähle, wie sicher du dich jetzt fühlst.", 6);
      return;
    }

    state.errorMsg = "";
    state.submitting = true;
    render();

    const payload = {
      logEntryId: state.entryId,
      goalReachedAnswer: state.goalReachedAnswer,
      workPathAnswer: state.workPathAnswer,
      workPathNote: (buildWorkPathNote() || "").slice(0, 200) || null,
      strategyHelpedAnswer: state.strategyHelpedAnswer,
      usedStrategyName: state.usedStrategyName,
      nextStepAnswer: state.nextStepAnswer,
      confidenceAfter: Number(state.confidenceAfter),
      learnedToday: state.learnedToday.trim() || null,
      newGoalId: state.newGoalId || null,
      newGoalText: state.newGoalText || null
    };

    const isEdit = !!state.existingReflection?.canEdit;

    try {
      const res = await fetch(
        isEdit
          ? `/api/student/log/reflect/${encodeURIComponent(state.entryId)}`
          : "/api/student/log/reflect",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
      const data = await res.json();
      // Schon gespeichert (Doppelklick / Retry) → wie Erfolg behandeln, damit Handoff weitergeht
      const alreadyDone =
        !data.success &&
        /bereits abgeschlossen|schon gespeichert/i.test(String(data.message || ""));
      if (!data.success && !alreadyDone) {
        state.submitting = false;
        state.errorMsg = data.message || "Speichern fehlgeschlagen.";
        render();
        return;
      }
      window.LogbuchReminders?.clearForEntry?.(state.entryId, "reflect");
      teardownAskModal();
      if (typeof window.loadMe === "function") await window.loadMe();
      // Shared-Tablet: Handoff wie beim Tagesziel – nächste Person wählen / Tablet weitergeben
      if (isSharedReflect()) {
        const members = groupMembers();
        const curOwner = Number(state.entry?.user_id);
        const saved = members.find((m) => Number(m.userId) === curOwner);
        state.groupContext = {
          ...state.groupContext,
          members: members.map((m) =>
            Number(m.userId) === curOwner ? { ...m, hasReflection: true } : m
          )
        };
        const next = nextPendingReflect(curOwner);
        if (next?.entryId) {
          state.submitting = false;
          state.personConfirmed = false;
          state.pickerFocusEntryId = next.entryId;
          state.handoffNotice = {
            savedName: saved?.displayName || "Gespeichert",
            nextUserId: Number(next.userId),
            nextEntryId: next.entryId,
            nextName: next.displayName || "nächste Person"
          };
          render();
          return;
        }
      }
      state.submitting = false;
      state.savedFeedback = buildFeedbackSentence();
      state.lernstandAsk = shouldAskLernstandInArbeit();
      render();
    } catch (err) {
      console.error(err);
      state.submitting = false;
      state.errorMsg = "Netzwerkfehler – bitte erneut versuchen.";
      render();
    }
  }

  async function init(query) {
    const q = query || new URLSearchParams(location.search);
    state.entryId = q.get("entryId") || null;
    state.practice = q.get("practice") === "1";
    state.groupContext = null;
    state.handoffNotice = null;
    state.personConfirmed = false;
    state.pickerFocusEntryId = state.entryId;
    resetReflectForm();
    state.savedFeedback = null;
    state.lernstandMark = null;
    teardownAskModal();

    const root = document.getElementById("reflect-screen-root");
    if (root) root.innerHTML = `<div class="logbuch-loading">Lade Tagesabschluss…</div>`;

    if (!state.entryId) {
      renderMissing();
      return;
    }

    try {
      const ok = await loadReflectEntry(state.entryId);
      if (!ok) {
        renderMissing();
        return;
      }
      // Shared: Person wählen bevor der Wizard startet
      if (isSharedReflect() && pendingReflectMembers().length) {
        const pending = pendingReflectMembers();
        const urlPending = pending.some((m) => String(m.entryId) === String(state.entryId));
        state.pickerFocusEntryId = urlPending
          ? state.entryId
          : pending[0].entryId;
        state.personConfirmed = false;
      } else {
        state.personConfirmed = true;
      }
      render();
    } catch (err) {
      console.error(err);
      if (root) root.innerHTML = UI().msg("Tagesabschluss konnte nicht geladen werden.");
    }
  }

  window.LogbuchReflect = { init };
})();
