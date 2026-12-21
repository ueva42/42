/**
 * SRL-Logbuch – MEINE WOCHE (App-Card Layout).
 */
(function () {
  const UI = () => window.LogbuchUI;

  const state = {
    weekStart: null,
    data: null,
    timeWasters: {},
    weeklyLearnedText: "",
    nextWeekGoalId: null,
    nextWeekGoalText: "",
    weeklyHelpfulStrategy: null,
    weeklyStrategyHelpedAnswer: null,
    nextWeekFocusGoalText: "",
    nextWeekHowGoalText: "",
    loading: false,
    submitting: false,
    slideDir: null,
    errorMsg: "",
    selectedDay: "all",
    activeStep: 0
  };

  const WEEK_ASK_TOTAL = 7;

  function todayIso() {
    return window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function mondayOfWeek(dateIso) {
    const d = new Date(`${dateIso}T12:00:00`);
    const jsDay = d.getDay();
    const diff = jsDay === 0 ? -6 : 1 - jsDay;
    d.setDate(d.getDate() + diff);
    return window.LogbuchDate?.berlinIsoDate?.(d) || d.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function addWeeks(dateIso, delta) {
    const d = new Date(`${dateIso}T12:00:00`);
    d.setDate(d.getDate() + delta * 7);
    return mondayOfWeek(window.LogbuchDate?.berlinIsoDate?.(d) || d.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }));
  }

  function emptyWasters(items) {
    const obj = {};
    (items || []).forEach((item) => {
      obj[item] = null;
    });
    return obj;
  }

  function mapOptions(items) {
    return (items || []).map((item) => ({
      value: item.id ?? item.value ?? item,
      label: item.label ?? item
    }));
  }

  function strategyHelpedLabel(id, items) {
    const hit = (items || []).find((x) => x.id === id);
    return hit?.label || id || "–";
  }

  function openGoalsSummaryText(openGoals) {
    if (!openGoals?.length) return "Diese Woche ist kein Ziel offen geblieben.";
    return openGoals.map((g) => g.openGoalLabel).join("\n");
  }

  function howGoalsForSelectedEntry() {
    const d = state.data;
    if (!d) return d?.howGoals || [];
    if (state.nextWeekGoalId) {
      const row = d.rows.find((r) => String(r.entryId) === String(state.nextWeekGoalId));
      if (row?.subject && d.howGoalsBySubject?.[row.subject]?.length) {
        return d.howGoalsBySubject[row.subject];
      }
    }
    return d.howGoals || [];
  }

  function goalCardClass(row) {
    if (row.goalAchieved === "ja") return "goal-card--ok";
    if (row.goalAchieved === "teilweise") return "goal-card--part";
    return "goal-card--open";
  }

  function badgeClass(row) {
    if (row.goalAchieved === "ja") return "status-badge--ok";
    if (row.goalAchieved === "teilweise") return "status-badge--part";
    return "status-badge--open";
  }

  function applyReflectionToState(reflection) {
    if (!reflection) return;
    state.weeklyLearnedText = reflection.weekly_learned_text || "";
    state.nextWeekGoalId = reflection.next_week_goal_id || null;
    state.nextWeekGoalText = reflection.next_week_goal_text || "";
    state.weeklyHelpfulStrategy = reflection.weekly_helpful_strategy || null;
    state.weeklyStrategyHelpedAnswer = reflection.weekly_strategy_helped_answer || null;
    state.nextWeekFocusGoalText = reflection.next_week_focus_goal_text || "";
    state.nextWeekHowGoalText = reflection.next_week_how_goal_text || "";
    if (reflection.time_wasters) {
      state.timeWasters = { ...reflection.time_wasters };
    }
  }

  function renderStats(stats, xp, rows, homeworkStats) {
    const V = window.LogbuchVisuals;
    const total = stats.gesetzt || 0;
    const hw = homeworkStats || { total: 0, done: 0, open: 0 };

    const statHtml = V
      ? V.statCards([
          { value: stats.gesetzt, label: "Ziele gesetzt", accent: true },
          { value: stats.erreicht, label: "Erreicht", ok: true },
          { value: stats.teilweise, label: "Teilweise" },
          { value: stats.offen, label: "Offen" },
          { value: xp, label: "XP Woche", accent: true }
        ])
      : "";

    if (!V) return statHtml;

    const byDay = ["Mo", "Di", "Mi", "Do", "Fr"].map((day) => ({
      label: day,
      value: (rows || []).filter((r) => r.weekday === day).length
    }));

    const erreicht = stats.erreicht || 0;
    const hwLine =
      hw.total > 0
        ? `<p class="week-hw-summary">Hausaufgaben diese Woche: <strong>${hw.done}/${hw.total}</strong> erledigt${hw.open ? ` · ${hw.open} offen` : ""}</p>`
        : "";

    return (
      V.progressPanel({
        radial: V.circularProgress({
          completed: erreicht,
          total,
          label: "Wochenfortschritt",
          sublabel: `${erreicht} von ${total || 0} Zielen erreicht`,
          accent: "#f2c400",
          size: 128
        }),
        stats: statHtml,
        chartTitle: "Ziele pro Tag",
        chart: V.miniBarChart(byDay)
      }) + hwLine
    );
  }

  function renderWeekNav(d) {
    const ui = UI();
    return `
      <div class="student-card day-nav-card g-panel">
        <button type="button" class="today-arrow" data-dir="prev" aria-label="Vorherige Woche">‹</button>
        <div class="day-nav-card__center">
          <h3 class="day-nav-card__title">Meine Woche</h3>
          <p class="day-nav-card__sub">${ui.escapeHtml(d.weekLabel)}</p>
        </div>
        <button type="button" class="today-arrow" data-dir="next" aria-label="Nächste Woche">›</button>
      </div>`;
  }

  function renderDayBar(rows) {
    const ui = UI();
    const days = ["Mo", "Di", "Mi", "Do", "Fr"];
    const todayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(`${todayIso()}T12:00:00`).getDay()];
    const counts = {};
    days.forEach((d) => {
      counts[d] = rows.filter((r) => r.weekday === d).length;
    });

    const chips = [
      `<button type="button" class="day-chip g-chip ${state.selectedDay === "all" ? "is-active" : ""}" data-week-day="all">Alle</button>`
    ]
      .concat(
        days.map((day) => {
          const active = state.selectedDay === day;
          const today = day === todayShort;
          const dot = counts[day] > 0 ? `<span class="day-chip__dot" aria-hidden="true"></span>` : "";
          return `
            <button type="button"
              class="day-chip g-chip ${active ? "is-active" : ""} ${today ? "is-today" : ""}"
              data-week-day="${ui.escapeHtml(day)}">
              ${ui.escapeHtml(day)}${dot}
            </button>`;
        })
      )
      .join("");

    return `
      <div class="student-card g-panel">
        <div class="card-content">
          <h3 class="section-block__title g-kicker">Wochentage</h3>
          <div class="day-chip-bar">${chips}</div>
        </div>
      </div>`;
  }

  function filteredRows(rows) {
    if (state.selectedDay === "all") return rows;
    return rows.filter((r) => r.weekday === state.selectedDay);
  }

  function renderGoalCards(rows) {
    const ui = UI();
    const visible = filteredRows(rows);

    if (!rows.length) {
      return `
        <div class="student-card empty-state-card dashboard-card">
          <div class="card-content dashboard-card__content">
            <p class="empty-state-card__eyebrow">Keine Ziele</p>
            <h3 class="empty-state-card__title">Noch keine Ziele in dieser Woche.</h3>
            <p class="empty-state-card__text">Setze in „Mein Tag“ Tagesziele – sie erscheinen hier in deiner Wochenübersicht.</p>
          </div>
        </div>`;
    }

    if (!visible.length) {
      return `
        <div class="student-card empty-state-card">
          <div class="card-content">
            <p class="empty-state-card__title">An diesem Tag keine Ziele.</p>
            <p class="empty-state-card__text">Wähle einen anderen Tag oder „Alle“.</p>
          </div>
        </div>`;
    }

    return `
      <div class="goal-card-grid">
        ${visible
          .map(
            (r) => `
          <article class="goal-card ${goalCardClass(r)}">
            <p class="goal-card__subject g-kicker">${ui.escapeHtml(r.subject)}</p>
            <p class="goal-card__what">${ui.escapeHtml(r.whatGoal)}</p>
            <div class="goal-card__meta">
              <span class="status-badge ${badgeClass(r)}">${ui.escapeHtml(r.result)}</span>
              <span>Level: ${ui.escapeHtml(r.level)}</span>
              <span>${ui.escapeHtml(r.weekday)}</span>
            </div>
          </article>`
          )
          .join("")}
      </div>`;
  }

  function renderLearnedSection(ui, readonly) {
    if (readonly) {
      const text = state.data.weekReflection?.weekly_learned_text;
      if (!text) return "";
      return `
        <div class="student-card week-form-card">
          <div class="card-content">
            <h3 class="section-block__title">Was habe ich diese Woche gelernt?</h3>
            <p class="week-readonly-text">${ui.escapeHtml(text)}</p>
          </div>
        </div>`;
    }

    return `
      <div class="student-card week-form-card">
        <div class="card-content">
          <h3 class="section-block__title">Was habe ich diese Woche gelernt?</h3>
          ${ui.fieldWrap(
            ui.fieldLabel("Deine Erkenntnis", { optional: true }),
            `<textarea class="logbuch-input logbuch-input-area" id="weekLearnedText" rows="3" maxlength="500"
              placeholder="Diese Woche habe ich gelernt, dass …">${ui.escapeHtml(state.weeklyLearnedText)}</textarea>
             <div class="logbuch-char-count"><span id="weekLearnedCount">${state.weeklyLearnedText.length}</span>/500</div>`,
            "",
            { wide: true }
          )}
        </div>
      </div>`;
  }

  function renderOpenGoalsSection(ui, openGoals, readonly) {
    const V = window.LogbuchVisuals;
    const chips =
      openGoals?.length > 0
        ? `<div class="open-goal-chips">${openGoals
            .map((g) => `<span class="open-goal-chip">${ui.escapeHtml(g.openGoalLabel)}</span>`)
            .join("")}</div>`
        : `<p class="week-open-empty">Diese Woche ist kein Ziel offen geblieben.</p>`;

    let nextWeekField = "";
    if (!readonly) {
      const options = (openGoals || []).map((g) => ({
        value: String(g.entryId),
        label: g.openGoalLabel
      }));
      if (!options.length) {
        options.push({
          value: "__new__",
          label: "Ich starte nächste Woche mit einem neuen Ziel."
        });
      }
      const active = state.nextWeekGoalId || options[0]?.value || null;
      nextWeekField = ui.fieldWrap(
        ui.fieldLabel("Woran arbeite ich nächste Woche weiter?"),
        V
          ? V.choiceChipGroup(options, {
              activeValue: active,
              attrName: "data-next-week-goal"
            })
          : ui.select("nextWeekGoalId", options, active, {
              phase: "week",
              placeholder: "Bitte wählen…"
            })
      );
    } else if (state.data.weekReflection?.next_week_goal_text) {
      nextWeekField = `<p class="week-readonly-text"><strong>Nächste Woche:</strong> ${ui.escapeHtml(state.data.weekReflection.next_week_goal_text)}</p>`;
    }

    return `
      <div class="student-card week-form-card">
        <div class="card-content">
          <h3 class="section-block__title">Was ist noch offen?</h3>
          ${chips}
          ${nextWeekField}
        </div>
      </div>`;
  }

  function renderDistractionsSection(ui, items, levels, readonly) {
    const V = window.LogbuchVisuals;
    const wasters = readonly ? state.data.weekReflection?.time_wasters || {} : state.timeWasters;

    const chips = items
      .map((item) => {
        if (readonly) {
          return `
            <div class="reflection-chip">
              <span class="reflection-chip__label">${ui.escapeHtml(item)}</span>
              <span class="reflection-chip__value">${ui.escapeHtml(wasters[item] || "–")}</span>
            </div>`;
        }
        const levelOpts = levels.map((level) => ({ value: level, label: level }));
        return `
          <div class="reflection-chip reflection-chip--app" data-time-waster-item="${ui.escapeHtml(item)}">
            <p class="reflection-chip__label">${ui.escapeHtml(item)}</p>
            ${
              V
                ? V.choiceChipGroup(levelOpts, {
                    activeValue: wasters[item],
                    attrName: "data-time-waster-level"
                  })
                : ui.select(`tw-${item}`, levelOpts, wasters[item], {
                    id: `tw-${item}`,
                    dataField: "timeWaster",
                    dataItem: item,
                    phase: "week",
                    placeholder: "Bitte wählen…"
                  })
            }
          </div>`;
      })
      .join("");

    return `
      <div class="student-card week-form-card">
        <div class="card-content">
          <h3 class="section-block__title">Was hat mich beim Lernen gestört?</h3>
          <p class="week-matrix-hint">Tippe, wie oft das diese Woche vorkam.</p>
          <div class="reflection-chip-grid">${chips}</div>
        </div>
      </div>`;
  }

  const WEEK_STRATEGY_TILES = {
    "Gegeben und gesucht markieren": {
      title: "Gegeben & gesucht",
      desc: "Markiere, was gegeben und gesucht ist.",
      icon: "◫",
      accent: "#f2c400"
    },
    "Beispielaufgabe anschauen": {
      title: "Beispiel ansehen",
      desc: "Schau zuerst eine Beispielaufgabe an.",
      icon: "◎",
      accent: "#f2c400"
    },
    "Fehlerjäger-Check": {
      title: "Fehlerjäger",
      desc: "Suche gezielt Fehler und verbessere sie.",
      icon: "⌕",
      accent: "#f2c400"
    },
    "Probe machen / rückwärts kontrollieren": {
      title: "Probe machen",
      desc: "Kontrolliere dein Ergebnis rückwärts.",
      icon: "↩",
      accent: "#f2c400"
    },
    "Aufgabe kleiner machen": {
      title: "Aufgabe teilen",
      desc: "Zerlege die Aufgabe in kleine Schritte.",
      icon: "▦",
      accent: "#f2c400"
    },
    "5-Minuten-Start": {
      title: "5-Minuten-Start",
      desc: "Kurz fokussiert anfangen.",
      icon: "⏱",
      accent: "#fb923c"
    },
    "Keine Strategie genutzt": {
      title: "Keine Strategie",
      desc: "Diese Woche ohne Strategie gearbeitet.",
      icon: "○",
      accent: "#94a3b8"
    }
  };

  const HOW_GOAL_TILES = {
    "Ich schaue mir zuerst ein Beispiel an.": {
      title: "Beispiel anschauen",
      desc: "Schau zuerst eine Beispielaufgabe an.",
      icon: "◎",
      accent: "#f2c400"
    },
    "Ich starte mit Rookie-Aufgaben.": {
      title: "Rookie starten",
      desc: "Beginne mit einfachen Aufgaben.",
      icon: "1",
      accent: "#f2c400"
    },
    "Ich löse erst mit Hilfe und danach alleine.": {
      title: "Mit Hilfe starten",
      desc: "Erst mit Hilfe, dann alleine.",
      icon: "⇄",
      accent: "#f2c400"
    },
    "Ich bearbeite Operator-Aufgaben.": {
      title: "Operator-Aufgaben",
      desc: "Arbeite auf Operator-Level weiter.",
      icon: "2",
      accent: "#f2c400"
    },
    "Ich versuche eine Street-Legend-Aufgabe.": {
      title: "Legend versuchen",
      desc: "Probiere eine schwere Aufgabe.",
      icon: "3",
      accent: "#f2c400"
    },
    "Ich vergleiche meinen Lösungsweg mit der Musterlösung.": {
      title: "Rechenweg prüfen",
      desc: "Vergleiche mit der Musterlösung.",
      icon: "≡",
      accent: "#f2c400"
    },
    "Ich suche gezielt meine Fehler.": {
      title: "Fehler suchen",
      desc: "Finde und verbessere Fehler.",
      icon: "⌕",
      accent: "#f2c400"
    },
    "Ich schreibe meinen Lösungsweg sauber auf.": {
      title: "Weg aufschreiben",
      desc: "Halte deinen Rechenweg sauber fest.",
      icon: "✎",
      accent: "#f2c400"
    },
    "Ich erkläre am Ende eine Aufgabe jemandem.": {
      title: "Aufgabe erklären",
      desc: "Erkläre jemandem deine Lösung.",
      icon: "💬",
      accent: "#f2c400"
    },
    "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.": {
      title: "Lernvideo nutzen",
      desc: "Video schauen und 3 Punkte notieren.",
      icon: "▶",
      accent: "#f2c400"
    },
    "Ich wiederhole ein unsicheres Ziel.": {
      title: "Ziel wiederholen",
      desc: "Wiederhole etwas Unsicheres.",
      icon: "↺",
      accent: "#f2c400"
    }
  };

  function strategyTileFromLabel(label) {
    const meta = WEEK_STRATEGY_TILES[label];
    if (meta) return { value: label, ...meta };
    return {
      value: label,
      title: label.length > 28 ? `${label.slice(0, 25)}…` : label,
      desc: label,
      icon: "◆",
      accent: "#f2c400"
    };
  }

  function howGoalTileFromLabel(label) {
    const meta = HOW_GOAL_TILES[label];
    if (meta) return { value: label, ...meta };
    return {
      value: label,
      title: label.length > 30 ? `${label.slice(0, 27)}…` : label,
      desc: label,
      icon: "◆",
      accent: "#f2c400"
    };
  }

  function focusGoalTile(label) {
    return {
      value: label,
      title: label.length > 42 ? `${label.slice(0, 39)}…` : label,
      desc: "Wichtigstes Ziel für nächste Woche",
      icon: "◎",
      accent: "#fb923c"
    };
  }

  function renderStrategySection(ui, d, readonly) {
    const V = window.LogbuchVisuals;
    const usedHint =
      d.usedStrategies?.length > 0
        ? `<p class="week-strategy-hint">Diese Woche genutzt: ${ui.escapeHtml(d.usedStrategies.join(", "))}</p>`
        : "";

    if (readonly) {
      const wr = d.weekReflection;
      if (!wr?.weekly_helpful_strategy) return "";
      return `
        <article class="goal-step-card">
          <header class="goal-step-card__head">
            <span class="goal-step-card__step">1</span>
            <h3 class="goal-step-card__title">Strategie der Woche</h3>
          </header>
          <div class="goal-step-card__stack">
            <p class="week-readonly-text"><strong>Strategie:</strong> ${ui.escapeHtml(wr.weekly_helpful_strategy)}</p>
            <p class="week-readonly-text"><strong>Geholfen?</strong> ${ui.escapeHtml(strategyHelpedLabel(wr.weekly_strategy_helped_answer, d.weekStrategyHelped))}</p>
          </div>
        </article>`;
    }

    const strategyTiles = (d.weekStrategies || []).map(strategyTileFromLabel);
    const helpedOpts = mapOptions(d.weekStrategyHelped || []);

    return `
      <article class="goal-step-card">
        <header class="goal-step-card__head">
          <span class="goal-step-card__step">1</span>
          <h3 class="goal-step-card__title">Strategie der Woche</h3>
        </header>
        <div class="goal-step-card__stack">
          ${usedHint}
          <section class="way-section way-section--control">
            <header class="way-section__head">
              <h4 class="way-section__title">Welche Strategie hat dir geholfen?</h4>
              <p class="way-section__hint">1 Auswahl</p>
            </header>
            ${
              V
                ? V.strategyTileGrid(strategyTiles, state.weeklyHelpfulStrategy, "data-week-strategy")
                : ""
            }
          </section>
          <section class="way-section way-section--work week-helped-row">
            <header class="way-section__head">
              <h4 class="way-section__title">Hat sie geholfen?</h4>
              <p class="way-section__hint">1 Auswahl</p>
            </header>
            ${
              V
                ? V.choiceChipGroup(helpedOpts, {
                    activeValue: state.weeklyStrategyHelpedAnswer,
                    attrName: "data-week-helped"
                  })
                : ""
            }
          </section>
        </div>
      </article>`;
  }

  function renderPlanSection(ui, d, readonly) {
    const V = window.LogbuchVisuals;
    const howGoals = howGoalsForSelectedEntry();

    if (readonly) {
      const wr = d.weekReflection;
      if (!wr?.next_week_focus_goal_text) return "";
      return `
        <article class="goal-step-card">
          <header class="goal-step-card__head">
            <span class="goal-step-card__step">2</span>
            <h3 class="goal-step-card__title">Plan für nächste Woche</h3>
          </header>
          <div class="goal-step-card__stack">
            <p class="week-readonly-text"><strong>Ziel:</strong> ${ui.escapeHtml(wr.next_week_focus_goal_text)}</p>
            <p class="week-readonly-text"><strong>Wie:</strong> ${ui.escapeHtml(wr.next_week_how_goal_text || "–")}</p>
          </div>
        </article>`;
    }

    const hasOpen = (d.openGoals || []).length > 0;
    const focusActive =
      state.nextWeekFocusGoalText ||
      (state.nextWeekGoalId
        ? d.openGoals.find((g) => String(g.entryId) === String(state.nextWeekGoalId))
            ?.openGoalLabel
        : d.openGoals[0]?.openGoalLabel);

    const focusControl = hasOpen
      ? V
        ? V.strategyTileGrid(
            (d.openGoals || []).map((g) => focusGoalTile(g.openGoalLabel)),
            focusActive,
            "data-week-focus"
          )
        : ""
      : `<input type="text" class="logbuch-input" id="weekFocusGoalFree" maxlength="300"
          placeholder="Mein wichtigstes Ziel für nächste Woche …"
          value="${ui.escapeHtml(state.nextWeekFocusGoalText)}">`;

    return `
      <article class="goal-step-card">
        <header class="goal-step-card__head">
          <span class="goal-step-card__step">2</span>
          <h3 class="goal-step-card__title">Plan für nächste Woche</h3>
        </header>
        <div class="goal-step-card__stack">
          <section class="way-section way-section--start">
            <header class="way-section__head">
              <h4 class="way-section__title">Mein wichtigstes Ziel</h4>
              <p class="way-section__hint">1 Auswahl</p>
            </header>
            ${focusControl}
          </section>
          <section class="way-section way-section--planb">
            <header class="way-section__head">
              <h4 class="way-section__title">Wie arbeite ich daran?</h4>
              <p class="way-section__hint">1 Auswahl</p>
            </header>
            ${
              V
                ? V.strategyTileGrid(
                    howGoals.map(howGoalTileFromLabel),
                    state.nextWeekHowGoalText,
                    "data-week-how"
                  )
                : ""
            }
          </section>
        </div>
      </article>`;
  }

  function teardownAskModal() {
    document.querySelectorAll("body > .plan-next-modal-backdrop").forEach((el) => el.remove());
  }

  function portalAskModal(root) {
    teardownAskModal();
    root?.querySelectorAll(".plan-next-modal-backdrop").forEach((modal) => {
      document.body.appendChild(modal);
    });
  }

  function askModalScope(root) {
    return document.querySelector("body > .plan-next-modal-backdrop") || root;
  }

  function continueRow(id, label, enabled = true) {
    return `<div class="plan-acc__continue">
      <button type="button" class="today-app-btn" id="${id}" ${enabled ? "" : "disabled"}>${label}</button>
    </div>`;
  }

  function renderAskProgress(step) {
    const total = WEEK_ASK_TOTAL;
    const current = Math.min(step, total);
    return `<div class="plan-ask__progress" role="navigation" aria-label="Schritte">
      ${Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const done = n < current || step > total;
        const isCurrent = n === current && step <= total;
        const locked = n > current;
        return `<button type="button" class="plan-ask__dot${done ? " is-done" : ""}${isCurrent ? " is-current" : ""}" data-week-open="${n}" ${locked ? "disabled" : ""} aria-label="Schritt ${n}"></button>`;
      }).join("")}
    </div>`;
  }

  function renderStepPopup({ step, title, hint, body, showBack = true }) {
    const ui = UI();
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="${ui.escapeHtml(title)}">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(step)}
          <p class="plan-next-modal__kicker">Schritt ${step} von ${WEEK_ASK_TOTAL}</p>
          <h3 class="plan-next-modal__title">${ui.escapeHtml(title)}</h3>
          ${hint ? `<p class="plan-next-modal__text">${hint}</p>` : ""}
          ${state.errorMsg ? `<p class="plan-next-modal__text" style="color:#fca5a5">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
          <div class="plan-ask__body">${body}</div>
          <div class="plan-next-modal__actions">
            ${
              showBack
                ? `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="weekAskBack">Zurück</button>`
                : `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="weekAskCancel">Abbrechen</button>`
            }
          </div>
        </div>
      </div>`;
  }

  function renderWeekSummary(ui) {
    const d = state.data || {};
    const helped = strategyHelpedLabel(state.weeklyStrategyHelpedAnswer, d.weekStrategyHelped);
    return `
      <div class="goal-step-card__stack">
        <p class="week-readonly-text"><strong>Gelernt:</strong> ${ui.escapeHtml(state.weeklyLearnedText.trim() || "–")}</p>
        <p class="week-readonly-text"><strong>Nächste Woche:</strong> ${ui.escapeHtml(state.nextWeekGoalText || state.nextWeekFocusGoalText || "–")}</p>
        <p class="week-readonly-text"><strong>Strategie:</strong> ${ui.escapeHtml(state.weeklyHelpfulStrategy || "–")}${helped ? ` · ${ui.escapeHtml(helped)}` : ""}</p>
        <p class="week-readonly-text"><strong>Wie:</strong> ${ui.escapeHtml(state.nextWeekHowGoalText || "–")}</p>
      </div>`;
  }

  function renderSavePopup(ui) {
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Wochenreflexion">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(WEEK_ASK_TOTAL + 1)}
          <p class="plan-next-modal__kicker">Bereit</p>
          <h3 class="plan-next-modal__title">Meine Woche</h3>
          <p class="plan-next-modal__text">Prüfe kurz, dann speichern – danach bleibt die Übersicht stehen.</p>
          <div id="weekSummaryCard">${renderWeekSummary(ui)}</div>
          ${state.errorMsg ? ui.msg(state.errorMsg) : ""}
          <div class="plan-next-modal__actions">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="weekSubmitBtn" ${
              state.submitting ? "disabled" : ""
            }>${state.submitting ? "Speichern…" : "Wochenreflexion abschließen (+10 XP)"}</button>
            <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="weekAskBack">Zurück</button>
          </div>
        </div>
      </div>`;
  }

  function renderLearnedAsk(ui) {
    return `
      <div class="goal-step-card__stack">
        ${ui.fieldWrap(
          ui.fieldLabel("Deine Erkenntnis", { optional: true }),
          `<textarea class="logbuch-input logbuch-input-area" id="weekLearnedText" rows="4" maxlength="500"
            placeholder="Diese Woche habe ich gelernt, dass …">${ui.escapeHtml(state.weeklyLearnedText)}</textarea>
           <div class="logbuch-char-count"><span id="weekLearnedCount">${state.weeklyLearnedText.length}</span>/500</div>`,
          "",
          { wide: true }
        )}
        ${continueRow("weekAskContinue", "Weiter")}
      </div>`;
  }

  function renderOpenAsk(ui, openGoals) {
    const V = window.LogbuchVisuals;
    const chips =
      openGoals?.length > 0
        ? `<div class="open-goal-chips">${openGoals
            .map((g) => `<span class="open-goal-chip">${ui.escapeHtml(g.openGoalLabel)}</span>`)
            .join("")}</div>`
        : `<p class="week-open-empty">Diese Woche ist kein Ziel offen geblieben.</p>`;
    const options = (openGoals || []).map((g) => ({
      value: String(g.entryId),
      label: g.openGoalLabel
    }));
    if (!options.length) {
      options.push({
        value: "__new__",
        label: "Ich starte nächste Woche mit einem neuen Ziel."
      });
    }
    const active = state.nextWeekGoalId || options[0]?.value || null;
    return `
      <div class="goal-step-card__stack">
        ${chips}
        ${ui.fieldWrap(
          ui.fieldLabel("Woran arbeite ich nächste Woche weiter?"),
          V
            ? V.choiceChipGroup(options, {
                activeValue: active,
                attrName: "data-next-week-goal"
              })
            : ""
        )}
        ${continueRow("weekAskContinue", "Weiter")}
      </div>`;
  }

  function renderDistractionAsk(ui, items, levels) {
    const V = window.LogbuchVisuals;
    const chips = items
      .map((item) => {
        const levelOpts = levels.map((level) => ({ value: level, label: level }));
        return `
          <div class="reflection-chip reflection-chip--app" data-time-waster-item="${ui.escapeHtml(item)}">
            <p class="reflection-chip__label">${ui.escapeHtml(item)}</p>
            ${
              V
                ? V.choiceChipGroup(levelOpts, {
                    activeValue: state.timeWasters[item],
                    attrName: "data-time-waster-level"
                  })
                : ""
            }
          </div>`;
      })
      .join("");
    return `
      <div class="goal-step-card__stack">
        <div class="reflection-chip-grid">${chips}</div>
        ${continueRow("weekAskContinue", "Weiter")}
      </div>`;
  }

  function renderStrategyAsk(ui, d) {
    const V = window.LogbuchVisuals;
    const usedHint =
      d.usedStrategies?.length > 0
        ? `<p class="week-strategy-hint">Diese Woche genutzt: ${ui.escapeHtml(d.usedStrategies.join(", "))}</p>`
        : "";
    const strategyTiles = (d.weekStrategies || []).map(strategyTileFromLabel);
    return `
      <div class="goal-step-card__stack">
        ${usedHint}
        ${V ? V.strategyTileGrid(strategyTiles, state.weeklyHelpfulStrategy, "data-week-strategy") : ""}
        ${continueRow("weekAskContinue", "Weiter", !!state.weeklyHelpfulStrategy)}
      </div>`;
  }

  function renderHelpedAsk(d) {
    const V = window.LogbuchVisuals;
    const helpedOpts = mapOptions(d.weekStrategyHelped || []);
    return `
      <div class="goal-step-card__stack">
        ${
          V
            ? V.choiceChipGroup(helpedOpts, {
                activeValue: state.weeklyStrategyHelpedAnswer,
                attrName: "data-week-helped"
              })
            : ""
        }
        ${continueRow("weekAskContinue", "Weiter", !!state.weeklyStrategyHelpedAnswer)}
      </div>`;
  }

  function renderFocusAsk(ui, d) {
    const V = window.LogbuchVisuals;
    const hasOpen = (d.openGoals || []).length > 0;
    const focusActive =
      state.nextWeekFocusGoalText ||
      (state.nextWeekGoalId
        ? d.openGoals.find((g) => String(g.entryId) === String(state.nextWeekGoalId))
            ?.openGoalLabel
        : d.openGoals[0]?.openGoalLabel);
    const focusControl = hasOpen
      ? V
        ? V.strategyTileGrid(
            (d.openGoals || []).map((g) => focusGoalTile(g.openGoalLabel)),
            focusActive,
            "data-week-focus"
          )
        : ""
      : `<input type="text" class="logbuch-input" id="weekFocusGoalFree" maxlength="300"
          placeholder="Mein wichtigstes Ziel für nächste Woche …"
          value="${ui.escapeHtml(state.nextWeekFocusGoalText)}">`;
    return `
      <div class="goal-step-card__stack">
        ${focusControl}
        ${continueRow("weekAskContinue", "Weiter", !!(focusActive || state.nextWeekFocusGoalText))}
      </div>`;
  }

  function renderHowAsk(d) {
    const V = window.LogbuchVisuals;
    const howGoals = howGoalsForSelectedEntry();
    return `
      <div class="goal-step-card__stack">
        ${
          V
            ? V.strategyTileGrid(
                howGoals.map(howGoalTileFromLabel),
                state.nextWeekHowGoalText,
                "data-week-how"
              )
            : ""
        }
        ${continueRow("weekAskContinue", "Weiter", !!state.nextWeekHowGoalText)}
      </div>`;
  }

  function renderAskFlow(ui, d) {
    if (state.activeStep >= WEEK_ASK_TOTAL + 1) return renderSavePopup(ui);
    if (state.activeStep === 1) {
      return renderStepPopup({
        step: 1,
        title: "Was habe ich diese Woche gelernt?",
        hint: "Kurz notieren – oder leer lassen und weiter.",
        body: renderLearnedAsk(ui),
        showBack: false
      });
    }
    if (state.activeStep === 2) {
      return renderStepPopup({
        step: 2,
        title: "Was ist noch offen?",
        hint: "Wähle, woran du nächste Woche weiterarbeitest.",
        body: renderOpenAsk(ui, d.openGoals)
      });
    }
    if (state.activeStep === 3) {
      return renderStepPopup({
        step: 3,
        title: "Was hat mich beim Lernen gestört?",
        hint: "Tippe, wie oft das diese Woche vorkam.",
        body: renderDistractionAsk(ui, d.timeWasterItems, d.timeWasterLevels)
      });
    }
    if (state.activeStep === 4) {
      return renderStepPopup({
        step: 4,
        title: "Strategie der Woche",
        hint: "Welche Strategie hat dir geholfen?",
        body: renderStrategyAsk(ui, d)
      });
    }
    if (state.activeStep === 5) {
      return renderStepPopup({
        step: 5,
        title: "Hat sie geholfen?",
        hint: "Eine Auswahl reicht.",
        body: renderHelpedAsk(d)
      });
    }
    if (state.activeStep === 6) {
      return renderStepPopup({
        step: 6,
        title: "Mein wichtigstes Ziel",
        hint: "Worum geht es nächste Woche zuerst?",
        body: renderFocusAsk(ui, d)
      });
    }
    return renderStepPopup({
      step: 7,
      title: "Wie arbeite ich daran?",
      hint: "Eine Karte wählen.",
      body: renderHowAsk(d)
    });
  }

  function render() {
    const root = document.getElementById("week-screen-root");
    if (!root) return;
    const ui = UI();

    if (state.loading && !state.data) {
      root.innerHTML = `<div class="logbuch-loading">Lade Woche…</div>`;
      return;
    }

    const d = state.data;
    if (!d) {
      root.innerHTML = ui.msg("Woche konnte nicht geladen werden.");
      return;
    }

    const submitted = !!d.weekReflection;
    const slideClass = state.slideDir ? `today-slide-${state.slideDir}` : "";

    root.innerHTML = `
      <div class="student-page week-shell" id="weekSwipeArea">
        ${renderWeekNav(d)}
        ${renderStats(d.stats, d.xpThisWeek, d.rows, d.homeworkStats)}

        <div class="today-slide-viewport">
          <div class="today-slide-panel ${slideClass}" id="weekSlidePanel">
            <section class="page-grid">
              ${renderDayBar(d.rows)}
              <div class="section-block">
                <h3 class="section-block__title g-kicker">Ziele der Woche</h3>
                ${renderGoalCards(d.rows)}
              </div>
              ${
                submitted
                  ? `${renderLearnedSection(ui, true)}
              ${renderOpenGoalsSection(ui, d.openGoals, true)}
              ${renderDistractionsSection(ui, d.timeWasterItems, d.timeWasterLevels, true)}
              <div class="week-app-grid">
                ${renderStrategySection(ui, d, true)}
                ${renderPlanSection(ui, d, true)}
              </div>
              <div class="logbuch-msg logbuch-msg-info">Wochenreflexion abgeschlossen ✓</div>`
                  : `
              ${state.activeStep < 1 ? `
                ${state.errorMsg ? ui.msg(state.errorMsg) : ""}
                ${ui.btnPrimary(
                  "Wochenreflexion starten",
                  "weekStartAsk",
                  false,
                  "logbuch-submit-full"
                )}` : ""}`
              }
            </section>
          </div>
        </div>
      </div>
      ${!submitted && state.activeStep >= 1 ? renderAskFlow(ui, d) : ""}`;

    if (submitted || state.activeStep < 1) teardownAskModal();
    if (!submitted && state.activeStep >= 1) portalAskModal(root);
    bindHandlers(root);

    if (state.slideDir) {
      const panel = root.querySelector("#weekSlidePanel");
      requestAnimationFrame(() => {
        panel?.classList.remove(`today-slide-${state.slideDir}`);
        state.slideDir = null;
      });
    }
  }

  function syncNextWeekFromSelection() {
    const d = state.data;
    if (!d) return;

    if (state.nextWeekGoalId === "__new__" || !state.nextWeekGoalId) {
      state.nextWeekGoalText = "Ich starte nächste Woche mit einem neuen Ziel.";
      state.nextWeekFocusGoalText = state.nextWeekFocusGoalText || "";
      return;
    }

    const row = d.openGoals.find((g) => String(g.entryId) === String(state.nextWeekGoalId));
    if (row) {
      state.nextWeekGoalText = row.openGoalLabel;
      if (!state.nextWeekFocusGoalText) {
        state.nextWeekFocusGoalText = row.openGoalLabel;
      }
    }
  }

  function syncLearnedFromDom(scope) {
    const learned = scope?.querySelector("#weekLearnedText");
    if (learned) state.weeklyLearnedText = learned.value.slice(0, 500);
    const focusFree = scope?.querySelector("#weekFocusGoalFree");
    if (focusFree) {
      state.nextWeekFocusGoalText = focusFree.value.slice(0, 300);
      state.nextWeekGoalText = state.nextWeekFocusGoalText;
    }
  }

  function goWeekStep(step) {
    const scope = document.querySelector("body > .plan-next-modal-backdrop");
    syncLearnedFromDom(scope);
    state.errorMsg = "";
    state.activeStep = step;
    render();
  }

  function bindHandlers(root) {
    const scope = askModalScope(root);

    root.querySelector('[data-dir="prev"]')?.addEventListener("click", () => navigateWeek(-1));
    root.querySelector('[data-dir="next"]')?.addEventListener("click", () => navigateWeek(1));

    root.querySelectorAll("[data-week-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedDay = btn.dataset.weekDay;
        render();
      });
    });

    scope.querySelectorAll("[data-next-week-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.nextWeekGoalId = btn.dataset.nextWeekGoal;
        syncNextWeekFromSelection();
        render();
      });
    });

    scope.querySelectorAll("[data-time-waster-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wrap = btn.closest("[data-time-waster-item]");
        const item = wrap?.dataset.timeWasterItem;
        if (!item) return;
        state.timeWasters[item] = btn.dataset.timeWasterLevel;
        wrap.querySelectorAll("[data-time-waster-level]").forEach((chip) => {
          chip.classList.toggle(
            "is-active",
            chip.dataset.timeWasterLevel === state.timeWasters[item]
          );
        });
      });
    });

    scope.querySelectorAll("[data-week-strategy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.weeklyHelpfulStrategy = btn.dataset.weekStrategy;
        goWeekStep(5);
      });
    });

    scope.querySelectorAll("[data-week-helped]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.weeklyStrategyHelpedAnswer = btn.dataset.weekHelped;
        goWeekStep(6);
      });
    });

    scope.querySelectorAll("[data-week-focus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.nextWeekFocusGoalText = btn.dataset.weekFocus;
        state.nextWeekGoalText = state.nextWeekFocusGoalText;
        goWeekStep(7);
      });
    });

    scope.querySelectorAll("[data-week-how]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.nextWeekHowGoalText = btn.dataset.weekHow;
        goWeekStep(WEEK_ASK_TOTAL + 1);
      });
    });

    UI().bindSelects(scope, state, (field) => {
      if (field === "nextWeekGoalId") {
        syncNextWeekFromSelection();
        render();
      }
      if (field === "nextWeekFocusGoalText" && state.nextWeekFocusGoalText) {
        state.nextWeekGoalText = state.nextWeekFocusGoalText;
      }
    });

    const learned = scope.querySelector("#weekLearnedText");
    learned?.addEventListener("input", () => {
      state.weeklyLearnedText = learned.value.slice(0, 500);
      const count = scope.querySelector("#weekLearnedCount");
      if (count) count.textContent = String(state.weeklyLearnedText.length);
    });

    const focusFree = scope.querySelector("#weekFocusGoalFree");
    focusFree?.addEventListener("input", () => {
      state.nextWeekFocusGoalText = focusFree.value.slice(0, 300);
      state.nextWeekGoalText = state.nextWeekFocusGoalText;
      const cont = scope.querySelector("#weekAskContinue");
      if (cont) cont.disabled = !state.nextWeekFocusGoalText.trim();
    });

    root.querySelector("#weekStartAsk")?.addEventListener("click", () => goWeekStep(1));
    scope.querySelector("#weekAskContinue")?.addEventListener("click", () => {
      syncLearnedFromDom(scope);
      if (state.activeStep === 4 && !state.weeklyHelpfulStrategy) return;
      if (state.activeStep === 5 && !state.weeklyStrategyHelpedAnswer) return;
      if (state.activeStep === 6 && !state.nextWeekFocusGoalText.trim()) return;
      if (state.activeStep === 7 && !state.nextWeekHowGoalText) return;
      goWeekStep(Math.min(WEEK_ASK_TOTAL + 1, state.activeStep + 1));
    });
    scope.querySelector("#weekAskBack")?.addEventListener("click", () => {
      goWeekStep(Math.max(1, state.activeStep - 1));
    });
    scope.querySelector("#weekAskCancel")?.addEventListener("click", () => {
      state.activeStep = 0;
      state.errorMsg = "";
      teardownAskModal();
      render();
    });
    scope.querySelectorAll("[data-week-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.weekOpen);
        if (!step || step > state.activeStep) return;
        goWeekStep(step);
      });
    });

    scope.querySelector("#weekSubmitBtn")?.addEventListener("click", submitWeek);

    const swipeArea = root.querySelector("#weekSwipeArea");
    if (swipeArea && window.LogbuchSwipe && state.activeStep < 1) {
      window.LogbuchSwipe.attach(swipeArea, {
        onSwipeLeft: () => navigateWeek(1),
        onSwipeRight: () => navigateWeek(-1)
      });
    }
  }

  async function submitWeek() {
    syncLearnedFromDom(document.querySelector("body > .plan-next-modal-backdrop"));
    syncNextWeekFromSelection();

    state.errorMsg = "";
    state.submitting = true;
    render();

    const openSummary = openGoalsSummaryText(state.data?.openGoals);

    try {
      const res = await fetch("/api/student/log/week-reflection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekStart: state.weekStart,
          timeWasters: state.timeWasters,
          weeklyLearnedText: state.weeklyLearnedText.trim() || null,
          openGoalsSummary: openSummary,
          nextWeekGoalId: state.nextWeekGoalId === "__new__" ? null : state.nextWeekGoalId,
          nextWeekGoalText: state.nextWeekGoalText || state.nextWeekFocusGoalText || null,
          weeklyHelpfulStrategy: state.weeklyHelpfulStrategy,
          weeklyStrategyHelpedAnswer: state.weeklyStrategyHelpedAnswer,
          nextWeekFocusGoalText: state.nextWeekFocusGoalText,
          nextWeekHowGoalText: state.nextWeekHowGoalText
        })
      });

      const data = await res.json();

      if (!data.success) {
        state.submitting = false;
        state.errorMsg = data.message || "Speichern fehlgeschlagen.";
        render();
        return;
      }

      if (typeof window.loadMe === "function") {
        await window.loadMe();
      }

      state.activeStep = 0;
      teardownAskModal();
      await loadWeek(state.weekStart);
      state.submitting = false;
    } catch (err) {
      console.error(err);
      state.submitting = false;
      state.errorMsg = "Netzwerkfehler – bitte erneut versuchen.";
      render();
    }
  }

  function resetFormState(data) {
    state.weeklyLearnedText = "";
    state.nextWeekGoalId = null;
    state.nextWeekGoalText = "";
    state.weeklyHelpfulStrategy = null;
    state.weeklyStrategyHelpedAnswer = null;
    state.nextWeekFocusGoalText = "";
    state.nextWeekHowGoalText = "";
    state.selectedDay = "all";
    state.activeStep = 0;
    state.timeWasters = data.weekReflection?.time_wasters
      ? { ...data.weekReflection.time_wasters }
      : emptyWasters(data.timeWasterItems);

    if (data.weekReflection) {
      applyReflectionToState(data.weekReflection);
      return;
    }

    if (data.openGoals?.length) {
      state.nextWeekGoalId = data.openGoals[0].entryId;
      state.nextWeekGoalText = data.openGoals[0].openGoalLabel;
      state.nextWeekFocusGoalText = data.openGoals[0].openGoalLabel;
    } else {
      state.nextWeekGoalId = "__new__";
      state.nextWeekGoalText = "Ich starte nächste Woche mit einem neuen Ziel.";
    }
  }

  async function loadWeek(weekStart, slideDir = null) {
    state.weekStart = weekStart;
    state.slideDir = slideDir;
    state.loading = true;
    if (!state.data) render();

    try {
      const res = await fetch(`/api/student/log/week?weekStart=${encodeURIComponent(weekStart)}`);
      const data = await res.json();
      state.data = data;
      resetFormState(data);
      state.loading = false;
      state.errorMsg = "";
      render();
    } catch (err) {
      console.error(err);
      state.loading = false;
      state.data = null;
      render();
    }
  }

  function navigateWeek(delta) {
    if (state.loading) return;
    if (state.activeStep >= 1) return;
    const next = addWeeks(state.weekStart || mondayOfWeek(todayIso()), delta);
    const dir = delta > 0 ? "from-right" : "from-left";
    loadWeek(next, dir);
  }

  function init() {
    const q = new URLSearchParams(location.search);
    const weekStart = q.get("weekStart") || mondayOfWeek(state.weekStart || todayIso());
    state.data = null;
    loadWeek(weekStart);
  }

  window.LogbuchWeek = { init };
})();
