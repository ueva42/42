/**
 * SRL-Logbuch – Materialschrank (Kacheln zu externen Materialien).
 */
(function () {
  const UI = () => window.LogbuchUI;
  const ACCENTS = ["cyan", "orange", "purple", "green", "pink", "teal"];

  const state = {
    tiles: [],
    loading: false,
    error: ""
  };

  let initPromise = null;
  let initGeneration = 0;

  function cabinetIcon() {
    return `<span class="ms-tile__glyph hub-line-icon-wrap" aria-hidden="true"><svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/></svg></span>`;
  }

  function renderTile(ui, tile, index) {
    const accent = ACCENTS[index % ACCENTS.length];
    const note = tile.note
      ? `<span class="ms-tile__note">${ui.escapeHtml(tile.note)}</span>`
      : "";
    return `
      <a class="ms-tile hub-accent-${accent}" href="${ui.escapeHtml(window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(tile.url) : tile.url)}" target="_blank" rel="noopener noreferrer">
        ${cabinetIcon()}
        <span>
          <span class="ms-tile__title">${ui.escapeHtml(tile.title)}</span>
          ${note}
        </span>
      </a>`;
  }

  function render() {
    const root = document.getElementById("materialschrank-screen-root");
    if (!root) return;
    const ui = UI();
    if (!ui) return;

    if (state.loading && !state.tiles.length) {
      root.innerHTML = `<p class="ms-empty">Lade Materialschrank…</p>`;
      return;
    }

    if (state.error) {
      root.innerHTML = `<p class="ms-empty">${ui.escapeHtml(state.error)}</p>`;
      return;
    }

    if (!state.tiles.length) {
      root.innerHTML = `<p class="ms-empty">Für deine Klasse sind noch keine Materialien hinterlegt. Deine Lehrkraft legt die Kacheln im Admin-Bereich an.</p>`;
      return;
    }

    root.innerHTML = `<div class="ms-grid">${state.tiles.map((tile, i) => renderTile(ui, tile, i)).join("")}</div>`;
  }

  async function loadData(generation) {
    state.loading = true;
    state.error = "";
    render();
    try {
      const res = await fetch("/api/student/materialschrank");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (generation !== initGeneration) return;
      state.tiles = Array.isArray(data.tiles) ? data.tiles : [];
      state.loading = false;
      render();
    } catch (err) {
      console.error(err);
      if (generation !== initGeneration) return;
      state.loading = false;
      state.error = "Materialschrank konnte nicht geladen werden.";
      render();
    }
  }

  function init() {
    if (initPromise) return initPromise;
    const generation = ++initGeneration;
    initPromise = loadData(generation).finally(() => {
      initPromise = null;
    });
    return initPromise;
  }

  window.LogbuchMaterialschrank = { init };
})();
