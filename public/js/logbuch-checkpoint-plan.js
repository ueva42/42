/**
 * SRL-Logbuch – Meine Checks (Hero, Als Nächstes, Filter, Monatskalender).
 *
 * ANSICHTEN ändern: Liste CHECKS_VIEWS weiter unten.
 * ÜBERSICHTS-KACHELN ändern: Funktion renderChecksOverview().
 * Die Hülle mit den zwei Rädern liegt in public/js/spielfeld.js.
 */
(function () {
  const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const UPCOMING_LIMIT = 5;

  const CHECKS_VIEWS = [
    { id: "uebersicht", slug: "", title: "Übersicht", icon: "ueb" },
    { id: "kalender", slug: "kalender", title: "Kalender", icon: "kalender" },
    { id: "kommende-checks", slug: "kommende-checks", title: "Kommende Checks", icon: "kommend" },
    { id: "vergangene-checks", slug: "vergangene-checks", title: "Vergangene Checks", icon: "vergangen" }
  ];

  const TYPE_COLORS = {
    test: "#ffffff",
    klassenarbeit: "#f2c400",
    projektabgabe: "#ffffff",
    levelcheck: "#ffffff",
    praesentation: "#ffffff",
    custom: "#3ddc84"
  };

  const state = {
    data: null,
    selectedSubject: "",
    selectedType: "all",
    month: "",
    selectedDay: null,
    pastOpen: false,
    showAllUpcoming: false,
    loading: false,
    error: ""
  };

  let initPromise = null;
  let initGeneration = 0;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function currentMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function todayIso() {
    return state.data?.today || window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function monthLabel(month) {
    const [y, m] = String(month || currentMonth()).split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("de-DE", {
      month: "long",
      year: "numeric"
    });
  }

  function shiftMonth(month, delta) {
    const [y, m] = String(month || currentMonth()).split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function buildMonthGrid(month) {
    const [y, m] = String(month || currentMonth()).split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const lastDay = new Date(y, m, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7;
    const cells = [];

    const prevLast = new Date(y, m - 1, 0).getDate();
    const prevM = m === 1 ? 12 : m - 1;
    const prevY = m === 1 ? y - 1 : y;
    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const day = prevLast - i;
      cells.push({
        iso: `${prevY}-${pad2(prevM)}-${pad2(day)}`,
        inMonth: false
      });
    }

    for (let day = 1; day <= lastDay; day += 1) {
      cells.push({
        iso: `${month}-${pad2(day)}`,
        inMonth: true
      });
    }

    const nextM = m === 12 ? 1 : m + 1;
    const nextY = m === 12 ? y + 1 : y;
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      cells.push({
        iso: `${nextY}-${pad2(nextM)}-${pad2(nextDay)}`,
        inMonth: false
      });
      nextDay += 1;
    }
    return cells;
  }

  function typeColor(type) {
    return TYPE_COLORS[type] || TYPE_COLORS.custom;
  }

  function allEvents() {
    const byDate = state.data?.allEventsByDate || state.data?.eventsByDate || {};
    return Object.values(byDate).flat();
  }

  function matchesFilters(event) {
    if (state.selectedType !== "all" && event.type !== state.selectedType) return false;
    if (state.selectedSubject && event.subject !== state.selectedSubject) return false;
    return true;
  }

  function eventsForDate(iso) {
    const byDate = state.data?.allEventsByDate || state.data?.eventsByDate || {};
    return (byDate[iso] || []).filter(matchesFilters);
  }

  function upcomingEvents() {
    const today = todayIso();
    return allEvents()
      .filter((e) => matchesFilters(e) && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || String(a.title).localeCompare(String(b.title)));
  }

  function pastEvents() {
    const today = todayIso();
    return allEvents()
      .filter((e) => matchesFilters(e) && e.date < today)
      .sort((a, b) => b.date.localeCompare(a.date) || String(a.title).localeCompare(String(b.title)));
  }

  function daysUntil(iso) {
    const t0 = new Date(`${todayIso()}T12:00:00`);
    const t1 = new Date(`${iso}T12:00:00`);
    return Math.round((t1 - t0) / 86400000);
  }

  function countdownLabel(iso) {
    const d = daysUntil(iso);
    if (d === 0) return "HEUTE";
    if (d === 1) return "NOCH 1 TAG";
    if (d > 1) return `NOCH ${d} TAGE`;
    if (d === -1) return "GESTERN";
    return `VOR ${Math.abs(d)} TAGEN`;
  }

  function countdownShort(iso) {
    const d = daysUntil(iso);
    if (d === 0) return "HEUTE";
    if (d === 1) return "IN 1 TAG";
    if (d > 1) return `IN ${d} TAGEN`;
    return countdownLabel(iso);
  }

  function formatDate(iso, opts) {
    if (!iso) return "–";
    const d = new Date(`${iso}T12:00:00`);
    if (!Number.isFinite(d.getTime())) return iso;
    return d.toLocaleDateString(
      "de-DE",
      opts || {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }
    );
  }

  function formatDateShort(iso) {
    return formatDate(iso, {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  }

  function dayWorkFor(iso) {
    const byDate = state.data?.dayWorkByDate || {};
    return byDate[iso] || [];
  }

  function renderDayWorkCard(item) {
    const parts = [
      item.whatGoalText,
      item.levelLabel,
      item.levelGoalText,
      item.howGoalText
    ].filter(Boolean);
    const title = item.whatGoalText || item.levelGoalText || "Geplantes Ziel";
    return `
      <article class="mcp-card mcp-card--work">
        <div class="mcp-card__top">
          <span class="mcp-card__subject">${escapeHtml(item.subject || "")}</span>
          ${item.timeslot ? `<span class="mcp-card__countdown">${escapeHtml(item.timeslot)}</span>` : ""}
        </div>
        <h4 class="mcp-card__title">${escapeHtml(title)}</h4>
        <p class="mcp-card__date">
          <span class="mcp-pill" style="--mcp-c:#22c55e">Heute geplant</span>
          ${item.levelLabel ? ` · ${escapeHtml(item.levelLabel)}` : ""}
        </p>
        ${
          parts.length > 1
            ? `<p class="mcp-card__eval">${escapeHtml(
                [item.howGoalText, item.detailsText].filter(Boolean).join(" · ")
              )}</p>`
            : ""
        }
      </article>`;
  }

  function wrapView(id, html) {
    return `<section class="spielfeld-view" data-view="${escapeHtml(id)}">${html || ""}</section>`;
  }

  function renderSpielfeldHead() {
    return `
      <header class="spielfeld-head" data-kachel="checks">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="spielfeld-head__row">
          <div>
            <span class="g-kicker">Leistungsnachweise</span>
            <h1 class="spielfeld-head__title">Meine Checks</h1>
          </div>
          <div class="spielfeld-head__where" data-spielfeld-where>Übersicht</div>
        </div>
      </header>`;
  }

  function nextCheck() {
    return upcomingEvents()[0] || null;
  }

  function nextCheckTopics(event) {
    const labels = Array.isArray(event?.linkedGoalLabels)
      ? event.linkedGoalLabels.map((g) => String(g || "").trim()).filter(Boolean)
      : [];
    return labels;
  }

  /**
   * Kacheln der Übersicht. Nur vorhandene Check-Daten.
   * Texte, Zahlen und Links hier ändern.
   */
  function renderChecksOverview() {
    const next = nextCheck();
    const topics = nextCheckTopics(next);
    const upcoming = upcomingEvents();
    const past = pastEvents();
    const countdown = next ? countdownLabel(next.date) : "–";
    const topicHtml = topics.length
      ? `<ul class="spielfeld-topics">${topics.map((label) => `<li>${escapeHtml(label)}</li>`).join("")}</ul>`
      : `<p>${next ? "Noch keine Missionen zu diesem Check." : "Kein anstehender Check."}</p>`;
    return `
      <div class="spielfeld-grid">
        <div class="g-panel spielfeld-tile hot">
          <span class="g-kicker">Nächster Check</span>
          ${
            next
              ? `<h3>${escapeHtml(next.subject || next.title || "Check")}</h3>
                 <p>${escapeHtml([next.typeLabel || next.type, formatDateShort(next.date)].filter(Boolean).join(" · "))}</p>
                 <div class="spielfeld-big spielfeld-big--y">${escapeHtml(countdown)}</div>`
              : `<h3>Kein Check</h3><p>Gerade steht kein Termin an.</p>`
          }
        </div>
        <div class="g-panel spielfeld-tile">
          <span class="g-kicker">Themen des nächsten Checks</span>
          ${topicHtml}
          <button type="button" class="spielfeld-link" data-spielfeld-go="kommende-checks">Kommende Checks ansehen</button>
        </div>
        <div class="g-panel spielfeld-tile">
          <span class="g-kicker">Kommende Checks</span>
          <div class="spielfeld-big">${upcoming.length}<small> ${upcoming.length === 1 ? "Termin" : "Termine"}</small></div>
          <p>Alles, was noch vor dir liegt.</p>
          <button type="button" class="spielfeld-link" data-spielfeld-go="kommende-checks">Kommende Checks ansehen</button>
        </div>
        <div class="g-panel spielfeld-tile">
          <span class="g-kicker">Vergangene Checks</span>
          <div class="spielfeld-big">${past.length}<small> ${past.length === 1 ? "Termin" : "Termine"}</small></div>
          <p>Was schon hinter dir liegt.</p>
          <button type="button" class="spielfeld-link" data-spielfeld-go="vergangene-checks">Vergangene Checks ansehen</button>
        </div>
      </div>`;
  }

  function renderHero() {
    return renderSpielfeldHead();
  }

  function renderFilters() {
    const subjects = state.data?.subjectsWithTopics?.length
      ? state.data.subjectsWithTopics
      : [];
    const types = state.data?.checkpointTypeOptions || [];

    return `
      <section class="mcp-filters" aria-label="Filter">
        <div>
          <p class="mcp-filter-label g-kicker">Fach</p>
          <div class="mcp-filter-row">
            <button type="button" class="mcp-chip g-chip ${!state.selectedSubject ? "is-on is-active" : ""}" data-mcp-subject="">Alle</button>
            ${subjects
              .map(
                (s) =>
                  `<button type="button" class="mcp-chip g-chip ${state.selectedSubject === s ? "is-on is-active" : ""}" data-mcp-subject="${escapeHtml(s)}">${escapeHtml(s)}</button>`
              )
              .join("")}
          </div>
        </div>
        <div>
          <p class="mcp-filter-label g-kicker">Art</p>
          <div class="mcp-filter-row">
            <button type="button" class="mcp-chip g-chip ${state.selectedType === "all" ? "is-on is-active" : ""}" data-mcp-type="all">Alle Arten</button>
            ${types
              .map(
                (t) =>
                  `<button type="button" class="mcp-chip g-chip ${state.selectedType === t.value ? "is-on is-active" : ""}" data-mcp-type="${escapeHtml(t.value)}">${escapeHtml(t.label)}</button>`
              )
              .join("")}
          </div>
        </div>
      </section>`;
  }

  function renderDayCell(cell) {
    const { iso, inMonth } = cell;
    const events = eventsForDate(iso);
    const work = dayWorkFor(iso);
    const isToday = iso === todayIso();
    const selected = state.selectedDay === iso;
    const dayNum = Number(iso.slice(8));
    const dots = [...new Set(events.map((e) => e.type))]
      .slice(0, 3)
      .map((t) => `<span class="mcp-dot" style="background:${typeColor(t)}"></span>`)
      .join("");
    const workDot = work.length
      ? `<span class="mcp-dot" style="background:#22c55e"></span>`
      : "";

    let meta = "";
    if (events.length === 1 && !work.length) {
      meta = `<span class="mcp-day__meta">${escapeHtml(events[0].typeShort || events[0].typeLabel || "Termin")}</span>`;
    } else if (events.length || work.length) {
      const bits = [];
      if (events.length) bits.push(`${events.length} Termin${events.length === 1 ? "" : "e"}`);
      if (work.length) bits.push(`${work.length} Ziel${work.length === 1 ? "" : "e"}`);
      meta = `<span class="mcp-day__meta">${escapeHtml(bits.join(" · "))}</span>`;
    }

    return `
      <button
        type="button"
        class="mcp-day ${inMonth ? "" : "is-out"} ${isToday ? "is-today" : ""} ${selected ? "is-selected" : ""} ${
          events.length || work.length ? "has-events" : ""
        }"
        data-mcp-day="${escapeHtml(iso)}"
        aria-label="${escapeHtml(formatDate(iso))}${
          events.length || work.length
            ? `, ${events.length + work.length} Einträge`
            : ""
        }"
      >
        <span class="mcp-day__n">${dayNum}</span>
        ${isToday ? `<span class="mcp-day__today">Heute</span>` : ""}
        ${meta}
        ${dots || workDot ? `<span class="mcp-day__dots">${dots}${workDot}</span>` : ""}
      </button>`;
  }

  function renderCalendar() {
    const month = state.month || currentMonth();
    const cells = buildMonthGrid(month);

    return `
      <section class="mcp-panel mcp-cal g-panel" aria-label="Monatskalender">
        <div class="mcp-cal__head">
          <button type="button" class="mcp-nav" id="mcpPrev" aria-label="Vorheriger Monat">←</button>
          <div class="mcp-cal__center">
            <h3>${escapeHtml(monthLabel(month))}</h3>
            <button type="button" class="mcp-today" id="mcpToday">Heute</button>
          </div>
          <button type="button" class="mcp-nav" id="mcpNext" aria-label="Nächster Monat">→</button>
        </div>
        <div class="mcp-cal__weekdays" aria-hidden="true">
          ${WEEKDAYS.map((d) => `<div class="mcp-cal__weekday">${d}</div>`).join("")}
        </div>
        <div class="mcp-cal__grid" role="grid" aria-label="${escapeHtml(monthLabel(month))}">
          ${cells.map(renderDayCell).join("")}
        </div>
      </section>`;
  }

  function renderGoalList(event) {
    const labels = Array.isArray(event.linkedGoalLabels)
      ? event.linkedGoalLabels.map((g) => String(g || "").trim()).filter(Boolean)
      : [];
    if (!labels.length) {
      return event.type === "levelcheck"
        ? `<p class="mcp-card__goals-empty">Noch keine Was-Ziele markiert</p>`
        : "";
    }
    return `<ul class="mcp-card__goals" aria-label="Abgefragte Was-Ziele">${labels
      .map((label) => `<li>${escapeHtml(label)}</li>`)
      .join("")}</ul>`;
  }

  function renderEventExtra(event, opts = {}) {
    const ungraded =
      event.type === "levelcheck"
        ? `<p class="mcp-card__ungraded">ohne Note · keine Zielnote</p>`
        : "";
    const showEval =
      event.type === "levelcheck" &&
      (opts.past ||
        (event.evaluationStatus && event.evaluationStatus !== "not_evaluated") ||
        event.evaluationPercent != null);
    const evalLine = showEval
      ? `<p class="mcp-card__eval">${escapeHtml(
          event.evaluationStatusLabel || "Noch nicht bewertet"
        )}${
          event.evaluationPercent != null
            ? escapeHtml(` · ${event.evaluationPercent} %`)
            : ""
        }</p>`
      : "";
    return `${ungraded}${renderGoalList(event)}${evalLine}`;
  }

  function renderEventCard(event, opts = {}) {
    const color = opts.past ? "#64748b" : typeColor(event.type);
    const classes = ["mcp-card"];
    if (opts.isNext) classes.push("is-next");
    if (opts.past) classes.push("is-past");
    const extra = renderEventExtra(event, opts);
    const main = `
        <div class="mcp-card__main">
          <p class="mcp-card__subject g-kicker">${escapeHtml(event.subject)}</p>
          <h4 class="mcp-card__title">${escapeHtml(event.title)}</h4>
          <p class="mcp-card__date">
            <span class="mcp-pill" style="--mcp-c:${color}">${escapeHtml(event.typeLabel || event.type)}</span>
            · ${escapeHtml(formatDateShort(event.date))}
          </p>
          ${extra}
        </div>`;

    if (opts.isNext && !opts.past) {
      return `
      <article class="${classes.join(" ")}" style="--mcp-c:${color}">
        <div class="mcp-card__row">
          ${main}
          <div class="mcp-next__countdown" aria-label="${escapeHtml(countdownLabel(event.date))}">
            <span class="mcp-next__countdown-label">Countdown</span>
            <span class="mcp-next__countdown-value">${escapeHtml(countdownLabel(event.date))}</span>
          </div>
        </div>
      </article>`;
    }

    return `
      <article class="${classes.join(" ")}" style="--mcp-c:${color}">
        <div class="mcp-card__top">
          <span class="mcp-card__subject g-kicker">${escapeHtml(event.subject)}</span>
          ${
            opts.past
              ? `<span class="mcp-pill" style="--mcp-c:${color}">${escapeHtml(event.typeLabel || event.type)}</span>`
              : `<span class="mcp-card__countdown">${escapeHtml(countdownShort(event.date))}</span>`
          }
        </div>
        <h4 class="mcp-card__title">${escapeHtml(event.title)}</h4>
        <p class="mcp-card__date">
          <span class="mcp-pill" style="--mcp-c:${color}">${escapeHtml(event.typeLabel || event.type)}</span>
          · ${escapeHtml(formatDateShort(event.date))}
        </p>
        ${extra}
      </article>`;
  }

  function renderUpcoming() {
    const list = upcomingEvents();
    const visible = state.showAllUpcoming ? list : list.slice(0, UPCOMING_LIMIT);
    const hasMore = list.length > UPCOMING_LIMIT;

    return `
      <section class="mcp-panel mcp-upcoming g-panel" aria-label="Kommende Checks">
        <h3 class="mcp-panel__title g-kicker">Kommende Checks</h3>
        ${
          visible.length
            ? visible.map((e, i) => renderEventCard(e, { isNext: i === 0 })).join("")
            : `<p class="mcp-muted">Keine anstehenden Checks für diese Filter.</p>`
        }
        ${
          hasMore
            ? `<button type="button" class="mcp-more" id="mcpShowAllUpcoming">
                ${state.showAllUpcoming ? "Weniger anzeigen" : "Alle Termine anzeigen"}
              </button>`
            : ""
        }
      </section>`;
  }

  function renderDayDrawer() {
    if (!state.selectedDay) return "";
    const events = eventsForDate(state.selectedDay);
    const work = dayWorkFor(state.selectedDay);
    const isToday = state.selectedDay === todayIso();
    return `
      <div class="mcp-drawer-backdrop" id="mcpDrawerBackdrop" aria-hidden="true"></div>
      <aside class="mcp-drawer" role="dialog" aria-modal="true" aria-label="Tagesdetails">
        <div class="mcp-drawer__head">
          <strong>${escapeHtml(formatDate(state.selectedDay))}</strong>
          <button type="button" class="mcp-drawer__x" id="mcpCloseDay" aria-label="Schließen">×</button>
        </div>
        <div class="mcp-drawer__list">
          ${
            work.length
              ? `<p class="mcp-kicker" style="margin:0 0 8px">${isToday ? "Heute geplant" : "Geplante Arbeit"}</p>${work
                  .map(renderDayWorkCard)
                  .join("")}`
              : ""
          }
          ${
            events.length
              ? `${work.length ? `<p class="mcp-kicker" style="margin:16px 0 8px">Termine</p>` : ""}${events
                  .map((e) => renderEventCard(e, { past: e.date < todayIso() }))
                  .join("")}`
              : ""
          }
          ${
            !work.length && !events.length
              ? `<p class="mcp-muted">Keine geplante Arbeit und keine Termine an diesem Tag.</p>`
              : ""
          }
        </div>
      </aside>`;
  }

  function renderPast() {
    const list = pastEvents();
    return `
      <section class="mcp-panel mcp-past g-panel">
        <h3 class="mcp-panel__title g-kicker">Vergangene Checks</h3>
        ${
          list.length
            ? `<div class="mcp-past__body">${list.map((e) => renderEventCard(e, { past: true })).join("")}</div>`
            : `<p class="mcp-muted">Keine vergangenen Checks für diese Filter.</p>`
        }
      </section>`;
  }

  function renderKalenderView() {
    return `
      ${renderFilters()}
      ${renderCalendar()}
      ${renderDayDrawer()}`;
  }

  function render() {
    const root = document.getElementById("checkpoint-plan-screen-root");
    if (!root) return;

    if (state.loading && !state.data) {
      window.Spielfeld?.unmount?.();
      root.innerHTML = `<div class="logbuch-loading">Lade Checks…</div>`;
      return;
    }

    if (!state.data) {
      window.Spielfeld?.unmount?.();
      root.innerHTML = `<div class="logbuch-msg logbuch-msg-error">${escapeHtml(state.error || "Checks konnten nicht geladen werden.")}</div>`;
      return;
    }

    if (!state.data?.hasClass) {
      window.Spielfeld?.mount({
        section: "checkpoint-plan",
        views: [],
        defaultView: "uebersicht"
      });
      root.innerHTML = `
        <div class="mcp-app spielfeld-page">
          ${renderSpielfeldHead()}
          <p class="mcp-muted">Dir ist noch keine Klasse zugeordnet.</p>
        </div>`;
      window.Spielfeld?.afterRender();
      return;
    }

    window.Spielfeld?.mount({
      section: "checkpoint-plan",
      views: CHECKS_VIEWS,
      defaultView: "uebersicht"
    });

    root.innerHTML = `
      <div class="mcp-app spielfeld-page">
        ${renderSpielfeldHead()}
        ${state.error ? `<div class="logbuch-msg logbuch-msg-error">${escapeHtml(state.error)}</div>` : ""}
        ${wrapView("uebersicht", renderChecksOverview())}
        ${wrapView("kalender", renderKalenderView())}
        ${wrapView("kommende-checks", renderUpcoming())}
        ${wrapView("vergangene-checks", renderPast())}
      </div>`;

    bindHandlers(root);
    window.Spielfeld?.afterRender();
  }

  function bindHandlers(root) {
    root.querySelectorAll("[data-spielfeld-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.Spielfeld?.showView(btn.getAttribute("data-spielfeld-go"), { push: true });
      });
    });

    root.querySelectorAll("[data-mcp-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSubject = btn.dataset.mcpSubject || "";
        state.selectedDay = null;
        state.showAllUpcoming = false;
        loadData(initGeneration);
      });
    });

    root.querySelectorAll("[data-mcp-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedType = btn.dataset.mcpType || "all";
        state.selectedDay = null;
        state.showAllUpcoming = false;
        render();
      });
    });

    root.querySelector("#mcpPrev")?.addEventListener("click", () => {
      state.month = shiftMonth(state.month || currentMonth(), -1);
      state.selectedDay = null;
      loadData(initGeneration);
    });

    root.querySelector("#mcpNext")?.addEventListener("click", () => {
      state.month = shiftMonth(state.month || currentMonth(), 1);
      state.selectedDay = null;
      loadData(initGeneration);
    });

    root.querySelector("#mcpToday")?.addEventListener("click", () => {
      const today = todayIso();
      state.selectedDay = today;
      const m = today.slice(0, 7);
      if ((state.month || currentMonth()) !== m) {
        state.month = m;
        loadData(initGeneration);
      } else {
        render();
      }
    });

    root.querySelectorAll("[data-mcp-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const day = btn.dataset.mcpDay;
        state.selectedDay = state.selectedDay === day ? null : day;
        render();
      });
    });

    const closeDay = () => {
      state.selectedDay = null;
      render();
    };
    root.querySelector("#mcpCloseDay")?.addEventListener("click", closeDay);
    root.querySelector("#mcpDrawerBackdrop")?.addEventListener("click", closeDay);

    root.querySelector("#mcpPastToggle")?.addEventListener("click", () => {
      state.pastOpen = !state.pastOpen;
      render();
    });

    root.querySelector("#mcpShowAllUpcoming")?.addEventListener("click", () => {
      state.showAllUpcoming = !state.showAllUpcoming;
      render();
    });
  }

  async function loadData(generation = initGeneration) {
    state.loading = true;
    if (!state.data) render();

    const params = new URLSearchParams();
    if (state.selectedSubject) params.set("subject", state.selectedSubject);
    if (state.month) params.set("month", state.month);

    try {
      const res = await fetch(
        `/api/student/checkpoint-plan${params.toString() ? `?${params}` : ""}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (generation !== initGeneration) return;
      state.data = data;
      state.month = data.month || state.month || currentMonth();
      state.loading = false;
      state.error = "";
      render();
    } catch (err) {
      console.error(err);
      if (generation !== initGeneration) return;
      state.loading = false;
      state.error = "Checks konnten nicht geladen werden.";
      render();
    }
  }

  async function initInternal() {
    const generation = ++initGeneration;
    state.loading = true;
    state.error = "";
    state.selectedDay = null;
    state.showAllUpcoming = false;
    if (!state.month) state.month = currentMonth();
    await loadData(generation);
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = initInternal().finally(() => {
      initPromise = null;
    });
    return initPromise;
  }

  window.LogbuchCheckpointPlan = { init, CHECKS_VIEWS };
})();
