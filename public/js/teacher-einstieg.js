/**
 * Lehrkraft – Gemeinsamer Einstieg (Runde, Gruppen, Tafel-Frage).
 * Daten wie GET /api/einstieg/lehrer/runde/{code} (Objekt D der Vorlage).
 */
(function () {
  const MIN_TAFEL = 3;
  const POLL_MS = 4000;

  const state = {
    classId: null,
    classes: [],
    missionen: [],
    wz: "qg-04",
    code: null,
    D: null,
    showNames: false,
    loading: false,
    starting: false,
    message: "",
    error: "",
    pollT: 0
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function root() {
    return document.getElementById("einstiegTabRoot");
  }

  function stopPoll() {
    clearTimeout(state.pollT);
    state.pollT = 0;
  }

  function startPoll() {
    stopPoll();
    if (!state.code || state.D?.beendet) return;
    state.pollT = setTimeout(async () => {
      try {
        await loadRound(state.code, { quiet: true });
      } catch (_err) {
        /* ignore */
      }
      startPoll();
    }, POLL_MS);
  }

  function nameList(arr) {
    if (!state.showNames || !arr?.length) return "";
    return `<div class="td-einstieg-names">${arr.map(escapeHtml).join(", ")}</div>`;
  }

  function renderStart() {
    const classOpts = state.classes
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}"${Number(c.id) === Number(state.classId) ? " selected" : ""}>${escapeHtml(c.name)}</option>`
      )
      .join("");
    const missionOpts = state.missionen
      .map(
        (m) =>
          `<option value="${escapeHtml(m.wz)}"${m.wz === state.wz ? " selected" : ""}>${escapeHtml(m.titel || m.name)}</option>`
      )
      .join("");
    return `
      <p class="td-kicker">Unterricht</p>
      <h1 class="td-title">Gemeinsamer Einstieg</h1>
      <p class="td-lead">Alle lösen zuerst allein im Trainingscenter. Ihr seht den Stand hier – die Tafel am Beamer zeigt nur Positives, ohne Namen.</p>
      <div class="td-panel" style="max-width:520px">
        <label class="td-field">Klasse
          <select id="einClass">${classOpts || '<option value="">Keine Klasse</option>'}</select>
        </label>
        <label class="td-field">Mission
          <select id="einWz">${missionOpts}</select>
        </label>
        <p class="td-muted" style="margin:8px 0 14px">Spiegelt diesen Bildschirm nicht auf den Beamer. Die Tafel läuft auf dem Gerät am Beamer.</p>
        <button type="button" class="td-btn td-btn-primary" id="einStart" ${state.starting ? "disabled" : ""}>
          ${state.starting ? "Startet …" : "Runde starten"}
        </button>
        ${state.error ? `<p class="td-error" style="margin-top:12px">${escapeHtml(state.error)}</p>` : ""}
      </div>`;
  }

  function renderRound() {
    const D = state.D;
    if (!D) return renderStart();
    const g = D.gruppen || {
      ohneHilfe: [],
      mitHilfe: [],
      nochNicht: [],
      keineEingabe: []
    };
    const groups = [
      ["ok", "ohne Hilfe richtig", g.ohneHilfe],
      ["mid", "mit Hilfe richtig", g.mitHilfe],
      ["bad", "noch nicht gelöst", g.nochNicht],
      ["", "noch keine Eingabe", g.keineEingabe]
    ]
      .map(
        ([cls, label, arr]) => `
        <div class="td-einstieg-g ${cls}">
          <b>${arr.length}</b>
          <span>${label}</span>
          ${nameList(arr)}
        </div>`
      )
      .join("");

    const falsch = (D.falsch || [])
      .slice()
      .sort((a, b) => (b.namen?.length || 0) - (a.namen?.length || 0))
      .map((f) => {
        const on = D.frage && D.frage.wert === f.wert;
        const can = (f.namen?.length || 0) >= MIN_TAFEL;
        return `<tr class="${on ? "is-on" : ""}">
          <td class="td-einstieg-w">${escapeHtml(f.wert)}</td>
          <td>${escapeHtml(f.fehlerbild || "")}</td>
          <td>${f.namen?.length || 0}</td>
          ${state.showNames ? `<td>${(f.namen || []).map(escapeHtml).join(", ")}</td>` : ""}
          <td>${
            on
              ? `<button type="button" class="td-btn" data-weg="1">Von der Tafel nehmen</button>`
              : `<button type="button" class="td-btn" data-frage="${escapeHtml(f.wert)}" ${can ? "" : "disabled"} title="${can ? "" : `Erst ab ${MIN_TAFEL} gleichen Ergebnissen`}">An die Tafel</button>`
          }</td>
        </tr>`;
      })
      .join("");

    const weitere = (D.weitere || [])
      .map(
        (w) =>
          `<tr><td>${w.nr} · ${escapeHtml(w.prompt || "")}</td><td>${w.richtig}</td><td>${w.versucht}</td></tr>`
      )
      .join("");

    const z = D.zweit || { versucht: [], geschafft: [], beiDir: [] };
    const nach = `
      <div class="td-einstieg-g"><b>${z.versucht.length}</b><span>rechnen das Zweitbeispiel</span>${nameList(z.versucht)}</div>
      <div class="td-einstieg-g ok"><b>${z.geschafft.length}</b><span>Zweitbeispiel geschafft</span>${nameList(z.geschafft)}</div>
      <div class="td-einstieg-g bad"><b>${z.beiDir.length}</b><span>zweimal falsch: zu dir an den Tisch</span>${nameList(z.beiDir)}</div>`;

    return `
      <div class="td-einstieg-warn">Spiegelt diesen Bildschirm nicht auf den Beamer. Die Tafel läuft auf dem Gerät am Beamer.</div>
      <div class="td-einstieg-head">
        <div>
          <p class="td-kicker">Lehreransicht · nur für euch</p>
          <h1 class="td-title">${escapeHtml(D.titel || "Gemeinsamer Einstieg")}</h1>
          <p class="td-lead">Klasse ${escapeHtml(D.klasse || "")} · Code <strong class="td-einstieg-code">${escapeHtml(D.code)}</strong> · +${Number(D.xpRunde) || 0} Klassen-XP in dieser Runde</p>
        </div>
        <div class="td-einstieg-actions">
          <a class="td-btn" href="${escapeHtml(window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(D.tafelUrl || "") : D.tafelUrl || "#")}" target="_blank" rel="noopener">Tafel öffnen ↗</a>
          <a class="td-btn" href="${escapeHtml(window.trainingscenterLehrerUrl ? window.trainingscenterLehrerUrl() : "https://streetsoflogic.de/trainingscenter/einstieg/lehrer/")}" target="_blank" rel="noopener">Lehreransicht ↗</a>
          <button type="button" class="td-btn td-btn-primary" id="einFrei" ${D.freigabe || D.beendet ? "disabled" : ""}>
            ${D.freigabe ? "Rechnung freigegeben ✓" : "Rechnung freigeben"}
          </button>
          <button type="button" class="td-btn" id="einEnde" ${D.beendet ? "disabled" : ""}>Runde beenden</button>
          <button type="button" class="td-btn" id="einNeu">Neue Runde</button>
        </div>
      </div>
      <label class="td-einstieg-toggle"><input type="checkbox" id="einNamen" ${state.showNames ? "checked" : ""}> Namen zeigen</label>
      ${state.error ? `<p class="td-error">${escapeHtml(state.error)}</p>` : ""}
      ${state.message ? `<p class="td-muted">${escapeHtml(state.message)}</p>` : ""}
      <h2 class="td-einstieg-h2">Aufgabe für die Tafel</h2>
      <div class="td-einstieg-groups">${groups}</div>
      <h2 class="td-einstieg-h2">Falsche Ergebnisse</h2>
      <div class="td-table-wrap">
        <table class="td-table td-einstieg-tbl">
          <thead><tr><th>Ergebnis</th><th>Fehlerbild</th><th>Anzahl</th>${state.showNames ? "<th>Wer</th>" : ""}<th></th></tr></thead>
          <tbody>${falsch || `<tr><td colspan="5" class="td-muted">Noch keine falschen Eingaben.</td></tr>`}</tbody>
        </table>
      </div>
      <p class="td-muted">An die Tafel geht nur ein Ergebnis, das mindestens dreimal vorkommt. Die Tafel zeigt dann nur die Knobelfrage, keine Anzahl.</p>
      <h2 class="td-einstieg-h2">Weitere Aufgaben im Problem</h2>
      <div class="td-table-wrap">
        <table class="td-table">
          <thead><tr><th>Aufgabe</th><th>richtig</th><th>versucht</th></tr></thead>
          <tbody>${weitere || `<tr><td colspan="3" class="td-muted">Noch keine Daten.</td></tr>`}</tbody>
        </table>
      </div>
      <h2 class="td-einstieg-h2">Nach der Erklärung</h2>
      <div class="td-einstieg-row">${nach}</div>`;
  }

  function ensureStyles() {
    if (document.getElementById("td-einstieg-style")) return;
    const style = document.createElement("style");
    style.id = "td-einstieg-style";
    style.textContent = `
      .td-einstieg-warn{padding:10px 14px;border-radius:12px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:14px;margin-bottom:14px}
      .td-einstieg-head{display:flex;flex-wrap:wrap;gap:14px 18px;justify-content:space-between;align-items:flex-start;margin-bottom:12px}
      .td-einstieg-actions{display:flex;flex-wrap:wrap;gap:8px}
      .td-einstieg-code{font-size:1.35em;letter-spacing:.08em}
      .td-einstieg-toggle{display:flex;align-items:center;gap:8px;font-weight:600;min-height:44px;margin:8px 0 16px}
      .td-einstieg-toggle input{width:20px;height:20px}
      .td-einstieg-h2{font-size:1.05rem;margin:22px 0 10px}
      .td-einstieg-groups,.td-einstieg-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .td-einstieg-row{grid-template-columns:repeat(3,minmax(0,1fr))}
      .td-einstieg-g{padding:12px 14px;border-radius:14px;border:1px solid #e2e8f0;background:#fff}
      .td-einstieg-g b{display:block;font-size:1.8rem;line-height:1.1}
      .td-einstieg-g.ok{border-color:#86efac}.td-einstieg-g.ok b{color:#15803d}
      .td-einstieg-g.mid{border-color:#f2c400}.td-einstieg-g.mid b{color:#f2c400}
      .td-einstieg-g.bad{border-color:#f9a8d4}.td-einstieg-g.bad b{color:#9d174d}
      .td-einstieg-names{margin-top:6px;font-size:13px;color:#64748b}
      .td-einstieg-w{font-family:Cambria,'Times New Roman',serif;font-size:1.15rem;white-space:nowrap}
      .td-einstieg-tbl tr.is-on td{background:#fffbeb}
      .td-field{display:block;margin-bottom:12px;font-weight:600}
      .td-field select{display:block;width:100%;margin-top:6px;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid #cbd5e1;font:inherit}
      @media (max-width:760px){.td-einstieg-groups,.td-einstieg-row{grid-template-columns:1fr 1fr}.td-einstieg-row{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
  }

  function paint() {
    const el = root();
    if (!el) return;
    ensureStyles();
    el.innerHTML = state.code && state.D ? renderRound() : renderStart();
    bind();
  }

  function bind() {
    const startBtn = document.getElementById("einStart");
    if (startBtn) {
      startBtn.addEventListener("click", startRound);
      const cls = document.getElementById("einClass");
      const wz = document.getElementById("einWz");
      if (cls) cls.addEventListener("change", () => (state.classId = Number(cls.value) || null));
      if (wz) wz.addEventListener("change", () => (state.wz = wz.value));
    }
    const namen = document.getElementById("einNamen");
    if (namen) {
      namen.addEventListener("change", () => {
        state.showNames = namen.checked;
        paint();
      });
    }
    const frei = document.getElementById("einFrei");
    if (frei) frei.addEventListener("click", setFreigabe);
    const ende = document.getElementById("einEnde");
    if (ende) ende.addEventListener("click", endRound);
    const neu = document.getElementById("einNeu");
    if (neu) {
      neu.addEventListener("click", () => {
        stopPoll();
        state.code = null;
        state.D = null;
        state.message = "";
        state.error = "";
        paint();
      });
    }
    document.querySelectorAll("[data-frage]").forEach((btn) => {
      btn.addEventListener("click", () => setFrage(btn.getAttribute("data-frage")));
    });
    document.querySelectorAll("[data-weg]").forEach((btn) => {
      btn.addEventListener("click", () => setFrage(null));
    });
  }

  async function loadMeta() {
    const [clsRes, misRes] = await Promise.all([
      fetch("/api/class"),
      fetch("/api/einstieg/lehrer/missionen")
    ]);
    if (clsRes.ok) {
      const data = await clsRes.json();
      state.classes = Array.isArray(data) ? data : data.classes || data.items || [];
      const params = new URLSearchParams(location.search);
      const wanted = String(params.get("klasse") || params.get("classId") || "").trim();
      if (wanted) {
        const hit =
          state.classes.find((c) => String(c.id) === wanted) ||
          state.classes.find((c) => String(c.name || "").trim().toLowerCase() === wanted.toLowerCase());
        if (hit) state.classId = hit.id;
      }
      if (!state.classId && state.classes[0]) state.classId = state.classes[0].id;
    }
    if (misRes.ok) {
      const data = await misRes.json();
      state.missionen = data.missionen || [];
      if (!state.missionen.some((m) => m.wz === state.wz) && state.missionen[0]) {
        state.wz = state.missionen[0].wz;
      }
    }
  }

  async function startRound() {
    state.starting = true;
    state.error = "";
    paint();
    try {
      const classId = Number(document.getElementById("einClass")?.value || state.classId);
      const wz = document.getElementById("einWz")?.value || state.wz;
      const res = await fetch("/api/einstieg/lehrer/runde", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ klasse: classId, wz })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Runde konnte nicht starten.");
      state.classId = classId;
      state.wz = wz;
      state.code = data.code;
      await loadRound(data.code);
      startPoll();
    } catch (err) {
      state.error = err.message || "Fehler";
    } finally {
      state.starting = false;
      paint();
    }
  }

  async function loadRound(code, { quiet = false } = {}) {
    const res = await fetch(`/api/einstieg/lehrer/runde/${encodeURIComponent(code)}`);
    if (!res.ok) {
      if (!quiet) throw new Error("Runde nicht gefunden.");
      return;
    }
    state.D = await res.json();
    state.code = state.D.code || code;
    if (!quiet) paint();
    else paint();
  }

  async function setFreigabe() {
    if (!state.code) return;
    state.error = "";
    const res = await fetch(`/api/einstieg/lehrer/runde/${encodeURIComponent(state.code)}/freigabe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    if (!res.ok) {
      state.error = "Freigabe fehlgeschlagen.";
      paint();
      return;
    }
    state.message = "Rechnung freigegeben – Schüler:innen sehen sie nach spätestens 5 Sekunden.";
    await loadRound(state.code);
  }

  async function setFrage(wert) {
    if (!state.code) return;
    state.error = "";
    const res = await fetch(`/api/einstieg/lehrer/runde/${encodeURIComponent(state.code)}/frage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wert })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      state.error = data.message || "Frage konnte nicht gesetzt werden.";
      paint();
      return;
    }
    await loadRound(state.code);
  }

  async function endRound() {
    if (!state.code) return;
    if (!confirm("Runde wirklich beenden?")) return;
    const res = await fetch(`/api/einstieg/lehrer/runde/${encodeURIComponent(state.code)}/beenden`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    if (!res.ok) {
      state.error = "Beenden fehlgeschlagen.";
      paint();
      return;
    }
    stopPoll();
    await loadRound(state.code);
  }

  async function init() {
    stopPoll();
    state.error = "";
    state.message = "";
    const el = root();
    if (!el) return;
    el.innerHTML = `<p class="td-muted">Lädt …</p>`;
    try {
      await loadMeta();
      paint();
    } catch (err) {
      el.innerHTML = `<p class="td-error">${escapeHtml(err.message || "Fehler")}</p>`;
    }
  }

  window.TeacherEinstieg = { init };
})();
