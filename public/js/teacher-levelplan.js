/**
 * Lehrkraft – Levelplan (Kataloge nach Klassenstufe ansehen, bearbeiten/ergänzen, zuweisen, löschen).
 */
(function () {
  const GRADE_LEVELS = ["5", "6", "7", "8", "9", "10"];
  const DEFAULT_LEVEL_TIERS = [
    { id: "unterthema", label: "Unterthema" },
    { id: "rookie", label: "Rookie" },
    { id: "operator", label: "Operator" },
    { id: "street_legend", label: "Street Legend" }
  ];

  const state = {
    gradeLevel: "9",
    catalogId: null,
    subject: null,
    catalogs: [],
    sharedCatalogs: [],
    detail: null,
    classes: [],
    levelTiers: DEFAULT_LEVEL_TIERS,
    assignClassId: null,
    loading: false,
    assigning: false,
    savingActiveLevels: false,
    deleting: false,
    deletingTopicId: null,
    deletingGoalId: null,
    movingGoalId: null,
    syncingTraining: false,
    sharing: false,
    copyingId: null,
    // Inline-Editor: { type: "goal-add"|"goal-edit"|"topic-add"|"topic-rename", topicId?, goalId?, draft }
    editor: null,
    savingEditor: false,
    message: "",
    error: ""
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function friendlyError(message) {
    const raw = String(message || "");
    if (raw === "Forbidden" || /keine berechtigung/i.test(raw)) {
      return "Sitzung abgelaufen oder noch nicht bereit – bitte Seite neu laden oder erneut einloggen.";
    }
    return raw || "Fehler beim Laden.";
  }

  function sameId(a, b) {
    return String(a) === String(b);
  }

  function catalogLabel(c) {
    if (!c) return "Levelplan";
    const topics = Array.isArray(c.topicNames) ? c.topicNames.filter(Boolean) : [];
    if (topics.length === 1) return topics[0];
    if (topics.length > 1) return `${c.name || "Levelplan"} (${topics.length} Themen)`;
    return c.displayName || c.name || "Levelplan";
  }

  function subjectsInCatalog() {
    const checks = state.detail?.levelChecks || [];
    const fromChecks = [...new Set(checks.map((c) => c.subject).filter(Boolean))];
    const all = state.detail?.subjects || [];
    return fromChecks.length ? fromChecks : all;
  }

  function topicsForSubject() {
    return (state.detail?.levelChecks || []).filter((lc) => lc.subject === state.subject);
  }

  function assignmentsForSubject() {
    return (state.detail?.assignments || []).filter((a) => a.subject === state.subject);
  }

  function ensureSelections() {
    if (!state.catalogId || !state.catalogs.some((c) => sameId(c.id, state.catalogId))) {
      state.catalogId = state.catalogs[0]?.id || null;
    }
    const subjects = subjectsInCatalog();
    if (!state.subject || !subjects.includes(state.subject)) {
      state.subject = subjects[0] || null;
    }
    const preferred = window.TeacherClass?.resolve?.(state.classes) || window.AdminContext?.current?.();
    const preferredId = preferred?.id || preferred?.classId || null;
    if (preferredId && state.classes.some((c) => sameId(c.id, preferredId))) {
      state.assignClassId = preferredId;
    } else if (
      !state.assignClassId ||
      !state.classes.some((c) => sameId(c.id, state.assignClassId))
    ) {
      state.assignClassId = state.classes[0]?.id || null;
    }
  }

  function selectedClass() {
    return state.classes.find((c) => sameId(c.id, state.assignClassId)) || null;
  }

  function classActiveLevelIds(cls) {
    const raw = cls?.activeLevels;
    const ids = Array.isArray(raw)
      ? raw.map((t) => (typeof t === "string" ? t : t?.id)).filter(Boolean)
      : [];
    const known = state.levelTiers.map((t) => t.id);
    const filtered = known.filter((id) => ids.includes(id));
    return filtered.length ? filtered : [...known];
  }

  function renderActiveLevelsPanel() {
    const cls = selectedClass();
    if (!cls) return "";
    const active = new Set(classActiveLevelIds(cls));
    const tiers = state.levelTiers.length ? state.levelTiers : DEFAULT_LEVEL_TIERS;
    const checks = tiers
      .map(
        (t) => `
        <label class="lp-level-check">
          <input type="checkbox" data-lp-active-level="${escapeHtml(t.id)}" ${
            active.has(t.id) ? "checked" : ""
          } ${state.savingActiveLevels ? "disabled" : ""}>
          <span>${escapeHtml(t.label)}</span>
        </label>`
      )
      .join("");
    return `
      <div class="kr-levels-panel" style="margin-top:1.2em" data-lp-active-levels>
        <h3>Aktive Level für ${escapeHtml(cls.name)}</h3>
        <p class="hint">
          Schüler:innen sehen nur die angehakten Spalten (mindestens eine):
          <b>Unterthema</b> = Lernstand am Unterthema (z.&nbsp;B. Physik),
          dazu optional Rookie / Operator / Street Legend.
          Der Katalog behält alle Texte – du blendest Spalten nur für die Klasse aus.
        </p>
        <div class="lp-level-checks">${checks}</div>
        <div class="lp-form-actions" style="margin-top:.75em">
          <button type="button" class="kr-practice-btn" id="lpSaveActiveLevels" ${
            state.savingActiveLevels ? "disabled" : ""
          }>
            ${state.savingActiveLevels ? "Speichern…" : "Level speichern"}
          </button>
        </div>
      </div>`;
  }

  function isEditor(type, key) {
    const ed = state.editor;
    if (!ed || ed.type !== type) return false;
    if (type === "goal-edit") return sameId(ed.goalId, key);
    if (type === "goal-add" || type === "topic-rename") return sameId(ed.topicId, key);
    return true;
  }

  function renderGoalForm(heading, saveLabel) {
    const d = state.editor?.draft || {};
    const dis = state.savingEditor ? "disabled" : "";
    return `
      <div class="lp-form" data-lp-form="goal">
        <strong>${escapeHtml(heading)}</strong>
        <label>Unterthema
          <input type="text" maxlength="300" data-lp-field="text" value="${escapeHtml(d.text || "")}" placeholder="z. B. Potenzen berechnen" ${dis}>
        </label>
        <div class="lp-form-grid">
          <label>Rookie – Was-Ziel
            <textarea data-lp-field="rookie" maxlength="500" placeholder="Ich kann …" ${dis}>${escapeHtml(d.rookie || "")}</textarea>
          </label>
          <label>Operator – Was-Ziel
            <textarea data-lp-field="operator" maxlength="500" placeholder="Ich kann …" ${dis}>${escapeHtml(d.operator || "")}</textarea>
          </label>
          <label>Street Legend – Was-Ziel
            <textarea data-lp-field="streetLegend" maxlength="500" placeholder="Ich kann …" ${dis}>${escapeHtml(d.streetLegend || "")}</textarea>
          </label>
        </div>
        <label>Training-Schlüssel
          <input type="text" maxlength="40" data-lp-field="trainingWz" value="${escapeHtml(d.trainingWz || "")}" placeholder="z. B. qg-06" autocomplete="off" spellcheck="false" ${dis}>
        </label>
        <label>Lernstrategien fürs Thema
          <textarea data-lp-field="strategien" maxlength="800" placeholder="Eine Strategie pro Zeile, z. B. Steigungsdreieck einzeichnen" ${dis}>${escapeHtml(d.strategien || "")}</textarea>
        </label>
        <p class="hint">Was-Ziel im Trainingscenter, zum Beispiel <code>qg-06</code>. Leer lassen, wenn der Name schon bekannt ist – „Fit für die Klassenarbeit?“ wird dann automatisch qg-06.</p>
        <div class="lp-form-actions">
          <button type="button" class="kr-practice-btn" data-lp-save-editor ${dis}>${state.savingEditor ? "Speichern…" : escapeHtml(saveLabel)}</button>
          <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-cancel-editor ${dis}>Abbrechen</button>
        </div>
      </div>`;
  }

  function renderNameForm(heading, placeholder, saveLabel) {
    const d = state.editor?.draft || {};
    const dis = state.savingEditor ? "disabled" : "";
    return `
      <div class="lp-form" data-lp-form="name">
        <label>${escapeHtml(heading)}
          <input type="text" maxlength="120" data-lp-field="name" value="${escapeHtml(d.name || "")}" placeholder="${escapeHtml(placeholder)}" ${dis}>
        </label>
        <div class="lp-form-actions">
          <button type="button" class="kr-practice-btn" data-lp-save-editor ${dis}>${state.savingEditor ? "Speichern…" : escapeHtml(saveLabel)}</button>
          <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-cancel-editor ${dis}>Abbrechen</button>
        </div>
      </div>`;
  }

  function renderTopics() {
    const topics = topicsForSubject();
    if (!state.catalogId) {
      return `<div class="tc-empty"><p>Noch kein Levelplan für Klassenstufe ${escapeHtml(state.gradeLevel)}.</p><p class="hint">Importiere einen Plan oben auf dieser Seite – dabei „Neuer Levelplan“ wählen.</p></div>`;
    }

    const topicHtml = topics
      .map((topic) => {
        const goals = topic.goals || [];
        const rows = goals
          .map((g, index) => {
            if (isEditor("goal-edit", g.id)) {
              return `<tr><td colspan="6">${renderGoalForm("Unterthema bearbeiten", "Änderungen speichern")}</td></tr>`;
            }
            const moving = state.movingGoalId === String(g.id);
            const canUp = index > 0;
            const canDown = index < goals.length - 1;
            const wz = String(g.trainingWz || "").trim();
            return `
          <tr>
            <td>${escapeHtml(g.text)}${g.active === false ? " · ausgeschaltet" : ""}</td>
            <td>${escapeHtml(g.rookieGoalText || "–")}</td>
            <td>${escapeHtml(g.operatorGoalText || "–")}</td>
            <td>${escapeHtml(g.streetLegendGoalText || "–")}</td>
            <td><code class="lp-wz ${wz ? "lp-wz--ok" : "lp-wz--miss"}" title="Trainingscenter-Kennung">${escapeHtml(wz || "—")}</code></td>
            <td>
              <div class="lp-row-actions">
                <button type="button" class="kr-practice-btn kr-practice-btn--ghost lp-move-btn" data-lp-move-goal="${escapeHtml(g.id)}" data-lp-move-dir="up" title="Nach oben" ${
                  !canUp || moving || state.movingGoalId ? "disabled" : ""
                }>↑</button>
                <button type="button" class="kr-practice-btn kr-practice-btn--ghost lp-move-btn" data-lp-move-goal="${escapeHtml(g.id)}" data-lp-move-dir="down" title="Nach unten" ${
                  !canDown || moving || state.movingGoalId ? "disabled" : ""
                }>↓</button>
                <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-edit-goal="${escapeHtml(g.id)}" title="Dieses Unterthema bearbeiten">Bearbeiten</button>
                <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-toggle-goal="${escapeHtml(g.id)}" data-lp-active="${g.active === false ? "0" : "1"}">${g.active === false ? "Einschalten" : "Ausschalten"}</button>
                <button type="button" class="tc-delete-btn" data-lp-del-goal="${escapeHtml(g.id)}" title="Dieses Unterthema löschen" ${
                  state.deletingGoalId === String(g.id) || state.movingGoalId ? "disabled" : ""
                }>${state.deletingGoalId === String(g.id) ? "Löschen…" : "Löschen"}</button>
              </div>
            </td>
          </tr>`;
          })
          .join("");

        const renaming = isEditor("topic-rename", topic.id);
        const adding = isEditor("goal-add", topic.id);

        return `
        <div class="lpi-preview-wrap" style="margin-top:1em">
          <div class="wg-topic-head">
            <div>
              <h3>${escapeHtml(topic.name)}</h3>
              <p class="hint">${goals.length} Unterthemen · Vorbereitung ab ${Number(topic.prepSchoolDays) || 5} Schultagen vor der Klassenarbeit
                <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-prep-days="${escapeHtml(topic.id)}">ändern</button>
              </p>
            </div>
            <div class="lp-topic-actions">
              <button type="button" class="kr-practice-btn" data-lp-add-goal="${escapeHtml(topic.id)}">+ Unterthema hinzufügen</button>
              <button type="button" class="kr-practice-btn kr-practice-btn--ghost" data-lp-rename-topic="${escapeHtml(topic.id)}">Thema umbenennen</button>
              <button type="button" class="tc-delete-btn tc-topic-delete-btn" data-lp-del-topic="${escapeHtml(topic.id)}" ${
                state.deletingTopicId === String(topic.id) ? "disabled" : ""
              }>
                ${state.deletingTopicId === String(topic.id) ? "Löschen…" : "Thema löschen"}
              </button>
            </div>
          </div>
          ${renaming ? renderNameForm("Neuer Name des Themas", "Themenname", "Umbenennen") : ""}
          ${
            goals.length
              ? `<div class="lpi-table-scroll">
            <table class="lpi-table">
              <thead>
                <tr>
                  <th>Unterthema</th>
                  <th>Rookie</th>
                  <th>Operator</th>
                  <th>Street Legend</th>
                  <th>Training</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`
              : adding
                ? ""
                : `<p class="hint">Noch keine Unterthemen – füge das erste mit „+ Unterthema hinzufügen“ hinzu.</p>`
          }
          ${adding ? renderGoalForm("Neues Unterthema", "Unterthema hinzufügen") : ""}
        </div>`;
      })
      .join("");

    const subjectLabel = state.subject || "dieses Fach";
    const emptyHint = topics.length
      ? ""
      : `<div class="tc-empty"><p>Für ${escapeHtml(subjectLabel)} gibt es in diesem Plan noch keine Themen.</p></div>`;
    const addTopic = isEditor("topic-add")
      ? renderNameForm(`Neues Thema in ${subjectLabel}`, "z. B. Potenzen und Wurzeln", "Thema anlegen")
      : `<button type="button" class="kr-practice-btn" data-lp-add-topic ${state.subject ? "" : "disabled"}>+ Neues Thema in ${escapeHtml(subjectLabel)}</button>`;

    return `${emptyHint}${topicHtml}<div class="lp-add-topic">${addTopic}</div>`;
  }

  function renderShareToggle() {
    if (!state.catalogId || state.detail?.canManage === false) return "";
    const shared = !!(state.detail?.catalog?.isShared ?? state.catalogs.find((c) => sameId(c.id, state.catalogId))?.isShared);
    return `
      <div class="kr-levels-panel" style="margin-top:1em">
        <h3>Mit Kolleg:innen teilen</h3>
        <p class="hint">
          Geteilte Pläne erscheinen bei anderen Lehrkräften unter „Von Kolleg:innen übernehmen“.
          Sie können eine <b>eigene Kopie</b> anlegen – dein Original bleibt unverändert.
        </p>
        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
          <input type="checkbox" id="lpShareToggle" ${shared ? "checked" : ""} ${state.sharing ? "disabled" : ""} />
          <span>${shared ? "Geteilt – Kolleg:innen können kopieren" : "Nicht geteilt"}</span>
        </label>
      </div>`;
  }

  function renderSharedCatalogs() {
    const list = state.sharedCatalogs || [];
    if (!list.length) {
      return `
        <div class="kr-levels-panel" style="margin-top:1em">
          <h3>Von Kolleg:innen übernehmen</h3>
          <p class="hint">Für Klasse ${escapeHtml(state.gradeLevel)} sind gerade keine geteilten Pläne sichtbar. Kolleg:innen können ihren Plan unter „Mit Kolleg:innen teilen“ freigeben.</p>
        </div>`;
    }
    const rows = list
      .map((c) => {
        const by = c.creatorName ? ` von ${escapeHtml(c.creatorName)}` : "";
        const topics = Array.isArray(c.topicNames) ? c.topicNames.filter(Boolean) : [];
        const topicHint = topics.length
          ? topics.slice(0, 3).map(escapeHtml).join(" · ") + (topics.length > 3 ? " …" : "")
          : `${c.topicCount || 0} Themen`;
        const busy = state.copyingId && sameId(state.copyingId, c.id);
        return `
          <li class="lp-shared-item">
            <div>
              <strong>${escapeHtml(c.displayName || c.name)}</strong>
              <p class="hint" style="margin:4px 0 0">${topicHint}${by}</p>
            </div>
            <button type="button" class="action lp-copy-shared" data-copy-id="${escapeHtml(c.id)}" ${
              state.copyingId ? "disabled" : ""
            }>${busy ? "Kopiere…" : "Als Kopie übernehmen"}</button>
          </li>`;
      })
      .join("");
    return `
      <div class="kr-levels-panel" style="margin-top:1em">
        <h3>Von Kolleg:innen übernehmen</h3>
        <p class="hint">Diese Pläne wurden geteilt. „Als Kopie übernehmen“ legt einen eigenen Plan an – den kannst du danach bearbeiten und deiner Klasse zuweisen.</p>
        <ul class="lp-shared-list">${rows}</ul>
      </div>
      <style>
        .lp-shared-list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}
        .lp-shared-item{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;padding:12px 14px;border-radius:12px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.45)}
      </style>`;
  }

  function renderActiveBanner() {
    if (!state.catalogId) return "";
    const assigned = [...new Set((state.detail?.assignments || []).map((a) => a.className).filter(Boolean))];
    const where = assigned.length
      ? `Dieser Plan ist <b>aktiv</b> für ${assigned.map(escapeHtml).join(", ")}. `
      : "";
    return `<div class="lp-banner">
      ${where}Du kannst ihn <b>jederzeit direkt bearbeiten</b>: Themen und Unterthemen ergänzen, umbenennen oder Ziele ändern –
      du musst den Plan nicht neu anlegen. Änderungen sehen die Schüler:innen sofort.
      <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px">
        <button type="button" class="kr-practice-btn kr-practice-btn--ghost" id="lpAppendImportBtn">Mehrere per Text ergänzen (Import)</button>
        <button type="button" class="kr-practice-btn" id="lpSyncTrainingBtn" ${
          state.syncingTraining ? "disabled" : ""
        }>${state.syncingTraining ? "Trainings-IDs…" : "Trainings-IDs jetzt setzen"}</button>
      </div>
      <p class="hint" style="margin:.5em 0 0">Spalte „Training“: z.&nbsp;B. <code>qg-01</code> = Binomische Formeln im Trainingscenter. Fehlt die Kennung, führt „Training starten“ nicht zur Station.</p>
    </div>`;
  }

  function renderAssignments() {
    const list = assignmentsForSubject();
    if (!list.length) {
      return `<p class="hint" style="margin-top:.6em">Noch keiner Klasse für ${escapeHtml(state.subject || "dieses Fach")} zugewiesen.</p>`;
    }
    return `
      <ul class="hint" style="margin:.6em 0 0;padding-left:1.2em">
        ${list.map((a) => `<li><b>${escapeHtml(a.className)}</b> · ${escapeHtml(a.subject)}</li>`).join("")}
      </ul>`;
  }

  function render() {
    const root = document.getElementById("levelplanTabRoot");
    if (!root) return;

    if (state.loading && !state.catalogs.length && !state.detail) {
      root.innerHTML = `<div class="tc-loading">Lade Levelplan…</div>`;
      return;
    }

    ensureSelections();

    const gradeOptions = GRADE_LEVELS.map(
      (g) =>
        `<option value="${escapeHtml(g)}" ${String(g) === String(state.gradeLevel) ? "selected" : ""}>Klasse ${escapeHtml(g)}</option>`
    ).join("");

    const catalogOptions = state.catalogs
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${sameId(c.id, state.catalogId) ? "selected" : ""}>${escapeHtml(catalogLabel(c))}</option>`
      )
      .join("");

    const subjectOptions = subjectsInCatalog()
      .map(
        (s) =>
          `<option value="${escapeHtml(s)}" ${s === state.subject ? "selected" : ""}>${escapeHtml(s)}</option>`
      )
      .join("");

    const classOptions = state.classes
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${sameId(c.id, state.assignClassId) ? "selected" : ""}>${escapeHtml(c.name)}</option>`
      )
      .join("");

    const canAssign =
      state.catalogId && state.subject && state.assignClassId && !state.assigning && !state.deleting;

    root.innerHTML = `
      <div class="panel">
        <h2>Levelplan</h2>
        <p class="hint">
          Hier siehst du <b>deine</b> Levelpläne. Du kannst sie bearbeiten, der Klasse zuweisen, löschen oder
          <b>mit Kolleg:innen teilen</b> – die können dann eine eigene Kopie anlegen.
          Neue Pläne: oben auf dieser Seite importieren.
        </p>

        <div class="tc-toolbar">
          <label>Klassenstufe:
            <select id="lpGradeSelect">${gradeOptions}</select>
          </label>
          <label>Levelplan:
            <select id="lpCatalogSelect" ${state.catalogs.length ? "" : "disabled"}>
              ${catalogOptions || `<option value="">— kein Plan —</option>`}
            </select>
          </label>
          <label>Fach:
            <select id="lpSubjectSelect" ${subjectOptions ? "" : "disabled"}>
              ${subjectOptions || `<option value="">—</option>`}
            </select>
          </label>
          ${
            state.catalogId && (state.detail?.canManage !== false)
              ? `<button type="button" class="tc-delete-btn tc-topic-delete-btn" id="lpDeleteCatalogBtn" ${
                  state.deleting ? "disabled" : ""
                }>${state.deleting ? "Löschen…" : "Levelplan löschen"}</button>`
              : ""
          }
        </div>

        ${state.message ? `<div class="tc-msg tc-msg-ok">${escapeHtml(state.message)}</div>` : ""}
        ${state.error ? `<div class="tc-msg tc-msg-err">${escapeHtml(state.error)}</div>` : ""}
        ${
          !state.catalogs.length && !state.loading
            ? `<div class="tc-empty">
                <p>Noch kein eigener Levelplan für Klasse ${escapeHtml(state.gradeLevel)}.</p>
                <p style="margin-top:12px">
                  <a class="action" href="#levelplanImportTabRoot">Levelplan jetzt importieren →</a>
                </p>
              </div>`
            : ""
        }

        ${renderShareToggle()}
        ${renderSharedCatalogs()}
        ${renderActiveBanner()}

        ${
          state.catalogId
            ? `<div class="kr-levels-panel" style="margin-top:1.2em">
          <h3>Klasse zuweisen</h3>
          <p class="hint">Die Klasse kann mehrere Levelpläne für dasselbe Fach haben.</p>
          <div class="tc-toolbar" style="align-items:flex-end;gap:.6em;flex-wrap:wrap">
            <label>Klasse:
              <select id="lpAssignClass">${classOptions || `<option value="">—</option>`}</select>
            </label>
            <button type="button" class="kr-practice-btn" id="lpAssignBtn" ${canAssign ? "" : "disabled"}>
              ${state.assigning ? "Speichern…" : "Dieser Klasse zuweisen"}
            </button>
            <button type="button" class="kr-practice-btn kr-practice-btn--ghost" id="lpUnassignBtn" ${canAssign ? "" : "disabled"}>
              Zuweisung entfernen
            </button>
          </div>
          ${renderAssignments()}
        </div>
        ${renderActiveLevelsPanel()}`
            : ""
        }

        ${state.loading && state.catalogId ? `<div class="tc-loading" style="margin-top:1em">Lade Themen…</div>` : renderTopics()}
      </div>`;

    bindHandlers(root);
  }

  function startEditor(editor) {
    state.editor = editor;
    state.message = "";
    state.error = "";
    render();
    const first = document.querySelector("#levelplanTabRoot [data-lp-field]");
    if (first) first.focus();
  }

  function readDraftFromDom(root) {
    if (!state.editor) return;
    root.querySelectorAll("[data-lp-field]").forEach((el) => {
      state.editor.draft[el.dataset.lpField] = el.value;
    });
  }

  async function saveEditor() {
    const ed = state.editor;
    if (!ed || state.savingEditor || !state.catalogId) return;
    const d = ed.draft || {};
    const base = `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}`;
    let url;
    let method = "POST";
    let body;

    if (ed.type === "topic-add") {
      url = `${base}/topics`;
      body = { subject: state.subject, name: String(d.name || "").trim() };
      if (!body.name) return fail("Bitte einen Namen für das Thema eingeben.");
    } else if (ed.type === "topic-rename") {
      url = `${base}/topics/${encodeURIComponent(ed.topicId)}`;
      method = "PATCH";
      body = { name: String(d.name || "").trim() };
      if (!body.name) return fail("Bitte einen Namen eingeben.");
    } else {
      body = {
        text: String(d.text || "").trim(),
        rookieGoalText: String(d.rookie || "").trim(),
        operatorGoalText: String(d.operator || "").trim(),
        streetLegendGoalText: String(d.streetLegend || "").trim(),
        trainingWz: String(d.trainingWz || "").trim(),
        strategien: String(d.strategien || "")
          .split(/\n/)
          .map((s) => s.trim())
          .filter(Boolean)
      };
      if (!body.text) return fail("Bitte einen Namen für das Unterthema eingeben.");
      if (!body.rookieGoalText || !body.operatorGoalText || !body.streetLegendGoalText) {
        return fail("Bitte Rookie-, Operator- und Street-Legend-Ziel ausfüllen.");
      }
      if (ed.type === "goal-add") {
        url = `${base}/topics/${encodeURIComponent(ed.topicId)}/goals`;
      } else {
        url = `${base}/goals/${encodeURIComponent(ed.goalId)}`;
        method = "PATCH";
      }
    }

    function fail(msg) {
      state.error = msg;
      render();
    }

    state.savingEditor = true;
    state.error = "";
    state.message = "";
    render();

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => ({}));
      state.savingEditor = false;
      if (!res.ok || !data.success) {
        state.error = data.message || data.error || "Speichern fehlgeschlagen.";
        render();
        return;
      }
      state.message = data.message || "Gespeichert.";
      // Neues Thema: direkt das erste Unterthema anlegen lassen (leere Themen werden sonst entfernt).
      if (ed.type === "topic-add" && data.topicId) {
        state.editor = { type: "goal-add", topicId: data.topicId, draft: {} };
        await loadCatalogs();
        await loadDetail();
        document.querySelector("#levelplanTabRoot [data-lp-field]")?.focus();
        return;
      }
      // Mehrere Unterthemen hintereinander: Formular für nächstes Unterthema offen lassen.
      state.editor = ed.type === "goal-add" ? { type: "goal-add", topicId: ed.topicId, draft: {} } : null;
      await loadDetail();
      if (state.editor) document.querySelector("#levelplanTabRoot [data-lp-field]")?.focus();
    } catch (err) {
      console.error(err);
      state.savingEditor = false;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  function openImportForCatalog() {
    if (!state.catalogId) return;
    if (window.TeacherLevelplanImport?.prefill) {
      window.TeacherLevelplanImport.prefill({
        gradeLevel: state.gradeLevel,
        catalogId: state.catalogId,
        subject: state.subject
      });
    }
    if (typeof window.showTab === "function") window.showTab("levelplanImportTab");
  }

  function bindHandlers(root) {
    root.querySelectorAll("[data-lp-field]").forEach((el) => {
      el.addEventListener("input", () => {
        if (state.editor) state.editor.draft[el.dataset.lpField] = el.value;
      });
    });
    root.querySelectorAll("[data-lp-save-editor]").forEach((btn) =>
      btn.addEventListener("click", () => {
        readDraftFromDom(root);
        saveEditor();
      })
    );
    root.querySelectorAll("[data-lp-cancel-editor]").forEach((btn) =>
      btn.addEventListener("click", () => {
        state.editor = null;
        state.error = "";
        render();
      })
    );
    root.querySelectorAll("[data-lp-add-goal]").forEach((btn) =>
      btn.addEventListener("click", () =>
        startEditor({ type: "goal-add", topicId: btn.dataset.lpAddGoal, draft: {} })
      )
    );
    root.querySelectorAll("[data-lp-edit-goal]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const found = findGoal(btn.dataset.lpEditGoal);
        if (!found) return;
        startEditor({
          type: "goal-edit",
          goalId: found.goal.id,
          draft: {
            text: found.goal.text || "",
            rookie: found.goal.rookieGoalText || "",
            operator: found.goal.operatorGoalText || "",
            streetLegend: found.goal.streetLegendGoalText || "",
            trainingWz: found.goal.trainingWz || "",
            strategien: Array.isArray(found.goal.strategien)
              ? found.goal.strategien.join("\n")
              : found.goal.strategien || ""
          }
        });
      })
    );
    root.querySelectorAll("[data-lp-rename-topic]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const topic = (state.detail?.levelChecks || []).find((t) => sameId(t.id, btn.dataset.lpRenameTopic));
        startEditor({
          type: "topic-rename",
          topicId: btn.dataset.lpRenameTopic,
          draft: { name: topic?.name || "" }
        });
      })
    );
    root.querySelector("[data-lp-add-topic]")?.addEventListener("click", () =>
      startEditor({ type: "topic-add", draft: { name: "" } })
    );
    root.querySelector("#lpAppendImportBtn")?.addEventListener("click", openImportForCatalog);
    root.querySelector("#lpSyncTrainingBtn")?.addEventListener("click", syncTrainingWz);

    root.querySelectorAll('.lp-form input[type="text"]').forEach((el) =>
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          readDraftFromDom(root);
          saveEditor();
        }
      })
    );

    root.querySelector("#lpGradeSelect")?.addEventListener("change", async (e) => {
      state.editor = null;
      state.gradeLevel = e.target.value;
      state.catalogId = null;
      state.detail = null;
      state.message = "";
      state.error = "";
      await loadCatalogs();
      await loadDetail();
    });

    root.querySelector("#lpCatalogSelect")?.addEventListener("change", async (e) => {
      state.editor = null;
      state.catalogId = e.target.value || null;
      state.message = "";
      state.error = "";
      await loadDetail();
    });

    root.querySelector("#lpSubjectSelect")?.addEventListener("change", (e) => {
      state.editor = null;
      state.subject = e.target.value;
      state.message = "";
      state.error = "";
      render();
    });

    root.querySelector("#lpAssignClass")?.addEventListener("change", (e) => {
      state.assignClassId = e.target.value;
      state.message = "";
      state.error = "";
      render();
    });

    root.querySelector("#lpAssignBtn")?.addEventListener("click", () => saveAssignment(true));
    root.querySelector("#lpUnassignBtn")?.addEventListener("click", () => saveAssignment(false));
    root.querySelector("#lpSaveActiveLevels")?.addEventListener("click", saveActiveLevels);
    root.querySelector("#lpDeleteCatalogBtn")?.addEventListener("click", deleteCatalog);
    root.querySelector("#lpShareToggle")?.addEventListener("change", (e) => {
      toggleShare(!!e.target.checked);
    });
    root.querySelectorAll("[data-copy-id]").forEach((btn) => {
      btn.addEventListener("click", () => copySharedCatalog(btn.dataset.copyId));
    });

    root.querySelectorAll("[data-lp-del-topic]").forEach((btn) => {
      btn.addEventListener("click", () => deleteTopic(btn.dataset.lpDelTopic));
    });

    root.querySelectorAll("[data-lp-del-goal]").forEach((btn) => {
      btn.addEventListener("click", () => deleteGoal(btn.dataset.lpDelGoal));
    });
    root.querySelectorAll("[data-lp-toggle-goal]").forEach((btn) => {
      btn.addEventListener("click", () => toggleGoalActive(btn.dataset.lpToggleGoal, btn.dataset.lpActive !== "1"));
    });
    root.querySelectorAll("[data-lp-prep-days]").forEach((btn) => {
      btn.addEventListener("click", () => changePrepDays(btn.dataset.lpPrepDays));
    });

    root.querySelectorAll("[data-lp-move-goal]").forEach((btn) => {
      btn.addEventListener("click", () => moveGoal(btn.dataset.lpMoveGoal, btn.dataset.lpMoveDir));
    });
  }

  async function toggleGoalActive(goalId, active) {
    if (!state.catalogId || !goalId) return;
    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}/goals/${encodeURIComponent(goalId)}/active`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        state.error = data.message || "Unterthema konnte nicht umgeschaltet werden.";
      } else {
        state.message = active ? "Unterthema eingeschaltet." : "Unterthema ausgeschaltet.";
        await loadDetail();
        return;
      }
    } catch (_) {
      state.error = "Unterthema konnte nicht umgeschaltet werden.";
    }
    render();
  }

  async function changePrepDays(topicId) {
    if (!state.catalogId || !topicId) return;
    const topic = (state.detail?.levelChecks || []).find((item) => sameId(item.id, topicId));
    const raw = window.prompt(
      "Vorbereitung beginnt wie viele Schultage vor der Klassenarbeit?",
      String(topic?.prepSchoolDays || 5)
    );
    if (raw == null) return;
    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}/topics/${encodeURIComponent(topicId)}/prep-days`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prepSchoolDays: Number(raw) })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        state.error = data.message || "Vorbereitungstage konnten nicht gespeichert werden.";
      } else {
        state.message = `Vorbereitung beginnt ${data.prepSchoolDays} Schultage vor der Klassenarbeit.`;
        await loadDetail();
        return;
      }
    } catch (_) {
      state.error = "Vorbereitungstage konnten nicht gespeichert werden.";
    }
    render();
  }

  async function syncTrainingWz() {
    if (state.syncingTraining) return;
    state.syncingTraining = true;
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch("/api/teacher/training-wz/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        state.error = data.message || data.error || "Trainings-IDs konnten nicht gesetzt werden.";
        return;
      }
      state.message = data.message || "Trainings-IDs gesetzt.";
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.error = "Netzwerkfehler.";
    } finally {
      state.syncingTraining = false;
      render();
    }
  }

  async function moveGoal(goalId, direction) {
    if (!state.catalogId || !goalId || state.movingGoalId) return;
    const dir = direction === "up" || direction === "down" ? direction : null;
    if (!dir) return;
    state.movingGoalId = String(goalId);
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}/goals/${encodeURIComponent(goalId)}/move`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ direction: dir })
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        state.error = data.message || data.error || "Verschieben fehlgeschlagen.";
        return;
      }
      state.message = data.message || (dir === "up" ? "Nach oben verschoben." : "Nach unten verschoben.");
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.error = "Netzwerkfehler.";
    } finally {
      state.movingGoalId = null;
      render();
    }
  }

  async function saveActiveLevels() {
    const cls = selectedClass();
    if (!cls || state.savingActiveLevels) return;
    const root = document.getElementById("levelplanTabRoot");
    const checked = [...(root?.querySelectorAll("[data-lp-active-level]:checked") || [])].map(
      (el) => el.dataset.lpActiveLevel
    );
    if (!checked.length) {
      state.error = "Mindestens ein Level muss aktiv sein.";
      render();
      return;
    }

    state.savingActiveLevels = true;
    state.message = "";
    state.error = "";
    render();

    try {
      const res = await fetch(`/api/teacher/classes/${encodeURIComponent(cls.id)}/active-levels`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeLevels: checked })
      });
      const data = await res.json().catch(() => ({}));
      state.savingActiveLevels = false;
      if (!res.ok || !data.success) {
        state.error = data.message || data.error || "Level konnten nicht gespeichert werden.";
        render();
        return;
      }
      const nextIds = (data.activeLevels || []).map((t) => (typeof t === "string" ? t : t.id));
      state.classes = state.classes.map((c) =>
        sameId(c.id, cls.id) ? { ...c, activeLevels: nextIds } : c
      );
      state.message =
        data.className
          ? `Aktive Level für ${data.className} gespeichert.`
          : "Aktive Level gespeichert.";
      render();
    } catch (err) {
      console.error(err);
      state.savingActiveLevels = false;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function saveAssignment(assign) {
    if (!state.assignClassId || !state.subject) return;
    if (assign && !state.catalogId) return;

    state.assigning = true;
    state.message = "";
    state.error = "";
    render();

    try {
      const res = await fetch("/api/teacher/level-plan-assignment", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: Number(state.assignClassId),
          subject: state.subject,
          catalogId: state.catalogId,
          unassign: !assign
        })
      });
      const data = await res.json();
      state.assigning = false;
      if (!res.ok || !data.success) {
        state.error = data.message || "Zuweisung fehlgeschlagen.";
        render();
        return;
      }
      state.message = data.message || (assign ? "Zuweisung gespeichert." : "Zuweisung entfernt.");
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.assigning = false;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function deleteCatalog() {
    if (!state.catalogId) return;
    const label = catalogLabel(state.catalogs.find((c) => sameId(c.id, state.catalogId)) || state.detail?.catalog);
    if (
      !confirm(
        `Levelplan „${label}“ wirklich komplett löschen?\n\nAlle Themen und Klassen-Zuweisungen dieses Plans werden entfernt.`
      )
    ) {
      return;
    }

    state.deleting = true;
    state.message = "";
    state.error = "";
    render();

    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}/delete`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }
      );
      const data = await res.json().catch(() => ({}));
      state.deleting = false;
      if (!res.ok || !data.success) {
        state.error = data.message || "Löschen fehlgeschlagen.";
        render();
        return;
      }
      const removedId = state.catalogId;
      state.message = data.message || "Levelplan gelöscht.";
      state.catalogs = state.catalogs.filter((c) => !sameId(c.id, removedId));
      state.catalogId = state.catalogs[0]?.id || null;
      state.detail = null;
      await loadCatalogs();
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.deleting = false;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function deleteTopic(topicId) {
    if (!topicId) return;
    if (!confirm("Dieses Thema inkl. aller Unterthemen wirklich löschen?")) return;

    state.deletingTopicId = String(topicId);
    state.message = "";
    state.error = "";
    render();

    try {
      const res = await fetch(`/api/teacher/levelchecks/${encodeURIComponent(topicId)}`, {
        method: "DELETE"
      });
      const data = await res.json().catch(() => ({}));
      state.deletingTopicId = null;
      if (!res.ok || data.success === false) {
        state.error = data.error || data.message || "Thema konnte nicht gelöscht werden.";
        render();
        return;
      }
      state.message = "Thema gelöscht.";
      await loadCatalogs();
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.deletingTopicId = null;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  function findGoal(goalId) {
    for (const topic of state.detail?.levelChecks || []) {
      const goal = (topic.goals || []).find((g) => sameId(g.id, goalId));
      if (goal) return { goal, topic };
    }
    return null;
  }

  async function deleteGoal(goalId) {
    if (!goalId || state.deletingGoalId) return;
    const found = findGoal(goalId);
    const label = found?.goal?.text ? `„${found.goal.text}“` : "dieses Unterthema";
    if (
      !confirm(
        `Unterthema ${label} wirklich löschen?\n\n` +
          "Schüler-Markierungen (Rookie/Operator/Street Legend), Übungsstand und Freischaltungen " +
          "zu diesem Unterthema werden entfernt. Das Thema und die übrigen Unterthemen bleiben erhalten."
      )
    ) {
      return;
    }

    state.deletingGoalId = String(goalId);
    state.message = "";
    state.error = "";
    render();

    try {
      const encodedId = encodeURIComponent(goalId);
      let res = await fetch(`/api/teacher/levelcheck-goals/${encodedId}?keepTopic=1`, {
        method: "DELETE"
      });
      if (res.status === 404 || res.status === 405) {
        res = await fetch(`/api/teacher/levelcheck-goals/${encodedId}/delete?keepTopic=1`, {
          method: "POST"
        });
      }
      const data = await res.json().catch(() => ({}));
      state.deletingGoalId = null;
      if (!res.ok || !data.success) {
        state.error = data.message || data.error || "Unterthema konnte nicht gelöscht werden.";
        render();
        return;
      }
      state.message = "Unterthema gelöscht.";
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.deletingGoalId = null;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function loadCatalogs() {
    const res = await fetch(
      `/api/teacher/level-plan-catalogs?gradeLevel=${encodeURIComponent(state.gradeLevel)}`,
      { credentials: "same-origin", cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || data.error || "Levelpläne konnten nicht geladen werden.");
    state.catalogs = data.catalogs || [];
    state.sharedCatalogs = data.sharedCatalogs || [];
    if (!state.catalogId || !state.catalogs.some((c) => sameId(c.id, state.catalogId))) {
      state.catalogId = state.catalogs[0]?.id || null;
    }
  }

  async function toggleShare(shared) {
    if (!state.catalogId || state.sharing) return;
    state.sharing = true;
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shared })
        }
      );
      const data = await res.json().catch(() => ({}));
      state.sharing = false;
      if (!res.ok || !data.success) {
        state.error = data.message || "Teilen konnte nicht gespeichert werden.";
        render();
        return;
      }
      state.message = data.message || (shared ? "Plan geteilt." : "Teilen beendet.");
      if (state.detail?.catalog) {
        state.detail.catalog.isShared = !!data.catalog?.isShared;
      }
      state.catalogs = state.catalogs.map((c) =>
        sameId(c.id, state.catalogId)
          ? { ...c, isShared: !!data.catalog?.isShared }
          : c
      );
      render();
    } catch (err) {
      console.error(err);
      state.sharing = false;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function copySharedCatalog(catalogId) {
    if (!catalogId || state.copyingId) return;
    const src = state.sharedCatalogs.find((c) => sameId(c.id, catalogId));
    const label = src?.displayName || src?.name || "diesen Levelplan";
    if (
      !confirm(
        `„${label}“ als eigene Kopie übernehmen?\n\nDu kannst die Kopie danach bearbeiten und deiner Klasse zuweisen. Das Original bleibt unverändert.`
      )
    ) {
      return;
    }
    state.copyingId = String(catalogId);
    state.error = "";
    state.message = "";
    render();
    try {
      const res = await fetch(
        `/api/teacher/level-plan-catalogs/${encodeURIComponent(catalogId)}/copy`,
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: "{}"
        }
      );
      const data = await res.json().catch(() => ({}));
      state.copyingId = null;
      if (!res.ok || !data.success) {
        state.error = data.message || "Kopieren fehlgeschlagen.";
        render();
        return;
      }
      state.message = data.message || "Kopie angelegt.";
      await loadCatalogs();
      if (data.catalog?.id) {
        state.catalogId = data.catalog.id;
      }
      await loadDetail();
    } catch (err) {
      console.error(err);
      state.copyingId = null;
      state.error = "Netzwerkfehler.";
      render();
    }
  }

  async function loadDetail() {
    if (!state.catalogId) {
      state.detail = null;
      state.classes = [];
      render();
      return;
    }

    state.loading = true;
    render();

    try {
      const res = await fetch(`/api/teacher/level-plan-catalogs/${encodeURIComponent(state.catalogId)}`);
      const data = await res.json();
      state.loading = false;
      if (!res.ok) {
        state.detail = null;
        state.error = friendlyError(data.message || data.error || "Levelplan konnte nicht geladen werden.");
        render();
        return;
      }
      state.detail = data;
      state.classes = data.classes || [];
      if (Array.isArray(data.levelTiers) && data.levelTiers.length) {
        state.levelTiers = data.levelTiers;
      }
      state.error = "";
      render();
    } catch (err) {
      console.error(err);
      state.loading = false;
      state.detail = null;
      state.error = "Netzwerkfehler beim Laden.";
      render();
    }
  }

  async function init(opts = {}) {
    state.message = "";
    state.error = "";
    state.editor = null;
    state.savingEditor = false;
    try {
      const params = new URLSearchParams(window.location.search || "");
      if (!opts.gradeLevel && params.get("grade")) opts.gradeLevel = params.get("grade");
      if (!opts.catalogId && params.get("catalogId")) opts.catalogId = params.get("catalogId");
    } catch (_) {}
    if (opts.gradeLevel) state.gradeLevel = String(opts.gradeLevel);
    if (opts.catalogId) state.catalogId = opts.catalogId;
    const storedClass = window.TeacherClass?.readStored?.();
    const gradeHit = String(storedClass?.name || "").match(/^(\d{1,2})/);
    if (!opts.gradeLevel && gradeHit && GRADE_LEVELS.includes(gradeHit[1])) {
      state.gradeLevel = gradeHit[1];
    }

    const root = document.getElementById("levelplanTabRoot");
    if (root) root.innerHTML = `<div class="tc-loading">Lade Levelplan…</div>`;

    try {
      await loadCatalogs();
      await loadDetail();
    } catch (err) {
      console.error(err);
      if (root) {
        root.innerHTML = `<div class="tc-error">${escapeHtml(friendlyError(err.message))}
          <p class="hint" style="margin-top:12px">
            <button type="button" class="action" id="tcLevelplanRetry">Erneut laden</button>
            <a class="action" href="/login" style="margin-left:8px">Neu einloggen</a>
          </p>
        </div>`;
        document.getElementById("tcLevelplanRetry")?.addEventListener("click", () => {
          init({ gradeLevel: state.gradeLevel, catalogId: state.catalogId });
        });
      }
    }
  }

  window.TeacherLevelplan = { init };
})();
