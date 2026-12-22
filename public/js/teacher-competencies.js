/**
 * Lehrkraft – Nachweise planen (Nachweise anlegen & bearbeiten).
 */
(function () {
  const FALLBACK_SUBJECTS = [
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

  const DEFAULT_CHECKPOINT_TYPES = [
    { value: "klassenarbeit", label: "Klassenarbeit" },
    { value: "test", label: "Test" },
    { value: "projektabgabe", label: "Projektabgabe" },
    { value: "levelcheck", label: "Levelcheck (ohne Note)" },
    { value: "praesentation", label: "Präsentation" },
    { value: "custom", label: "Eigene Bezeichnung" }
  ];

  const state = {
    classId: null,
    subject: null,
    themaId: null,
    catalogFilterId: "",
    editCheckpointId: null,
    formDraft: {
      date: "",
      type: "klassenarbeit",
      customLabel: "",
      linked: [],
      selectableAsDayGoal: true,
      title: "",
      checkLevel: "rookie",
      aufgaben: 10,
      schwelle: 7
    },
    data: null,
    loading: false,
    saving: false,
    deleting: false,
    message: "",
    error: "",
    expandedTopicIds: new Set()
  };

  function defaultSelectableAsDayGoal(type) {
    return String(type || "") !== "levelcheck";
  }

  function clearFormDraft() {
    state.formDraft = {
      date: "",
      type: "klassenarbeit",
      customLabel: "",
      linked: [],
      selectableAsDayGoal: true,
      title: "",
      checkLevel: "rookie",
      aufgaben: 10,
      schwelle: 7
    };
  }

  function readLevelcheckDraftFields(card) {
    const aufgabenRaw = Number(card?.querySelector(".tc-lc-aufgaben")?.value);
    const schwelleRaw = Number(card?.querySelector(".tc-lc-schwelle")?.value);
    const level = String(card?.querySelector(".tc-lc-check-level")?.value || "rookie").trim();
    return {
      title: card?.querySelector(".tc-lc-title")?.value?.trim() || "",
      checkLevel:
        level === "operator" || level === "street_legend" ? level : "rookie",
      aufgaben: Number.isFinite(aufgabenRaw) && aufgabenRaw >= 1 ? Math.round(aufgabenRaw) : 10,
      schwelle: Number.isFinite(schwelleRaw) && schwelleRaw >= 1 ? Math.round(schwelleRaw) : 7
    };
  }

  function captureFormDraft(card) {
    if (!card || state.editCheckpointId) return;
    const dateEl = card.querySelector(".tc-checkpoint-date");
    const typeEl = card.querySelector(".tc-checkpoint-type");
    const customEl = card.querySelector(".tc-checkpoint-type-custom");
    const selectableEl = card.querySelector(".tc-selectable-day-goal");
    const type = typeEl?.value || "klassenarbeit";
    const lc = readLevelcheckDraftFields(card);
    state.formDraft = {
      date: dateEl?.value?.trim() || "",
      type,
      customLabel: customEl?.value?.trim() || "",
      linked: [...card.querySelectorAll(".tc-was-goal-check:checked")].map((el) => el.value),
      selectableAsDayGoal: selectableEl
        ? !!selectableEl.checked
        : defaultSelectableAsDayGoal(type),
      title: lc.title,
      checkLevel: lc.checkLevel,
      aufgaben: lc.aufgaben,
      schwelle: lc.schwelle
    };
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sameId(a, b) {
    return String(a) === String(b);
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function isoToGerman(iso) {
    const value = String(iso || "").trim();
    if (!value) return "";
    const [y, m, d] = value.split("-");
    if (!y || !m || !d) return "";
    return `${d.padStart(2, "0")}.${m.padStart(2, "0")}.${y}`;
  }

  function germanToIso(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const m = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return null;
    const d = m[1].padStart(2, "0");
    const mo = m[2].padStart(2, "0");
    const y = m[3];
    const iso = `${y}-${mo}-${d}`;
    const date = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(date.getTime())) return null;
    if (date.getFullYear() !== Number(y) || date.getMonth() + 1 !== Number(mo) || date.getDate() !== Number(d)) {
      return null;
    }
    return iso;
  }

  function subjectsList() {
    const fromApi = state.data?.subjects;
    return Array.isArray(fromApi) && fromApi.length ? fromApi : FALLBACK_SUBJECTS;
  }

  function checkpointTypeOptions() {
    return state.data?.checkpointTypeOptions?.length
      ? state.data.checkpointTypeOptions
      : DEFAULT_CHECKPOINT_TYPES;
  }

  function topicsForSubject() {
    return (state.data?.levelChecks || []).filter((lc) => lc.subject === state.subject);
  }

  function topicById(id) {
    return topicsForSubject().find((t) => sameId(t.id, id)) || null;
  }

  function ensureThemaSelection() {
    const topics = topicsForSubject();
    if (!topics.length) {
      state.themaId = null;
      return;
    }
    if (!state.themaId || !topics.some((t) => sameId(t.id, state.themaId))) {
      state.themaId = topics[0].id;
    }
  }

  function checkpointTypeHint(type) {
    if (type === "levelcheck") {
      return "Levelcheck ohne Note: genau die Was-Ziele anhaken, die abgefragt werden. Sie erscheinen im Kalender. Eine Zielnote kann dafür nicht festgelegt werden.";
    }
    if (type === "klassenarbeit" || type === "test") {
      return "Klassenarbeit oder Test: Schüler:innen legen eine Zielnote fest. Markierte Was-Ziele erscheinen im Kalender.";
    }
    if (type === "projektabgabe") {
      return "Projektabgabe zählt wie eine Klassenarbeit (Zielnote, Vergangene Arbeiten). Levelplan wählen und Was-Ziele markieren – oder alle Ziele des Levelplans auf einmal.";
    }
    return "Themen und Unterthemen aus dem Levelplan markieren – auch über mehrere Themen hinweg.";
  }

  function typeLabelFor(type, customLabel) {
    if (type === "custom" && customLabel) return customLabel;
    const match = checkpointTypeOptions().find((o) => o.value === type);
    return match?.label || "Klassenarbeit";
  }

  function normalizeType(cp) {
    const type = String(cp?.checkpointType || "klassenarbeit").trim().toLowerCase();
    if (
      type === "test" ||
      type === "projektabgabe" ||
      type === "praesentation" ||
      type === "custom" ||
      type === "levelcheck" ||
      type === "klassenarbeit"
    ) {
      return type;
    }
    return "klassenarbeit";
  }

  /** Levelpläne (Kataloge), die der Klasse für das gewählte Fach zugewiesen sind. */
  function levelplansForSubject() {
    const byId = new Map();
    const assignmentNames = new Map();
    for (const a of state.data?.assignments || []) {
      if (a.subject !== state.subject) continue;
      assignmentNames.set(String(a.catalogId), a.catalogDisplayName || a.catalogName || "Levelplan");
    }
    for (const topic of topicsForSubject()) {
      const key = topic.catalogId ? String(topic.catalogId) : "";
      if (byId.has(key)) continue;
      const label = key
        ? assignmentNames.get(key) || topic.catalogName || "Levelplan"
        : "Klassenplan (ohne Levelplan-Zuordnung)";
      byId.set(key, { id: key, label });
    }
    return [...byId.values()];
  }

  function effectiveCatalogFilter(topicIdHint) {
    const plans = levelplansForSubject();
    if (plans.length === 1) return plans[0].id;
    if (topicIdHint) {
      const topic = topicById(topicIdHint);
      const key = topic?.catalogId ? String(topic.catalogId) : "";
      if (plans.some((p) => p.id === key)) return key;
    }
    if (state.catalogFilterId && plans.some((p) => p.id === state.catalogFilterId)) {
      return state.catalogFilterId;
    }
    return "";
  }

  function checkpointById(id) {
    for (const topic of topicsForSubject()) {
      const match = (topic.checkpoints || []).find((cp) => sameId(cp.id, id));
      if (match) {
        return {
          ...match,
          topicId: topic.id,
          topicName: topic.name,
          goals: topic.goals || []
        };
      }
    }
    return null;
  }

  function linkedIdsForCheckpoint(cp, topic) {
    if (!cp) return [];
    const linked = cp.linkedSubtopicIds;
    return Array.isArray(linked) ? linked.map((id) => String(id)) : [];
  }

  function linkedGoalLabels(cp) {
    const ids = new Set(linkedIdsForCheckpoint(cp));
    const labels = [];
    for (const topic of topicsForSubject()) {
      for (const goal of topic.goals || []) {
        if (ids.has(String(goal.id))) {
          labels.push(`${topic.name}: ${goal.text}`);
        }
      }
    }
    return labels;
  }

  function isTopicExpanded(topicId, linked, goals) {
    const id = String(topicId);
    if (state.expandedTopicIds.has(id)) return true;
    return (goals || []).some((goal) => linked.has(String(goal.id)));
  }

  function renderGoalsByTopic(linked, catalogFilter = "") {
    const topics = topicsForSubject();
    const sections = topics
      .map((topic) => {
        const goals = topic.goals || [];
        if (!goals.length) return "";
        const open = isTopicExpanded(topic.id, linked, goals);
        const topicCatalog = topic.catalogId ? String(topic.catalogId) : "";
        const hiddenByPlan = catalogFilter && topicCatalog !== catalogFilter;
        const goalChecks = goals
          .map(
            (goal) => `
        <label class="tc-was-goal-item">
          <input type="checkbox" class="tc-was-goal-check" value="${escapeHtml(goal.id)}" ${linked.has(String(goal.id)) ? "checked" : ""}>
          <span>${escapeHtml(goal.text)}</span>
        </label>`
          )
          .join("");
        return `
        <details class="tc-topic-goal-group" data-topic-id="${escapeHtml(topic.id)}" data-catalog-id="${escapeHtml(topicCatalog)}" ${open ? "open" : ""} ${hiddenByPlan ? "hidden" : ""}>
          <summary class="tc-topic-goal-title">
            <span class="tc-topic-goal-name">${escapeHtml(topic.name)}</span>
          </summary>
          <div class="tc-was-goal-list">${goalChecks}</div>
        </details>`;
      })
      .filter(Boolean)
      .join("");

    return sections || `<p class="tc-goal-empty">Für dieses Fach gibt es noch keine Was-Ziele.</p>`;
  }

  function findCheckpointInAllSubjects(checkpointId) {
    for (const topic of state.data?.levelChecks || []) {
      for (const cp of topic.checkpoints || []) {
        if (sameId(cp.id, checkpointId)) {
          return {
            checkpoint: cp,
            subject: topic.subject,
            topicId: topic.id,
            topicName: topic.name
          };
        }
      }
    }
    return null;
  }

  function applyRouteParams() {
    const params = new URLSearchParams(location.search);
    const checkpointId = params.get("checkpointId");
    const classId = params.get("classId");
    const subject = params.get("subject");
    if (classId) state.classId = Number(classId);
    if (subject) state.subject = subject;
    if (checkpointId) state.editCheckpointId = checkpointId;
  }

  function clearRouteParams() {
    const hash = String(location.hash || "").replace(/^#/, "");
    const onPlanPath =
      location.pathname.includes("levelcheck-planen") ||
      location.pathname === "/teacher/levelstatus" ||
      (window.SolAuth?.isAdminShell?.() && hash === "levelcheck-planen");
    if (!onPlanPath) {
      return;
    }
    const params = new URLSearchParams(location.search);
    if (!params.has("checkpointId") && !params.has("classId") && !params.has("subject")) return;
    const clean =
      window.SolAuth?.staffToolUrl?.("/teacher/levelcheck-planen", "levelcheck-planen") ||
      "/teacher/levelcheck-planen";
    history.replaceState({ tab: "competenciesTab" }, "", clean);
  }

  function startEditCheckpoint(checkpointId) {
    const found = findCheckpointInAllSubjects(checkpointId);
    if (!found) return;
    clearFormDraft();
    state.editCheckpointId = found.checkpoint.id;
    state.subject = found.subject;
    state.themaId = found.topicId;
    state.message = "";
    state.error = "";
    render();
  }

  function openTermineTab() {
    const url =
      window.SolAuth?.staffToolUrl?.("/teacher/termine", "termine") || "/teacher/termine";
    history.pushState({ tab: "termineTab" }, "", url);
    if (typeof showTab === "function") {
      showTab("termineTab", null, { skipHistory: true });
    }
    if (window.TeacherTermine) {
      window.TeacherTermine.init();
    }
  }

  function formValues() {
    if (state.editCheckpointId) {
      const cp = checkpointById(state.editCheckpointId);
      if (!cp) return null;
      const type = normalizeType(cp);
      const checkLevel =
        cp.checkLevel === "operator" || cp.checkLevel === "street_legend"
          ? cp.checkLevel
          : "rookie";
      return {
        topicId: cp.topicId,
        date: isoToGerman(cp.checkpointDate),
        type,
        customLabel: type === "custom" ? cp.checkpointTypeLabel || "" : "",
        linked: new Set(linkedIdsForCheckpoint(cp)),
        selectableAsDayGoal:
          cp.selectableAsDayGoal == null
            ? defaultSelectableAsDayGoal(type)
            : !!cp.selectableAsDayGoal,
        title: cp.title || "",
        checkLevel,
        aufgaben: Number(cp.aufgaben) > 0 ? Number(cp.aufgaben) : 10,
        schwelle: Number(cp.schwelle) > 0 ? Number(cp.schwelle) : 7
      };
    }
    ensureThemaSelection();
    return {
      topicId: state.themaId,
      date: state.formDraft.date,
      type: state.formDraft.type,
      customLabel: state.formDraft.customLabel,
      linked: new Set(state.formDraft.linked || []),
      selectableAsDayGoal:
        state.formDraft.selectableAsDayGoal == null
          ? defaultSelectableAsDayGoal(state.formDraft.type)
          : !!state.formDraft.selectableAsDayGoal,
      title: state.formDraft.title || "",
      checkLevel:
        state.formDraft.checkLevel === "operator" ||
        state.formDraft.checkLevel === "street_legend"
          ? state.formDraft.checkLevel
          : "rookie",
      aufgaben: Number(state.formDraft.aufgaben) > 0 ? Number(state.formDraft.aufgaben) : 10,
      schwelle: Number(state.formDraft.schwelle) > 0 ? Number(state.formDraft.schwelle) : 7
    };
  }

  function renderLevelSegment(selected) {
    const levels = [
      { value: "rookie", label: "Rookie" },
      { value: "operator", label: "Operator" },
      { value: "street_legend", label: "Street Legend" }
    ];
    return `
      <div class="tc-level-segment" role="group" aria-label="Level">
        ${levels
          .map(
            (lvl) =>
              `<button type="button" class="tc-level-seg" data-level="${escapeHtml(lvl.value)}" aria-pressed="${
                lvl.value === selected ? "true" : "false"
              }">${escapeHtml(lvl.label)}</button>`
          )
          .join("")}
      </div>
      <input type="hidden" class="tc-lc-check-level" value="${escapeHtml(selected)}">`;
  }

  function primaryTopicIdFromLinked(linkedIds) {
    const idSet = new Set((linkedIds || []).map((id) => String(id)));
    for (const topic of topicsForSubject()) {
      for (const goal of topic.goals || []) {
        if (idSet.has(String(goal.id))) return topic.id;
      }
    }
    return topicsForSubject()[0]?.id || null;
  }

  function renderCheckpointForm() {
    const topics = topicsForSubject();
    if (!topics.length) {
      return `<p class="tc-empty">Für ${escapeHtml(state.subject)} noch keine Themen. Bitte zuerst unter Werkzeuge → Levelplan anlegen.</p>`;
    }

    if (state.editCheckpointId && !checkpointById(state.editCheckpointId)) {
      state.editCheckpointId = null;
    }

    ensureThemaSelection();
    const values = formValues();
    if (!values) {
      state.editCheckpointId = null;
      ensureThemaSelection();
      return renderCheckpointForm();
    }

    const isCustom = values.type === "custom";
    const isEditing = !!state.editCheckpointId;
    const typeOptions = checkpointTypeOptions()
      .map(
        (o) =>
          `<option value="${escapeHtml(o.value)}" ${o.value === values.type ? "selected" : ""}>${escapeHtml(o.label)}</option>`
      )
      .join("");

    const linked = values.linked;
    const levelplans = levelplansForSubject();
    const catalogFilter = effectiveCatalogFilter(values.topicId);
    const goalSections = renderGoalsByTopic(linked, catalogFilter);
    const levelplanOptions = [
      `<option value="" ${catalogFilter === "" ? "selected" : ""}>${levelplans.length > 1 ? "Alle Levelpläne" : "–"}</option>`,
      ...levelplans.map(
        (p) =>
          `<option value="${escapeHtml(p.id)}" ${p.id === catalogFilter ? "selected" : ""}>${escapeHtml(p.label)}</option>`
      )
    ].join("");
    const levelplanBlock = levelplans.length
      ? `
          <div class="tc-levelplan-pick">
            <label>
              Levelplan
              <select class="tc-levelplan-select">${levelplanOptions}</select>
            </label>
            <button type="button" class="tc-link-btn tc-mark-all-levelplan" ${catalogFilter ? "" : "hidden"}>
              Alle Was-Ziele dieses Levelplans markieren
            </button>
          </div>`
      : "";

    const saveLabel = typeLabelFor(
      values.type,
      isCustom ? values.customLabel || "Eigene Bezeichnung" : null
    );

    return `
      <section class="tc-form-section">
        <h3>${isEditing ? "Checkpoint bearbeiten" : "Neuen Checkpoint planen"}</h3>
        <article class="tc-levelcheck-card">
          <div class="tc-checkpoint-row">
            <label>
              Termin
              <input
                type="text"
                class="tc-checkpoint-date"
                placeholder="tt.mm.jjjj"
                inputmode="numeric"
                maxlength="10"
                value="${escapeHtml(values.date)}"
              >
            </label>
            <label>
              Art
              <select class="tc-checkpoint-type">${typeOptions}</select>
            </label>
            <label class="tc-checkpoint-custom-wrap ${isCustom ? "" : "tc-checkpoint-custom-hidden"}">
              Eigene Bezeichnung
              <input
                type="text"
                class="tc-checkpoint-type-custom"
                maxlength="80"
                placeholder="z. B. Projektprüfung"
                value="${isCustom ? escapeHtml(values.customLabel) : ""}"
                ${isCustom ? "" : "disabled"}
              >
            </label>
          </div>

          <div class="tc-levelcheck-extra ${values.type === "levelcheck" ? "" : "tc-checkpoint-custom-hidden"}">
            <div class="tc-checkpoint-row">
              <label>
                Titel
                <input
                  type="text"
                  class="tc-lc-title"
                  maxlength="120"
                  placeholder="z. B. Levelcheck 1"
                  value="${escapeHtml(values.title || "")}"
                >
              </label>
            </div>
            <div class="tc-checkpoint-row">
              <label class="tc-lc-level-label">
                Level
                ${renderLevelSegment(values.checkLevel || "rookie")}
              </label>
              <label>
                Aufgaben
                <input
                  type="number"
                  class="tc-lc-aufgaben"
                  min="1"
                  max="50"
                  step="1"
                  value="${escapeHtml(String(values.aufgaben ?? 10))}"
                >
              </label>
              <label>
                Schwelle
                <input
                  type="number"
                  class="tc-lc-schwelle"
                  min="1"
                  max="50"
                  step="1"
                  value="${escapeHtml(String(values.schwelle ?? 7))}"
                >
              </label>
            </div>
          </div>

          <label class="tc-selectable-day-goal-label">
            <input
              type="checkbox"
              class="tc-selectable-day-goal"
              ${values.selectableAsDayGoal ? "checked" : ""}
            >
            Als Tagesziel in „Mein Tag“ wählbar
          </label>
          <p class="tc-hint">
            Levelchecks sind standardmäßig aus. Nur mit Haken können Schülerinnen und Schüler diesen Termin beim Tagesziel auswählen.
          </p>

          <div class="tc-linked-block">
            ${levelplanBlock}
            <h4 class="tc-linked-title">Was-Ziele für diesen Nachweis</h4>
            <p class="tc-hint" id="tcLinkedHint">
              ${escapeHtml(checkpointTypeHint(values.type))}
            </p>
            <div class="tc-topic-goal-groups">${goalSections}</div>
          </div>

          <div class="tc-save-row">
            ${isEditing ? `<button type="button" class="tc-link-btn" id="tcNewCheckpointBtn">Neuen Checkpoint planen</button>` : ""}
            <button type="button" class="action" id="tcSaveCheckpointBtn" ${state.saving || state.deleting ? "disabled" : ""}>
              ${state.saving ? "Speichern…" : `${escapeHtml(saveLabel)} speichern`}
            </button>
            ${
              isEditing
                ? `<button type="button" class="tc-delete-btn" id="tcDeleteCheckpointBtn" ${state.saving || state.deleting ? "disabled" : ""}>
                    ${state.deleting ? "Löschen…" : "Termin löschen"}
                  </button>`
                : ""
            }
          </div>
        </article>
      </section>`;
  }

  function render() {
    const root = document.getElementById("competenciesTabRoot");
    if (!root) return;

    const existingCard = root.querySelector(".tc-levelcheck-card");
    if (existingCard && !state.editCheckpointId) {
      captureFormDraft(existingCard);
    }

    if (state.loading && !state.data) {
      root.innerHTML = `<div class="tc-loading">Lade Nachweise planen…</div>`;
      return;
    }

    if (!state.data) {
      root.innerHTML = `<div class="tc-error">${escapeHtml(state.error || "Nachweise planen konnte nicht geladen werden.")}</div>`;
      return;
    }

    const subjectOptions = subjectsList()
      .map(
        (s) =>
          `<option value="${escapeHtml(s)}" ${s === state.subject ? "selected" : ""}>${escapeHtml(s)}</option>`
      )
      .join("");

    root.innerHTML = `
      <div class="panel">
        <h2>Nachweise planen</h2>
        <p class="hint">
          Termin (tt.mm.jjjj) und Art wählen, Was-Ziele über mehrere Themen markieren – dann speichern.
          Ein Levelcheck erscheint im Kalender ohne Note; dafür kann keine Zielnote festgelegt werden.
          <button type="button" class="tc-link-btn" id="tcOpenTermineBtn">Alle Termine ansehen</button>
        </p>

        <div class="tc-toolbar">
          <label>Klasse:
            <select id="tcClassSelect"></select>
          </label>
          <label>Fach:
            <select id="tcSubjectSelect">${subjectOptions}</select>
          </label>
        </div>

        ${state.message ? `<div class="tc-msg tc-msg-ok">${escapeHtml(state.message)}</div>` : ""}
        ${state.error ? `<div class="tc-msg tc-msg-err">${escapeHtml(state.error)}</div>` : ""}

        ${renderCheckpointForm()}
      </div>`;

    bindHandlers(root);
    fillClassSelect(root);
  }

  function fillClassSelect(root) {
    const sel = root.querySelector("#tcClassSelect");
    if (!sel || !window.__tcClasses) return;
    sel.innerHTML = window.__tcClasses
      .map(
        (c) =>
          `<option value="${c.id}" ${sameId(c.id, state.classId) ? "selected" : ""}>${escapeHtml(c.name)}</option>`
      )
      .join("");
  }

  function toggleCustomField(card, show) {
    const wrap = card?.querySelector(".tc-checkpoint-custom-wrap");
    if (!wrap) return;
    wrap.classList.toggle("tc-checkpoint-custom-hidden", !show);
    const input = wrap.querySelector(".tc-checkpoint-type-custom");
    if (input) {
      input.disabled = !show;
      if (!show) input.value = "";
    }
  }

  function toggleLevelcheckFields(card, show) {
    const wrap = card?.querySelector(".tc-levelcheck-extra");
    if (!wrap) return;
    wrap.classList.toggle("tc-checkpoint-custom-hidden", !show);
  }

  function setCheckLevel(card, level) {
    const value =
      level === "operator" || level === "street_legend" ? level : "rookie";
    const hidden = card?.querySelector(".tc-lc-check-level");
    if (hidden) hidden.value = value;
    card?.querySelectorAll(".tc-level-seg").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.level === value ? "true" : "false");
    });
  }

  function resetNewForm() {
    state.editCheckpointId = null;
    clearFormDraft();
    state.message = "";
    state.error = "";
    clearRouteParams();
    render();
  }

  function bindHandlers(root) {
    root.querySelector("#tcClassSelect")?.addEventListener("change", (e) => {
      state.classId = Number(e.target.value);
      state.editCheckpointId = null;
      state.catalogFilterId = "";
      clearFormDraft();
      state.message = "";
      state.error = "";
      loadData();
    });

    root.querySelector("#tcSubjectSelect")?.addEventListener("change", (e) => {
      state.subject = e.target.value;
      state.themaId = null;
      state.catalogFilterId = "";
      state.editCheckpointId = null;
      clearFormDraft();
      state.message = "";
      state.error = "";
      render();
    });

    const card = root.querySelector(".tc-levelcheck-card");
    if (card) {
      card.querySelector(".tc-checkpoint-type")?.addEventListener("change", (e) => {
        const type = e.target.value || "klassenarbeit";
        const selectableEl = card.querySelector(".tc-selectable-day-goal");
        if (selectableEl && !state.editCheckpointId) {
          selectableEl.checked = defaultSelectableAsDayGoal(type);
        }
        captureFormDraft(card);
        toggleCustomField(card, type === "custom");
        toggleLevelcheckFields(card, type === "levelcheck");
        updateSaveButtonLabel(card);
      });

      card.querySelector(".tc-checkpoint-type-custom")?.addEventListener("input", () => {
        captureFormDraft(card);
        updateSaveButtonLabel(card);
      });

      card.querySelector(".tc-checkpoint-date")?.addEventListener("input", () => {
        captureFormDraft(card);
      });

      card.querySelector(".tc-lc-title")?.addEventListener("input", () => {
        captureFormDraft(card);
      });
      card.querySelector(".tc-lc-aufgaben")?.addEventListener("input", () => {
        captureFormDraft(card);
      });
      card.querySelector(".tc-lc-schwelle")?.addEventListener("input", () => {
        captureFormDraft(card);
      });
      card.querySelectorAll(".tc-level-seg").forEach((btn) => {
        btn.addEventListener("click", () => {
          setCheckLevel(card, btn.dataset.level);
          captureFormDraft(card);
        });
      });

      card.querySelector(".tc-selectable-day-goal")?.addEventListener("change", () => {
        captureFormDraft(card);
      });

      card.querySelectorAll(".tc-was-goal-check").forEach((el) => {
        el.addEventListener("change", () => captureFormDraft(card));
      });

      const levelplanSelect = card.querySelector(".tc-levelplan-select");
      const markAllBtn = card.querySelector(".tc-mark-all-levelplan");
      const applyLevelplanFilter = () => {
        const catalogId = levelplanSelect?.value || "";
        state.catalogFilterId = catalogId;
        card.querySelectorAll(".tc-topic-goal-group").forEach((details) => {
          const match = !catalogId || (details.dataset.catalogId || "") === catalogId;
          details.hidden = !match;
        });
        if (markAllBtn) markAllBtn.hidden = !catalogId;
      };
      levelplanSelect?.addEventListener("change", applyLevelplanFilter);
      markAllBtn?.addEventListener("click", () => {
        const catalogId = levelplanSelect?.value || "";
        if (!catalogId) return;
        card.querySelectorAll(".tc-topic-goal-group").forEach((details) => {
          if ((details.dataset.catalogId || "") !== catalogId) return;
          details.open = true;
          details.querySelectorAll(".tc-was-goal-check").forEach((el) => {
            el.checked = true;
          });
        });
        captureFormDraft(card);
      });

      card.querySelectorAll(".tc-topic-goal-group").forEach((details) => {
        details.addEventListener("toggle", () => {
          const topicId = details.dataset.topicId;
          if (!topicId) return;
          if (details.open) state.expandedTopicIds.add(String(topicId));
          else state.expandedTopicIds.delete(String(topicId));
        });
      });

      card.querySelector("#tcSaveCheckpointBtn")?.addEventListener("click", () => {
        saveCheckpoint();
      });

      card.querySelector("#tcDeleteCheckpointBtn")?.addEventListener("click", () => {
        deleteCheckpoint();
      });

      card.querySelector("#tcNewCheckpointBtn")?.addEventListener("click", resetNewForm);
    }

    root.querySelector("#tcOpenTermineBtn")?.addEventListener("click", openTermineTab);
  }

  function updateSaveButtonLabel(card) {
    const btn = card?.querySelector("#tcSaveCheckpointBtn");
    const typeEl = card?.querySelector(".tc-checkpoint-type");
    const customEl = card?.querySelector(".tc-checkpoint-type-custom");
    const hint = card?.querySelector("#tcLinkedHint");
    if (!btn || !typeEl) return;
    const type = typeEl.value || "klassenarbeit";
    const label = typeLabelFor(
      type,
      type === "custom" ? customEl?.value?.trim() || "Eigene Bezeichnung" : null
    );
    btn.textContent = `${label} speichern`;
    if (hint) {
      hint.textContent = checkpointTypeHint(type);
    }
  }

  function readCheckpointPayload() {
    const card = document.querySelector(".tc-levelcheck-card");
    if (!card) return null;

    const dateEl = card.querySelector(".tc-checkpoint-date");
    const typeEl = card.querySelector(".tc-checkpoint-type");
    const customEl = card.querySelector(".tc-checkpoint-type-custom");
    const checkpointType = typeEl?.value || "klassenarbeit";
    const dateRaw = dateEl?.value?.trim() || "";
    const checkpointDate = germanToIso(dateRaw);
    const linkedSubtopicIds = [...card.querySelectorAll(".tc-was-goal-check:checked")].map(
      (el) => el.value
    );
    const selectableEl = card.querySelector(".tc-selectable-day-goal");
    const catalogId = card.querySelector(".tc-levelplan-select")?.value || "";
    const lc = readLevelcheckDraftFields(card);

    return {
      catalogId,
      levelCheckId: primaryTopicIdFromLinked(linkedSubtopicIds),
      checkpointDate,
      dateRaw,
      checkpointType,
      checkpointTypeLabel: checkpointType === "custom" ? customEl?.value?.trim() || "" : null,
      linkedSubtopicIds,
      selectableAsDayGoal: selectableEl
        ? !!selectableEl.checked
        : defaultSelectableAsDayGoal(checkpointType),
      title: lc.title,
      checkLevel: lc.checkLevel,
      aufgaben: lc.aufgaben,
      schwelle: lc.schwelle
    };
  }

  async function saveCheckpoint() {
    const payload = readCheckpointPayload();
    if (!payload) return;

    if (!payload.dateRaw) {
      state.error = "Bitte ein Datum im Format tt.mm.jjjj eingeben.";
      render();
      return;
    }
    if (!payload.checkpointDate) {
      state.error = "Ungültiges Datum – bitte tt.mm.jjjj verwenden.";
      render();
      return;
    }
    if (window.LogbuchDate?.isHolidayOrBreak?.(payload.checkpointDate)) {
      const ok = window.confirm(
        "Dieses Datum liegt in den Ferien oder an einem Feiertag in Baden-Württemberg. Trotzdem speichern?"
      );
      if (!ok) return;
    }
    if (payload.checkpointType === "custom" && !payload.checkpointTypeLabel) {
      state.error = "Bitte eine eigene Bezeichnung eingeben.";
      render();
      return;
    }
    if (payload.checkpointType === "levelcheck" && !payload.linkedSubtopicIds.length) {
      state.error = "Bitte markiere die Was-Ziele, die im Levelcheck abgefragt werden.";
      render();
      return;
    }

    state.saving = true;
    state.error = "";
    try {
      const isEdit = !!state.editCheckpointId;
      const url = isEdit
        ? `/api/teacher/levelcheck-checkpoints/${encodeURIComponent(state.editCheckpointId)}`
        : "/api/teacher/levelcheck-checkpoints";
      const body = {
        classId: state.classId,
        subject: state.subject,
        levelCheckId: payload.levelCheckId,
        catalogId: payload.catalogId || null,
        checkpointDate: payload.checkpointDate,
        checkpointType: payload.checkpointType,
        checkpointTypeLabel: payload.checkpointTypeLabel,
        linkedSubtopicIds: payload.linkedSubtopicIds,
        selectableAsDayGoal: payload.selectableAsDayGoal
      };
      if (payload.checkpointType === "levelcheck") {
        body.title = payload.title || null;
        body.checkLevel = payload.checkLevel || "rookie";
        body.aufgaben = payload.aufgaben;
        body.schwelle = payload.schwelle;
      }
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      state.saving = false;
      if (!data.success) {
        state.error = data.message || "Speichern fehlgeschlagen.";
        render();
        return;
      }
      const cp = data.checkpoint || {};
      state.message = `${cp.checkpointTypeLabel || "Checkpoint"} gespeichert · ${cp.checkpointDateLabel || isoToGerman(payload.checkpointDate)} · ${payload.linkedSubtopicIds.length} Was-Ziel(e)`;
      state.editCheckpointId = null;
      clearFormDraft();
      clearRouteParams();
      await loadData();
    } catch (err) {
      console.error(err);
      state.saving = false;
      state.error = "Netzwerkfehler beim Speichern.";
      render();
    }
  }

  async function deleteCheckpoint() {
    if (!state.editCheckpointId || state.deleting || state.saving) return;
    const cp = checkpointById(state.editCheckpointId);
    const label = cp
      ? `${isoToGerman(cp.checkpointDate)} · ${typeLabelFor(cp.checkpointType, cp.checkpointTypeLabel)}`
      : "diesen Termin";
    if (!confirm(`Termin wirklich löschen?\n\n${label}`)) return;

    state.deleting = true;
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch(
        `/api/teacher/levelcheck-checkpoints/${encodeURIComponent(state.editCheckpointId)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      state.deleting = false;
      if (!res.ok || !data.success) {
        state.error = data.message || "Löschen fehlgeschlagen.";
        render();
        return;
      }
      state.message = data.message || "Termin gelöscht.";
      state.editCheckpointId = null;
      clearFormDraft();
      clearRouteParams();
      await loadData();
    } catch (err) {
      console.error(err);
      state.deleting = false;
      state.error = "Netzwerkfehler beim Löschen.";
      render();
    }
  }

  async function loadData() {
    if (!state.classId) return;

    state.loading = true;
    if (!state.data) render();

    try {
      const params = new URLSearchParams({ classId: String(state.classId) });
      const res = await fetch(`/api/teacher/levelchecks?${params}`);
      const payload = await res.json();

      if (!res.ok) {
        state.loading = false;
        state.data = null;
        state.error = payload.error || "Laden fehlgeschlagen.";
        render();
        return;
      }

      state.data = payload;
      if (!state.subject || !subjectsList().includes(state.subject)) {
        state.subject = subjectsList()[0] || null;
      }
      if (state.editCheckpointId) {
        const found = findCheckpointInAllSubjects(state.editCheckpointId);
        if (found) {
          state.subject = found.subject;
          state.themaId = found.topicId;
        } else {
          state.editCheckpointId = null;
        }
      }
      state.loading = false;
      state.error = "";
      try {
        render();
      } catch (renderErr) {
        console.error(renderErr);
        state.error = "Anzeige konnte nicht geladen werden.";
        const root = document.getElementById("competenciesTabRoot");
        if (root) {
          root.innerHTML = `<div class="tc-error">${escapeHtml(state.error)}</div>`;
        }
      }
    } catch (err) {
      console.error(err);
      state.loading = false;
      state.data = null;
      state.error = "Netzwerkfehler beim Laden.";
      render();
    }
  }

  async function loadClasses() {
    const r = await fetch("/api/class");
    const payload = await r.json();
    if (!r.ok || !Array.isArray(payload)) {
      throw new Error(payload?.error || "Klassen konnten nicht geladen werden.");
    }
    window.__tcClasses = payload;
    return payload;
  }

  async function init() {
    applyRouteParams();
    state.message = "";
    state.error = "";

    const root = document.getElementById("competenciesTabRoot");
    if (root) root.innerHTML = `<div class="tc-loading">Lade Nachweise planen…</div>`;

    try {
      const classes = await loadClasses();
      if (!classes.length) {
        if (root) {
          root.innerHTML = `<div class="tc-empty">Bitte zuerst eine Klasse anlegen (Menü „Klassen & Schüler“).</div>`;
        }
        return;
      }

      if (!state.classId || !classes.some((c) => sameId(c.id, state.classId))) {
        state.classId = Number(classes[0].id);
      }

      await loadData();
    } catch (err) {
      console.error(err);
      if (root) {
        root.innerHTML = `<div class="tc-error">${escapeHtml(err.message || "Fehler beim Laden.")}</div>`;
      }
    }
  }

  window.TeacherCompetencies = { init, startEditCheckpoint };
})();
