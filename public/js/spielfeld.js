/**
 * Spielfeld – gemeinsame Hülle für Schüler-Unterseiten.
 *
 * Zwei kleine Räder unten: links das Hauptmenü, rechts die Ansichten der Seite.
 * Die Startseite (/student/hub) nutzt diese Datei nicht.
 *
 * ANSICHTEN EINER SEITE ändern:
 *   Die Liste steht in der jeweiligen Seite:
 *   LERNSTAND_VIEWS in public/js/logbuch-levelplan.js,
 *   ZIELE_VIEWS in public/js/logbuch-zielsetzung.js,
 *   CHECKS_VIEWS in public/js/logbuch-checkpoint-plan.js.
 *   Name, Hash (#route, #zielprofil, #kalender) und Inhalt dort.
 *
 * ÜBERSICHTS-KACHELN ändern:
 *   Ebenfalls in der Seite:
 *   renderLernstandOverview(), renderZieleOverview(), renderChecksOverview().
 *
 * HAUPTMENÜ (7 Punkte) ändern:
 *   Die Reihenfolge steht unten in MENU_ORDER. Name und Symbol kommen
 *   aus HUB_SPHERES in public/js/logbuch-hub.js (Startseite).
 */
(function () {
  const MENU_ICON =
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>';
  const DASH_ICON = '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>';

  const HUB_ICONS = {
    "mein-tag": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    ueben: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    lernstand: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/>',
    zielsetzung: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    hausaufgaben:
      '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
    "meine-checks": '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    materialschrank:
      '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
    start: DASH_ICON
  };

  const VIEW_ICONS = {
    ueb: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6"/>',
    jetzt: '<path d="M5 3l14 9-14 9z"/>',
    pensum: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    mis: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    lc: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
    log: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/>',
    zielnote: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    zielprofil: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.5"/>',
    schritt: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    lernziele: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    kalender: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    kommend: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    vergangen: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>'
  };

  const SPIELFELD_SECTIONS = new Set(["levelplan", "zielsetzung", "checkpoint-plan", "hausaufgaben"]);

  /** 7 Punkte im linken Rad. Titel hier, Ziele wie auf der Startseite. */
  const MENU_ORDER = [
    { section: "hub", title: "Dashboard", iconKey: "start" },
    { section: "today", title: "Mein Tag", iconKey: "mein-tag" },
    { section: "levelplan", title: "Lernstand", iconKey: "lernstand" },
    { section: "zielsetzung", title: "Ziele", iconKey: "zielsetzung" },
    { section: "checkpoint-plan", title: "Checks", iconKey: "meine-checks" },
    { section: "hausaufgaben", title: "Hausaufgaben", iconKey: "hausaufgaben" },
    { section: "materialschrank", title: "Material", iconKey: "materialschrank" }
  ];

  const state = {
    active: false,
    section: "",
    views: [],
    viewId: "uebersicht",
    defaultView: "uebersicht",
    onView: null
  };

  let hudRoot = null;
  let bound = false;

  function svgIcon(body) {
    return `<svg class="spielfeld-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function hubSphere(section) {
    const list = window.LogbuchHub?.HUB_SPHERES || [];
    return list.find((item) => item.section === section) || null;
  }

  function menuItems() {
    return MENU_ORDER.filter((item) => {
      if (item.section === "hub") return true;
      return window.StudentFeatureModules?.isSectionEnabled?.(item.section) !== false;
    }).map((item) => {
      const sphere = hubSphere(item.section);
      return {
        section: item.section,
        title: item.title,
        iconKey: item.iconKey || sphere?.iconKey || "start"
      };
    });
  }

  function isSmall() {
    return window.innerWidth <= 640;
  }

  function layout(n, small) {
    const r1 = small ? 112 : 134;
    const r2 = small ? 200 : 240;
    const rFew = small ? 184 : 228;
    const pos = [];
    const inner = n <= 4 ? n : n >= 9 ? 4 : 3;
    const outer = n - inner;
    const innerR = n <= 4 ? rFew : r1;
    function arc(k, m, r) {
      const a = ((m === 1 ? 45 : 6 + k * (78 / (m - 1))) * Math.PI) / 180;
      return [Math.sin(a) * r, -Math.cos(a) * r];
    }
    for (let k = 0; k < inner; k++) pos.push(arc(k, inner, innerR));
    for (let k = 0; k < outer; k++) pos.push(arc(k, outer, r2));
    return pos;
  }

  function viewById(id) {
    return state.views.find((view) => view.id === id) || state.views[0] || null;
  }

  function viewFromHash() {
    const raw = decodeURIComponent(String(location.hash || "").replace(/^#/, ""))
      .trim()
      .toLowerCase();
    if (!raw || raw === "übersicht" || raw === "uebersicht") return state.defaultView;
    const match = state.views.find(
      (view) => view.slug === raw || view.id === raw || view.title.toLowerCase().replace(/\s+/g, "-") === raw
    );
    return match ? match.id : state.defaultView;
  }

  function hashForView(view) {
    if (!view || view.id === state.defaultView) return "";
    return `#${view.slug || view.id}`;
  }

  function writeHash(view, replace) {
    const next = `${location.pathname}${location.search}${hashForView(view)}`;
    const now = `${location.pathname}${location.search}${location.hash}`;
    if (now === next) return;
    const payload = { section: state.section, query: location.search.replace(/^\?/, ""), spielfeldView: view?.id || "" };
    try {
      if (replace) history.replaceState(payload, "", next);
      else history.pushState(payload, "", next);
    } catch (err) {
      /* Adresse bleibt, die Ansicht wechselt trotzdem. */
    }
  }

  function currentMenuIndex() {
    return menuItems().findIndex((item) => item.section === state.section);
  }

  function closeWheels() {
    if (!hudRoot) return;
    hudRoot.querySelectorAll(".spielfeld-hud").forEach((hud) => {
      hud.classList.remove("open");
      hud.querySelector(".spielfeld-orb")?.setAttribute("aria-expanded", "false");
      hud.querySelectorAll(".spielfeld-it").forEach((btn) => {
        btn.tabIndex = -1;
      });
    });
  }

  function openWheel(hud) {
    if (!hudRoot) return;
    closeWheels();
    hud.classList.add("open");
    hud.querySelector(".spielfeld-orb")?.setAttribute("aria-expanded", "true");
    const items = Array.from(hud.querySelectorAll(".spielfeld-it"));
    items.forEach((btn) => {
      btn.tabIndex = 0;
    });
    items[0]?.focus();
  }

  function toggleWheel(hud, open) {
    if (open) openWheel(hud);
    else closeWheels();
  }

  function paintViewChrome() {
    const view = viewById(state.viewId);
    const title = view?.title || "Übersicht";
    document.querySelectorAll("[data-spielfeld-where]").forEach((el) => {
      el.textContent = title;
    });
    const cap = document.getElementById("spielfeldCapView");
    if (cap) cap.textContent = title;
    const icon = document.getElementById("spielfeldViewIcon");
    if (icon) icon.innerHTML = svgIcon(VIEW_ICONS[view?.icon] || VIEW_ICONS.ueb);
    hudRoot?.querySelectorAll("#spielfeldHudR .spielfeld-it").forEach((btn, index) => {
      btn.classList.toggle("cur", state.views[index]?.id === state.viewId);
    });
  }

  function applyView({ animate = true, scroll = true } = {}) {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    document.querySelectorAll(".spielfeld-view").forEach((el) => {
      const on = el.getAttribute("data-view") === state.viewId;
      el.classList.toggle("is-on", on);
      el.hidden = !on;
      if (on && animate && !reduce) {
        el.classList.remove("is-in");
        void el.offsetWidth;
        el.classList.add("is-in");
      }
    });
    paintViewChrome();
    if (scroll) {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
  }

  function showView(id, options = {}) {
    const view = viewById(id) || viewById(state.defaultView);
    if (!view) return;
    const changed = state.viewId !== view.id;
    state.viewId = view.id;
    if (options.push) writeHash(view, false);
    else if (options.replace) writeHash(view, true);
    applyView({
      animate: options.animate !== false && changed,
      scroll: options.scroll !== false && changed
    });
    if (typeof state.onView === "function") state.onView(view.id);
  }

  function goMenu(item) {
    closeWheels();
    if (!item) return;
    if (item.section === state.section) {
      showView(state.defaultView, { push: true });
      return;
    }
    window.StudentRouter?.navigateToSection(item.section);
  }

  function placeItems(hud, items, dir, currentIndex) {
    hud.querySelectorAll(".spielfeld-it").forEach((el) => el.remove());
    const pos = layout(items.length, isSmall());
    items.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spielfeld-it" + (index === currentIndex ? " cur" : "");
      btn.innerHTML = `${svgIcon(item.iconBody)}<span>${item.title}</span>`;
      btn.setAttribute("aria-label", item.title);
      btn.style.setProperty("--x", `${dir * pos[index][0]}px`);
      btn.style.setProperty("--y", `${pos[index][1]}px`);
      btn.style.setProperty("--d", `${index * 25}ms`);
      btn.tabIndex = -1;
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        item.onPick(index);
      });
      hud.appendChild(btn);
    });
  }

  function rebuildWheels() {
    if (!hudRoot) return;
    const left = hudRoot.querySelector("#spielfeldHudL");
    const right = hudRoot.querySelector("#spielfeldHudR");
    const menu = menuItems().map((item) => ({
      ...item,
      iconBody: HUB_ICONS[item.iconKey] || HUB_ICONS.start,
      onPick: () => goMenu(item)
    }));
    const views = state.views.map((view) => ({
      title: view.title,
      iconBody: VIEW_ICONS[view.icon] || VIEW_ICONS.ueb,
      onPick: () => {
        showView(view.id, { push: true });
        closeWheels();
      }
    }));
    if (left) placeItems(left, menu, 1, currentMenuIndex());
    if (right) {
      if (views.length > 1) {
        right.hidden = false;
        const cur = Math.max(
          0,
          state.views.findIndex((view) => view.id === state.viewId)
        );
        placeItems(right, views, -1, cur);
      } else {
        right.hidden = true;
      }
    }
    paintViewChrome();
  }

  function ensureHud() {
    if (hudRoot) return hudRoot;
    hudRoot = document.createElement("div");
    hudRoot.id = "spielfeldHudRoot";
    hudRoot.innerHTML = `
      <div class="spielfeld-hudfade" aria-hidden="true"></div>
      <div class="spielfeld-hud l" id="spielfeldHudL">
        <div class="spielfeld-fan" aria-hidden="true"></div>
        <span class="spielfeld-cap">Menü</span>
        <button type="button" class="spielfeld-orb" aria-label="Menü öffnen" aria-expanded="false">${svgIcon(MENU_ICON)}</button>
      </div>
      <div class="spielfeld-hud r" id="spielfeldHudR">
        <div class="spielfeld-fan" aria-hidden="true"></div>
        <span class="spielfeld-cap">Ansicht: <b id="spielfeldCapView">Übersicht</b></span>
        <button type="button" class="spielfeld-orb" aria-label="Ansicht wählen" aria-expanded="false"><span id="spielfeldViewIcon">${svgIcon(VIEW_ICONS.ueb)}</span></button>
      </div>`;
    document.body.appendChild(hudRoot);
    hudRoot.querySelectorAll(".spielfeld-orb").forEach((orb) => {
      orb.addEventListener("click", (event) => {
        event.stopPropagation();
        const hud = orb.closest(".spielfeld-hud");
        toggleWheel(hud, !hud.classList.contains("open"));
      });
    });
    return hudRoot;
  }

  function liftCoach() {
    const coachBits = document.querySelectorAll(
      ".logic-coach-fab, .coach-fab, [data-coach-fab], .lp-coach-float"
    );
    coachBits.forEach((el) => {
      el.classList.add("spielfeld-coach-lift");
    });
  }

  function bindGlobal() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", (event) => {
      if (!state.active) return;
      if (!event.target.closest(".spielfeld-hud")) closeWheels();
    });
    document.addEventListener("keydown", (event) => {
      if (!state.active) return;
      if (event.key === "Escape") {
        closeWheels();
        return;
      }
      const open = hudRoot?.querySelector(".spielfeld-hud.open");
      if (!open) return;
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      if (!keys.includes(event.key)) return;
      const items = Array.from(open.querySelectorAll(".spielfeld-it"));
      if (!items.length) return;
      event.preventDefault();
      const current = document.activeElement?.closest?.(".spielfeld-it");
      let idx = items.indexOf(current);
      if (idx < 0) idx = 0;
      else if (event.key === "ArrowRight" || event.key === "ArrowDown") idx = (idx + 1) % items.length;
      else idx = (idx - 1 + items.length) % items.length;
      items[idx].focus();
    });
    window.addEventListener("resize", () => {
      if (!state.active) return;
      const wasOpen = hudRoot?.querySelector(".spielfeld-hud.open")?.id;
      rebuildWheels();
      if (wasOpen) {
        const hud = document.getElementById(wasOpen);
        if (hud) openWheel(hud);
      }
    });
    window.addEventListener("popstate", () => {
      if (!state.active) return;
      const next = viewFromHash();
      if (next !== state.viewId) showView(next, { animate: true, scroll: true });
    });
    window.addEventListener("hashchange", () => {
      if (!state.active) return;
      const next = viewFromHash();
      if (next !== state.viewId) showView(next, { animate: true, scroll: true });
    });
  }

  function mount(options = {}) {
    bindGlobal();
    state.active = true;
    state.section = options.section || "";
    state.views = Array.isArray(options.views) ? options.views : [];
    state.defaultView = options.defaultView || state.views[0]?.id || "uebersicht";
    state.onView = typeof options.onView === "function" ? options.onView : null;
    state.viewId = viewFromHash();
    document.body.classList.add("spielfeld-on");
    document.body.dataset.spielfeldSection = state.section;
    ensureHud();
    hudRoot.hidden = false;
    rebuildWheels();
    applyView({ animate: false, scroll: false });
    liftCoach();
  }

  function afterRender() {
    if (!state.active) return;
    applyView({ animate: false, scroll: false });
    rebuildWheels();
    liftCoach();
  }

  function unmount() {
    state.active = false;
    state.section = "";
    state.views = [];
    state.onView = null;
    closeWheels();
    document.body.classList.remove("spielfeld-on");
    delete document.body.dataset.spielfeldSection;
    if (hudRoot) hudRoot.hidden = true;
  }

  function syncSection(section) {
    if (SPIELFELD_SECTIONS.has(section)) {
      if (state.active && state.section && state.section !== section) unmount();
      return;
    }
    if (state.active) unmount();
  }

  window.Spielfeld = {
    MENU_ORDER,
    VIEW_ICONS,
    SPIELFELD_SECTIONS,
    mount,
    unmount,
    afterRender,
    showView,
    syncSection,
    currentView: () => state.viewId,
    isActive: () => state.active
  };
})();
