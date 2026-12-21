/**
 * Lehrkraft-Spielfeld: dieselben zwei Räder wie auf den Schüler-Unterseiten.
 * Links 6 Menüpunkte, rechts die Ansichten der aktuellen Seite.
 * Beamer und Werkzeuge nutzen diese Datei nicht.
 */
(function () {
  const MENU_ICON =
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>';

  const ICONS = {
    cockpit: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 20h8M12 18v2"/>',
    klasse: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-4M12 15V8M16 15v-6"/>',
    schueler: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.5-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 19c.3-2 1.6-3.4 3.6-4"/>',
    werkzeuge: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4L16 11z"/>',
    beamer: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    einstieg: '<path d="M4 19V5h10l6 6v8z"/><path d="M14 5v6h6"/>',
    jetzt: '<path d="M5 3l14 9-14 9z"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6"/>',
    spiel: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    verlauf: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
    spalten: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="16" rx="1"/><rect x="17" y="4" width="4" height="16" rx="1"/>',
    naechste: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    stand: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    liste: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    heute: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    lernstand: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/>',
    hinweise: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    ueb: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'
  };

  const MENU = [
    { id: "cockpit", title: "Cockpit", href: "/teacher/cockpit" },
    { id: "klasse", title: "Klasse", href: "/teacher/klasse" },
    { id: "schueler", title: "Schüler:innen", href: "/teacher/schuelerinnen" },
    { id: "werkzeuge", title: "Werkzeuge", href: "/teacher/werkzeuge" },
    { id: "beamer", title: "Beamer", href: "/teacher/beamer" },
    { id: "einstieg", title: "Einstieg", href: "/teacher/einstieg" }
  ];

  const state = {
    active: false,
    section: "",
    views: [],
    viewId: "",
    defaultView: "",
    onView: null,
    classQuery: ""
  };

  let hudRoot = null;
  let bound = false;

  function svgIcon(body) {
    return `<svg class="spielfeld-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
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
    if (!raw) return state.defaultView;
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
    try {
      history[replace ? "replaceState" : "pushState"]({ teacherView: view?.id || "" }, "", next);
    } catch (err) {
      /* Adresse bleibt, die Ansicht wechselt trotzdem. */
    }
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

  function paintViewChrome() {
    const view = viewById(state.viewId);
    const title = view?.title || "Ansicht";
    const cap = document.getElementById("teacherSpielfeldCapView");
    if (cap) cap.textContent = title;
    const icon = document.getElementById("teacherSpielfeldViewIcon");
    if (icon) icon.innerHTML = svgIcon(ICONS[view?.icon] || ICONS.ueb);
    hudRoot?.querySelectorAll("#teacherSpielfeldHudR .spielfeld-it").forEach((btn, index) => {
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
    if (scroll) window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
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

  function hrefWithClass(path) {
    if (!state.classQuery) return path;
    return path.includes("?") ? `${path}&${state.classQuery}` : `${path}?${state.classQuery}`;
  }

  function goMenu(item) {
    closeWheels();
    if (!item) return;
    if (item.id === state.section) {
      showView(state.defaultView, { push: true });
      return;
    }
    window.location.href = hrefWithClass(item.href);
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
    const left = hudRoot.querySelector("#teacherSpielfeldHudL");
    const right = hudRoot.querySelector("#teacherSpielfeldHudR");
    const menu = MENU.map((item) => ({
      ...item,
      iconBody: ICONS[item.id] || ICONS.cockpit,
      onPick: () => goMenu(item)
    }));
    const views = state.views.map((view) => ({
      title: view.title,
      iconBody: ICONS[view.icon] || ICONS.ueb,
      onPick: () => {
        showView(view.id, { push: true });
        closeWheels();
      }
    }));
    const currentMenu = Math.max(
      0,
      MENU.findIndex((item) => item.id === state.section)
    );
    if (left) placeItems(left, menu, 1, currentMenu);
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
    hudRoot.id = "teacherSpielfeldHudRoot";
    hudRoot.innerHTML = `
      <div class="spielfeld-hudfade" aria-hidden="true"></div>
      <div class="spielfeld-hud l" id="teacherSpielfeldHudL">
        <div class="spielfeld-fan" aria-hidden="true"></div>
        <span class="spielfeld-cap">Menü</span>
        <button type="button" class="spielfeld-orb" aria-label="Menü öffnen" aria-expanded="false">${svgIcon(MENU_ICON)}</button>
      </div>
      <div class="spielfeld-hud r" id="teacherSpielfeldHudR">
        <div class="spielfeld-fan" aria-hidden="true"></div>
        <span class="spielfeld-cap">Ansicht: <b id="teacherSpielfeldCapView">Jetzt</b></span>
        <button type="button" class="spielfeld-orb" aria-label="Ansicht wählen" aria-expanded="false"><span id="teacherSpielfeldViewIcon">${svgIcon(ICONS.ueb)}</span></button>
      </div>`;
    document.body.appendChild(hudRoot);
    hudRoot.querySelectorAll(".spielfeld-orb").forEach((orb) => {
      orb.addEventListener("click", (event) => {
        event.stopPropagation();
        const hud = orb.closest(".spielfeld-hud");
        if (hud.classList.contains("open")) closeWheels();
        else openWheel(hud);
      });
    });
    return hudRoot;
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
      rebuildWheels();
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
    state.defaultView = options.defaultView || state.views[0]?.id || "";
    state.onView = typeof options.onView === "function" ? options.onView : null;
    state.classQuery = options.classQuery || "";
    state.viewId = options.viewId || viewFromHash() || state.defaultView;
    document.body.classList.add("spielfeld-on", "teacher-spielfeld-on");
    document.body.dataset.spielfeldSection = state.section;
    ensureHud();
    hudRoot.hidden = false;
    rebuildWheels();
    applyView({ animate: false, scroll: false });
  }

  function afterRender() {
    if (!state.active) return;
    applyView({ animate: false, scroll: false });
    rebuildWheels();
  }

  function unmount() {
    state.active = false;
    state.section = "";
    state.views = [];
    state.onView = null;
    closeWheels();
    document.body.classList.remove("spielfeld-on", "teacher-spielfeld-on");
    delete document.body.dataset.spielfeldSection;
    if (hudRoot) hudRoot.hidden = true;
  }

  window.TeacherSpielfeld = {
    MENU,
    mount,
    unmount,
    afterRender,
    showView,
    currentView: () => state.viewId,
    isActive: () => state.active
  };
})();
