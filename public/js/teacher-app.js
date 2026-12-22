/**
 * Lehrer-Dashboard: Heute, Klasse, Schüler:innen, Werkzeuge.
 * Muster kommen von /api/teacher/regulation. Schreiben nur über vorhandene Wege.
 */
(function () {
  const state = {
    tab: "cockpit",
    me: null,
    classes: [],
    classId: null,
    levelCheckId: null,
    range: "unit",
    heuteMode: "spuren",
    klasseMode: "muster",
    view: null,
    studentId: null,
    query: "",
    hintOnly: false,
    hubPreview: "cockpit",
    hubPreviewArmed: false,
    loading: false,
    toast: "",
    explain: "",
    training: null,
    helpModal: null,
    cockpitStudent: null
  };

  const appEl = document.getElementById("app");
  const classSelect = document.getElementById("classSelect");

  function goalReachedLabel(raw) {
    const key = String(raw || "").trim();
    if (!key) return "";
    const labels = {
      ja_sicher: "Ja, geschafft.",
      teilweise_uebung: "Teilweise geschafft.",
      nein_nicht: "Noch nicht geschafft.",
      ziel_geaendert: "Mein Ziel hat sich geändert.",
      ja: "Ja, geschafft.",
      nein: "Noch nicht geschafft."
    };
    return labels[key] || key;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    if (res.status === 401 || res.status === 403) {
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || data?.error === "Forbidden") {
        if (window.SolAuth?.goLogin) window.SolAuth.goLogin();
        else window.location.replace(`/login?loggedout=1&t=${Date.now()}`);
        throw new Error("Nicht angemeldet");
      }
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || data.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async function doLogout() {
    if (window.SolAuth?.logoutAndRedirect) {
      await window.SolAuth.logoutAndRedirect();
      return;
    }
    window.location.replace(`/logout?role=teacher&t=${Date.now()}`);
  }

  function tabFromPath(path) {
    const p = String(path || "");
    if (p.includes("/beamer")) return "beamer";
    if (p.includes("/autopilot")) return "autopilot";
    if (p.includes("/testmodus")) return "testmodus";
    if (p.includes("/werkzeuge") || p.includes("/lernbegleitung") || p.includes("/verlauf") || p.includes("/profil")) {
      return "werkzeuge";
    }
    if (p.includes("/schueler")) return "schueler";
    if (p.includes("/klasse")) return "klasse";
    if (p.includes("/heute")) return "cockpit";
    if (p.includes("/cockpit")) return "cockpit";
    if (p === "/teacher" || p === "/teacher/") return "start";
    return "start";
  }

  function pathFor(tab) {
    if (tab === "start") return "/teacher";
    if (tab === "heute") return "/teacher/cockpit";
    if (tab === "klasse") return "/teacher/klasse";
    if (tab === "schueler") return "/teacher/schuelerinnen";
    if (tab === "werkzeuge") return "/teacher/werkzeuge";
    if (tab === "beamer") return "/teacher/beamer";
    if (tab === "autopilot") return "/teacher/autopilot";
    if (tab === "testmodus") return "/teacher/testmodus";
    return "/teacher/cockpit";
  }

  function syncUrl(replace) {
    const params = new URLSearchParams();
    if (state.levelCheckId) params.set("einheit", state.levelCheckId);
    if (state.range === "week") params.set("zeit", "woche");
    if (state.tab === "schueler" && state.studentId) params.set("id", String(state.studentId));
    const klasseName = currentClassName();
    if (klasseName) params.set("klasse", klasseName);
    const cls = (state.classes || []).find((c) => Number(c.id) === Number(state.classId));
    if (cls) window.TeacherClass?.remember?.(cls);
    const query = params.toString();
    const url = query ? `${pathFor(state.tab)}?${query}` : pathFor(state.tab);
    if (location.pathname + location.search === url) return;
    const fn = replace ? "replaceState" : "pushState";
    history[fn]({ tab: state.tab }, "", url);
  }

  function markTabs() {
    document.querySelectorAll(".td-tabs a").forEach((link) => {
      const on = link.dataset.tab === state.tab;
      if (on) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      const tab = link.dataset.tab;
      const path =
        tab === "klasse"
          ? "/teacher/klasse"
          : tab === "schueler"
            ? "/teacher/schuelerinnen"
            : tab === "werkzeuge"
              ? "/teacher/werkzeuge"
              : "/teacher/cockpit";
      link.setAttribute("href", hrefWithClass(path));
    });
  }

  function fillClasses() {
    const list = state.classes || [];
    classSelect.innerHTML = list
      .map(
        (item) =>
          `<option value="${item.id}" ${Number(item.id) === Number(state.classId) ? "selected" : ""}>${escapeHtml(item.name)}</option>`
      )
      .join("");
    if (!list.length) classSelect.innerHTML = `<option value="">Keine Klasse</option>`;
  }

  function resolveClassId(params) {
    const picked = window.TeacherClass?.resolve?.(state.classes);
    if (picked?.id) return Number(picked.id);
    const raw = String(params.get("klasse") || params.get("classId") || "").trim();
    if (!raw) return null;
    const byId = (state.classes || []).find((c) => String(c.id) === raw);
    if (byId) return Number(byId.id);
    const byName = (state.classes || []).find(
      (c) => String(c.name || "").trim().toLowerCase() === raw.toLowerCase()
    );
    return byName ? Number(byName.id) : null;
  }

  function currentClassName() {
    const cls = (state.classes || []).find((c) => Number(c.id) === Number(state.classId));
    return cls?.name || "";
  }

  function classQuery() {
    const name = currentClassName();
    return name ? `klasse=${encodeURIComponent(name)}` : "";
  }

  function hrefWithClass(path) {
    const q = classQuery();
    if (!q) return path;
    return path.includes("?") ? `${path}&${q}` : `${path}?${q}`;
  }

  function naturalName(a, b) {
    return String(a?.name || a || "").localeCompare(String(b?.name || b || ""), "de", {
      numeric: true,
      sensitivity: "base"
    });
  }

  function students() {
    const all = state.view?.students || [];
    const real = all.filter((student) => !student.istTestkonto);
    return (real.length ? real : all).sort(naturalName);
  }

  function filteredStudents() {
    const q = state.query.trim().toLowerCase();
    return students().filter((student) => {
      if (q && !student.name.toLowerCase().includes(q)) return false;
      if (state.hintOnly && !(student.hints || []).length) return false;
      return true;
    });
  }

  function currentStudent() {
    return students().find((student) => Number(student.id) === Number(state.studentId)) || null;
  }

  function prognosisLabel(key) {
    if (key === "fits") return "passt";
    if (key === "high") return "zu hoch";
    if (key === "low") return "zu niedrig";
    return "noch nicht einschätzbar";
  }

  function classLevels() {
    const view = state.view || {};
    const fromView = Array.isArray(view.activeLevels) ? view.activeLevels : null;
    const cls = (state.classes || []).find((c) => Number(c.id) === Number(state.classId));
    const raw = fromView || cls?.activeLevels || [];
    const ids = (Array.isArray(raw) ? raw : [])
      .map((t) => (typeof t === "string" ? t : t?.id))
      .filter(Boolean);
    const markTiers = ["rookie", "operator", "street_legend"].filter((t) => ids.includes(t));
    const stagesEnabled =
      view.stagesEnabled != null ? Boolean(view.stagesEnabled) && markTiers.length > 0 : markTiers.length > 0;
    const unterthemaOnly =
      view.unterthemaOnly === true || (!stagesEnabled && ids.includes("unterthema"));
    return {
      activeLevels: ids.length ? ids : ["rookie", "operator", "street_legend"],
      markTiers: stagesEnabled ? markTiers : [],
      stagesEnabled,
      unterthemaOnly,
      expertLabel: stagesEnabled
        ? markTiers.includes("street_legend")
          ? "Street Legend"
          : markTiers.includes("operator")
            ? "Operator"
            : "Rookie"
        : "Unterthema"
    };
  }

  function levelChip(stand) {
    if (!stand?.tier || !stand.status) {
      return `<span class="td-lv td-lv--open">offen</span>`;
    }
    const tone =
      stand.tier === "rookie" ? "r" : stand.tier === "operator" ? "o" : stand.tier === "unterthema" ? "u" : "s";
    const mode = stand.status === "sicher" ? "fill" : "work";
    const stateLabel = stand.status === "sicher" ? "sicher" : "in Arbeit";
    return `<span class="td-lv td-lv--${tone} td-lv--${mode}">${escapeHtml(stand.short || "")} · ${escapeHtml(stand.tierLabel || "")} · ${stateLabel}</span>`;
  }

  function toolbar() {
    const view = state.view;
    const units = view?.levelChecks || [];
    const unitOptions = units
      .map(
        (unit) =>
          `<option value="${escapeHtml(unit.id)}" ${String(unit.id) === String(view?.levelCheck?.id) ? "selected" : ""}>${escapeHtml(unit.subject)} · ${escapeHtml(unit.name)}</option>`
      )
      .join("");
    return `
      <div class="td-tools">
        ${
          units.length
            ? `<label class="sr-only" for="unitSelect">Unterrichtseinheit</label>
               <select id="unitSelect" class="td-select" aria-label="Unterrichtseinheit">${unitOptions}</select>`
            : ""
        }
        <div class="td-seg" role="group" aria-label="Zeitraum">
          <button type="button" data-range="unit" aria-pressed="${state.range === "unit" ? "true" : "false"}">Ganze Einheit</button>
          <button type="button" data-range="week" aria-pressed="${state.range === "week" ? "true" : "false"}">Diese Woche</button>
        </div>
      </div>`;
  }

  function waitLabel(minutes) {
    if (minutes == null) return "";
    if (minutes < 1) return "gerade eben";
    return `seit ${minutes} min`;
  }

  function renderHeute() {
    const view = state.view;
    if (!view) return `<div class="td-empty"><strong>Lade den Rundgang…</strong></div>`;
    if (view.message && !view.levelCheck) {
      return `<div class="td-panel td-empty"><strong>${escapeHtml(view.message)}</strong></div>`;
    }
    const exam = view.levelCheck?.examDate
      ? `${escapeHtml(view.levelCheck.examLabel || "Arbeit")} ${escapeHtml(String(view.levelCheck.examDate).split("-").reverse().join("."))}`
      : "kein Termin hinterlegt";
    const head = `
      <div class="td-head">
        <div>
          <p class="td-kicker">${escapeHtml(view.class?.name || "")} · ${escapeHtml(view.levelCheck?.subject || "")} · ${escapeHtml(exam)}</p>
          <h1 class="td-title">Wer braucht mich?</h1>
        </div>
        ${toolbar()}
      </div>
      <div class="td-seg" role="group" aria-label="Ansicht">
        <button type="button" data-heute="spuren" aria-pressed="${state.heuteMode === "spuren" ? "true" : "false"}">Spuren</button>
        <button type="button" data-heute="themen" aria-pressed="${state.heuteMode === "themen" ? "true" : "false"}">Themen</button>
      </div>`;
    const helpModal = renderHelpModal();
    if (state.heuteMode === "themen") return `${toast()}${head}${renderTopics()}${helpModal}`;
    return `${toast()}${head}${renderLanes()}${helpModal}`;
  }

  function renderHelpModal() {
    const m = state.helpModal;
    if (!m || !window.SolHelpAttribution) return "";
    const peers = students()
      .filter((s) => Number(s.id) !== Number(m.studentId))
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join("");
    return window.SolHelpAttribution.renderModal({
      esc: escapeHtml,
      studentName: m.studentName || "",
      peerOptionsHtml: peers
    });
  }

  async function finishHelpWithKind(kind) {
    const m = state.helpModal;
    if (!m || !window.SolHelpAttribution) return;
    let helpedByStudentId = null;
    if (kind === "peer") {
      helpedByStudentId = Number(appEl.querySelector("[data-ck-help-peer]")?.value);
      if (!helpedByStudentId) {
        state.toast = "Bitte Mitschüler:in wählen.";
        render();
        return;
      }
    }
    try {
      await window.SolHelpAttribution.closeWithAttribution(api, {
        classId: state.classId,
        studentId: m.studentId,
        date: state.view?.date,
        entryId: m.entryId || null,
        goalId: m.goalId || null,
        kind,
        helpedByStudentId
      });
      state.helpModal = null;
      state.toast = "Hilfe abgeschlossen.";
      await loadView();
    } catch (err) {
      state.toast = err.message || "Hilfe speichern fehlgeschlagen.";
      render();
    }
  }

  function toast() {
    return state.toast ? `<p class="td-toast" role="status">${escapeHtml(state.toast)}</p>` : "";
  }

  function renderLanes() {
    const live = state.view?.live || { help: [], visit: [], noGoal: [], runningCount: 0, experts: [] };
    const help = (live.help || [])
      .map((item) => {
        const level = item.level ? ` · ${escapeHtml(item.level)}` : "";
        const action = item.takenOver
          ? `<button type="button" class="td-btn td-btn-ghost" data-coach="close_help" data-student="${item.studentId}" data-entry="${escapeHtml(item.entryId || "")}" data-goal="${escapeHtml(item.goalId || "")}">Erledigt</button>`
          : `<button type="button" class="td-btn td-btn-hot" data-coach="takeover" data-student="${item.studentId}" data-entry="${escapeHtml(item.entryId || "")}" data-goal="${escapeHtml(item.goalId || "")}">Bin unterwegs</button>
             <button type="button" class="td-btn td-btn-ghost" data-coach="close_help" data-student="${item.studentId}" data-entry="${escapeHtml(item.entryId || "")}" data-goal="${escapeHtml(item.goalId || "")}">Erledigt</button>`;
        return `
          <article class="td-person">
            <button type="button" class="td-person" data-open-student="${item.studentId}">
              <strong>${escapeHtml(item.name)}</strong>
              <p>${escapeHtml(item.topic || "Hilfe angefragt")}${level} · ${escapeHtml(waitLabel(item.waitMinutes))}</p>
              <p>${escapeHtml(item.concern || "")}</p>
            </button>
            <div class="td-actions">${action}</div>
          </article>`;
      })
      .join("");
    const visit = (live.visit || [])
      .map(
        (item) => `
        <button type="button" class="td-person" data-open-student="${item.studentId}">
          <strong>${escapeHtml(item.name)}</strong>
          <p>${(item.reasons || [])
            .map((reason) => `<span class="td-pill">${escapeHtml(reason.label)}</span>`)
            .join("")}</p>
        </button>`
      )
      .join("");
    const chips = (live.noGoal || [])
      .map(
        (item) =>
          `<button type="button" class="td-chip" data-open-student="${item.studentId}">${escapeHtml(item.name)}</button>`
      )
      .join("");
    const experts = (live.experts || [])
      .map(
        (item) =>
          `<button type="button" class="td-chip" data-open-student="${item.studentId}">${escapeHtml(item.name)} · ${escapeHtml(item.topic)}</button>`
      )
      .join("");
    const lesson = state.view?.lesson?.label
      ? `Stunde ${escapeHtml(state.view.lesson.label)}`
      : "Heute keine laufende Stunde für dieses Fach im Plan";
    return `
      <p class="td-muted">${lesson}. Aktualisiert mit dem Laden der Seite.</p>
      <div class="td-lanes">
        <section class="td-lane td-lane--help" aria-label="Hilfe angefragt">
          <header><h2>Hilfe angefragt</h2><span class="td-count">${live.help.length}</span></header>
          ${help || `<p class="td-muted">Gerade niemand.</p>`}
        </section>
        <section class="td-lane td-lane--visit" aria-label="Mal vorbeischauen">
          <header><h2>Mal vorbeischauen</h2><span class="td-count">${live.visit.length}</span></header>
          ${visit || `<p class="td-muted">Kein Live-Signal und kein Muster „Hilfe bleibt aus“.</p>`}
        </section>
        <section class="td-lane td-lane--goal" aria-label="Noch kein Tagesziel">
          <header><h2>Noch kein Tagesziel</h2><span class="td-count">${live.noGoal.length}</span></header>
          <div class="td-chips">${chips || `<p class="td-muted">Niemand in dieser Spur.</p>`}</div>
          <p class="td-muted">Eine Erinnerung an alle gibt es in der App nicht.</p>
        </section>
        <section class="td-lane td-lane--run" aria-label="Läuft">
          <header><h2>Läuft</h2><span class="td-count">${live.runningCount}</span></header>
          <p>Expert:innen heute</p>
          <div class="td-chips">${experts || `<p class="td-muted">Niemand mit ${escapeHtml(classLevels().expertLabel)} sicher am heutigen Unterthema.</p>`}</div>
        </section>
      </div>`;
  }

  function renderTopics() {
    const topics = state.view?.topics || [];
    if (!topics.length) return `<p class="td-muted">Keine Unterthemen.</p>`;
    return `<div class="td-topic-grid">${topics
      .map((topic) => {
        const chips = (topic.people || [])
          .map(
            (person) =>
              `<button type="button" class="td-chip" data-open-student="${person.id}">${escapeHtml(person.name)} ${levelChip(person)}</button>`
          )
          .join("");
        const tips = (topic.tips || []).map((tip) => `<p class="td-tip">${escapeHtml(tip)}</p>`).join("");
        return `
          <article class="td-panel td-topic">
            <h3>${escapeHtml(topic.text)}</h3>
            <div class="td-chips">${chips || `<p class="td-muted">Heute niemand an diesem Unterthema.</p>`}</div>
            ${tips}
          </article>`;
      })
      .join("")}</div>`;
  }

  function renderKlasse() {
    const view = state.view;
    if (!view?.levelCheck) {
      return `<div class="td-panel td-empty"><strong>${escapeHtml(view?.message || "Keine Einheit.")}</strong></div>`;
    }
    const days = view.levelCheck.daysToExam;
    const when =
      days == null
        ? "kein Termin"
        : days === 0
          ? "heute"
          : days > 0
            ? `in ${days} Tagen`
            : "Termin liegt zurück";
    return `
      ${toast()}
      <div class="td-head">
        <div>
          <p class="td-kicker">${escapeHtml(view.class?.name || "")} · ${escapeHtml(view.levelCheck.subject)} · ${escapeHtml(view.levelCheck.examLabel || "Arbeit")} ${escapeHtml(when)}</p>
          <h1 class="td-title">Wie lernt die Klasse?</h1>
        </div>
        ${toolbar()}
      </div>
      <div class="spielfeld-view" data-view="naechste">
        ${renderMuster()}
        ${renderTraining()}
      </div>
      <div class="spielfeld-view" data-view="stand" hidden>
        ${renderStand()}
      </div>`;
  }

  function renderTraining() {
    const data = state.training;
    if (!data) return "";
    if (data.message && !data.goals) {
      return `<section class="td-panel" style="margin-top:12px"><p class="td-kicker">Trainingscenter</p><p class="td-muted">${escapeHtml(data.message)}</p></section>`;
    }
    if (!data.isFunktionen) return "";
    const { stagesEnabled, markTiers } = classLevels();
    if (!stagesEnabled) {
      return `<section class="td-panel" style="margin-top:12px"><p class="td-kicker">Trainingscenter</p><p class="td-muted">Für diese Klasse sind keine Stufen (Rookie / Operator / Street Legend) aktiv. Der Lernstand läuft über Unterthema.</p></section>`;
    }
    const trainingKeys = [
      ["rookie", "Rookie"],
      ["operator", "Operator"],
      ["streetLegend", "Street Legend"]
    ].filter(([key]) => markTiers.includes(key === "streetLegend" ? "street_legend" : key));
    const abweichung = (data.abweichungen || []).map((item) => item.name).filter(Boolean);
    const cards = (data.goals || [])
      .map((goal) => {
        const people = (goal.students || [])
          .map((student) => {
            const bits = trainingKeys
              .map(([tier, label]) => {
                const stand = student.stufen?.[tier];
                if (!stand) return "";
                return `${label} ${stand.stand}${stand.ueberschaetzt ? " · überschätzt" : ""}`;
              })
              .filter(Boolean)
              .join(" · ");
            return `<button type="button" class="td-chip" data-open-student="${student.id}">${escapeHtml(student.name)} <span class="td-muted">${escapeHtml(bits)}</span></button>`;
          })
          .join("");
        const empty = goal.wz
          ? "Noch kein Trainingsstand."
          : "Kein Training gespeichert.";
        return `
          <article class="td-gap">
            <h3>${escapeHtml(goal.text)}</h3>
            <div class="td-chips">${people || `<p class="td-muted">${empty}</p>`}</div>
          </article>`;
      })
      .join("");
    return `
      <section class="td-panel" style="margin-top:12px">
        <p class="td-kicker">Trainingscenter · Funktionen</p>
        <h2 class="td-title" style="font-size:1.15rem">Was aus dem Training ankommt</h2>
        ${
          abweichung.length
            ? `<p class="td-muted">Ohne Zuordnung: ${escapeHtml(abweichung.join(", "))}</p>`
            : ""
        }
        <div class="td-bars">${cards}</div>
      </section>`;
  }

  function nameButtons(list) {
    return (list || [])
      .map(
        (person) =>
          `<button type="button" class="td-chip" data-open-student="${person.id}">${escapeHtml(person.name)}</button>`
      )
      .join("");
  }

  function renderMuster() {
    const view = state.view;
    const cards = (view.patterns || [])
      .map(
        (pattern) => `
        <article class="td-panel td-card">
          <p class="td-tag">Gespräch lohnt sich · ${pattern.count}</p>
          <h3>${escapeHtml(pattern.title)}</h3>
          <p class="td-fact">${escapeHtml(pattern.fact)}</p>
          <p class="td-idea">${escapeHtml(pattern.idea)}</p>
          <div class="td-chips">${nameButtons(pattern.names)}</div>
        </article>`
      )
      .join("");
    const buckets = view.buckets || {};
    const total = students().length || 1;
    const seg = (key, cls, label) => {
      const n = buckets[key] || 0;
      if (!n) return "";
      return `<span class="${cls}" style="width:${Math.max(8, Math.round((n / total) * 100))}%">${n} ${label}</span>`;
    };
    const quotes = view.quotes || {};
    const achieved =
      quotes.achievedKnown > 0
        ? `${quotes.achievedYes} von ${quotes.achievedKnown}`
        : "keine Angabe";
    const reflected =
      quotes.entries > 0 ? `${quotes.reflected} von ${quotes.entries}` : "keine Angabe";
    const groups = (view.helpGroups || [])
      .map(
        (group) => `
        <button type="button" class="td-row" data-show-names="${escapeHtml(group.id)}">
          <span>${escapeHtml(group.label)}</span>
          <strong>${group.count}</strong>
        </button>
        <div class="td-names" id="names-${escapeHtml(group.id)}" hidden>${nameButtons(group.names)}</div>`
      )
      .join("");
    const gaps = (view.topicGaps || [])
      .map((gap) => {
        const width = students().length ? Math.round((gap.sureCount / students().length) * 100) : 0;
        const passed = gap.passedKnown
          ? `${gap.sureCount} sicher gemeldet · ${gap.passedCount} bestanden${gap.diff != null ? ` · Differenz ${gap.diff}` : ""}`
          : `${gap.sureCount} sicher gemeldet · bestanden: kein Ergebnis nur für dieses Unterthema`;
        return `
          <article class="td-gap ${gap.highlight ? "is-hot" : ""}">
            <h3>${escapeHtml(gap.text)}</h3>
            <div class="td-bar-row"><span>sicher</span><div class="td-bar"><i style="width:${width}%"></i></div><span>${gap.sureCount}</span></div>
            ${
              gap.passedKnown
                ? `<div class="td-bar-row"><span>bestanden</span><div class="td-bar"><i class="is-pass" style="width:${students().length ? Math.round((gap.passedCount / students().length) * 100) : 0}%"></i></div><span>${gap.passedCount}</span></div>`
                : ""
            }
            <p>${escapeHtml(passed)}</p>
            <div class="td-chips">${nameButtons(gap.sureNames)}</div>
          </article>`;
      })
      .join("");
    return `
      <section class="td-card-grid" style="margin-top:12px">${cards || `<p class="td-muted">Im gewählten Zeitraum kein Muster mit genug Belegen.</p>`}</section>
      <div class="td-grid-2">
        <section class="td-panel">
          <p class="td-kicker">Selbsteinschätzung und Levelcheck</p>
          <div class="td-matrix">
            <span></span>
            <span class="td-axis">Levelcheck bestanden</span>
            <span class="td-axis">nicht bestanden</span>
            <span class="td-axis">meldet sicher</span>
            <button type="button" class="td-cell" data-explain="matrix"><strong>gut eingeschätzt</strong><span>meldet sicher · Levelcheck bestanden</span></button>
            <button type="button" class="td-cell" data-explain="matrix"><strong>überschätzt</strong><span>meldet sicher · Levelcheck nicht bestanden</span></button>
            <span class="td-axis">meldet unsicher</span>
            <button type="button" class="td-cell" data-explain="matrix"><strong>unterschätzt</strong><span>meldet unsicher · Levelcheck bestanden</span></button>
            <button type="button" class="td-cell" data-explain="matrix"><strong>braucht Hilfe</strong><span>meldet unsicher · Levelcheck nicht bestanden</span></button>
          </div>
          <p class="td-note">${escapeHtml(state.explain || "Die vier Felder bleiben leer: ein Levelcheck-Ergebnis pro Unterthema und Level ist nicht gespeichert. Antippen erklärt das.")}</p>
        </section>
        <section class="td-panel">
          <p class="td-kicker">Wo klafft es?</p>
          <div class="td-bars">${gaps}</div>
          <p class="td-muted">Eine Lücke ab 5 wird nur markiert, wenn beide Zahlen wirklich vorliegen.</p>
        </section>
        <section class="td-panel">
          <p class="td-kicker">Hilfe holen</p>
          ${groups}
          <p class="td-help-note">Mehrfachzuordnung möglich. Eine Person kann in mehreren Gruppen stehen${view.multiHelpCount ? ` (${view.multiHelpCount} tun das).` : "."}</p>
        </section>
        <section class="td-panel">
          <p class="td-kicker">Ziele setzen</p>
          <div class="td-bucket">
            ${seg("fits", "td-b-fit", "passt")}
            ${seg("high", "td-b-high", "zu hoch")}
            ${seg("low", "td-b-low", "zu niedrig")}
            ${seg("unknown", "td-b-unk", "offen")}
          </div>
          <div class="td-quotes">
            <div><span class="td-muted">Tagesziel gesetzt</span><strong>${quotes.setPct == null ? "keine Angabe" : `${quotes.setPct} %`}</strong><span class="td-muted">der Lerntage im Zeitraum</span></div>
            <div><span class="td-muted">davon geschafft</span><strong>${quotes.achievedPct == null ? "keine Angabe" : `${quotes.achievedPct} %`}</strong><span class="td-muted">nur Tage mit klarem Abschluss</span></div>
            <div><span class="td-muted">davon reflektiert</span><strong>${quotes.reflectedPct == null ? "keine Angabe" : `${quotes.reflectedPct} %`}</strong><span class="td-muted">der Tage mit Tagesziel</span></div>
          </div>
        </section>
      </div>`;
  }

  function renderStand() {
    const cards = students()
      .map((student) => {
        const chips = (student.stands || [])
          .map(
            (stand) =>
              `<span class="td-stand-item"><span class="td-muted">${escapeHtml(stand.text)}</span> ${levelChip(stand)}</span>`
          )
          .join("");
        const grade = student.targetGradeLabel ? `Zielnote ${escapeHtml(student.targetGradeLabel)}` : "keine Zielnote";
        return `
          <article class="td-panel td-stand-card">
            <h3><button type="button" class="td-btn td-btn-ghost" data-open-student="${student.id}">${escapeHtml(student.name)}</button><span>${grade}</span></h3>
            <div class="td-stand-grid">${chips}</div>
          </article>`;
      })
      .join("");
    const levelHint = classLevels().stagesEnabled
      ? "Offen ist gestrichelt. In Arbeit hat einen farbigen Rand. Sicher ist gefüllt. Daneben steht immer das Level im Wort."
      : "Offen ist gestrichelt. In Arbeit hat einen farbigen Rand. Sicher ist gefüllt. Angezeigt wird der Unterthema-Stand (keine Rookie/Operator/Street-Legend-Stufen aktiv).";
    return `<div class="td-stand-list" style="margin-top:12px">${cards}</div>
      <p class="td-muted">${levelHint}</p>`;
  }

  function renderListe() {
    const list = filteredStudents();
    const rows = list
      .map((student) => {
        const n = student.hints?.length || 0;
        return `
          <button type="button" class="td-row" data-open-student="${student.id}">
            <span>${escapeHtml(student.name)}</span>
            <span class="td-list-meta">
              <span class="td-muted">${student.targetGradeLabel ? `Note ${escapeHtml(student.targetGradeLabel)}` : "keine Zielnote"}</span>
              ${standBar(student)}
              <span class="td-badge ${n ? "" : "is-none"}">${n === 1 ? "1 Hinweis" : n ? `${n} Hinweise` : "kein Hinweis"}</span>
            </span>
          </button>`;
      })
      .join("");
    return `
      <div class="td-head">
        <div>
          <p class="td-kicker">Hinweise, keine Rangliste</p>
          <h1 class="td-title">Schüler:innen</h1>
        </div>
        <input id="studentSearch" class="td-search" type="search" placeholder="Name suchen" value="${escapeHtml(state.query)}" aria-label="Suchen" />
      </div>
      <label class="td-filter"><input type="checkbox" id="hintOnly" ${state.hintOnly ? "checked" : ""}/> nur mit Hinweis</label>
      <div class="td-list">${rows || `<p class="td-muted">Niemand passt zur Suche.</p>`}</div>`;
  }

  function standBar(student) {
    const total = Number(student.totalGoals) || 0;
    const sicher = student.sicher || {};
    const n = (Number(sicher.rookie) || 0) + (Number(sicher.operator) || 0) + (Number(sicher.street_legend) || 0) + (Number(sicher.unterthema) || 0);
    const pct = total ? Math.min(100, Math.round((n / Math.max(total, 1)) * 100)) : 0;
    return `<span class="td-mini-bar" title="Stand"><i style="width:${pct}%"></i></span>`;
  }

  function pathBars(student) {
    const { markTiers, stagesEnabled } = classLevels();
    const total = Number(student.totalGoals) || 0;
    const sicher = student.sicher || {};
    const grade = student.targetGradeLabel || "";
    const tiers = stagesEnabled ? markTiers : ["unterthema"];
    const labels = { rookie: "Rookie", operator: "Operator", street_legend: "Street Legend", unterthema: "Unterthema" };
    const rows = tiers
      .map((tier) => {
        const n = Number(sicher[tier]) || 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return `<div class="td-path-row"><span>${labels[tier] || tier} ${n}/${total}</span><div class="td-bar"><i style="width:${pct}%"></i></div></div>`;
      })
      .join("");
    return `<section class="td-panel td-path"><p class="td-kicker">Weg zur Note ${escapeHtml(grade || "–")}</p>${rows}</section>`;
  }

  function todayPlanCard(student) {
    const plan = student.todayPlan || {};
    if (!plan.hasGoal) {
      return `<section class="td-panel td-today-plan"><p class="td-kicker">Heutiger Plan</p><p>Heute noch kein Tagesziel.</p><p class="td-muted">${escapeHtml(plan.impuls || "")}</p></section>`;
    }
    const conf =
      plan.confidence != null && plan.confidenceAfter != null
        ? `${plan.confidence} → ${plan.confidenceAfter}`
        : plan.confidenceAfter != null
          ? `${plan.confidenceAfter} von 5`
          : plan.confidence != null
            ? `${plan.confidence} von 5`
            : "keine Angabe";
    const levelRaw = String(plan.level || "").trim();
    const levelLabel =
      { rookie: "Rookie", operator: "Operator", street_legend: "Street Legend", unterthema: "Unterthema" }[
        levelRaw.toLowerCase()
      ] || levelRaw;
    const planB = String(plan.planB || "").trim();
    return `<section class="td-panel td-today-plan">
      <p class="td-kicker">Heutiger Plan</p>
      <p><strong>Mission:</strong> ${escapeHtml(plan.mission || "–")}${levelLabel ? ` · ${escapeHtml(levelLabel)}` : ""}</p>
      <p><strong>Ich-kann-Satz:</strong> ${escapeHtml(plan.ichKann || "–")}</p>
      <p><strong>Strategie:</strong> ${escapeHtml(plan.strategy || "keine Angabe")}</p>
      <p><strong>Arbeitsweise:</strong> ${escapeHtml(plan.workStyle || "keine Angabe")}</p>
      <p class="${planB ? "" : "td-planb-missing"}"><strong>Plan B:</strong> ${
        planB ? escapeHtml(planB) : "kein Plan B, kurz nachfragen"
      }</p>
      <p><strong>Selbsteinschätzung:</strong> ${escapeHtml(conf)}</p>
      <p><strong>Tagesabschluss:</strong> ${escapeHtml(goalReachedLabel(plan.goalReached) || (plan.reflected ? "abgeschlossen" : "nein"))}</p>
      ${
        plan.goalChanged
          ? `<p><strong>Ziel hat sich geändert:</strong> ${escapeHtml(plan.newGoalText || "neues Ziel nicht angegeben")}</p>`
          : ""
      }
      <p class="td-idea"><strong>Gesprächsimpuls:</strong> ${escapeHtml(plan.impuls || "")}</p>
    </section>`;
  }

  function renderProfil(student) {
    const list = filteredStudents();
    const index = list.findIndex((item) => Number(item.id) === Number(student.id));
    const exam = state.view?.levelCheck?.examLabel
      ? `${state.view.levelCheck.examLabel}${state.view.levelCheck.examDate ? ` ${String(state.view.levelCheck.examDate).split("-").reverse().join(".")}` : ""}`
      : "kein Termin";
    const hints = (student.hints || [])
      .map(
        (hint) => `
        <article class="td-hint ${hint.kind === "strength" ? "is-strength" : ""}">
          <p class="td-tag">${hint.kind === "strength" ? "Stärke" : "Gespräch lohnt sich"}</p>
          <h3>${escapeHtml(hint.title)}</h3>
          <p class="td-fact">${escapeHtml(hint.fact)}</p>
          <p class="td-idea"><strong>Impuls:</strong> ${escapeHtml(hint.prompt)}</p>
          <p class="td-idea">${escapeHtml(hint.idea)}</p>
        </article>`
      )
      .join("");
    const neutral = (student.neutral || [])
      .map((item) => `<p class="td-note">${escapeHtml(item.text)}</p>`)
      .join("");
    const { stagesEnabled, markTiers } = classLevels();
    const path = student.path
      ? stagesEnabled
        ? `Zielpfad zu Note ${escapeHtml(student.targetGradeLabel || "")}: ${[
            markTiers.includes("rookie") ? `Rookie ${Math.round(student.path.rookie * 100)} %` : "",
            markTiers.includes("operator") ? `Operator ${Math.round(student.path.operator * 100)} %` : "",
            markTiers.includes("street_legend")
              ? `Street Legend ${Math.round(student.path.street_legend * 100)} %`
              : ""
          ]
            .filter(Boolean)
            .join(", ")}.`
        : `Zielpfad zu Note ${escapeHtml(student.targetGradeLabel || "")}: Lernstand über Unterthema (keine Stufen aktiv).`
      : "Kein Zielpfad, weil keine Zielnote gespeichert ist.";
    const sicher = student.sicher || {};
    const sicherLine = stagesEnabled
      ? `Sichere Level: ${[
          markTiers.includes("rookie") ? `Rookie ${sicher.rookie || 0}` : "",
          markTiers.includes("operator") ? `Operator ${sicher.operator || 0}` : "",
          markTiers.includes("street_legend") ? `Street Legend ${sicher.street_legend || 0}` : ""
        ]
          .filter(Boolean)
          .join(", ")} von ${student.totalGoals || 0} Unterthemen. ${escapeHtml(student.prognosisReason || "")}.`
      : `Lernstand über Unterthema (${student.totalGoals || 0} Unterthemen). ${escapeHtml(student.prognosisReason || "")}.`;
    const week = (student.week || [])
      .map((day) => {
        const label = ["", "Mo", "Di", "Mi", "Do", "Fr"][new Date(`${day.date}T12:00:00`).getDay()] || day.date;
        const mark = day.reflected ? "R" : day.planned ? "P" : "·";
        const cls = day.reflected ? "is-reflect" : day.planned ? "is-plan" : "";
        return `<span class="td-day ${cls}">${label} ${mark}</span>`;
      })
      .join("");
    const rows = (student.stands || [])
      .map(
        (stand) => `
        <tr>
          <td data-label="Unterthema">${escapeHtml(stand.text)}</td>
          <td data-label="selbst">${levelChip(stand)}</td>
          <td data-label="Levelcheck">${escapeHtml(stand.levelcheck || "noch kein Ergebnis")}</td>
          <td data-label="Einordnung">${
            stand.status === "sicher" ? "sicher" : stand.status === "in_arbeit" ? "teilweise" : "noch nicht"
          }</td>
        </tr>`
      )
      .join("");
    const stats = student.helpStats || {};
    const groups = (student.helpGroups || []).join(", ") || "keinem Muster zugeordnet";
    const head = `
      ${toast()}
      <div class="td-profile-top">
        <div>
          <p class="td-kicker">${escapeHtml(state.view?.class?.name || "")} · ${escapeHtml(state.view?.levelCheck?.subject || "")}</p>
          <h1 class="td-title">${escapeHtml(student.name)}</h1>
          <p class="td-lead">Zielnote ${escapeHtml(student.targetGradeLabel || "keine")} · Bestätigter Stand: ${
            student.levelcheckCount
              ? escapeHtml(student.prognosisReason || "noch nicht bestimmbar")
              : "noch nicht bestimmbar"
          } · bewertete Levelchecks ${student.levelcheckCount || 0}</p>
          <p class="td-muted">Training: ${escapeHtml(student.selfSicher || "noch kein Stand")} · Nächster Schritt: ${
            student.levelcheckCount ? "Stand mit Levelcheck weiter prüfen" : "ersten Levelcheck machen"
          }</p>
        </div>
        <div class="td-arrows">
          <button type="button" class="td-btn td-btn-ghost" data-step="-1" ${index <= 0 ? "disabled" : ""}>Zurück</button>
          <button type="button" class="td-btn td-btn-ghost" data-step="1" ${index < 0 || index >= list.length - 1 ? "disabled" : ""}>Weiter</button>
          <button type="button" class="td-btn td-btn-go" data-print>Bilanzgespräch vorbereiten</button>
        </div>
      </div>`;
    student._profileBits = { head, hints, neutral, path, sicherLine, rows, stats, groups, week };
    return `${head}${todayPlanCard(student)}${pathBars(student)}`;
  }

  function renderProfilHeute(student) {
    renderProfil(student);
    return `${student._profileBits.head}${todayPlanCard(student)}`;
  }

  function renderProfilLernstand(student) {
    renderProfil(student);
    const bits = student._profileBits;
    return `${bits.head}${pathBars(student)}
      <details class="td-fold" open>
        <summary><span class="td-kicker">Ziele setzen</span><strong>${
          student.levelcheckCount
            ? escapeHtml(prognosisLabel(student.prognosis))
            : "Bestätigter Stand noch nicht bestimmbar"
        }</strong></summary>
        <div class="td-fold-body">
          <p>${escapeHtml(bits.path)}</p>
          <p>${bits.sicherLine}</p>
        </div>
      </details>
      <details class="td-fold" open>
        <summary><span class="td-kicker">Selbsteinschätzung</span><strong>Levelcheck pro Unterthema</strong></summary>
        <div class="td-fold-body">
          <table class="td-mini">
            <thead><tr><th>Unterthema</th><th>selbst</th><th>Levelcheck</th><th>Einordnung</th></tr></thead>
            <tbody>${bits.rows}</tbody>
          </table>
        </div>
      </details>`;
  }

  function renderProfilHinweise(student) {
    renderProfil(student);
    const bits = student._profileBits;
    return `${bits.head}
      <div id="printSheet">
        ${bits.hints || `<p class="td-muted">Im gewählten Zeitraum kein Hinweis mit genug Belegen.</p>`}
        ${bits.neutral}
        ${student.note ? `<p class="td-print-only"><strong>Notiz:</strong> ${escapeHtml(student.note)}</p>` : ""}
      </div>
      <details class="td-fold" open>
        <summary><span class="td-kicker">Hilfe holen</span><strong>${escapeHtml(bits.groups)}</strong></summary>
        <div class="td-fold-body">
          <p>Hilfe-Signale im Zeitraum: ${bits.stats.helpCount ?? "keine Angabe"}. Coach-Nachrichten: ${bits.stats.coachCount ?? "keine Angabe"}. Gespeicherte Taktik: ${bits.stats.tacticCount ?? "keine Angabe"}. Längste Zeit ohne Eintrag in der App während der Stunde: ${bits.stats.stallMinutes == null ? "nicht messbar" : `${bits.stats.stallMinutes} Minuten`}.</p>
        </div>
      </details>
      <details class="td-fold" open>
        <summary><span class="td-kicker">Arbeitsweise</span><strong>${bits.week ? "diese Woche" : "keine Wochendaten"}</strong></summary>
        <div class="td-fold-body">
          ${
            bits.week
              ? `<div class="td-week">${bits.week}</div>
          <p class="td-muted">P = Tagesziel gesetzt, R = reflektiert. Leere Tage sind nicht als 0 gewertet.</p>`
              : `<p class="td-muted">Für diese Woche liegen noch keine Tageseinträge vor.</p>`
          }
        </div>
      </details>
      <section class="td-panel" style="margin-top:12px">
        <p class="td-kicker">Notiz fürs Bilanzgespräch · nur für Lehrkräfte</p>
        <textarea class="td-area" id="teacherNote" maxlength="800">${escapeHtml(student.note || "")}</textarea>
        <div class="td-actions">
          <button type="button" class="td-btn td-btn-go" data-save-note="${student.id}">Notiz speichern</button>
          <button type="button" class="td-btn td-btn-ghost" data-back-list>Zur Liste</button>
        </div>
      </section>`;
  }

  function renderSchueler() {
    const student = currentStudent();
    if (student) {
      return `
        <div class="spielfeld-view" data-view="heute">${renderProfilHeute(student)}</div>
        <div class="spielfeld-view" data-view="lernstand" hidden>${renderProfilLernstand(student)}</div>
        <div class="spielfeld-view" data-view="hinweise" hidden>${renderProfilHinweise(student)}</div>`;
    }
    return `<div class="spielfeld-view is-on" data-view="liste">${renderListe()}</div>`;
  }

  function renderSetupBanner() {
    if (state.me?.setupDone) return "";
    return `
      <div class="td-setup-banner">
        <p>Erste Klasse einrichten: Schüler:innen, Stundenplan, Levelplan, Ziele, Material und Termin.</p>
        <button type="button" class="td-btn td-btn-go" id="teacherSetupResumeBtn">Einrichtung fortsetzen</button>
      </div>`;
  }

  function renderWerkzeuge() {
    const groups = [
      {
        title: "Einrichten",
        tools: [
          { setup: true, title: "Ersteinrichtung", desc: "Klasse, Schüler:innen, Stundenplan, Levelplan, Ziele, Material, Termin." },
          { href: hrefWithClass("/teacher/students"), title: "Schüler:innen anlegen", desc: "Konten und Einmalpasswörter für deine Klasse" },
          { href: hrefWithClass("/teacher/timetable"), title: "Stundenplan", desc: "Stunden der Klasse pflegen" },
          { href: hrefWithClass("/teacher/app-module"), title: "App-Module", desc: "Welche Bereiche Schüler:innen in der App sehen" }
        ]
      },
      {
        title: "Inhalte",
        tools: [
          { href: hrefWithClass("/teacher/levelplan"), title: "Levelplan", desc: "Plan importieren, ansehen, ergänzen und der Klasse zuweisen" },
          { href: hrefWithClass("/teacher/was-goals"), title: "Was-Ziele", desc: "Was-Ziele = Ich-kann-Sätze je Unterthema" },
          { href: hrefWithClass("/teacher/lesson-goals"), title: "Wie-Ziele", desc: "Wie-Ziele = Lernstrategien fürs Fach" },
          { href: hrefWithClass("/teacher/materialschrank"), title: "Materialschrank", desc: "Links und Übungen für die Klasse als Kacheln anlegen" }
        ]
      },
      {
        title: "Unterricht",
        tools: [
          { href: hrefWithClass("/teacher/einstieg"), title: "Gemeinsamer Einstieg", desc: "Runde starten, Klassenstand und Tafel – ohne Beamer-Spiegelung" },
          { href: hrefWithClass("/teacher/beamer"), title: "Beamer", desc: "Klassenraum-Ansicht ohne Lehrkraft-Navigation" },
          { href: hrefWithClass("/teacher/autopilot"), title: "Autopilot", desc: "Beamer läuft von allein: Phasen, Ziehung, Side Quest" },
          { href: hrefWithClass("/teacher/testmodus"), title: "Testmodus", desc: "Zeitraffer für Testklassen: Stunde und Tag vorspulen" },
          { href: hrefWithClass("/teacher/gruppenmodus"), title: "Gruppenmodus", desc: "Rollen und Gruppen" }
        ]
      },
      {
        title: "Auswertung",
        tools: [
          { href: hrefWithClass("/teacher/termine"), title: "Termine", desc: "Klassenarbeiten, Tests, Levelchecks" },
          { href: hrefWithClass("/teacher/levelchecks"), title: "Levelchecks", desc: "Nachweise und Bewertungen" },
          { href: hrefWithClass("/teacher/week"), title: "Wochenübersicht", desc: "Aktivität über die Woche, ohne Wertung" }
        ]
      }
    ];
    return `
      ${renderSetupBanner()}
      <p class="td-kicker">Lernbegleitung</p>
      <h1 class="td-title">Werkzeuge</h1>
      <p class="td-lead">Zuerst einrichten, dann Inhalte, Unterricht und Auswertung.</p>
      ${groups
        .map(
          (group) => `
        <section class="td-tool-group">
          <h2 class="td-tool-group__title">${escapeHtml(group.title)}</h2>
          <div class="td-tool-grid">
            ${group.tools
              .map((tool) =>
                tool.setup
                  ? `<button type="button" class="td-tool" id="teacherSetupOpenBtn">
                      <h3>${escapeHtml(tool.title)}</h3>
                      <p>${escapeHtml(tool.desc)}</p>
                      <span>Öffnen →</span>
                    </button>`
                  : `<a class="td-tool" href="${tool.href}">
                      <h3>${escapeHtml(tool.title)}</h3>
                      <p>${escapeHtml(tool.desc)}</p>
                      <span>Öffnen →</span>
                    </a>`
              )
              .join("")}
          </div>
        </section>`
        )
        .join("")}`;
  }

  const TEACHER_SPHERES = [
    {
      id: "cockpit",
      title: "Cockpit",
      text: "Wer braucht dich jetzt, Gespräche und der Stand der Stunde.",
      href: "/teacher/cockpit",
      icon: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 20h8M12 18v2"/>'
    },
    {
      id: "klasse",
      title: "Klasse",
      text: "Muster für die nächste Stunde und der Lernstand der Klasse.",
      href: "/teacher/klasse",
      icon: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-4M12 15V8M16 15v-6"/>'
    },
    {
      id: "schueler",
      title: "Schüler:innen",
      text: "Liste mit Zielnote, heutigem Plan und Gesprächsimpuls.",
      href: "/teacher/schuelerinnen",
      icon: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.5-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 19c.3-2 1.6-3.4 3.6-4"/>'
    },
    {
      id: "werkzeuge",
      title: "Werkzeuge",
      text: "Einrichten, Inhalte, Unterricht und Auswertung an einem Ort.",
      href: "/teacher/werkzeuge",
      icon: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4L16 11z"/>'
    },
    {
      id: "beamer",
      title: "Beamer",
      text: "Klassenraum-Ansicht ohne Lehrkraft-Navigation.",
      href: "/teacher/beamer",
      icon: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'
    },
    {
      id: "einstieg",
      title: "Gemeinsamer Einstieg",
      text: "Runde starten, Klassenstand und Tafel.",
      href: "/teacher/einstieg",
      icon: '<path d="M4 19V5h10l6 6v8z"/><path d="M14 5v6h6"/>'
    }
  ];

  function needsTapPreview() {
    return window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches;
  }

  function sphereById(id) {
    return TEACHER_SPHERES.find((item) => item.id === id) || TEACHER_SPHERES[0];
  }

  function renderStart() {
    const className = currentClassName() || "keine Klasse";
    const preview = sphereById(state.hubPreview);
    const n = TEACHER_SPHERES.length;
    const spheres = TEACHER_SPHERES.map((sphere, i) => {
      const angle = -90 + (360 / n) * i;
      return `<button type="button" class="hub-bub${state.hubPreview === sphere.id ? " is-sel" : ""}" style="--a:${angle}deg;--d:${i * 40}ms" data-hub-preview="${sphere.id}" data-hub-href="${hrefWithClass(sphere.href)}" aria-label="${escapeHtml(sphere.title)}">
        <svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sphere.icon}</svg>
        <span>${escapeHtml(sphere.title)}</span>
      </button>`;
    }).join("");
    return `
      <div class="hub-page hub-wheel-page teacher-hub">
        <div class="hub-wheel-layout">
          <section class="hub-wheel-left">
            <div class="hub-wheel-panel hub-wheel-heute">
              <span class="hub-wheel-kicker">Lehrkraft</span>
              <h1 class="hub-wheel-hello">Klasse ${escapeHtml(className)}</h1>
              <p class="hub-wheel-lead">Wähle einen Bereich. Die Klasse oben gilt für alle Seiten.</p>
            </div>
            <div class="hub-wheel-panel hub-wheel-preview" id="teacherHubPreview">
              <span class="hub-wheel-kicker">Vorschau</span>
              <h2>${escapeHtml(preview.title)}</h2>
              <p>${escapeHtml(preview.text)}</p>
              <a class="hub-hero-btn hub-hero-btn--primary hub-wheel-btn hub-wheel-btn--go" href="${hrefWithClass(preview.href)}">Öffnen →</a>
            </div>
          </section>
          <div class="hub-orbit-wrap">
            <div class="hub-orbit is-open" id="teacherHubOrbit">
              <div class="hub-orbit-ring" aria-hidden="true"></div>
              ${spheres}
              <div class="hub-orb teacher-hub-orb" aria-hidden="true">
                <div class="hub-orb-in">
                  <strong>${escapeHtml(className)}</strong>
                  <small>Klasse</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function setHubPreview(id) {
    state.hubPreview = id || "cockpit";
    const preview = sphereById(state.hubPreview);
    const card = document.getElementById("teacherHubPreview");
    if (card) {
      card.querySelector("h2").textContent = preview.title;
      card.querySelector("p").textContent = preview.text;
      const link = card.querySelector("a");
      if (link) link.setAttribute("href", hrefWithClass(preview.href));
    }
    document.querySelectorAll("#teacherHubOrbit .hub-bub").forEach((btn) => {
      btn.classList.toggle("is-sel", btn.getAttribute("data-hub-preview") === state.hubPreview);
    });
  }

  function syncTeacherShell() {
    const hideWheels = state.tab === "start" || state.tab === "werkzeuge" || state.tab === "beamer" || state.tab === "autopilot" || state.tab === "testmodus";
    document.body.classList.toggle("teacher-hub-on", state.tab === "start");
    document.querySelector(".td-tabs")?.toggleAttribute("hidden", true);
    const brand = document.querySelector(".td-brand");
    if (brand) brand.setAttribute("href", hrefWithClass("/teacher"));
    if (hideWheels) {
      window.TeacherSpielfeld?.unmount?.();
      return;
    }
    if (!window.TeacherSpielfeld) return;
    const query = classQuery();
    if (state.tab === "cockpit") {
      window.TeacherSpielfeld.mount({
        section: "cockpit",
        classQuery: query,
        defaultView: "jetzt",
        views: [
          { id: "jetzt", title: "Jetzt", icon: "jetzt" },
          { id: "route", title: "Route", icon: "route" },
          { id: "spiel", title: "Klassen-Spiel", icon: "spiel" },
          { id: "verlauf", title: "Verlauf", icon: "verlauf" },
          { id: "spalten", title: "Spalten", icon: "spalten" }
        ],
        onView(id) {
          window.TeacherCockpit?.setPageView?.(id);
        }
      });
      return;
    }
    if (state.tab === "klasse") {
      window.TeacherSpielfeld.mount({
        section: "klasse",
        classQuery: query,
        defaultView: "naechste",
        views: [
          { id: "naechste", title: "Nächste Stunde", icon: "naechste" },
          { id: "stand", title: "Stand", icon: "stand" }
        ],
        onView(id) {
          state.klasseMode = id === "stand" ? "stand" : "muster";
        }
      });
      return;
    }
    if (state.tab === "schueler") {
      const detail = !!state.studentId;
      window.TeacherSpielfeld.mount({
        section: "schueler",
        classQuery: query,
        defaultView: detail ? "heute" : "liste",
        views: detail
          ? [
              { id: "heute", title: "Heute", icon: "heute" },
              { id: "lernstand", title: "Lernstand", icon: "lernstand" },
              { id: "hinweise", title: "Hinweise", icon: "hinweise" }
            ]
          : [{ id: "liste", title: "Liste", icon: "liste" }]
      });
    }
  }

  function showCockpit({ beamer = false, autopilot = null } = {}) {
    if (!window.TeacherCockpit || !state.classId) {
      appEl.innerHTML = `<div class="td-panel td-empty"><strong>${escapeHtml(state.view?.message || "Keine Klasse zugewiesen.")}</strong></div>`;
      return;
    }
    window.TeacherCockpit.show(appEl, {
      classId: state.classId,
      levelCheckId: state.levelCheckId,
      range: state.range,
      view: state.view,
      toast: state.toast,
      api,
      escapeHtml,
      beamerMode: beamer,
      autopilot,
      setView(view) {
        state.view = view;
        state.levelCheckId = view?.levelCheck?.id || state.levelCheckId;
      }
    });
  }

  function renderTestClock() {
    return `<div class="td-panel ck-autopilot-settings" id="ckTestClockRoot">
      <p class="td-kicker">Nur Testklassen</p>
      <h2>Testmodus</h2>
      <p class="td-muted">Lade Testuhr…</p>
    </div>`;
  }

  async function loadTestClockUi() {
    const root = document.getElementById("ckTestClockRoot");
    if (!root || !state.classId) return;
    try {
      const data = await api(`/api/teacher/test-clock?classId=${encodeURIComponent(state.classId)}`);
      window.TestClockBanner?.paint?.(data);
      if (!data.allowed) {
        root.innerHTML = `
          <p class="td-kicker">Nur Testklassen</p>
          <h2>Testmodus</h2>
          <p>Diese Klasse hat keine Testkonten. Der Zeitraffer bleibt aus, damit echte Klassen die echte Uhr behalten.</p>`;
        return;
      }
      root.innerHTML = `
        <p class="td-kicker">Nur Testklassen</p>
        <h2>Testmodus</h2>
        <p class="td-muted">Schüler:innen und Cockpit sehen dann diesen Tag und diese Uhrzeit. Die echte Klasse bleibt unberührt.</p>
        <p><strong>Jetzt:</strong> ${escapeHtml(
          data.enabled
            ? `${String(data.date || "").split("-").reverse().join(".")} · ${data.time}`
            : "echte Uhr"
        )}${data.running ? ` · Zeitraffer ${escapeHtml(String(data.speed || 10))}×` : ""}</p>
        <form id="ckTestClockForm" class="ck-auto-form">
          <label>Datum <input type="date" name="date" value="${escapeHtml(data.date || "")}"/></label>
          <label>Uhrzeit <input type="time" name="time" value="${escapeHtml(data.time || "")}"/></label>
          <label>Tempo
            <select name="speed">
              ${[1, 5, 10, 20]
                .map(
                  (n) =>
                    `<option value="${n}" ${Number(data.speed) === n ? "selected" : ""}>${n}×</option>`
                )
                .join("")}
            </select>
          </label>
          <button type="submit" class="td-btn">Uhrzeit setzen</button>
        </form>
        <div class="ck-auto-sim" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
          <button type="button" class="td-btn" data-clock-action="nextLesson">Nächste Stunde</button>
          <button type="button" class="td-btn" data-clock-action="nextMath">Nächste Mathestunde</button>
          <button type="button" class="td-btn" data-clock-action="${data.running ? "stop" : "start"}">${
            data.running ? "Zeitraffer anhalten" : "Zeitraffer starten"
          }</button>
          <button type="button" class="td-btn td-btn-ghost" data-clock-action="off">Echte Uhr</button>
        </div>`;
      const post = async (body) => {
        const next = await api("/api/teacher/test-clock", {
          method: "POST",
          body: JSON.stringify({ classId: state.classId, ...body })
        });
        window.TestClockBanner?.paint?.(next);
        state.toast = next.enabled
          ? `Testmodus: ${next.date} · ${next.time}`
          : "Wieder echte Uhr.";
        await loadTestClockUi();
      };
      root.querySelector("#ckTestClockForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        await post({
          action: "set",
          date: fd.get("date"),
          time: fd.get("time"),
          speed: Number(fd.get("speed"))
        });
      });
      root.querySelectorAll("[data-clock-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const speed = Number(root.querySelector("[name=speed]")?.value) || data.speed || 10;
          await post({ action: btn.getAttribute("data-clock-action"), speed });
        });
      });
    } catch (err) {
      root.innerHTML = `<p class="td-toast">${escapeHtml(err.message || "Fehler")}</p>`;
    }
  }

  function renderAutopilotSettings() {
    return `<div class="td-panel ck-autopilot-settings" id="ckAutopilotRoot">
      <p class="td-kicker">Pro Klasse</p>
      <h2>Autopilot</h2>
      <p class="td-muted">Einmal einrichten – Beamer läuft den Tag allein. <a href="${hrefWithClass("/teacher/beamer")}">Beamer öffnen →</a></p>
      <p class="td-muted">Lade Einstellungen…</p>
    </div>`;
  }

  async function loadAutopilotSettingsUi() {
    const root = document.getElementById("ckAutopilotRoot");
    if (!root || !state.classId) return;
    try {
      const data = await api(`/api/teacher/autopilot?classId=${encodeURIComponent(state.classId)}`);
      const s = data.settings || {};
      const lessons = (data.preview?.lessons || [])
        .map((l) => `<li><strong>${escapeHtml(l.timeslot)}</strong> · ${escapeHtml(l.subject)}${l.room ? ` · ${escapeHtml(l.room)}` : ""}</li>`)
        .join("");
      root.innerHTML = `
        <p class="td-kicker">Pro Klasse</p>
        <h2>Autopilot</h2>
        <p class="td-muted">Beamer-Link: <a href="${hrefWithClass("/teacher/beamer")}">${escapeHtml(hrefWithClass("/teacher/beamer"))}</a></p>
        <form id="ckAutopilotForm" class="ck-auto-form">
          <label><input type="checkbox" name="enabled" ${s.enabled ? "checked" : ""}/> Autopilot an</label>
          <label><input type="checkbox" name="phasesOn" ${s.phasesOn ? "checked" : ""}/> Phasen an</label>
          <label><input type="checkbox" name="autoRaffleOn" ${s.autoRaffleOn ? "checked" : ""}/> Automatische Ziehung an</label>
          <label>Ziehung XP <input type="number" name="raffleXp" min="1" max="100" value="${Number(s.raffleXp) || 10}"/></label>
          <label>Ziehung Minuten vor Ende <input type="number" name="raffleLeadMinutes" min="1" max="30" value="${Number(s.raffleLeadMinutes) || 5}"/></label>
          <label><input type="checkbox" name="autoSideQuestOn" ${s.autoSideQuestOn ? "checked" : ""}/> Automatische Side Quest an</label>
          <label><input type="checkbox" name="autoLevelcheckReleaseOn" ${s.autoLevelcheckReleaseOn ? "checked" : ""}/> Automatische Levelcheck-Freigabe an</label>
          <label>Freigabe nach Schultagen <input type="number" name="levelcheckReleaseSchoolDays" min="1" max="10" value="${Number(s.levelcheckReleaseSchoolDays) || 2}"/></label>
          <label><input type="checkbox" name="namesOnBeamer" ${s.namesOnBeamer ? "checked" : ""}/> Namen am Beamer an</label>
          <label><input type="checkbox" name="soundOn" ${s.soundOn ? "checked" : ""}/> Ton an</label>
          <label>Startphase (min) <input type="number" name="startPhaseMinutes" min="1" max="40" value="${Number(s.startPhaseMinutes) || 10}"/></label>
          <label>Abschlussphase (min) <input type="number" name="endPhaseMinutes" min="1" max="40" value="${Number(s.endPhaseMinutes) || 10}"/></label>
          <label>Wartebildschirm vor Beginn (min) <input type="number" name="waitBeforeMinutes" min="0" max="30" value="${Number(s.waitBeforeMinutes) || 5}"/></label>
          <fieldset class="ck-auto-sim">
            <legend>Simulation (Tests)</legend>
            <label>Datum <input type="date" name="simDate" value="${escapeHtml(s.simDate || "")}"/></label>
            <label>Uhrzeit <input type="time" name="simTime" value="${escapeHtml(s.simTime || "")}"/></label>
          </fieldset>
          <button type="submit" class="td-btn">Speichern</button>
        </form>
        <h3>So sieht dein Tag aus</h3>
        <ul class="ck-auto-preview">${lessons || "<li>Heute keine Stunden im Plan.</li>"}</ul>
        <div id="ckLcProposals"></div>`;
      root.querySelector("#ckAutopilotForm")?.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const settings = {
          enabled: fd.get("enabled") === "on",
          phasesOn: fd.get("phasesOn") === "on",
          autoRaffleOn: fd.get("autoRaffleOn") === "on",
          raffleXp: Number(fd.get("raffleXp")),
          raffleLeadMinutes: Number(fd.get("raffleLeadMinutes")),
          autoSideQuestOn: fd.get("autoSideQuestOn") === "on",
          autoLevelcheckReleaseOn: fd.get("autoLevelcheckReleaseOn") === "on",
          levelcheckReleaseSchoolDays: Number(fd.get("levelcheckReleaseSchoolDays")),
          namesOnBeamer: fd.get("namesOnBeamer") === "on",
          soundOn: fd.get("soundOn") === "on",
          startPhaseMinutes: Number(fd.get("startPhaseMinutes")),
          endPhaseMinutes: Number(fd.get("endPhaseMinutes")),
          waitBeforeMinutes: Number(fd.get("waitBeforeMinutes")),
          simDate: fd.get("simDate") || null,
          simTime: fd.get("simTime") || null
        };
        await api("/api/teacher/autopilot", {
          method: "PUT",
          body: JSON.stringify({ classId: state.classId, settings })
        });
        state.toast = "Autopilot gespeichert.";
        await loadAutopilotSettingsUi();
      });
      if (state.levelCheckId) loadLevelcheckProposalsUi().catch(() => {});
    } catch (err) {
      root.innerHTML = `<p class="td-toast">${escapeHtml(err.message || "Fehler")}</p>`;
    }
  }

  async function loadLevelcheckProposalsUi() {
    const box = document.getElementById("ckLcProposals");
    if (!box || !state.classId || !state.levelCheckId) return;
    const data = await api(
      `/api/teacher/levelcheck-proposals?classId=${encodeURIComponent(state.classId)}&levelCheckId=${encodeURIComponent(state.levelCheckId)}`
    );
    if (data.hasExisting) {
      box.innerHTML = `<p class="td-muted">Für diese Einheit gibt es schon Levelchecks.</p>`;
      return;
    }
    const rows = (data.proposals || [])
      .map(
        (p, i) => `<label class="ck-auto-prop">
          <input type="checkbox" name="prop" value="${i}" checked/>
          <span><strong>${escapeHtml(p.date)}</strong> · ${escapeHtml(p.title)} · ${escapeHtml(p.checkLevel)}
          <small>${escapeHtml((p.missionLabels || []).slice(0, 3).join(", "))}</small></span>
        </label>`
      )
      .join("");
    box.innerHTML = `<h3>Vorgeschlagene Levelchecks</h3>
      <div class="ck-auto-props">${rows || "<p>Kein Ziel-Termin – Vorschlag nicht möglich.</p>"}</div>
      ${rows ? `<button type="button" class="td-btn" id="ckLcAcceptAll">Alle übernehmen</button>` : ""}`;
    box.querySelector("#ckLcAcceptAll")?.addEventListener("click", async () => {
      const selected = [...box.querySelectorAll('input[name="prop"]:checked')].map((el) =>
        data.proposals[Number(el.value)]
      );
      await api("/api/teacher/levelcheck-proposals/accept", {
        method: "POST",
        body: JSON.stringify({
          classId: state.classId,
          levelCheckId: state.levelCheckId,
          items: selected
        })
      });
      state.toast = "Levelchecks übernommen.";
      await loadLevelcheckProposalsUi();
    });
  }

  function startBeamerAutopilot() {
    document.body.classList.add("ck-beamer");
    document.querySelector(".td-top")?.classList.add("td-top--hidden-beamer");
    if (!window.TeacherCockpitAutopilot) {
      showCockpit({ beamer: true });
      return;
    }
    window.TeacherCockpitAutopilot.start({
      api,
      getClassId: () => state.classId,
      setClassId(id) {
        if (Number(id) === Number(state.classId)) return;
        state.classId = Number(id);
        fillClasses();
      },
      setLevelCheckId(id) {
        state.levelCheckId = id || null;
      },
      onLive({ schedule, settings, phase }) {
        const focus = schedule?.current || schedule?.focus;
        if (focus?.levelCheckId) state.levelCheckId = focus.levelCheckId;
        fillClasses();
        showCockpit({
          beamer: true,
          autopilot: {
            phase: phase || null,
            settings: settings || {},
            schedule,
            allStartedEndsStart: true
          }
        });
      }
    });
  }

  function render() {
    markTabs();
    if (state.tab === "beamer") {
      window.TeacherSpielfeld?.unmount?.();
      startBeamerAutopilot();
      return;
    }
    window.TeacherCockpitAutopilot?.stop?.();
    document.body.classList.remove("ck-beamer");
    document.querySelector(".td-top")?.classList.remove("td-top--hidden-beamer");
    if (state.tab === "autopilot") {
      window.TeacherCockpit?.hide();
      appEl.innerHTML = renderAutopilotSettings();
      loadAutopilotSettingsUi().catch(() => {});
      syncTeacherShell();
      return;
    }
    if (state.tab === "testmodus") {
      window.TeacherCockpit?.hide();
      appEl.innerHTML = renderTestClock();
      loadTestClockUi().catch(() => {});
      syncTeacherShell();
      return;
    }
    if (state.tab === "start") {
      window.TeacherCockpit?.hide();
      appEl.innerHTML = renderStart();
      syncTeacherShell();
      return;
    }
    if (state.tab === "cockpit" && window.TeacherCockpit && state.classId) {
      showCockpit({ beamer: false });
      syncTeacherShell();
      window.TeacherSpielfeld?.afterRender?.();
      return;
    }
    window.TeacherCockpit?.hide();
    if (state.loading && !state.view && state.tab !== "werkzeuge" && state.tab !== "start") {
      appEl.innerHTML = `<div class="td-panel td-empty"><strong>Lade die Klasse…</strong></div>`;
      return;
    }
    if (state.tab === "klasse") appEl.innerHTML = renderKlasse();
    else if (state.tab === "schueler") appEl.innerHTML = renderSchueler();
    else if (state.tab === "cockpit") {
      appEl.innerHTML = `<div class="td-panel td-empty"><strong>${escapeHtml(state.view?.message || "Keine Klasse zugewiesen.")}</strong></div>`;
    } else appEl.innerHTML = renderWerkzeuge();
    syncTeacherShell();
    window.TeacherSpielfeld?.afterRender?.();
  }

  async function loadView() {
    if (!state.classId) {
      state.view = { message: "Keine Klasse zugewiesen.", students: [], levelChecks: [] };
      render();
      return;
    }
    state.loading = true;
    render();
    try {
      const params = new URLSearchParams({
        classId: String(state.classId),
        range: state.range
      });
      if (state.levelCheckId) params.set("levelCheckId", state.levelCheckId);
      const data = await api(`/api/teacher/regulation?${params.toString()}`);
      state.view = data;
      state.levelCheckId = data.levelCheck?.id || state.levelCheckId;
      state.training = null;
      const trainingId = state.levelCheckId;
      if (trainingId) {
        try {
          state.training = await api(
            `/api/teacher/training?classId=${encodeURIComponent(state.classId)}&levelCheckId=${encodeURIComponent(trainingId)}`
          );
        } catch (trainingErr) {
          state.training = { message: "Training gerade nicht geladen." };
        }
      }
      if (state.studentId && !students().some((student) => Number(student.id) === Number(state.studentId))) {
        state.studentId = null;
      }
    } catch (err) {
      state.view = { message: err.message || "Laden fehlgeschlagen", students: [] };
    } finally {
      state.loading = false;
      render();
    }
  }

  function openStudent(id) {
    state.studentId = Number(id);
    state.tab = "schueler";
    syncUrl(false);
    render();
  }

  async function coach(action, button) {
    const studentId = Number(button.getAttribute("data-student"));
    const res = await api("/api/teacher/coaching", {
      method: "POST",
      body: JSON.stringify({
        action,
        studentId,
        date: state.view?.date,
        logEntryId: button.getAttribute("data-entry") || null,
        goalId: button.getAttribute("data-goal") || null
      })
    });
    state.toast = res.message || "Gespeichert.";
    await loadView();
  }

  document.querySelectorAll(".td-tabs a").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      state.tab = link.dataset.tab;
      if (state.tab !== "schueler") state.studentId = null;
      syncUrl(false);
      render();
    });
  });

  classSelect.addEventListener("change", () => {
    state.classId = Number(classSelect.value) || null;
    state.levelCheckId = null;
    state.studentId = null;
    syncUrl(true);
    if (state.classId) {
      window.TestClockBanner?.start?.(
        `/api/teacher/test-clock?classId=${encodeURIComponent(state.classId)}`
      );
    }
    loadView().catch((err) => {
      state.toast = err.message || "Fehler";
      render();
    });
  });

  document.getElementById("teacherLogoutBtn")?.addEventListener("click", () => {
    doLogout().catch(() => {});
  });
  document.getElementById("teacherAccountBtn")?.addEventListener("click", (event) => {
    event.stopPropagation();
    const menu = document.getElementById("teacherAccountMenu");
    const btn = document.getElementById("teacherAccountBtn");
    if (!menu || !btn) return;
    const open = menu.hidden;
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("click", () => {
    const menu = document.getElementById("teacherAccountMenu");
    const btn = document.getElementById("teacherAccountBtn");
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  });
  document.getElementById("addAccountBtn")?.addEventListener("click", () => {
    window.SolAuth?.addAccount?.();
  });

  window.addEventListener("teacher-setup-finished", () => {
    if (state.me) state.me.setupDone = true;
    if (state.tab === "werkzeuge") render();
  });

  appEl.addEventListener("click", (event) => {
    const range = event.target.closest("[data-range]");
    if (range) {
      state.range = range.getAttribute("data-range");
      syncUrl(true);
      loadView().catch(() => {});
      return;
    }
    const heute = event.target.closest("[data-heute]");
    if (heute) {
      state.heuteMode = heute.getAttribute("data-heute");
      render();
      return;
    }
    const klasse = event.target.closest("[data-klasse]");
    if (klasse) {
      state.klasseMode = klasse.getAttribute("data-klasse");
      render();
      return;
    }
    const open = event.target.closest("[data-open-student]");
    if (open) {
      openStudent(open.getAttribute("data-open-student"));
      return;
    }
    const step = event.target.closest("[data-step]");
    if (step) {
      const list = filteredStudents();
      const index = list.findIndex((item) => Number(item.id) === Number(state.studentId));
      const next = list[index + Number(step.getAttribute("data-step"))];
      if (next) openStudent(next.id);
      return;
    }
    const back = event.target.closest("[data-back-list]");
    if (back) {
      state.studentId = null;
      syncUrl(true);
      render();
      return;
    }
    const hubBub = event.target.closest("[data-hub-preview]");
    if (hubBub) {
      const id = hubBub.getAttribute("data-hub-preview");
      if (needsTapPreview() && !(state.hubPreviewArmed && state.hubPreview === id)) {
        state.hubPreviewArmed = true;
        setHubPreview(id);
        return;
      }
      window.location.href = hubBub.getAttribute("data-hub-href") || hrefWithClass("/teacher/cockpit");
      return;
    }
    const names = event.target.closest("[data-show-names]");
    if (names) {
      const box = document.getElementById(`names-${names.getAttribute("data-show-names")}`);
      if (box) box.hidden = !box.hidden;
      return;
    }
    const explain = event.target.closest("[data-explain]");
    if (explain) {
      state.explain =
        "Noch nicht einschätzbar. Dafür müsste ein Levelcheck-Ergebnis zu genau diesem Unterthema und Level gespeichert sein, passend zum Zeitpunkt der Selbsteinschätzung. Das gibt es so nicht. Deshalb stehen hier keine Namen.";
      render();
      return;
    }
    const helpKind = event.target.closest("[data-ck-help-kind]");
    if (helpKind) {
      event.preventDefault();
      finishHelpWithKind(helpKind.getAttribute("data-ck-help-kind")).catch(() => {});
      return;
    }
    if (event.target.closest("[data-ck-help-cancel]")) {
      event.preventDefault();
      state.helpModal = null;
      render();
      return;
    }
    const coachBtn = event.target.closest("[data-coach]");
    if (coachBtn) {
      event.preventDefault();
      const action = coachBtn.getAttribute("data-coach");
      if (action === "close_help") {
        const studentId = Number(coachBtn.getAttribute("data-student"));
        const st = students().find((s) => Number(s.id) === studentId);
        state.helpModal = {
          studentId,
          studentName: st?.name || "",
          entryId: coachBtn.getAttribute("data-entry") || "",
          goalId: coachBtn.getAttribute("data-goal") || ""
        };
        render();
        return;
      }
      coach(action, coachBtn).catch((err) => {
        state.toast = err.message || "Das konnte nicht gespeichert werden.";
        render();
      });
      return;
    }
    if (event.target.closest("[data-print]")) {
      document.querySelectorAll("#printSheet details, .td-fold").forEach((el) => {
        el.open = true;
      });
      window.print();
      return;
    }
    if (event.target.closest("[data-save-note]")) {
      const note = document.getElementById("teacherNote")?.value || "";
      api("/api/teacher/feedback", {
        method: "POST",
        body: JSON.stringify({
          studentId: Number(state.studentId),
          date: state.view?.date,
          chips: [],
          note: "",
          conversationHeld: false,
          teacherPrivateNote: note
        })
      })
        .then(() => {
          const student = currentStudent();
          if (student) student.note = note;
          state.toast = "Notiz gespeichert. Sie ist nur für Lehrkräfte sichtbar.";
          render();
        })
        .catch((err) => {
          state.toast = err.message || "Notiz nicht gespeichert.";
          render();
        });
      return;
    }
    if (event.target.closest("#addAccountBtn")) {
      window.SolAuth?.addAccount?.();
      return;
    }
    if (
      event.target.closest("#teacherSetupOpenBtn") ||
      event.target.closest("#teacherSetupResumeBtn")
    ) {
      openTeacherSetup().catch((err) => {
        state.toast = err.message || "Einrichtung konnte nicht geöffnet werden.";
        render();
      });
    }
  });

  async function openTeacherSetup() {
    try {
      await api("/api/teacher/setup/resume", { method: "POST", body: "{}" });
    } catch (_) {}
    await window.TeacherSetup?.open({
      api,
      me: state.me,
      onClassCreated: async (cls) => {
        state.me = await api("/api/teacher/me");
        state.classes = state.me.classes || [];
        if (cls?.id) state.classId = Number(cls.id);
        fillClasses();
        await loadView();
      }
    });
  }

  appEl.addEventListener("mouseover", (event) => {
    const hubBub = event.target.closest("[data-hub-preview]");
    if (!hubBub || needsTapPreview()) return;
    setHubPreview(hubBub.getAttribute("data-hub-preview"));
  });

  appEl.addEventListener("change", (event) => {
    if (event.target.id === "unitSelect") {
      state.levelCheckId = event.target.value || null;
      syncUrl(true);
      loadView().catch(() => {});
    }
  });

  appEl.addEventListener("input", (event) => {
    if (event.target.id === "hintOnly") {
      state.hintOnly = !!event.target.checked;
      render();
      return;
    }
    if (event.target.id === "studentSearch") {
      state.query = event.target.value || "";
      const list = document.querySelector(".td-list");
      if (!list) return;
      const caret = event.target.selectionStart;
      render();
      const again = document.getElementById("studentSearch");
      if (again) {
        again.focus();
        if (caret != null) again.setSelectionRange(caret, caret);
      }
    }
  });

  window.addEventListener("popstate", () => {
    const params = new URLSearchParams(location.search);
    state.tab = tabFromPath(location.pathname);
    state.range = params.get("zeit") === "woche" ? "week" : "unit";
    state.levelCheckId = params.get("einheit") || state.levelCheckId;
    state.studentId = Number(params.get("id")) || null;
    const nextClass = resolveClassId(params);
    if (nextClass && Number(nextClass) !== Number(state.classId)) {
      state.classId = nextClass;
      fillClasses();
      loadView().catch(() => render());
      return;
    }
    render();
  });

  async function boot() {
    let session = null;
    if (window.SolAuth?.enforceShell) {
      session = await window.SolAuth.enforceShell(["teacher"]);
      if (!session) {
        if (!window.__authFetchRedirecting) location.replace(`/login?loggedout=1&t=${Date.now()}`);
        return;
      }
    } else {
      session = await api("/api/auth/session");
      if (!session.authenticated || session.role !== "teacher") {
        location.replace(session.redirectTo || `/login?loggedout=1&t=${Date.now()}`);
        return;
      }
    }
    if (window.SolAuth) window.SolAuth.set("teacher");
    state.me = await api("/api/teacher/me");
    state.classes = state.me.classes || [];
    const params = new URLSearchParams(location.search);
    state.tab = tabFromPath(location.pathname);
    state.range = params.get("zeit") === "woche" ? "week" : "unit";
    state.levelCheckId = params.get("einheit") || null;
    state.studentId = Number(params.get("id")) || null;
    state.classId = resolveClassId(params) || state.classes[0]?.id || null;
    const bootClass = (state.classes || []).find((c) => Number(c.id) === Number(state.classId));
    if (bootClass) window.TeacherClass?.remember?.(bootClass);
    fillClasses();
    markTabs();
    syncUrl(true);
    if (state.classId) {
      window.TestClockBanner?.start?.(
        `/api/teacher/test-clock?classId=${encodeURIComponent(state.classId)}`
      );
    }
    await loadView();
    if (window.TeacherSetup?.maybeAutoOpen) {
      await window.TeacherSetup.maybeAutoOpen({
        api,
        me: state.me,
        classId: state.classId,
        force: params.get("setup") === "1",
        onClassCreated: async (cls) => {
          state.me = await api("/api/teacher/me");
          state.classes = state.me.classes || [];
          if (cls?.id) state.classId = Number(cls.id);
          fillClasses();
          await loadView();
        }
      });
    }
  }

  boot().catch((err) => {
    console.error(err);
    appEl.innerHTML = `<div class="td-panel td-empty"><strong>Laden fehlgeschlagen</strong><p>Bitte neu anmelden.</p></div>`;
  });
})();
