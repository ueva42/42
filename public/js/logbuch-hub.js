/**
 * Schüler-Hub – Startseite als Menürad.
 *
 * LISTE DER KUGELN (zum späteren Ergänzen):
 *   Die Kugeln stehen weiter unten in diesem File in der Liste HUB_SPHERES.
 *   Eine neue Kugel: dort einen Eintrag mit section, title, text und iconKey ergänzen.
 *   section muss zu StudentRouter passen (z. B. "today", "week").
 *   iconKey muss in LINE_ICONS stehen. Mehr als 12 Kugeln: lieber eine Kugel „Mehr“.
 */
(function () {
  const UI = () => window.LogbuchUI;

  const LINE_ICONS = {
    "mein-tag": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    ueben: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    lernstand: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/>',
    zielsetzung: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    hausaufgaben: '<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>',
    "meine-checks": '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    materialschrank: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
    gruppenarbeit: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    "meine-woche": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
    "taktik-deck": '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
  };

  function lineIcon(key) {
    const body = LINE_ICONS[key] || LINE_ICONS["mein-tag"];
    return `<svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  /**
   * Kugeln im Menürad – gleiche Ziele wie die bisherigen Foto-Kacheln.
   * Reihenfolge: Mein Tag oben, dann im Uhrzeigersinn.
   */
  const HUB_SPHERES = [
    {
      section: "today",
      title: "Mein Tag",
      text: "Deine heutigen Aufgaben auf einen Blick.",
      iconKey: "mein-tag"
    },
    {
      section: "ueben",
      title: "Üben zu Hause",
      text: "Fach selbst wählen – Übungsziel setzen und abschließen.",
      iconKey: "ueben"
    },
    {
      section: "levelplan",
      title: "Lernstand",
      text: "Sieh deine Entwicklung und was du schon sicher kannst.",
      iconKey: "lernstand"
    },
    {
      section: "zielsetzung",
      title: "Ziele",
      text: "Setze Ziele und verfolge deinen Fortschritt.",
      iconKey: "zielsetzung"
    },
    {
      section: "hausaufgaben",
      title: "Hausaufgaben",
      text: "Was heute fällig ist – und was du für morgen mitnimmst.",
      iconKey: "hausaufgaben"
    },
    {
      section: "checkpoint-plan",
      title: "Meine Checks",
      text: "Tests, Klassenarbeiten und wichtige Termine im Blick.",
      iconKey: "meine-checks"
    },
    {
      section: "materialschrank",
      title: "Materialschrank",
      text: "Links zu Übungen, Tools und Arbeitsblättern.",
      iconKey: "materialschrank"
    },
    {
      section: "gruppenmodus",
      title: "Gruppenarbeit",
      text: "Laborarbeit mit eurer Gruppe an einem iPad.",
      iconKey: "gruppenarbeit"
    },
    {
      section: "week",
      title: "Meine Woche",
      text: "Dein Lernplan für diese Woche.",
      iconKey: "meine-woche"
    },
    {
      section: "taktik-deck",
      title: "Taktik-Deck",
      text: "Deine Strategien für jede Lernherausforderung.",
      iconKey: "taktik-deck"
    }
  ];

  /** Preset-Farben für Crew-Naming (gleich wie Cockpit-Fallback). */
  const CREW_COLOR_SWATCHES = [
    "#f2c400",
    "#f472b6",
    "#f2c400",
    "#fbbf24",
    "#34d399",
    "#fb923c",
    "#ffffff"
  ];

  const state = {
    todayDate: null,
    weekdayLabel: "",
    dateLabel: "",
    className: "",
    blocks: [],
    homeworkOpen: 0,
    nextStep: null,
    nextStepsBySubject: {},
    hasGoalsBySubject: {},
    feedback: [],
    feedbackLabels: {},
    classGame: null,
    crew: null,
    previewSection: "today",
    previewArmed: false,
    orbitOpened: false
  };

  function todayIso() {
    return window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function visibleBlocks(blocks) {
    return (blocks || []).filter(
      (b) => b?.slot?.subject && b.slot.subject !== "Frei" && !b.isFree
    );
  }

  function recFor(subject) {
    return window.LogbuchRecommend?.recForSubject(state.nextStepsBySubject, subject) || null;
  }

  function subjectHasGoals(subject) {
    return window.LogbuchRecommend
      ? window.LogbuchRecommend.hasGoals(state.hasGoalsBySubject, subject)
      : state.hasGoalsBySubject?.[subject] !== false;
  }

  function primaryLearning() {
    return (
      window.LogbuchRecommend?.primaryRec(state.nextStepsBySubject, state.hasGoalsBySubject) || null
    );
  }

  function openDayGoal(blocks) {
    for (const block of visibleBlocks(blocks)) {
      const entry = block.entry;
      const subject = entry?.subject || block.slot?.subject;
      if (!entry || entry.hasReflection) continue;
      if (!subjectHasGoals(subject)) continue;
      return { block, entry, subject };
    }
    return null;
  }

  function slotForSubject(blocks, subject) {
    return (
      visibleBlocks(blocks).find(
        (block) => String(block.entry?.subject || block.slot?.subject || "") === String(subject)
      ) || null
    );
  }

  function computeNextStep(blocks, date) {
    const visible = visibleBlocks(blocks);
    const rec = primaryLearning();
    const recText = window.LogbuchRecommend?.recLabel(rec) || "";
    const recSubject = rec?.subject || "";
    const openGoal = openDayGoal(blocks);

    if (visible.length === 0 && !recText) {
      return {
        label: "Heute starten",
        hint: "Schau, was heute ansteht.",
        section: "today",
        query: null
      };
    }

    if (recText && recSubject) {
      const slotBlock = slotForSubject(blocks, recSubject);
      const params = new URLSearchParams({ date: date || todayIso() });
      params.set("subject", recSubject);
      let section = "plan";
      if (slotBlock && !slotBlock.entry) {
        if (slotBlock.slot?.timeslot) params.set("timeslot", slotBlock.slot.timeslot);
      } else if (slotBlock?.entry && !slotBlock.entry.hasReflection) {
        section = "today";
      } else {
        params.set("practice", "1");
      }
      let hint = rec?.reason
        ? `${recSubject} – ${rec.reason}`
        : `${recSubject} – übe als Nächstes ${recText}.`;
      if (openGoal && openGoal.subject !== recSubject) {
        hint += ` Das offene Tagesziel in ${openGoal.subject} kannst du noch abschließen.`;
      } else if (openGoal && openGoal.subject === recSubject) {
        hint = `${recSubject} – Tagesziel ist gesetzt. Übe weiter: ${recText}.`;
      }
      return {
        label: recText,
        hint,
        section,
        query: section === "plan" ? params : null,
        subject: recSubject
      };
    }

    if (openGoal) {
      return {
        label: "Offenes Tagesziel abschließen",
        hint: `${openGoal.subject} – das gesetzte Tagesziel ist noch offen.`,
        section: "today",
        query: null,
        subject: openGoal.subject
      };
    }

    if (visible.length === 0) {
      return {
        label: "Heute starten",
        hint: "Schau, was heute ansteht.",
        section: "today",
        query: null
      };
    }

    return {
      label: "Mein Tag ansehen",
      hint: "Alle Schritte für heute erledigt. Stark!",
      section: "today",
      query: null
    };
  }

  function todayStats(blocks) {
    const visible = visibleBlocks(blocks);
    const withEntry = visible.filter((b) => b.entry);
    return {
      total: visible.length,
      done: withEntry.filter((b) => b.entry?.hasReflection).length,
      planned: withEntry.length
    };
  }

  function remainingTodaySteps(blocks) {
    let n = 0;
    for (const block of visibleBlocks(blocks)) {
      const entry = block.entry;
      const subject = entry?.subject || block.slot?.subject;
      if (!entry) {
        if (!subjectHasGoals(subject)) continue;
        n += 1;
        continue;
      }
      const needsMidCheck =
        (typeof block.needsMidCheck === "boolean" ? block.needsMidCheck : null) ??
        (typeof entry.needsMidCheck === "boolean" ? entry.needsMidCheck : false);
      if (needsMidCheck && !entry.hasCheck) n += 1;
      if (!entry.hasReflection) n += 1;
    }
    return n;
  }

  function firstNameFromProfile(p) {
    return (p?.name || "").split(/\s+/)[0] || "du";
  }

  function regelregalFromProfile() {
    const p = window.__studentProfile || {};
    const url = String(p.regelregalUrl || "").trim();
    if (!url) return null;
    const label = String(p.regelregalLabel || "").trim() || "Regelregal";
    return { url, label };
  }

  function renderRegelregalBtn(ui) {
    const link = regelregalFromProfile();
    if (!link) return "";
    return `<a class="hub-hero-btn hub-hero-btn--shelf hub-wheel-btn hub-wheel-btn--ghost" id="hubRegelregalBtn" href="${ui.escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" title="Material und Regeln – öffnet in einem neuen Fenster">${ui.escapeHtml(link.label)}</a>`;
  }

  function navigate(section, query) {
    if (query) {
      window.StudentRouter?.navigateToSection(section, { query });
    } else {
      window.StudentRouter?.navigateToSection(section);
    }
  }

  function visibleSpheres() {
    return HUB_SPHERES.filter((t) => window.StudentFeatureModules?.isSectionEnabled?.(t.section) !== false);
  }

  function needsTapPreview() {
    const noHover = window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches;
    const narrow = window.matchMedia?.("(max-width: 900px)")?.matches;
    return !!(noHover || narrow);
  }

  function sphereOverviewText(sphere) {
    if (!sphere) return "";
    if (sphere.section === "today") {
      const step = state.nextStep || computeNextStep(state.blocks, state.todayDate);
      return nextStepTitle(step);
    }
    if (sphere.section === "hausaufgaben") {
      if (state.homeworkOpen > 0) {
        return state.homeworkOpen === 1 ? "1 Hausaufgabe offen." : `${state.homeworkOpen} Hausaufgaben offen.`;
      }
      return "Keine offenen Hausaufgaben.";
    }
    if (sphere.section === "gruppenmodus") {
      const team = state.classGame?.myTeam;
      if (team?.name) {
        return team.subject ? `Eure Gruppe: ${team.name} (${team.subject}).` : `Eure Gruppe: ${team.name}.`;
      }
    }
    return sphere.text;
  }

  function sphereBySection(section) {
    return visibleSpheres().find((s) => s.section === section) || visibleSpheres()[0] || HUB_SPHERES[0];
  }

  function formatHeuteKicker() {
    const iso = state.todayDate || todayIso();
    const d = new Date(`${iso}T12:00:00`);
    const weekday = d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "");
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `Heute · ${weekday}, ${day}.${month}.`;
  }

  function nextStepSubject(step) {
    if (step?.subject) return step.subject;
    const hint = String(step?.hint || "");
    const cut = hint.split(" – ")[0];
    if (cut && cut !== hint) return cut;
    return "";
  }

  function nextStepTitle(step) {
    const subject = nextStepSubject(step);
    if (subject && step?.label) return `${subject}: ${step.label}`;
    return step?.label || "Heute starten";
  }

  function nextStepProgress(stats, step) {
    if (!step || step.label === "Mein Tag ansehen" || (stats.total > 0 && stats.done >= stats.total)) {
      const total = Math.max(1, stats.total || 1);
      return {
        done: stats.total ? stats.done : 1,
        total,
        pct: 100,
        meta: stats.total ? `${stats.done} von ${stats.total} Schritten erledigt` : "Alles erledigt für heute"
      };
    }
    if (step.label === "Tagesziel setzen") {
      const total = Math.max(1, stats.total || 1);
      const done = stats.planned || 0;
      return {
        done,
        total,
        pct: Math.round((done / total) * 100),
        meta: `${done} von ${total} Tagesziel${total === 1 ? "" : "e"} erledigt`
      };
    }
    const total = Math.max(1, stats.total || 1);
    const done = stats.done || 0;
    return {
      done,
      total,
      pct: Math.round((done / total) * 100),
      meta: `${done} von ${total} Schritten erledigt`
    };
  }

  function heuteLead(blocks) {
    const remaining = remainingTodaySteps(blocks);
    if (visibleBlocks(blocks).length === 0) return "Schau, was heute ansteht.";
    if (remaining <= 0) return "Alles erledigt für heute.";
    if (remaining === 1) return "Ein Schritt fehlt noch für heute.";
    return `${remaining} Schritte fehlen noch für heute.`;
  }

  function classLineName() {
    const crewName = String(state.crew?.name || "").trim();
    if (crewName) return crewName;
    const className = String(state.className || "").trim();
    if (className) return className;
    return "deine Klasse";
  }

  function classLineMission() {
    const m = state.classGame?.mission;
    if (m && m.total) return `Klassen-Mission ${m.done} von ${m.total}`;
    return "Klassen-Infos";
  }

  function renderTeacherFeedback(ui) {
    const items = state.feedback || [];
    if (!items.length) return "";
    const labels = state.feedbackLabels || {};
    return `
      <section class="hub-feedback-panel" style="margin:14px 0 4px">
        <p class="hub-block-label">Rückmeldungen von Lehrkräften</p>
        <div class="hub-feedback-list" style="display:grid;gap:8px">
          ${items
            .slice(0, 5)
            .map((f) => {
              const chips = (f.chips || [])
                .map((id) => labels[id] || id)
                .filter(Boolean)
                .join(" · ");
              return `<article class="dashboard-feature-card" style="padding:12px 14px">
                <p class="hub-status-card__title" style="margin:0 0 4px">${ui.escapeHtml(
                  String(f.date || "").slice(0, 10)
                )}${f.teacherName ? ` · ${ui.escapeHtml(f.teacherName)}` : ""}</p>
                ${chips ? `<p class="hub-status-card__meta" style="margin:0 0 4px">${ui.escapeHtml(chips)}</p>` : ""}
                ${f.note ? `<p style="margin:0;color:#cbd5e1">${ui.escapeHtml(f.note)}</p>` : ""}
              </article>`;
            })
            .join("")}
        </div>
      </section>`;
  }

  /** Eine Karte im Klassen-Spiel (eigene Klasse – nicht dashboard-feature-card, sonst liegt Text unter dem Dark-Overlay). */
  function classGameCard(label, title, meta, opts = {}) {
    const empty = opts.empty ? " hub-class-game-card--empty" : "";
    const metaHtml = meta
      ? `<p class="hub-class-game-card__meta">${meta}</p>`
      : "";
    const bar = opts.pct != null
      ? `<div class="hub-progress-track" aria-hidden="true"><div class="hub-progress-fill ${opts.fillClass || ""}" style="width:${Math.max(0, Math.min(100, opts.pct))}%"></div></div>`
      : "";
    return `<article class="hub-class-game-card${empty}">
      <p class="hub-class-game-card__label">${label}</p>
      <p class="hub-class-game-card__title">${title}</p>
      ${bar}
      ${metaHtml}
    </article>`;
  }

  /** Klassen-Spiel: gemeinsame Ziele der Klasse. Nur Zahlen, keine Namen außer Gewinn und Team. */
  function renderClassGame(ui) {
    const g = state.classGame;
    if (!g) return "";
    const k = g.klassenziel || {};
    const cards = [];

    if (k.target) {
      const pct = Math.max(0, Math.min(100, Math.round((k.total / k.target) * 100)));
      cards.push(classGameCard(
        "Klassenziel",
        ui.escapeHtml(k.title || "Klassenziel"),
        `${k.total} von ${k.target} XP gemeinsam${k.xpToday ? ` · heute +${k.xpToday}` : ""}`,
        { pct, fillClass: "hub-progress-fill-xp" }
      ));
    } else {
      cards.push(classGameCard(
        "Klassenziel",
        "Noch kein Klassenziel",
        "Deine Lehrkraft legt das gemeinsame XP-Ziel in der Verwaltung an.",
        { empty: true }
      ));
    }

    if (g.mission) {
      const m = g.mission;
      const pct = m.total ? Math.round((m.done / m.total) * 100) : 0;
      cards.push(classGameCard(
        "Klassen-Mission",
        ui.escapeHtml(m.title),
        `${m.done} von ${m.total} geschafft · ${m.mine ? "du hast es schon ✔" : "du fehlst noch, du schaffst das"}`,
        { pct }
      ));
    } else {
      cards.push(classGameCard(
        "Klassen-Mission",
        "Noch keine Klassen-Mission",
        "Im Lehrer-Cockpit startet die Lehrkraft eine gemeinsame Mission.",
        { empty: true }
      ));
    }

    const r = g.raffle || {};
    const myTickets = Number(r.myTickets) || 0;
    const raffleTitle = r.drawn
      ? r.drawn.youWon
        ? `Du hast heute gewonnen: +${r.drawn.xp} XP!`
        : `Heute gewonnen: ${ui.escapeHtml(r.drawn.winnerShort)} (+${r.drawn.xp} XP).`
      : r.inPot
        ? `Du bist im Lostopf${myTickets ? ` · ${myTickets} Los${myTickets === 1 ? "" : "e"}` : ""} (${r.eligibleCount} dabei).`
        : "Noch nicht im Lostopf";
    const raffleMeta = r.drawn
      ? "Glückwunsch an die Gewinner:in – morgen geht’s weiter."
      : r.inPot
        ? "Deine Lehrkraft zieht im Cockpit."
        : "Plane, reflektiere, schätze gut ein oder hilf mit – dann gibt’s Lose.";
    cards.push(classGameCard("Glücks-Ziehung", raffleTitle, raffleMeta, { empty: !r.drawn && !r.inPot }));

    if (g.team) {
      const awardMembers = Array.isArray(g.team.members) ? g.team.members.filter(Boolean) : [];
      cards.push(classGameCard(
        "Team des Tages",
        ui.escapeHtml(g.team.name) + (g.team.yours ? ` · dein Team! +${g.team.xpEach} XP` : ""),
        awardMembers.length
          ? `Heute ausgezeichnet: ${awardMembers.map((n) => ui.escapeHtml(n)).join(" · ")}`
          : "Heute ausgezeichnet."
      ));
    } else if (g.myTeam) {
      const mt = g.myTeam;
      const names = Array.isArray(mt.members) ? mt.members.filter(Boolean) : [];
      const topic = mt.sessionTitle ? ` · ${ui.escapeHtml(mt.sessionTitle)}` : "";
      cards.push(classGameCard(
        "Dein Team",
        ui.escapeHtml(mt.name || "Eure Gruppe") + (mt.subject ? ` (${ui.escapeHtml(mt.subject)})` : ""),
        names.length
          ? `Ihr seid zusammen: ${names.map((n) => ui.escapeHtml(n)).join(" · ")}${topic}. Schließt alle den Tag ab – dann kann eure Lehrkraft euch auszeichnen.`
          : `Eure Gruppenarbeit läuft${topic}. Schließt alle den Tag ab – dann kann eure Lehrkraft euch auszeichnen.`
      ));
    } else {
      cards.push(classGameCard(
        "Team des Tages",
        "Noch kein Team ausgezeichnet",
        "Bei aktiver Gruppenarbeit wählt die Lehrkraft im Cockpit ein Team des Tages.",
        { empty: true }
      ));
    }

    return `<div class="hub-class-game-stack">${cards.join("")}</div>`;
  }

  /** Crew-Naming: nur wenn API eine Crew liefert. Bearbeiten nur bei canEdit. */
  function renderCrewPanel(ui) {
    const crew = state.crew;
    if (!crew || !crew.id) return "";
    const memberCount = Array.isArray(crew.members) ? crew.members.length : 0;
    const canEdit = crew.canEdit === true;
    const name = crew.name || "";
    const tagText = crew.tagText || "";
    const color = crew.color || CREW_COLOR_SWATCHES[0];
    const swatches = CREW_COLOR_SWATCHES.includes(color)
      ? CREW_COLOR_SWATCHES
      : [color, ...CREW_COLOR_SWATCHES];

    const statusLine = canEdit
      ? "Noch nicht freigegeben – Name, Farbe und Tag festlegen."
      : "Freigegeben – nur lesen.";

    const formHtml = canEdit
      ? `
        <div class="hub-crew-form">
          <label class="hub-crew-label" for="hubCrewName">Crew-Name</label>
          <input class="logbuch-input hub-crew-input" id="hubCrewName" type="text" maxlength="40" value="${ui.escapeHtml(name)}" placeholder="z. B. Neon Riders" autocomplete="off">
          <label class="hub-crew-label" for="hubCrewTag">Tag / Motto</label>
          <input class="logbuch-input hub-crew-input" id="hubCrewTag" type="text" maxlength="40" value="${ui.escapeHtml(tagText)}" placeholder="kurzer Tag" autocomplete="off">
          <p class="hub-crew-label">Farbe</p>
          <div class="hub-crew-swatches" role="group" aria-label="Crew-Farbe">
            ${swatches
              .map(
                (c) => `
              <button type="button" class="hub-crew-swatch${c === color ? " is-active" : ""}" data-crew-color="${ui.escapeHtml(c)}" style="--swatch:${ui.escapeHtml(c)}" aria-label="Farbe ${ui.escapeHtml(c)}" aria-pressed="${c === color ? "true" : "false"}"></button>`
              )
              .join("")}
          </div>
          <input type="hidden" id="hubCrewColor" value="${ui.escapeHtml(color)}">
          <div class="hub-crew-actions">
            <button type="button" class="hub-btn-ghost hub-btn-compact" id="hubCrewSave">Speichern</button>
            <span class="hub-crew-msg" id="hubCrewMsg" hidden></span>
          </div>
        </div>`
      : `
        <div class="hub-crew-readonly">
          <p class="hub-class-game-card__title">${ui.escapeHtml(name || "Ohne Namen")}</p>
          ${tagText ? `<p class="hub-class-game-card__meta">${ui.escapeHtml(tagText)}</p>` : ""}
          <span class="hub-crew-color-dot" style="--swatch:${ui.escapeHtml(color)}" aria-hidden="true"></span>
        </div>`;

    return `
      <article class="hub-class-game-card hub-crew-card" id="hubCrewPanel">
        <p class="hub-class-game-card__label">Crew</p>
        <p class="hub-class-game-card__title">${ui.escapeHtml(name || "Eure Crew")}</p>
        <p class="hub-class-game-card__meta">${memberCount} Mitglied${memberCount === 1 ? "" : "er"} · ${ui.escapeHtml(statusLine)}</p>
        ${formHtml}
      </article>`;
  }

  function renderClassDashboard(ui) {
    const crewHtml = renderCrewPanel(ui);
    const gameEnabled = window.StudentFeatureModules?.isModuleEnabled?.("missionen") !== false;
    const gameHtml = gameEnabled ? renderClassGame(ui) : "";
    if (!crewHtml && !gameHtml) {
      return `<p class="hub-klasse-empty">Noch keine Klassen-Infos.</p>`;
    }
    return `
      <div class="hub-class-dash__stack">
        ${crewHtml}
        ${gameHtml}
      </div>`;
  }

  function bindCrewPanel(root) {
    const panel = root.querySelector("#hubCrewPanel");
    if (!panel || !state.crew?.canEdit) return;

    panel.querySelectorAll("[data-crew-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const value = btn.getAttribute("data-crew-color") || "";
        const hidden = panel.querySelector("#hubCrewColor");
        if (hidden) hidden.value = value;
        panel.querySelectorAll("[data-crew-color]").forEach((el) => {
          const on = el === btn;
          el.classList.toggle("is-active", on);
          el.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
    });

    panel.querySelector("#hubCrewSave")?.addEventListener("click", async () => {
      const msg = panel.querySelector("#hubCrewMsg");
      const name = panel.querySelector("#hubCrewName")?.value?.trim() || "";
      const tagText = panel.querySelector("#hubCrewTag")?.value?.trim() || "";
      const color = panel.querySelector("#hubCrewColor")?.value || "";
      const setMsg = (text, ok) => {
        if (!msg) return;
        msg.hidden = !text;
        msg.textContent = text || "";
        msg.classList.toggle("is-ok", !!ok);
        msg.classList.toggle("is-err", !!text && !ok);
      };
      setMsg("Speichern…", true);
      try {
        const res = await fetch("/api/student/cockpit/crew", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            crewId: state.crew.id,
            name: name || null,
            color: color || null,
            tagText: tagText || null
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          setMsg(data.message || "Speichern fehlgeschlagen.", false);
          return;
        }
        state.crew = {
          ...state.crew,
          name: name || state.crew.name,
          color: color || state.crew.color,
          tagText: tagText || state.crew.tagText
        };
        setMsg(data.message || "Gespeichert.", true);
      } catch (err) {
        console.error(err);
        setMsg("Netzwerkfehler.", false);
      }
    });
  }

  /** Eigene Einstieg-XP + Klassenlevel (ohne Rangliste / ohne Namen anderer). */
  function renderEinstiegXp(ui, p) {
    const ich = p.einstiegIch;
    const klasse = p.einstiegKlasse;
    if (!ich && !klasse) return "";
    const ichPct = Math.max(0, Math.min(100, Number(ich?.pct) || 0));
    const kPct = Math.max(0, Math.min(100, Number(klasse?.pct) || 0));
    return `
      <section class="hub-block" aria-label="Trainings-XP">
        <h2 class="hub-block-label">Gemeinsamer Einstieg</h2>
        <div class="hub-einstieg-xp">
          ${
            ich
              ? `<div class="hub-einstieg-xp__card">
                  <p class="hub-block-label">Deine XP</p>
                  <p class="hub-einstieg-xp__value">${ui.escapeHtml(ich.label)}</p>
                  <div class="hub-progress-track" aria-hidden="true"><div class="hub-progress-fill hub-progress-fill-xp" style="width:${ichPct}%"></div></div>
                  <p class="hub-xp-next">${ui.escapeHtml(ich.nextLabel)}</p>
                </div>`
              : ""
          }
          ${
            klasse
              ? `<div class="hub-einstieg-xp__card">
                  <p class="hub-block-label">Klassenlevel</p>
                  <p class="hub-einstieg-xp__value">${ui.escapeHtml(klasse.label)}</p>
                  <div class="hub-progress-track" aria-hidden="true"><div class="hub-progress-fill hub-progress-fill-xp" style="width:${kPct}%"></div></div>
                </div>`
              : ""
          }
        </div>
      </section>`;
  }

  function renderSphere(ui, sphere, index, total) {
    const angle = total ? (360 / total) * index : 0;
    const delay = `${(index * 0.04).toFixed(2)}s`;
    const badge =
      sphere.section === "hausaufgaben" && state.homeworkOpen > 0
        ? `<i class="hub-bub-dot">${state.homeworkOpen > 9 ? "9+" : state.homeworkOpen}</i>`
        : "";
    return `
      <button type="button" class="hub-bub" style="--a:${angle}deg;--d:${delay}"
        data-hub-section="${ui.escapeHtml(sphere.section)}"
        data-hub-preview="${ui.escapeHtml(sphere.section)}"
        aria-label="${ui.escapeHtml(sphere.title)}">
        ${lineIcon(sphere.iconKey)}
        <span>${ui.escapeHtml(sphere.title)}</span>
        ${badge}
      </button>`;
  }

  function renderCenterOrb(ui, p) {
    if (window.StudentFeatureModules?.isSectionEnabled?.("charakter") === false) return "";
    const xpPct = Math.max(0, Math.min(100, Number(p.xpPct) || 0));
    const levelName = p.freedomRankLabel || p.levelName || "Starter";
    const charName = p.characterName || "Dein Charakter";
    const initial = (charName || p.name || "?").charAt(0).toUpperCase();
    const portrait = p.characterImage
      ? `<img src="${ui.escapeHtml(p.characterImage)}" alt="" id="hubIdentityImg">`
      : `<span class="hub-orb-initial" id="hubIdentityInitial">${ui.escapeHtml(initial)}</span>`;
    return `
      <button type="button" class="hub-orb" id="hubIdentityCard" data-hub-identity="charakter"
        style="--xp:${xpPct}%" aria-label="Charakter ansehen">
        <span class="hub-orb-in">
          <span class="hub-orb-ava" aria-hidden="true">${portrait}</span>
          <b id="hubIdentityName">${ui.escapeHtml(charName)}</b>
          <small id="hubOrbXp">${ui.escapeHtml(String(p.xp ?? "–"))} XP · ${ui.escapeHtml(levelName)}</small>
        </span>
      </button>`;
  }

  function renderPreview(ui, sphere) {
    const s = sphere || sphereBySection(state.previewSection);
    return `
      <div class="hub-wheel-panel hub-wheel-preview" id="hubPreviewCard">
        <span class="hub-wheel-kicker">Vorschau</span>
        <h2 id="hubPreviewTitle">${ui.escapeHtml(s.title)}</h2>
        <p id="hubPreviewText">${ui.escapeHtml(sphereOverviewText(s))}</p>
        <button type="button" class="hub-wheel-btn hub-wheel-btn--ghost" id="hubPreviewOpen"
          data-hub-section="${ui.escapeHtml(s.section)}">Öffnen →</button>
      </div>`;
  }

  function setPreview(section) {
    const sphere = sphereBySection(section);
    if (!sphere) return;
    state.previewSection = sphere.section;
    const title = document.getElementById("hubPreviewTitle");
    const text = document.getElementById("hubPreviewText");
    const openBtn = document.getElementById("hubPreviewOpen");
    if (title) title.textContent = sphere.title;
    if (text) text.textContent = sphereOverviewText(sphere);
    if (openBtn) {
      openBtn.setAttribute("data-hub-section", sphere.section);
    }
    document.querySelectorAll(".hub-bub").forEach((el) => {
      const selected = el.getAttribute("data-hub-preview") === sphere.section;
      const on = selected && (el.matches(":hover") || el === document.activeElement || state.previewArmed);
      el.classList.toggle("is-sel", on);
    });
  }

  function handleSphereActivate(btn) {
    if (!btn) return;
    const section = btn.getAttribute("data-hub-preview") || btn.dataset.hubSection;
    if (needsTapPreview()) {
      if (!(state.previewArmed && state.previewSection === section)) {
        state.previewArmed = true;
        setPreview(section);
        document.getElementById("hubPreviewCard")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }
    }
    openSphere(btn);
  }

  function openSphere(btn) {
    if (!btn) return;
    const section = btn.dataset.hubSection;
    if (section) navigate(section);
  }

  function bindOrbitKeys(root) {
    const orbit = root.querySelector(".hub-orbit");
    if (!orbit) return;
    orbit.addEventListener("keydown", (ev) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      if (!keys.includes(ev.key) && ev.key !== "Enter") return;
      const bubs = Array.from(orbit.querySelectorAll(".hub-bub"));
      if (!bubs.length) return;
      const current = document.activeElement?.closest?.(".hub-bub");
      let idx = bubs.indexOf(current);
      if (ev.key === "Enter") {
        if (current) {
          ev.preventDefault();
          openSphere(current);
        }
        return;
      }
      ev.preventDefault();
      if (idx < 0) idx = 0;
      else if (ev.key === "ArrowRight" || ev.key === "ArrowDown") idx = (idx + 1) % bubs.length;
      else idx = (idx - 1 + bubs.length) % bubs.length;
      bubs[idx].focus();
      setPreview(bubs[idx].getAttribute("data-hub-preview"));
    });
  }

  function openClassDrawer() {
    const drawer = document.getElementById("hubKlasseDrawer");
    if (!drawer) return;
    drawer.hidden = false;
    document.body.classList.add("hub-klasse-open");
    drawer.querySelector(".hub-klasse-drawer__close")?.focus();
  }

  function closeClassDrawer() {
    const drawer = document.getElementById("hubKlasseDrawer");
    if (!drawer) return;
    drawer.hidden = true;
    document.body.classList.remove("hub-klasse-open");
  }

  function openCharacter() {
    if (window.StudentFeatureModules?.isSectionEnabled?.("charakter") === false) return;
    const p = window.__studentProfile || {};
    if (!p.characterImage && !p.characterName && typeof window.openCharacterOverlay === "function") {
      window.openCharacterOverlay();
      return;
    }
    navigate("charakter");
  }

  function render() {
    const root = document.getElementById("hub-screen-root");
    if (!root) return;
    const ui = UI();
    const p = window.__studentProfile || {};
    const stats = todayStats(state.blocks);
    const step = state.nextStep || computeNextStep(state.blocks, state.todayDate);
    const progress = nextStepProgress(stats, step);
    const firstName = firstNameFromProfile(p);
    const spheres = visibleSpheres();
    const preview = sphereBySection(state.previewSection);
    const btnLabel =
      step.label === "Heute starten" || step.label === "Mein Tag ansehen" ? step.label : step.label;

    root.innerHTML = `
      <div class="hub-page hub-wheel-page">
        <div class="hub-wheel-layout">
          <section class="hub-wheel-left">
            <div class="hub-wheel-panel hub-wheel-heute">
              <span class="hub-wheel-kicker" id="hubHeuteKicker">${ui.escapeHtml(formatHeuteKicker())}</span>
              <h1 class="hub-wheel-hello" id="hubGreetingTitle">Hey ${ui.escapeHtml(firstName)}!</h1>
              <p class="hub-wheel-lead" id="hubHeuteLead">${ui.escapeHtml(heuteLead(state.blocks))}</p>
              <div class="hub-wheel-next">
                <small>Dein nächster Schritt</small>
                <b id="hubNextTitle">${ui.escapeHtml(nextStepTitle(step))}</b>
                <div class="hub-wheel-bar" aria-hidden="true"><i id="hubNextBar" style="width:${progress.pct}%"></i></div>
                <small id="hubNextMeta">${ui.escapeHtml(progress.meta)}</small>
              </div>
              <div class="hub-wheel-btns">
                <button type="button" class="hub-hero-btn hub-hero-btn--primary hub-wheel-btn hub-wheel-btn--go" id="hubNextBtn" data-hub-action="next">
                  ${ui.escapeHtml(btnLabel)} →
                </button>
                <button type="button" class="hub-hero-btn hub-hero-btn--secondary hub-wheel-btn hub-wheel-btn--ghost" id="hubBriefingBtn">
                  Start-Briefing
                </button>
                ${renderRegelregalBtn(ui)}
              </div>
            </div>

            <button type="button" class="hub-wheel-panel hub-wheel-klasse" id="hubKlasseBtn">
              <span>Klasse <b id="hubKlasseName">${ui.escapeHtml(classLineName())}</b> · <span id="hubKlasseMission">${ui.escapeHtml(classLineMission())}</span></span>
              <span class="hub-wheel-klasse__go">Klasse</span>
            </button>

            ${renderPreview(ui, preview)}
          </section>

          <div class="hub-orbit-wrap">
            <div class="hub-orbit${state.orbitOpened ? " is-open" : ""}" id="hubOrbit">
              <div class="hub-orbit-ring" aria-hidden="true"></div>
              ${spheres.map((s, i) => renderSphere(ui, s, i, spheres.length)).join("")}
              ${renderCenterOrb(ui, p)}
            </div>
          </div>
        </div>

        ${renderTeacherFeedback(ui)}
        ${renderEinstiegXp(ui, p)}

        <div class="hub-klasse-drawer" id="hubKlasseDrawer" hidden>
          <button type="button" class="hub-klasse-drawer__backdrop" id="hubKlasseBackdrop" aria-label="Klassen-Infos schließen"></button>
          <div class="hub-klasse-drawer__panel" role="dialog" aria-modal="true" aria-labelledby="hubKlasseDrawerTitle">
            <div class="hub-klasse-drawer__head">
              <h2 id="hubKlasseDrawerTitle">Klasse</h2>
              <button type="button" class="hub-klasse-drawer__close" id="hubKlasseClose" aria-label="Schließen">✕</button>
            </div>
            ${renderClassDashboard(ui)}
          </div>
        </div>
      </div>`;

    root.querySelectorAll("[data-hub-section]").forEach((btn) => {
      if (btn.classList.contains("hub-bub")) return;
      btn.addEventListener("click", () => openSphere(btn));
    });

    root.querySelectorAll(".hub-bub").forEach((btn) => {
      btn.addEventListener("click", () => handleSphereActivate(btn));
      btn.addEventListener("mouseenter", () => {
        if (!needsTapPreview()) setPreview(btn.getAttribute("data-hub-preview"));
      });
      btn.addEventListener("focus", () => setPreview(btn.getAttribute("data-hub-preview")));
      btn.addEventListener("mouseleave", () => {
        if (btn !== document.activeElement && !state.previewArmed) btn.classList.remove("is-sel");
      });
      btn.addEventListener("blur", () => {
        if (!state.previewArmed) btn.classList.remove("is-sel");
      });
    });

    root.querySelector("[data-hub-identity]")?.addEventListener("click", openCharacter);

    root.querySelector("#hubBriefingBtn")?.addEventListener("click", () => {
      window.LogbuchStartBriefing?.openReview();
    });

    root.querySelector("#hubNextBtn")?.addEventListener("click", () => {
      const s = state.nextStep || step;
      const target =
        window.StudentFeatureModules?.isSectionEnabled?.(s.section) === false
          ? { section: "today", query: null }
          : s;
      navigate(target.section, target.query);
    });

    root.querySelector("#hubKlasseBtn")?.addEventListener("click", openClassDrawer);
    root.querySelector("#hubKlasseClose")?.addEventListener("click", closeClassDrawer);
    root.querySelector("#hubKlasseBackdrop")?.addEventListener("click", closeClassDrawer);

    bindCrewPanel(root);
    bindOrbitKeys(root);
    setPreview(preview.section);
    if (!needsTapPreview()) state.previewArmed = false;

    const orbit = root.querySelector("#hubOrbit");
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (orbit) {
      if (reduceMotion || state.orbitOpened) {
        orbit.classList.add("is-open");
        state.orbitOpened = true;
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            orbit.classList.add("is-open");
            state.orbitOpened = true;
          });
        });
      }
    }
  }

  async function loadTodayData() {
    try {
      const res = await fetch("/api/student/log/today");
      if (!res.ok) return;
      const data = await res.json();
      state.todayDate = data.date || todayIso();
      state.weekdayLabel = data.weekdayLabel || "";
      state.dateLabel = data.dateLabel || "";
      state.className = data.className || "";
      state.blocks = data.blocks || [];
      state.nextStepsBySubject = data.nextStepsBySubject || {};
      state.hasGoalsBySubject = data.hasGoalsBySubject || {};
      const hwItems = data.homework?.items || [];
      state.homeworkOpen = hwItems.filter((h) => !h.done).length;
      state.nextStep = computeNextStep(state.blocks, state.todayDate);
    } catch (err) {
      console.error(err);
    }
  }

  async function loadTeacherFeedback() {
    try {
      const res = await fetch("/api/student/feedback", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      state.feedback = data.feedback || [];
      state.feedbackLabels = data.chipLabels || {};
    } catch (err) {
      console.error(err);
    }
  }

  function refreshStats() {
    const p = window.__studentProfile;
    if (!p) return;

    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const firstName = firstNameFromProfile(p);
    set("hubGreetingTitle", `Hey ${firstName}!`);
    set("topbarXp", String(p.xp ?? "–"));
    const topLevel = document.getElementById("topbarLevel");
    if (topLevel) {
      const icon = p.freedomRankIcon
        ? `<img src="${p.freedomRankIcon}" alt="" width="18" height="18" style="vertical-align:-3px;margin-right:4px;object-fit:contain;" aria-hidden="true">`
        : "";
      topLevel.innerHTML = `${icon}Level: ${p.freedomRankLabel || p.levelName || "–"}`;
    }

    const identityName = document.getElementById("hubIdentityName");
    if (identityName) identityName.textContent = p.characterName || "Dein Charakter";
    const orbXp = document.getElementById("hubOrbXp");
    if (orbXp) {
      orbXp.textContent = `${p.xp ?? "–"} XP · ${p.freedomRankLabel || p.levelName || "Starter"}`;
    }
    const orb = document.getElementById("hubIdentityCard");
    if (orb) {
      const xpPct = Math.max(0, Math.min(100, Number(p.xpPct) || 0));
      orb.style.setProperty("--xp", `${xpPct}%`);
    }
    const portrait = document.querySelector(".hub-orb-ava");
    if (portrait) {
      const ui = UI();
      if (p.characterImage) {
        let img = document.getElementById("hubIdentityImg");
        const src = ui.escapeHtml(p.characterImage);
        if (!img) {
          portrait.innerHTML = `<img src="${src}" alt="" id="hubIdentityImg">`;
        } else if (img.getAttribute("src") !== p.characterImage) {
          img.src = p.characterImage;
        }
      } else {
        const initial = (p.characterName || p.name || "?").charAt(0).toUpperCase();
        portrait.innerHTML = `<span class="hub-orb-initial" id="hubIdentityInitial">${ui.escapeHtml(initial)}</span>`;
      }
    }

    const stats = todayStats(state.blocks);
    const step = state.nextStep;
    if (step) {
      set("hubNextTitle", nextStepTitle(step));
      const progress = nextStepProgress(stats, step);
      set("hubNextMeta", progress.meta);
      const bar = document.getElementById("hubNextBar");
      if (bar) bar.style.width = `${progress.pct}%`;
      const btn = document.getElementById("hubNextBtn");
      if (btn) btn.textContent = `${step.label} →`;
    }
    set("hubHeuteLead", heuteLead(state.blocks));
    set("hubHeuteKicker", formatHeuteKicker());
    set("hubKlasseName", classLineName());
    set("hubKlasseMission", classLineMission());

    const nameEl = document.getElementById("topbarName");
    if (nameEl) nameEl.textContent = (p.name || "").split(/\s+/)[0] || "";
  }

  async function loadClassGame() {
    try {
      const res = await fetch("/api/student/class-game", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      state.classGame = data.game || null;
    } catch (err) {
      console.error(err);
    }
  }

  async function loadCrew() {
    try {
      const res = await fetch("/api/student/cockpit/crew", { credentials: "same-origin" });
      if (!res.ok) {
        state.crew = null;
        return;
      }
      const data = await res.json();
      state.crew = data.crew || null;
    } catch (err) {
      console.error(err);
      state.crew = null;
    }
  }

  async function init() {
    await Promise.all([
      loadTodayData(),
      loadTeacherFeedback(),
      loadClassGame(),
      loadCrew()
    ]);
    render();
    refreshStats();
  }

  async function refresh() {
    await Promise.all([
      loadTodayData(),
      loadTeacherFeedback(),
      loadClassGame(),
      loadCrew()
    ]);
    render();
    refreshStats();
  }

  window.LogbuchHub = {
    init,
    refresh,
    refreshStats,
    HUB_SPHERES,
    scrollToSecondary: () => {
      document.querySelector(".hub-orb")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeClassDrawer();
  });
})();
