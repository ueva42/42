/**
 * Client-side routing for /student/* SPA paths.
 */
(function () {
  const SECTION_ROUTES = {
    hub: "/student/hub",
    today: "/student/today",
    week: "/student/week",
    levelplan: "/student/levelplan",
    "taktik-deck": "/student/taktik-deck",
    zielsetzung: "/student/zielsetzung",
    "checkpoint-plan": "/student/checkpoint-plan",
    materialschrank: "/student/materialschrank",
    hausaufgaben: "/student/hausaufgaben",
    ueben: "/student/ueben",
    gruppenmodus: "/student/gruppenmodus",
    levelcheck: "/student/zielsetzung",
    competencies: "/student/levelplan",
    plan: "/student/plan",
    check: "/student/check",
    reflect: "/student/reflect",
    missionen: "/student/missionen",
    belohnungen: "/student/belohnungen",
    charakter: "/student/charakter",
    xp: "/student/xp"
  };

  const ROUTE_SECTIONS = {
    "/student/hub": "hub",
    "/student/today": "today",
    "/student/week": "week",
    "/student/levelplan": "levelplan",
    "/student/taktik-deck": "taktik-deck",
    "/student/zielsetzung": "zielsetzung",
    "/student/checkpoint-plan": "checkpoint-plan",
    "/student/materialschrank": "materialschrank",
    "/student/hausaufgaben": "hausaufgaben",
    "/student/ueben": "ueben",
    "/student/gruppenmodus": "gruppenmodus",
    "/student/levelcheck": "zielsetzung",
    "/student/competencies": "levelplan",
    "/student/plan": "plan",
    "/student/check": "check",
    "/student/reflect": "reflect",
    "/student/status": "hub",
    "/student/missionen": "missionen",
    "/student/belohnungen": "belohnungen",
    "/student/charakter": "charakter",
    "/student/xp": "xp"
  };

  const NAV_SECTIONS = new Set([
    "hub",
    "today",
    "week",
    "levelplan",
    "taktik-deck",
    "zielsetzung",
    "checkpoint-plan",
    "materialschrank",
    "hausaufgaben",
    "ueben",
    "gruppenmodus",
    "levelcheck",
    "missionen",
    "belohnungen",
    "charakter",
    "xp"
  ]);

  const TOP_NAV_SECTIONS = new Set(["hub", "today", "levelplan", "zielsetzung", "materialschrank"]);
  const BOTTOM_NAV_SECTIONS = new Set(["today", "week", "zielsetzung", "taktik-deck"]);

  const MORE_SECTIONS = new Set([
    "hub",
    "week",
    "taktik-deck",
    "checkpoint-plan",
    "hausaufgaben",
    "ueben",
    "gruppenmodus",
    "missionen",
    "belohnungen",
    "charakter",
    "xp"
  ]);

  const FLOW_SECTIONS = new Set(["plan", "check", "reflect"]);

  const DEFAULT_SECTION = "hub";

  function normalizeSection(section) {
    return section === "levelcheck" ? "zielsetzung" : section;
  }

  function routeForSection(section) {
    const key = normalizeSection(section);
    return SECTION_ROUTES[key] || SECTION_ROUTES[DEFAULT_SECTION];
  }

  function sectionFromPath(pathname, search) {
    const base = pathname.replace(/\/+$/, "") || "/student/hub";
    let section = ROUTE_SECTIONS[base];

    if (base === "/student/plan" || base === "/student/check" || base === "/student/reflect") {
      return { section, query: new URLSearchParams(search || "") };
    }

    if (!section && base.startsWith("/student")) {
      section = DEFAULT_SECTION;
    }

    return { section: section || DEFAULT_SECTION, query: new URLSearchParams(search || "") };
  }

  function buildUrl(section, query) {
    const path = routeForSection(section);
    if (!query || !query.toString()) return path;
    return `${path}?${query.toString()}`;
  }

  function setNavActive(section) {
    section = normalizeSection(section);
    const navSection = section === "levelcheck" ? "zielsetzung" : section;
    const mehrInMore = MORE_SECTIONS.has(navSection) && navSection !== "hub";

    document.querySelectorAll(".student-bottomnav-item[data-section], .student-topnav-item[data-section]").forEach((item) => {
      item.classList.toggle("active", item.dataset.section === navSection);
    });
    document.querySelectorAll(".student-topnav-mehr").forEach((btn) => {
      btn.classList.toggle("active", mehrInMore && !TOP_NAV_SECTIONS.has(navSection));
    });
    document.querySelectorAll(".student-bottomnav-mehr").forEach((btn) => {
      btn.classList.toggle("active", mehrInMore && !BOTTOM_NAV_SECTIONS.has(navSection));
    });
  }

  function closeMoreSheet() {
    document.getElementById("studentMoreSheet")?.classList.remove("open");
    document.body.classList.remove("student-more-open");
  }

  function openMoreSheet() {
    document.getElementById("studentMoreSheet")?.classList.add("open");
    document.body.classList.add("student-more-open");
  }

  function updateStudentChrome(section) {
    section = normalizeSection(section);
    document.body.dataset.studentSection = section;

    const backBtn = document.getElementById("topbarBackBtn");
    if (backBtn) backBtn.hidden = section === "hub" || FLOW_SECTIONS.has(section);

    document.body.classList.toggle("student-on-hub", section === "hub");
    window.Spielfeld?.syncSection?.(section);

    closeMoreSheet();

    if (NAV_SECTIONS.has(section)) {
      setNavActive(section === "levelcheck" ? "zielsetzung" : section);
    } else if (FLOW_SECTIONS.has(section)) {
      setNavActive("today");
    }
  }

  function showSectionOnly(section) {
    section = normalizeSection(section);
    document.querySelectorAll("body > .plan-next-modal-backdrop").forEach((el) => el.remove());

    document.querySelectorAll(".section").forEach((s) => {
      s.style.display = "none";
    });

    const el = document.getElementById(`${section}-section`);
    if (el) el.style.display = "block";

    updateStudentChrome(section);

    if (window.LogbuchScreens && typeof window.LogbuchScreens.init === "function") {
      const query = new URLSearchParams(location.search);
      window.LogbuchScreens.init(section, query);
    }

    document.body.classList.remove("menu-open");

    if (section === "today" && typeof window.refreshTodayStatus === "function") {
      window.refreshTodayStatus();
    }

    if (section === "hub" && window.LogbuchHub) {
      window.LogbuchHub.refresh();
    }
  }

  function gateSection(section) {
    const key = normalizeSection(section);
    if (window.StudentFeatureModules?.isSectionEnabled?.(key) === false) {
      return DEFAULT_SECTION;
    }
    return key;
  }

  function navigateToSection(section, options = {}) {
    section = gateSection(section);
    const { replace = false, query = null } = options;
    const url = buildUrl(section, query);
    const state = { section, query: query ? query.toString() : "" };

    if (replace) {
      history.replaceState(state, "", url);
    } else if (location.pathname + location.search !== url) {
      history.pushState(state, "", url);
    }

    showSectionOnly(section);
  }

  function initFromPath() {
    let { section, query } = sectionFromPath(location.pathname, location.search);
    section = gateSection(section);
    const normalizedPath = location.pathname.replace(/\/+$/, "") || "/student/hub";
    const url = buildUrl(section, query);
    const keepHash =
      section === "levelplan" || section === "zielsetzung" || section === "checkpoint-plan"
        ? location.hash || ""
        : "";

    history.replaceState(
      { section, query: query.toString() },
      "",
      (normalizedPath === "/student/status" ? "/student/hub" : url) + keepHash
    );
    showSectionOnly(section);
  }

  function bindNavigation() {
    document.querySelectorAll(".student-bottomnav-item[data-section], .student-topnav-item[data-section]").forEach((item) => {
      item.addEventListener("click", () => {
        navigateToSection(item.dataset.section);
      });
    });

    document.querySelectorAll(".student-bottomnav-mehr, .student-topnav-mehr").forEach((btn) => {
      btn.addEventListener("click", () => openMoreSheet());
    });

    document.querySelectorAll(".student-more-link").forEach((link) => {
      link.addEventListener("click", () => {
        navigateToSection(link.dataset.section);
      });
    });

    document.getElementById("studentMoreClose")?.addEventListener("click", closeMoreSheet);
    document.getElementById("studentMoreBackdrop")?.addEventListener("click", closeMoreSheet);

    document.getElementById("topbarBackBtn")?.addEventListener("click", () => {
      navigateToSection("hub");
    });

    document.getElementById("topbarBrand")?.addEventListener("click", () => {
      navigateToSection("hub");
    });
  }

  window.StudentRouter = {
    SECTION_ROUTES,
    routeForSection,
    sectionFromPath,
    navigateToSection,
    showSectionOnly,
    initFromPath,
    bindBottomNav: bindNavigation,
    bindNavigation,
    openMoreSheet,
    closeMoreSheet,
    DEFAULT_SECTION
  };

  window.addEventListener("popstate", (e) => {
    const section = gateSection(
      e.state?.section || sectionFromPath(location.pathname, location.search).section
    );
    const current = document.body.dataset.studentSection;
    if (
      (section === "levelplan" || section === "zielsetzung" || section === "checkpoint-plan") &&
      current === section &&
      window.Spielfeld?.isActive?.()
    ) {
      return;
    }
    showSectionOnly(section);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindNavigation);
  } else {
    bindNavigation();
  }
})();
