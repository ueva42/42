/**
 * Feste Admin-Leiste: Klasse, Fach, Einheit.
 * Die Auswahl gilt für die Werkzeuge, ohne Rechte oder Logins zu ändern.
 */
(function () {
  const KEY = "solAdminContext";
  const CLASS_KEY = "sol.teacher.class";

  function naturalName(a, b) {
    return String(a?.name || a || "").localeCompare(String(b?.name || b || ""), "de", {
      numeric: true,
      sensitivity: "base"
    });
  }

  function readStored() {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) || "{}") || {};
    } catch {
      return {};
    }
  }

  function writeStored(next) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* Auswahl bleibt nur in dieser Sitzung. */
    }
    try {
      const cls = state.classes.find((item) => String(item.id) === String(next.classId));
      if (cls) {
        localStorage.setItem(CLASS_KEY, JSON.stringify({ id: String(cls.id), name: cls.name || "" }));
      }
    } catch {
      /* Klasse bleibt in der URL. */
    }
  }

  function classFromUrlOrStore() {
    const params = new URLSearchParams(location.search || "");
    const raw = String(params.get("klasse") || params.get("classId") || "").trim();
    if (raw) {
      const hit =
        state.classes.find((item) => String(item.id) === raw) ||
        state.classes.find((item) => String(item.name || "").trim().toLowerCase() === raw.toLowerCase());
      if (hit) return String(hit.id);
    }
    try {
      const stored = JSON.parse(localStorage.getItem(CLASS_KEY) || "null");
      if (stored?.id && state.classes.some((item) => String(item.id) === String(stored.id))) {
        return String(stored.id);
      }
      if (stored?.name) {
        const byName = state.classes.find(
          (item) => String(item.name || "").trim().toLowerCase() === String(stored.name).trim().toLowerCase()
        );
        if (byName) return String(byName.id);
      }
    } catch {
      /* keine gespeicherte Klasse */
    }
    return "";
  }

  function syncClassUrl() {
    const cls = state.classes.find((item) => String(item.id) === String(state.classId));
    if (!cls?.name || !(location.pathname || "").startsWith("/teacher/")) return;
    const next = new URLSearchParams(location.search || "");
    if (next.get("klasse") === cls.name) return;
    next.set("klasse", cls.name);
    history.replaceState({}, "", `${location.pathname}?${next.toString()}${location.hash || ""}`);
  }

  const state = {
    classes: [],
    units: [],
    classId: "",
    subject: "",
    unitId: ""
  };

  function current() {
    return {
      classId: state.classId,
      subject: state.subject,
      unitId: state.unitId
    };
  }

  function emit() {
    writeStored(current());
    window.__adminContext = current();
    window.dispatchEvent(new CustomEvent("admin-context-change", { detail: current() }));
  }

  function subjectsFromUnits() {
    return [...new Set(state.units.map((unit) => unit.subject).filter(Boolean))].sort((a, b) =>
      String(a).localeCompare(String(b), "de")
    );
  }

  function unitsForSubject() {
    if (!state.subject) return state.units;
    return state.units.filter((unit) => unit.subject === state.subject);
  }

  function fillSelect(select, options, value, emptyLabel) {
    if (!select) return;
    select.innerHTML = "";
    if (emptyLabel) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = emptyLabel;
      select.appendChild(opt);
    }
    options.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.value;
      opt.textContent = item.label;
      if (String(item.value) === String(value)) opt.selected = true;
      select.appendChild(opt);
    });
  }

  function paint() {
    const bar = document.getElementById("adminContextBar");
    if (!bar) return;
    fillSelect(
      bar.querySelector("#adminContextClass"),
      state.classes.map((item) => ({ value: item.id, label: item.name })),
      state.classId,
      state.classes.length ? "" : "Keine Klasse"
    );
    const subjects = subjectsFromUnits();
    fillSelect(
      bar.querySelector("#adminContextSubject"),
      subjects.map((name) => ({ value: name, label: name })),
      state.subject,
      subjects.length ? "Fach wählen" : "Kein Fach"
    );
    fillSelect(
      bar.querySelector("#adminContextUnit"),
      unitsForSubject().map((unit) => ({
        value: unit.id,
        label: unit.name || unit.topic || `Einheit ${unit.id}`
      })),
      state.unitId,
      "Einheit wählen"
    );
  }

  async function loadUnits() {
    state.units = [];
    if (!state.classId) {
      paint();
      return;
    }
    try {
      const res = await fetch(`/api/teacher/levelchecks?classId=${encodeURIComponent(state.classId)}`, {
        credentials: "same-origin"
      });
      const data = await res.json().catch(() => ({}));
      const list = Array.isArray(data) ? data : data.levelChecks || data.items || [];
      state.units = list;
      if (state.unitId && !list.some((unit) => String(unit.id) === String(state.unitId))) {
        state.unitId = "";
      }
      if (!state.subject && list[0]?.subject) state.subject = list[0].subject;
      if (!state.unitId) {
        const first = unitsForSubject()[0];
        if (first) state.unitId = String(first.id);
      }
    } catch {
      state.units = [];
    }
    paint();
    emit();
  }

  async function loadClasses() {
    try {
      const res = await fetch("/api/class", { credentials: "same-origin" });
      const data = await res.json().catch(() => []);
      state.classes = (Array.isArray(data) ? data : []).slice().sort(naturalName);
    } catch {
      state.classes = [];
    }
    const stored = readStored();
    const preferred = classFromUrlOrStore();
    if (preferred) {
      state.classId = preferred;
    } else if (stored.classId && state.classes.some((item) => String(item.id) === String(stored.classId))) {
      state.classId = String(stored.classId);
    } else if (state.classes[0]) {
      state.classId = String(state.classes[0].id);
    }
    syncClassUrl();
    if (stored.subject) state.subject = stored.subject;
    if (stored.unitId) state.unitId = String(stored.unitId);
    paint();
    await loadUnits();
  }

  function bind() {
    const bar = document.getElementById("adminContextBar");
    if (!bar || bar.dataset.bound === "1") return;
    bar.dataset.bound = "1";
    bar.querySelector("#adminContextClass")?.addEventListener("change", (event) => {
      state.classId = event.target.value;
      state.subject = "";
      state.unitId = "";
      syncClassUrl();
      loadUnits();
    });
    bar.querySelector("#adminContextSubject")?.addEventListener("change", (event) => {
      state.subject = event.target.value;
      const first = unitsForSubject()[0];
      state.unitId = first ? String(first.id) : "";
      paint();
      emit();
    });
    bar.querySelector("#adminContextUnit")?.addEventListener("change", (event) => {
      state.unitId = event.target.value;
      emit();
    });
  }

  const CLASS_SELECT_IDS = [
    "xpClassSelect",
    "classManageSelect",
    "progressClassSelect",
    "tdClassSelect",
    "ttClassSelect",
    "twClassSelect",
    "tcClassSelect",
    "wgClassSelect",
    "lpAssignClass"
  ];

  const SUBJECT_SELECT_IDS = [
    "tcSubjectSelect",
    "wgSubjectSelect",
    "lpSubjectSelect",
    "gmSubjectSelect",
    "tmSubjectSelect",
    "lpiSubjectSelect",
    "slgSubjectSelect",
    "lpzAssignSubject",
    "lpzFilterSubject"
  ];

  function applySelect(id, value) {
    const sel = document.getElementById(id);
    if (!sel || value == null || value === "") return;
    const has = [...sel.options].some((opt) => String(opt.value) === String(value));
    if (!has || String(sel.value) === String(value)) return;
    sel.value = String(value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function applyToPage() {
    if (state.classId) CLASS_SELECT_IDS.forEach((id) => applySelect(id, state.classId));
    if (state.subject) SUBJECT_SELECT_IDS.forEach((id) => applySelect(id, state.subject));
  }

  function applySoon() {
    window.setTimeout(applyToPage, 80);
    window.setTimeout(applyToPage, 400);
  }

  function setVisible(on) {
    const bar = document.getElementById("adminContextBar");
    if (bar) bar.hidden = !on;
    if (on) applySoon();
  }

  async function init() {
    bind();
    await loadClasses();
    applySoon();
  }

  window.addEventListener("admin-context-change", () => applySoon());

  window.AdminContext = {
    init,
    current,
    setVisible,
    naturalName,
    applyToPage,
    applySoon,
    reload: loadClasses
  };
})();
