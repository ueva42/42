/**
 * SRL-Logbuch – PLANEN-Screen (Tagesziel aus Levelplan + Nachweis).
 */
(function () {
  const C = () => window.LOGBUCH;
  const UI = () => window.LogbuchUI;
  const PLAN_B = (subject) =>
    window.LogbuchStrategies?.planBOptions(subject ?? state.subject) ||
    window.LOGBUCH_PLAN_B_OPTIONS ||
    [];
  const PLAN_B_ALL = () =>
    window.LogbuchStrategies?.allPlanBOptions?.() || PLAN_B(null);
  const HOW_GOAL_OPTIONS = [
    "Ich schaue mir zuerst ein Beispiel an.",
    "Ich starte mit Rookie-Aufgaben.",
    "Ich löse erst mit Hilfe und danach alleine.",
    "Ich bearbeite Operator-Aufgaben.",
    "Ich versuche eine Street-Legend-Aufgabe.",
    "Ich vergleiche meinen Lösungsweg mit der Musterlösung.",
    "Ich suche gezielt meine Fehler.",
    "Ich schreibe meinen Lösungsweg sauber auf.",
    "Ich erkläre am Ende eine Aufgabe jemandem.",
    "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.",
    "Ich wiederhole ein unsicheres Ziel."
  ];

  const HOW_GOAL_PREFERRED = {
    rookie: [
      "Ich schaue mir zuerst ein Beispiel an.",
      "Ich starte mit Rookie-Aufgaben.",
      "Ich löse erst mit Hilfe und danach alleine.",
      "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.",
      "Ich wiederhole ein unsicheres Ziel."
    ],
    operator: [
      "Ich bearbeite Operator-Aufgaben.",
      "Ich löse erst mit Hilfe und danach alleine.",
      "Ich vergleiche meinen Lösungsweg mit der Musterlösung.",
      "Ich suche gezielt meine Fehler.",
      "Ich schreibe meinen Lösungsweg sauber auf."
    ],
    street_legend: [
      "Ich versuche eine Street-Legend-Aufgabe.",
      "Ich erkläre am Ende eine Aufgabe jemandem.",
      "Ich suche gezielt meine Fehler.",
      "Ich vergleiche meinen Lösungsweg mit der Musterlösung."
    ]
  };

  const LEVEL_OPTIONS = [
    { value: "rookie", label: "Rookie" },
    { value: "operator", label: "Operator" },
    { value: "street_legend", label: "Street Legend" }
  ];
  /** Ask-Wizard: kurze Einzelseiten, eine Frage pro Seite. */
  const PLAN_ASK_STEPS = 6;
  const ASK_ADVANCE_MS = 300;
  let askAdvanceTimer = null;

  const state = {
    date: null,
    timeslot: null,
    subject: null,
    whatGoalId: null,
    whatGoalText: "",
    roleGoalId: null,
    roleWasGoalOptions: [],
    selectedLevel: null,
    levelGoalText: "",
    howGoalText: null,
    startGoals: [],
    controlGoals: [],
    planBStrategies: [],
    workGoals: [],
    socialForm: null,
    confidenceBefore: null,
    detailsText: "",
    socialUnlock: { gruppe: false, frei: false },
    existingEntry: null,
    editingEntryId: null,
    whatGoalOptions: [],
    howGoals: HOW_GOAL_OPTIONS,
    howGoalsBase: HOW_GOAL_OPTIONS,
    levelOptions: LEVEL_OPTIONS,
    nextCheckpoint: null,
    checkpoints: [],
    selectedCheckpointId: null,
    goalSource: "none",
    hasClass: true,
    subjectLocked: false,
    submitting: false,
    errorMsg: "",
    activeStep: 1,
    step3Skipped: false,
    planBAcknowledged: false,
    suggestion: null,
    suggestionApplied: false,
    nextStep: null,
    nextStepsBySubject: {},
    hasGoalsBySubject: {},
    lastWorked: null,
    hasLearningGoals: true,
    pathChoice: null,
    selfSelectOpen: false,
    showAllLearn: false,
    planBOpen: false,
    xpFlash: false,
    otherChoiceHint: "",
    afterSaveOpen: false,
    justSavedGoal: false,
    savedCityMap: null,
    groupContext: null,
    handoffUserId: null,
    roleSaving: false,
    absentSaving: false,
    /** Shared-Tablet: Hinweis „Tablet an …“ nach Speichern */
    handoffNotice: null,
    /** Shared-Tablet: in dieser Sitzung gespeicherte Personen (userId) */
    quickDoneIds: [],
    pqSeenSection: null,
    /** Üben zu Hause: freie Fachwahl, kein Stundenplan */
    practice: false
  };

  const ARBEIT_TILE_META = {
    "Konzentriert arbeiten": {
      title: "Konzentriert arbeiten",
      desc: "Ich arbeite fokussiert an meiner Aufgabe.",
      icon: "◎",
      accent: "#f2c400"
    },
    "Kein Handy": {
      title: "Kein Handy",
      desc: "Ich lege mein Handy weg.",
      icon: "▣",
      accent: "#f2c400"
    },
    "Tablet nur für Aufgaben": {
      title: "Tablet nur für Aufgaben",
      desc: "Ich nutze das Tablet nur fürs Lernen.",
      icon: "▤",
      accent: "#f2c400"
    },
    "Nicht ablenken lassen": {
      title: "Nicht ablenken lassen",
      desc: "Ich lasse mich nicht stören.",
      icon: "◌",
      accent: "#f2c400"
    },
    "Ruhig arbeiten": {
      title: "Ruhig arbeiten",
      desc: "Ich arbeite ruhig und sauber.",
      icon: "◍",
      accent: "#f2c400"
    },
    "Hilfe holen wenn nötig": {
      title: "Hilfe gezielt nutzen",
      desc: "Ich nutze Hilfestellung bewusst.",
      icon: "?",
      accent: "#f2c400"
    },
    "Bei Unsicherheit nachfragen": {
      title: "Bei Unsicherheit nachfragen",
      desc: "Wenn ich unsicher bin, frage ich gezielt nach.",
      icon: "?",
      accent: "#f472b6"
    }
  };

  const CONTROL_STRATEGY_TILES = [
    {
      value: "Ergebnis kontrollieren",
      title: "Rechenweg prüfen",
      desc: "Ich prüfe meinen Rechenweg.",
      icon: "≡",
      accent: "#f2c400"
    },
    {
      value: "Mit Partner vergleichen",
      title: "Mit Musterlösung vergleichen",
      desc: "Ich vergleiche mit der Musterlösung.",
      icon: "⇄",
      accent: "#f2c400"
    },
    {
      value: "Gegenprobe machen",
      title: "Rückwärts kontrollieren",
      desc: "Ich kontrolliere mein Ergebnis rückwärts.",
      icon: "↩",
      accent: "#f2c400"
    },
    {
      value: "Lösungsweg erklären",
      title: "Lösung erklären",
      desc: "Ich erkläre meine Lösung am Ende.",
      icon: "💬",
      accent: "#f2c400"
    },
    {
      value: "Aufgaben Schritt für Schritt",
      title: "Fehler suchen",
      desc: "Ich suche gezielt Fehler in meinem Weg.",
      icon: "⌕",
      accent: "#f2c400"
    }
  ];

  /** Fach-Packs für „Ich kontrolliere so“ – Keys = Fach lowercase. */
  const SUBJECT_CONTROL_PACKS = {
    physik: [
      {
        value: "Vermutung prüfen",
        title: "Vermutung prüfen",
        desc: "Passt das Ergebnis zu meiner Hypothese?",
        icon: "◎",
        accent: "#f2c400"
      },
      {
        value: "Versuchsplan checken",
        title: "Versuchsplan checken",
        desc: "Ist Aufbau und Ablauf klar?",
        icon: "▦",
        accent: "#f2c400"
      },
      {
        value: "Beobachtung vs. Vermutung",
        title: "Beobachtung vergleichen",
        desc: "Beobachtungen mit der Vermutung abgleichen.",
        icon: "⇄",
        accent: "#f2c400"
      },
      {
        value: "Ergebnis erklären",
        title: "Ergebnis erklären",
        desc: "Kann ich das Ergebnis verständlich sagen?",
        icon: "💬",
        accent: "#f2c400"
      },
      {
        value: "Sicherheit und Aufbau prüfen",
        title: "Sicherheit & Aufbau",
        desc: "Ist der Versuch sicher und korrekt aufgebaut?",
        icon: "⚠",
        accent: "#f2c400"
      },
      {
        value: "Recherche oder KI kritisch prüfen",
        title: "Recherche/KI prüfen",
        desc: "Quellen oder KI-Ergebnis kritisch prüfen.",
        icon: "⌕",
        accent: "#f2c400"
      }
    ]
  };

  const HOW_TO_CONTROL_STRATEGY = {
    "Ich vergleiche meinen Lösungsweg mit der Musterlösung.": "Mit Partner vergleichen",
    "Ich suche gezielt meine Fehler.": "Aufgaben Schritt für Schritt"
  };

  function subjectKey(subject = state.subject) {
    return String(subject || "")
      .trim()
      .toLowerCase();
  }

  function controlTilesForSubject(subject = state.subject) {
    const pack = SUBJECT_CONTROL_PACKS[subjectKey(subject)];
    return Array.isArray(pack) && pack.length ? pack : CONTROL_STRATEGY_TILES;
  }

  function allControlTiles() {
    const map = new Map();
    for (const t of CONTROL_STRATEGY_TILES) map.set(t.value, t);
    for (const pack of Object.values(SUBJECT_CONTROL_PACKS)) {
      for (const t of pack) map.set(t.value, t);
    }
    return [...map.values()];
  }

  const HOW_GOAL_TILE_META = {
    "Ich schaue mir zuerst ein Beispiel an.": {
      cat: "starten",
      title: "Beispiel anschauen",
      desc: "Schau zuerst eine Beispielaufgabe an.",
      icon: "◎",
      accent: "#f2c400"
    },
    "Ich starte mit Rookie-Aufgaben.": {
      cat: "starten",
      title: "Rookie starten",
      desc: "Beginne mit einfachen Aufgaben.",
      icon: "1",
      accent: "#f2c400"
    },
    "Ich löse erst mit Hilfe und danach alleine.": {
      cat: "starten",
      title: "Mit Hilfe starten",
      desc: "Löse erst mit Hilfe, dann alleine.",
      icon: "⇄",
      accent: "#f2c400"
    },
    "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.": {
      cat: "starten",
      title: "Lernvideo nutzen",
      desc: "Video schauen und 3 Punkte notieren.",
      icon: "▶",
      accent: "#f2c400"
    },
    "Ich wiederhole ein unsicheres Ziel.": {
      cat: "starten",
      title: "Ziel wiederholen",
      desc: "Wiederhole etwas, das noch unsicher ist.",
      icon: "↺",
      accent: "#f2c400"
    },
    "Ich bearbeite Operator-Aufgaben.": {
      cat: "bearbeiten",
      title: "Operator-Aufgaben",
      desc: "Arbeite auf Operator-Level weiter.",
      icon: "2",
      accent: "#f2c400"
    },
    "Ich versuche eine Street-Legend-Aufgabe.": {
      cat: "bearbeiten",
      title: "Legend versuchen",
      desc: "Probiere eine schwere Aufgabe.",
      icon: "3",
      accent: "#f2c400"
    },
    "Ich schreibe meinen Lösungsweg sauber auf.": {
      cat: "bearbeiten",
      title: "Weg aufschreiben",
      desc: "Halte deinen Rechenweg sauber fest.",
      icon: "✎",
      accent: "#f2c400"
    },
    "Ich erkläre am Ende eine Aufgabe jemandem.": {
      cat: "bearbeiten",
      title: "Aufgabe erklären",
      desc: "Erkläre am Ende jemandem deine Lösung.",
      icon: "💬",
      accent: "#f2c400"
    },
    "Ich vergleiche meinen Lösungsweg mit der Musterlösung.": {
      cat: "kontrollieren",
      title: "Rechenweg prüfen",
      desc: "Vergleiche mit der Musterlösung.",
      icon: "≡",
      accent: "#f2c400"
    },
    "Ich suche gezielt meine Fehler.": {
      cat: "kontrollieren",
      title: "Fehler suchen",
      desc: "Finde und verbessere Fehler.",
      icon: "⌕",
      accent: "#f2c400"
    }
  };

  const PLAN_B_TILE_META = {
    "Ich schaue mir eine Beispielaufgabe an.": {
      cat: "starten",
      title: "Beispiel ansehen",
      desc: "Hol dir Orientierung am Beispiel.",
      icon: "◎",
      accent: "#f2c400"
    },
    "Ich markiere gegeben und gesucht.": {
      cat: "starten",
      title: "Gegeben & gesucht",
      desc: "Markiere, was gegeben und gesucht ist.",
      icon: "◫",
      accent: "#f2c400"
    },
    "Ich nutze eine Hilfestellung.": {
      cat: "starten",
      title: "Hilfe nutzen",
      desc: "Nutze eine Hilfestellung bewusst.",
      icon: "?",
      accent: "#f2c400"
    },
    "Ich starte mit einer einfachen Rookie-Aufgabe.": {
      cat: "starten",
      title: "Rookie-Start",
      desc: "Starte klein und einfach.",
      icon: "1",
      accent: "#f2c400"
    },
    "Ich arbeite 5 Minuten konzentriert an einer kleinen Aufgabe.": {
      cat: "starten",
      title: "5-Minuten-Start",
      desc: "Kurz fokussiert anfangen.",
      icon: "⏱",
      accent: "#f2c400"
    },
    "Ich teile die Aufgabe in kleine Schritte.": {
      cat: "bearbeiten",
      title: "Schritte teilen",
      desc: "Zerlege die Aufgabe in Teile.",
      icon: "▦",
      accent: "#f2c400"
    },
    "Ich frage eine Partnerin oder einen Partner.": {
      cat: "bearbeiten",
      title: "Partner fragen",
      desc: "Hol dir gezielt Unterstützung.",
      icon: "👥",
      accent: "#f2c400"
    },
    "Ich mache eine Probe oder kontrolliere rückwärts.": {
      cat: "kontrollieren",
      title: "Probe machen",
      desc: "Prüfe dein Ergebnis rückwärts.",
      icon: "↩",
      accent: "#f2c400"
    },
    "Ich nutze Hilfekarte Stufe 1 (Denkanstoß).": {
      cat: "starten",
      title: "Hilfekarte Stufe 1",
      desc: "Denkanstoß – ohne Lösung.",
      icon: "1",
      accent: "#f2c400"
    },
    "Ich nutze Hilfekarte Stufe 2 (Hinweis zum Versuch).": {
      cat: "starten",
      title: "Hilfekarte Stufe 2",
      desc: "Hinweis in Richtung Versuch.",
      icon: "2",
      accent: "#f2c400"
    },
    "Ich nutze Hilfekarte Stufe 3 (konkreter Versuch).": {
      cat: "starten",
      title: "Hilfekarte Stufe 3",
      desc: "Konkreter Versuch vorgegeben.",
      icon: "3",
      accent: "#f2c400"
    },
    "Ich formuliere meine Vermutung neu.": {
      cat: "bearbeiten",
      title: "Vermutung neu",
      desc: "Hypothese überdenken und neu fassen.",
      icon: "↺",
      accent: "#f2c400"
    },
    "Ich vereinfache den Versuch.": {
      cat: "bearbeiten",
      title: "Versuch vereinfachen",
      desc: "Weniger Variablen, klarer Aufbau.",
      icon: "▦",
      accent: "#f2c400"
    },
    "Ich recherchiere oder nutze KI.": {
      cat: "kontrollieren",
      title: "Recherchieren / KI",
      desc: "Gezielt nachschlagen oder KI nutzen.",
      icon: "⌕",
      accent: "#f2c400"
    },
    "Ich prüfe nochmal die Problemstellung.": {
      cat: "starten",
      title: "Problemstellung checken",
      desc: "Aufgabe und Frage nochmal lesen.",
      icon: "◫",
      accent: "#f2c400"
    }
  };

  const LEVEL_TILE_META = {
    rookie: { title: "Rookie", desc: "Einstieg und Sicherheit.", icon: "1", accent: "var(--rk)" },
    operator: { title: "Operator", desc: "Sicher anwenden.", icon: "2", accent: "var(--op)" },
    street_legend: { title: "Street Legend", desc: "Meistern und erklären.", icon: "3", accent: "var(--sl)" }
  };

  function iconForGoalText(text) {
    const t = String(text || "").toLowerCase();
    if (t.includes("rookie") || t.includes("einfach")) return "1";
    if (t.includes("operator")) return "2";
    if (t.includes("legend") || t.includes("schwer")) return "3";
    if (t.includes("video")) return "▶";
    if (t.includes("beispiel")) return "◎";
    if (t.includes("hilfe")) return "⇄";
    if (
      t.includes("schreib") ||
      t.includes("rechenweg") ||
      t.includes("notier") ||
      t.includes("protokoll")
    ) {
      return "✎";
    }
    if (t.includes("vergleich") || t.includes("muster")) return "≡";
    if (t.includes("fehler")) return "⌕";
    if (t.includes("probe") || t.includes("rückwärts") || t.includes("rueckwaerts")) return "↩";
    if (t.includes("markier") || t.includes("gegeben") || t.includes("gesucht")) return "◫";
    if (t.includes("zerleg") || t.includes("schritt")) return "▦";
    if (t.includes("erklär") || t.includes("erklaer")) return "💬";
    if (t.includes("wiederhol")) return "↺";
    if (t.includes("partner") || t.includes("gruppe")) return "👥";
    if (t.includes("sicher")) return "⚠";
    if (t.includes("versuch") || t.includes("beobacht")) return "◉";
    if (t.includes("recherch")) return "⌕";
    return "◆";
  }

  function howGoalTile(text) {
    const meta = HOW_GOAL_TILE_META[text];
    if (meta) return { value: text, ...meta };
    // Fach-eigene Wie-Ziele: voller Text auf der Karte, kein Ellipsis
    return {
      value: text,
      cat: "starten",
      title: text,
      desc: "",
      icon: iconForGoalText(text),
      accent: "#f2c400"
    };
  }

  function planBTile(text) {
    const meta = PLAN_B_TILE_META[text];
    if (meta) return { value: text, ...meta };
    return {
      value: text,
      cat: "starten",
      title: text,
      desc: "",
      icon: iconForGoalText(text),
      accent: "#f2c400"
    };
  }

  function syncStartGoalFromHowGoal() {
    state.howGoalText = joinMulti(state.startGoals);
  }

  function toggleMulti(list, value, max = 3) {
    const idx = list.indexOf(value);
    if (idx >= 0) list.splice(idx, 1);
    else if (list.length < max) list.push(value);
  }

  function joinMulti(list) {
    return (list || []).filter(Boolean).join(" · ") || null;
  }

  function parseMulti(text, allowedValues) {
    if (Array.isArray(text)) {
      return text.filter((v) => !allowedValues || allowedValues.includes(v));
    }
    if (!text) return [];
    const raw = String(text).trim();
    if (!raw) return [];
    if (allowedValues?.includes(raw)) return [raw];
    const parts = raw.split(/\s*·\s*/).map((s) => s.trim()).filter(Boolean);
    const matched = parts.filter((p) => !allowedValues || allowedValues.includes(p));
    if (matched.length) return matched;
    return allowedValues ? [] : parts;
  }

  function controlLabel(value) {
    const tile = allControlTiles().find((t) => t.value === value);
    if (tile) return tile.title;
    return value || "–";
  }

  function arbeitTile(goal) {
    const meta = ARBEIT_TILE_META[goal];
    return {
      value: goal,
      title: meta?.title || goal,
      desc: meta?.desc || "Arbeitsfokus wählen",
      icon: meta?.icon || "◈",
      accent: meta?.accent || "#f2c400"
    };
  }

  function defaultStartGoalTexts() {
    return HOW_GOAL_OPTIONS.filter((text) => howGoalTile(text).cat === "starten");
  }

  function isAllowedStartGoal(text) {
    if (!text) return false;
    return startGoalTiles().some((t) => t.value === text);
  }

  function startGoalTiles() {
    const seen = new Set();
    const tiles = [];
    const topic = topicStrategiesForSelection();
    const subjectGoals = Array.isArray(state.howGoalsBase) ? state.howGoalsBase.filter(Boolean) : [];
    const customSubject =
      subjectGoals.length > 0 &&
      (subjectGoals.length !== HOW_GOAL_OPTIONS.length ||
        subjectGoals.some((text, i) => text !== HOW_GOAL_OPTIONS[i]));

    function pushTile(text, desc) {
      if (!text || seen.has(text)) return;
      seen.add(text);
      const tile = howGoalTile(text);
      tiles.push(desc ? { ...tile, desc, cat: "starten" } : { ...tile, cat: tile.cat || "starten" });
    }

    for (const text of topic) pushTile(text, "Strategie für dieses Thema");
    if (customSubject) {
      for (const text of subjectGoals) pushTile(text, "Wie-Ziel fürs Fach");
    }
    const general = customSubject || topic.length ? HOW_GOAL_OPTIONS : subjectGoals.length ? subjectGoals : HOW_GOAL_OPTIONS;
    for (const text of general) {
      const known = HOW_GOAL_TILE_META[text];
      if (known && known.cat !== "starten") continue;
      const tile = howGoalTile(text);
      if (tile.cat !== "starten") continue;
      pushTile(text);
    }

    return tiles.length ? tiles : defaultStartGoalTexts().map(howGoalTile);
  }

  function controlGoalTiles() {
    return controlTilesForSubject();
  }

  function arbeitGoalTiles() {
    return C().WORK_GOALS.map(arbeitTile);
  }

  function planBTilesAll() {
    return PLAN_B(state.subject).map(planBTile);
  }

  function syncSubjectScopedSelections() {
    const allowedControl = new Set(controlGoalTiles().map((t) => t.value));
    state.controlGoals = state.controlGoals.filter((g) => allowedControl.has(g));
    const allowedPlanB = new Set(PLAN_B(state.subject));
    state.planBStrategies = state.planBStrategies.filter((g) => allowedPlanB.has(g));
  }

  function todayIso() {
    return window.LogbuchDate?.berlinTodayIso?.() || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  }

  function socialFormOptions() {
    return C().SOCIAL_FORMS.map((sf) => {
      const locked = sf.unlockKey && !state.socialUnlock[sf.unlockKey];
      return {
        value: sf.id,
        label: locked ? `${sf.label} (Operator/Street Legend)` : sf.label,
        disabled: locked
      };
    });
  }

  function labelForSocialForm(id) {
    return C().SOCIAL_FORMS.find((s) => s.id === id)?.label || id || "–";
  }

  function levelLabel(value) {
    return state.levelOptions.find((o) => o.value === value)?.label || value || "–";
  }

  function pickedWhatGoal() {
    return state.whatGoalOptions.find((g) => String(g.id) === String(state.whatGoalId)) || null;
  }

  function normalizePracticeUrl(raw) {
    return String(raw ?? "").trim();
  }

  function isValidPracticeUrl(url) {
    const value = normalizePracticeUrl(url);
    if (!value) return false;
    try {
      const parsed = new URL(value);
      return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  function goalPracticeMaterial(goal) {
    const material = goal?.material || null;
    const type = material?.type || goal?.materialType || (goal?.practiceUrl ? "url" : "none");
    const rawUrl = type === "url" ? material?.url || goal?.practiceUrl || "" : "";
    const url = window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawUrl) : rawUrl;
    const label = String(material?.label || goal?.materialLabel || "").trim();
    const note = String(material?.note || goal?.materialNote || "").trim();
    const hasUrl = type === "url" && isValidPracticeUrl(url);
    const hasHint = (type === "reference" || type === "note") && !!(label || note);
    return {
      type: hasUrl ? "url" : hasHint ? type : "none",
      url: hasUrl ? url : "",
      label,
      note,
      hasUrl,
      hasHint,
      hasMaterial: hasUrl || hasHint
    };
  }

  function followPracticeUrl(practiceUrl) {
    const value = normalizePracticeUrl(practiceUrl);
    if (!isValidPracticeUrl(value)) return false;
    try {
      const parsed = value.startsWith("/") ? new URL(value, window.location.origin) : new URL(value);
      if (parsed.origin === window.location.origin) {
        const match = String(parsed.pathname + parsed.search + parsed.hash).match(
          /^\/student\/([a-z0-9-]+)/i
        );
        if (match && window.StudentRouter?.navigateToSection) {
          teardownPlanNextModal();
          state.afterSaveOpen = false;
          const sectionQuery = parsed.search ? new URLSearchParams(parsed.search) : null;
          window.StudentRouter.navigateToSection(match[1], { query: sectionQuery });
          return true;
        }
        window.location.assign(parsed.href);
        return true;
      }
      window.open(parsed.href, "_blank", "noopener,noreferrer");
      return true;
    } catch {
      return false;
    }
  }

  function lernstandQueryForGoal(goal) {
    const q = new URLSearchParams();
    if (state.subject) q.set("subject", state.subject);
    if (goal?.levelCheckId) q.set("thema", String(goal.levelCheckId));
    if (goal?.id) q.set("goal", String(goal.id));
    q.set("from", "plan");
    return q;
  }

  function goToLernstandFromPlan(goal) {
    teardownPlanNextModal();
    state.afterSaveOpen = false;
    window.StudentRouter?.navigateToSection("levelplan", { query: lernstandQueryForGoal(goal) });
  }

  function isOtherDayPlan() {
    if (state.practice) return false;
    const today = todayIso();
    return !!(state.date && today && state.date !== today);
  }

  function rememberSavedGoal(saved) {
    const entry = saved && typeof saved === "object" ? saved : {};
    state.existingEntry = {
      ...entry,
      date: entry.date || state.date,
      subject: entry.subject || state.subject,
      timeslot: entry.timeslot || state.timeslot,
      what_goal_text: entry.what_goal_text || state.whatGoalText,
      level_goal_text: entry.level_goal_text || state.levelGoalText,
      selected_level: entry.selected_level || state.selectedLevel,
      how_goal_text: entry.how_goal_text || (state.startGoals || []).join(" · "),
      work_goals: entry.work_goals || state.workGoals,
      plan_b_strategy_text: entry.plan_b_strategy_text || (state.planBStrategies || []).join(" · "),
      confidence_before: entry.confidence_before ?? state.confidenceBefore,
      canEdit: false
    };
    if (state.existingEntry.id) state.entryId = state.existingEntry.id;
  }

  function goToTodayFromPlan() {
    teardownPlanNextModal();
    state.afterSaveOpen = false;
    state.justSavedGoal = false;
    if (state.practice) {
      window.StudentRouter?.navigateToSection("ueben");
      return;
    }
    const q = new URLSearchParams();
    if (state.date) q.set("date", state.date);
    window.StudentRouter?.navigateToSection("today", { query: q });
  }


  function teardownPlanNextModal() {
    document.querySelectorAll("body > .plan-next-modal-backdrop").forEach((el) => el.remove());
  }

  function practiceSubjectOptions() {
    return (C()?.SUBJECTS || []).filter((s) => s && s !== "Frei");
  }

  function practiceSubjectAccent(name) {
    const key = String(name || "")
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "");
    const map = {
      mathe: "#f97316",
      mathematik: "#f97316",
      deutsch: "#f2c400",
      englisch: "#f2c400",
      physik: "#f2c400",
      chemie: "#f2c400",
      biologie: "#34d399",
      geschichte: "#fbbf24",
      geo: "#f2c400",
      geographie: "#f2c400",
      musik: "#f2c400",
      bk: "#f472b6",
      sport: "#34d399",
      gk: "#f2c400"
    };
    return map[key] || "#f2c400";
  }

  async function applyPracticeSubject(subject) {
    if (!subject) return;
    teardownPlanNextModal();
    state.subject = subject;
    state.whatGoalId = null;
    state.roleGoalId = null;
    state.whatGoalText = "";
    state.selectedLevel = null;
    state.levelGoalText = "";
    state.startGoals = [];
    state.howGoalText = null;
    state.controlGoals = [];
    state.planBStrategies = [];
    state.selectedCheckpointId = null;
    state.activeStep = 1;
    state.step3Skipped = false;
    state.planBAcknowledged = false;
    state.suggestionApplied = false;
    await loadContext();
    render();
  }

  function openPracticeSubjectModal() {
    const ui = UI();
    const V = window.LogbuchVisuals;
    const tiles = practiceSubjectOptions().map((s) => ({
      value: s,
      title: s,
      desc: "Übungsziel setzen",
      icon: "◆",
      accent: practiceSubjectAccent(s)
    }));
    const grid = V
      ? V.strategyTileGrid(tiles, state.subject, "data-plan-practice-subject")
      : `<div class="strategy-tile-grid">${tiles
          .map(
            (t) =>
              `<button type="button" class="strategy-tile" data-plan-practice-subject="${ui.escapeHtml(
                t.value
              )}" style="--tile-accent:${t.accent}"><span class="strategy-tile__title">${ui.escapeHtml(
                t.title
              )}</span></button>`
          )
          .join("")}</div>`;

    teardownPlanNextModal();
    const backdrop = document.createElement("div");
    backdrop.className =
      "plan-next-modal-backdrop plan-next-modal-backdrop--ask plan-practice-subject-modal";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Fach wählen");
    backdrop.innerHTML = `
      <div class="plan-next-modal plan-next-modal--ask">
        <p class="plan-next-modal__kicker">Üben zu Hause</p>
        <h3 class="plan-next-modal__title">Fach wählen</h3>
        <p class="plan-next-modal__text">Tippe ein Fach an – danach setzt du dein Übungsziel.</p>
        <div class="plan-ask__body">${grid}</div>
        <div class="plan-next-modal__actions">
          <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planPracticeSubjectBack">
            ${state.subject ? "Schließen" : "Zurück zu Üben"}
          </button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    backdrop.querySelector("#planPracticeSubjectBack")?.addEventListener("click", () => {
      teardownPlanNextModal();
      if (!state.subject) goToTodayFromPlan();
    });
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) {
        teardownPlanNextModal();
        if (!state.subject) goToTodayFromPlan();
      }
    });
    backdrop.querySelectorAll("[data-plan-practice-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyPracticeSubject(btn.getAttribute("data-plan-practice-subject"));
      });
    });
  }

  function renderSubjectField(ui, { lockedHint = "" } = {}) {
    if (state.subjectLocked) {
      return ui.fieldWrap(
        ui.fieldLabel("Fach"),
        `<div class="plan-subject-locked">${ui.escapeHtml(state.subject || "–")}</div>`,
        lockedHint || "Vom Stundenplan für diese Stunde"
      );
    }
    if (state.practice) {
      return ui.fieldWrap(
        ui.fieldLabel("Fach", { required: true }),
        `<button type="button" class="plan-subject-pick-btn today-app-btn" id="planPracticeSubjectBtn">
          <span>${state.subject ? ui.escapeHtml(state.subject) : "Fach wählen"}</span>
          <span aria-hidden="true">→</span>
        </button>`
      );
    }
    return ui.fieldWrap(
      ui.fieldLabel("Fach", { required: true }),
      ui.select(
        "subject",
        C().SUBJECTS.map((s) => ({ value: s, label: s })),
        state.subject,
        { phase: "plan" }
      )
    );
  }

  function resolveCityMap(fromSave) {
    return fromSave || state.savedCityMap || pickedWhatGoal()?.cityMap || null;
  }

  function cityMapButtonText(cityMap) {
    const text = String(cityMap?.beschriftung || "").trim();
    return text || "Stadtkarte öffnen";
  }

  function portalPlanNextModal(root) {
    teardownPlanNextModal();
    root?.querySelectorAll(".plan-next-modal-backdrop").forEach((modal) => {
      document.body.appendChild(modal);
    });
    const after = document.querySelector("[data-plan-after-save]");
    if (!after) return;
    after.querySelectorAll("[data-plan-next]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        const action = btn.dataset.planNext;
        const goal = pickedWhatGoal();
        if (action === "citymap") {
          // Link öffnet selbst; Modal bleibt, bis „Weiter“ gewählt wird.
          if (btn.tagName === "A") return;
          event.preventDefault();
          const rawUrl = resolveCityMap()?.url;
          const url = rawUrl && window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(rawUrl) : rawUrl;
          if (url) window.open(url, "_blank", "noopener,noreferrer");
          return;
        }
        if (action === "practice") {
          const material = goalPracticeMaterial(goal);
          if (!followPracticeUrl(material.url)) {
            goToLernstandFromPlan(goal);
          }
          return;
        }
        if (action === "levelplan") {
          goToLernstandFromPlan(goal);
          return;
        }
        goToTodayFromPlan();
      });
    });
    after.querySelector("[data-plan-next]")?.focus();
  }

  function renderAfterSaveModal() {
    if (!state.afterSaveOpen) return "";
    const ui = UI();
    const cityMap = resolveCityMap();
    if (!cityMap) return "";
    const label = ui.escapeHtml(cityMapButtonText(cityMap));
    const continueLabel = state.practice ? "Weiter zu Üben" : "Weiter zu Mein Tag";
    const mapAction = cityMap.url
      ? `<a class="btn-primary today-app-btn today-city-map" href="${ui.escapeHtml(
          (window.rewriteTrainingscenterUrl ? window.rewriteTrainingscenterUrl(cityMap.url) : cityMap.url)
        )}" target="_blank" rel="noopener noreferrer" data-plan-next="citymap">${label}</a>`
      : `<button type="button" class="today-app-btn today-city-map" disabled>${label}</button>
         <p class="plan-next-modal__text" style="margin:0">Zielnote setzen – dann öffnet sich das Trainingscenter.</p>`;
    return `
      <div class="plan-next-modal-backdrop" data-plan-after-save role="dialog" aria-modal="true" aria-label="Trainingscenter">
        <div class="plan-next-modal">
          <p class="plan-next-modal__kicker">Gespeichert</p>
          <h3 class="plan-next-modal__title">Trainingscenter</h3>
          <p class="plan-next-modal__text">Öffne die Stadtkarte für dein Unterthema und trainiere dort weiter.</p>
          <div class="plan-next-modal__actions">
            ${mapAction}
            <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" data-plan-next="today">${ui.escapeHtml(
              continueLabel
            )}</button>
          </div>
        </div>
      </div>`;
  }

  function levelGoalTextFor(goal, level) {
    if (!goal || !level) return "";
    if (level === "unterthema") return String(goal.text || "").trim();
    if (level === "rookie") return String(goal.rookieGoalText || "").trim();
    if (level === "operator") return String(goal.operatorGoalText || "").trim();
    if (level === "street_legend") return String(goal.streetLegendGoalText || "").trim();
    return "";
  }

  function levelMeaningLabel(level) {
    if (level) return "Auf diesem Level heißt das:";
    return "Das bedeutet:";
  }

  function howGoalsForLevel(level, baseList) {
    const all = Array.isArray(baseList) && baseList.length ? baseList : HOW_GOAL_OPTIONS;
    const preferred = level && HOW_GOAL_PREFERRED[level] ? HOW_GOAL_PREFERRED[level] : [];
    const orderedPreferred = preferred.filter((g) => all.includes(g));
    const rest = all.filter((g) => !orderedPreferred.includes(g));
    return orderedPreferred.length ? [...orderedPreferred, ...rest] : all;
  }

  function topicStrategiesForSelection() {
    const goal = pickedWhatGoal();
    const fromGoal = window.TopicStrategies?.forGoal(goal) ||
      (Array.isArray(goal?.strategien) ? goal.strategien : []);
    if (fromGoal.length) return fromGoal;
    const rec = state.nextStep?.strategien;
    if (Array.isArray(rec) && rec.length && String(state.nextStep?.goalId) === String(state.whatGoalId)) {
      return rec;
    }
    return [];
  }

  function refreshHowGoals() {
    const topic = topicStrategiesForSelection();
    const subject = howGoalsForLevel(state.selectedLevel, state.howGoalsBase);
    state.howGoals = [...new Set([...(subject || []), ...topic])];
    state.startGoals = state.startGoals.filter((g) => isAllowedStartGoal(g) || topic.includes(g));
    state.howGoalText = joinMulti(state.startGoals);
  }

  function syncLevelGoalText() {
    const goal = pickedWhatGoal();
    state.whatGoalText = goal?.text || "";
    state.levelGoalText =
      levelGoalTextFor(goal, state.selectedLevel) ||
      (goal?.source === "group_role" ? String(goal.text || "").trim() : "");
  }

  /** Level nur intern fürs Speichern – keine Rookie/Operator/Street-Legend-Auswahl in der UI. */
  function ensureSilentLevel() {
    const goal = pickedWhatGoal();
    if (!goal) return false;
    if (state.selectedLevel) {
      syncLevelGoalText();
      if (state.levelGoalText) return true;
    }
    const order = (state.levelOptions || []).map((o) => o.value);
    const topicText = String(goal.text || "").trim();
    const pick =
      order.find((l) => levelGoalTextFor(goal, l)) ||
      (goal.source === "group_role" ? "rookie" : null) ||
      (order.includes("unterthema") && topicText ? "unterthema" : null) ||
      // Physik-Style / leere Tier-Texte: Unterthema-Name als Was-Ziel nutzen
      (topicText ? "unterthema" : null);
    if (!pick) return false;
    state.selectedLevel = pick;
    syncLevelGoalText();
    if (!state.levelGoalText && pick === "unterthema" && topicText) {
      state.levelGoalText = topicText;
    }
    refreshHowGoals();
    return !!state.levelGoalText;
  }

  /** Solo: Was-Ziel = Levelplan-Texte ohne Rookie/Operator/Street-Legend-Label. */
  function wasZielTierOptions() {
    const goal = pickedWhatGoal();
    if (!goal) return [];
    return (state.levelOptions || [])
      .map((o) => ({
        value: o.value,
        label: levelGoalTextFor(goal, o.value)
      }))
      .filter((o) => o.label);
  }

  function checkpointSatisfied() {
    if (!state.checkpoints.length) return true;
    if (state.checkpoints.length === 1) return true;
    return !!state.selectedCheckpointId;
  }

  function isSharedGroupDevice() {
    if (state.practice) return false;
    const gc = state.groupContext;
    return !!(gc?.enabled && gc.hasGroup && String(gc.deviceMode || "shared") !== "personal");
  }

  /** Kurze Kartenzeile – DB-Texte können länger sein. */
  function shortRoleDescription(text) {
    const raw = String(text || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!raw) return "";
    const known = {
      "Du bereitest Versuche vor und führst sie sicher durch.": "Versuche vorbereiten & durchführen",
      "Du hältst Aufbau, Beobachtungen, Bilder und Ergebnisse fest.": "Aufbau & Beobachtungen notieren",
      "Du erklärst die physikalischen Zusammenhänge.": "Zusammenhänge erklären",
      "Du planst, baust, prüfst und verbesserst das Produkt.": "Produkt planen & bauen"
    };
    if (known[raw]) return known[raw];
    if (raw.length <= 42) return raw;
    const cut = raw.slice(0, 40);
    const sp = cut.lastIndexOf(" ");
    return `${(sp > 20 ? cut.slice(0, sp) : cut).trim()}…`;
  }

  function groupMembers() {
    return (state.groupContext?.members || []).filter((m) => m && m.userId != null);
  }

  function memberRoleNames(member) {
    return (member?.roles || [])
      .map((r) => (typeof r === "string" ? r : r?.name))
      .filter(Boolean);
  }

  function memberRoleIds(member) {
    return new Set(
      (member?.roles || [])
        .map((r) => (typeof r === "string" ? null : r?.id))
        .filter(Boolean)
        .map(String)
    );
  }

  function memberHasRole(member) {
    return memberRoleNames(member).length > 0 || memberRoleIds(member).size > 0;
  }

  function memberIsAbsent(member) {
    if (!member) return false;
    const uid = Number(member.userId);
    const fromCtx = groupMembers().find((m) => Number(m.userId) === uid);
    return !!(fromCtx?.absent ?? member.absent);
  }

  /** Plan-Phase erledigt: eigenes Tagesziel ODER als fehlend markiert. */
  function memberPlanPhaseDone(member) {
    return memberHasPlan(member) || memberIsAbsent(member);
  }

  function pendingPlanMembers() {
    return groupMembers().filter((m) => !memberPlanPhaseDone(m));
  }

  /** Shared-Tablet: noch nicht alle Tagesziele – kein Abschluss, Person wählen. */
  function sharedPlanPhaseActive(params) {
    if (!isSharedGroupDevice()) return false;
    if (params?.get?.("entryId")) return false;
    return pendingPlanMembers().length > 0;
  }

  function resolveSharedPlanTargetId(params) {
    const pending = pendingPlanMembers();
    const cur = Number(state.handoffUserId);
    const curMember = Number.isFinite(cur)
      ? groupMembers().find((m) => Number(m.userId) === cur)
      : null;
    // Explizit „fehlt“ gewählt → für „Wieder da“ auf der Person bleiben
    if (curMember && memberIsAbsent(curMember) && !memberHasPlan(curMember)) {
      return cur;
    }
    if (!pending.length) return null;
    const urlFor = params?.get?.("forUserId");
    if (urlFor && pending.some((m) => Number(m.userId) === Number(urlFor))) {
      return Number(urlFor);
    }
    if (Number.isFinite(cur) && pending.some((m) => Number(m.userId) === cur)) {
      return cur;
    }
    return Number(pending[0].userId);
  }

  function syncHandoffMember() {
    const gc = state.groupContext;
    if (!gc?.enabled || !gc.hasGroup || !isSharedGroupDevice()) {
      state.handoffUserId = null;
      return null;
    }
    const members = groupMembers();
    if (!members.length) {
      state.handoffUserId = null;
      return null;
    }
    const pending = pendingPlanMembers();
    const current = members.find((m) => Number(m.userId) === Number(state.handoffUserId));
    // Person mit Ziel, andere noch offen → weiter; „fehlt“ bleibt wählbar (Wieder da)
    if (
      pending.length &&
      current &&
      memberPlanPhaseDone(current) &&
      !memberIsAbsent(current)
    ) {
      state.handoffUserId = Number(pending[0].userId);
      return pending[0];
    }
    if (current && (!memberPlanPhaseDone(current) || memberIsAbsent(current))) {
      return current;
    }
    if (pending.length) {
      state.handoffUserId = Number(pending[0].userId);
      return pending[0];
    }
    if (current) return current;
    const me = members.find((m) => m.isMe) || members[0];
    state.handoffUserId = me ? Number(me.userId) : null;
    return me || null;
  }

  /** Formular für die nächste Person am Shared-Tablet leeren (kein Edit des Vorherigen). */
  function resetPlanFormForHandoff() {
    state.editingEntryId = null;
    state.entryId = null;
    state.existingEntry = null;
    state.whatGoalId = null;
    state.roleGoalId = null;
    state._editRoleGoalText = "";
    state.whatGoalText = "";
    state.selectedLevel = null;
    state.levelGoalText = "";
    state.startGoals = [];
    state.howGoalText = null;
    state.controlGoals = [];
    state.workGoals = [];
    state.planBStrategies = [];
    state.confidenceBefore = null;
    state.detailsText = "";
    state.selectedCheckpointId = null;
    state.activeStep = 1;
    state.planBAcknowledged = false;
    state.step3Skipped = false;
    state.suggestion = null;
    state.suggestionApplied = false;
    state.errorMsg = "";
    state.afterSaveOpen = false;
    state.savedCityMap = null;
  }

  function currentHandoffMember() {
    if (!isSharedGroupDevice()) {
      return groupMembers().find((m) => m.isMe) || null;
    }
    return syncHandoffMember();
  }

  function planningTargetRoles() {
    if (isSharedGroupDevice()) {
      const handoff = currentHandoffMember();
      if (handoff) {
        const ids = [...memberRoleIds(handoff)];
        const names = memberRoleNames(handoff);
        if (ids.length || names.length) {
          return ids.map((id, i) => ({ id, name: names[i] || "" }));
        }
      }
    }
    return state.groupContext?.myRoles || [];
  }

  function groupRoleComplete() {
    const gc = state.groupContext;
    if (!gc?.enabled || !gc.hasGroup || gc.needsSetup) return true;
    const available = gc.availableRoles || [];
    if (!available.length) return true;
    if (isSharedGroupDevice()) {
      const handoff = currentHandoffMember();
      return !!(handoff && memberHasRole(handoff));
    }
    return (gc.myRoles || []).length > 0;
  }

  /** Gewählte Gruppenrolle(n) der planenden Person – für Zusammenfassung & Abschluss. */
  function groupRoleSummary() {
    const gc = state.groupContext;
    if (!gc?.enabled || !gc.hasGroup || gc.needsSetup) return null;
    const names = planningTargetRoles()
      .map((r) => String(r?.name || "").trim())
      .filter(Boolean);
    if (!names.length) return null;
    const handoff = isSharedGroupDevice() ? currentHandoffMember() : null;
    return {
      roleText: names.join(", "),
      person: handoff?.displayName || ""
    };
  }

  /** Gruppenarbeit: nach Unterthema zusätzlich ein Was-Ziel zur eigenen Rolle. */
  function roleGoalRequired() {
    return (state.roleWasGoalOptions || []).length > 0;
  }

  function selectedRoleGoal() {
    return (
      (state.roleWasGoalOptions || []).find((g) => String(g.id) === String(state.roleGoalId)) ||
      null
    );
  }

  function roleGoalSatisfied() {
    return !roleGoalRequired() || !!selectedRoleGoal();
  }

  /** Abfolge: (Gruppe: Rolle) → Unterthema → Was-Ziel → Arbeit → Kontrolle → Plan B → Selbstcheck */
  function whatStepComplete() {
    return !!(
      groupRoleComplete() &&
      state.subject &&
      state.whatGoalId &&
      checkpointSatisfied() &&
      state.whatGoalOptions.length
    );
  }

  function wasZielStepComplete() {
    if (!whatStepComplete() || !roleGoalSatisfied()) return false;
    if (roleGoalRequired()) return ensureSilentLevel();
    return !!(state.selectedLevel && state.levelGoalText);
  }

  function levelStepComplete() {
    return wasZielStepComplete();
  }

  function startStepComplete() {
    return true;
  }

  function workStepComplete() {
    return state.workGoals.length >= 1 && state.workGoals.length <= 3;
  }

  function strategyStepComplete() {
    return state.startGoals.length >= 1;
  }

  function controlStepComplete() {
    return true;
  }

  function planBStepComplete() {
    return state.planBStrategies.length > 0;
  }

  function confidenceStepComplete() {
    return state.confidenceBefore != null || state.step3Skipped;
  }

  function step1Complete() {
    return whatStepComplete() && wasZielStepComplete();
  }

  function step2Complete() {
    return strategyStepComplete() && workStepComplete();
  }

  function step3Complete() {
    return confidenceStepComplete();
  }

  function syncActiveStep() {
    if (state.selfSelectOpen) return;
    if (state.activeStep >= 2 && !whatStepComplete()) {
      state.activeStep = 1;
      return;
    }
    if (state.activeStep >= 3 && !wasZielStepComplete()) {
      state.activeStep = 2;
      return;
    }
    if (state.activeStep >= 4 && !strategyStepComplete()) {
      state.activeStep = 3;
      return;
    }
    if (state.activeStep >= 5 && !workStepComplete()) {
      state.activeStep = 4;
      return;
    }
    if (state.activeStep >= 6 && state.confidenceBefore == null) {
      state.activeStep = 5;
    }
  }

  function openStep(step) {
    state.activeStep = Number(step);
    render();
  }

  function whatStepSummary() {
    const parts = [];
    if (state.subject) parts.push(state.subject);
    const gr = groupRoleSummary();
    if (gr) parts.push(`Gruppenrolle: ${gr.roleText}`);
    if (state.whatGoalText) parts.push(state.whatGoalText);
    const rg = selectedRoleGoal();
    if (rg) parts.push(`Rolle: ${rg.text}`);
    return parts.join(" · ") || "Noch offen";
  }

  function levelStepSummary() {
    return state.selectedLevel ? levelLabel(state.selectedLevel) : "Noch offen";
  }

  function startStepSummary() {
    return state.startGoals.length ? state.startGoals.join(" · ") : "Noch offen";
  }

  function workStepSummary() {
    return state.workGoals.length
      ? state.workGoals.map((g) => arbeitTile(g).title).join(" · ")
      : "Noch offen";
  }

  function controlStepSummary() {
    return state.controlGoals.length
      ? state.controlGoals.map((g) => controlLabel(g)).join(" · ")
      : "Noch offen";
  }

  function planBStepSummary() {
    if (!state.planBAcknowledged) return "Noch offen";
    if (!state.planBStrategies.length) return "Ohne Plan B";
    return joinMulti(state.planBStrategies);
  }

  function step1Summary() {
    return [whatStepSummary(), levelStepSummary()].filter((p) => p !== "Noch offen").join(" · ") || "Noch offen";
  }

  function step2Summary() {
    const parts = [
      ...state.startGoals.slice(0, 1),
      ...state.workGoals.slice(0, 2).map((g) => arbeitTile(g).title),
      ...state.controlGoals.slice(0, 1).map((g) => controlLabel(g))
    ].filter(Boolean);
    return parts.length ? parts.join(" · ") : "Noch offen";
  }

  function step3Summary() {
    if (state.confidenceBefore != null) return `${state.confidenceBefore} / 5`;
    if (state.step3Skipped) return "Übersprungen";
    return "Noch offen";
  }

  function continueRow(id, label, enabled = true) {
    return `<div class="plan-acc__continue">
      <button type="button" class="today-app-btn" id="${id}" ${enabled ? "" : "disabled"}>${label}</button>
    </div>`;
  }

  function renderAskProgress(step, total = PLAN_ASK_STEPS) {
    const current = Math.min(step, total);
    return `<div class="plan-ask__progress" role="navigation" aria-label="Schritte">
      ${Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const done = n < current || step > total;
        const isCurrent = n === current && step <= total;
        const locked = n > current;
        return `<button type="button" class="plan-ask__dot${done ? " is-done" : ""}${isCurrent ? " is-current" : ""}" data-plan-open="${n}" ${locked ? "disabled" : ""} aria-label="Schritt ${n}"></button>`;
      }).join("")}
    </div>`;
  }

  function renderStepPopup({ step, title, hint, body, showBack = true }) {
    const ui = UI();
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(step)}
          <p class="plan-next-modal__kicker">Schritt ${step} von ${PLAN_ASK_STEPS}</p>
          <h3 class="plan-next-modal__title">${title}</h3>
          ${hint ? `<p class="plan-next-modal__text">${hint}</p>` : ""}
          ${state.errorMsg ? `<p class="plan-next-modal__text" style="color:#fca5a5">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
          <div class="plan-ask__body">${body}</div>
          <div class="plan-next-modal__actions">
            ${
              showBack
                ? `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planAskBack">Zurück</button>`
                : `<button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planBackBtn">Abbrechen</button>`
            }
          </div>
        </div>
      </div>`;
  }

  function renderMissionPopup(ui, missionReady) {
    const cityMap = resolveCityMap();
    const nextHint = cityMap
      ? "Prüfe kurz, dann speichern – danach öffnest du die Stadtkarte im Trainingscenter."
      : state.practice
        ? "Prüfe kurz, dann speichern – danach geht’s weiter zum Üben."
        : "Prüfe kurz, dann speichern – danach geht’s weiter zu Mein Tag.";
    return `
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Meine Mission heute">
        <div class="plan-next-modal plan-next-modal--ask">
          ${renderAskProgress(PLAN_ASK_STEPS + 1)}
          <p class="plan-next-modal__kicker">Bereit</p>
          <h3 class="plan-next-modal__title">Meine Mission heute</h3>
          <p class="plan-next-modal__text">${nextHint}</p>
          <div id="planSummaryCard">${renderPlanSummaryContent(ui)}</div>
          ${state.errorMsg ? ui.msg(state.errorMsg) : ""}
          <div class="plan-next-modal__actions">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="planSubmitBtn" ${
              state.submitting ? "disabled" : ""
            }>${
              state.submitting
                ? "Speichern…"
                : state.editingEntryId
                  ? "Änderungen speichern"
                  : "Tagesziel speichern (+2 XP)"
            }</button>
            ${
              !missionReady && !state.submitting
                ? `<p class="plan-next-modal__text" style="color:#fcd34d;margin:0">Noch etwas fehlt – Speichern zeigt dir was.</p>`
                : ""
            }
            <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planAskBack">Zurück</button>
          </div>
        </div>
      </div>`;
  }

  function renderAccordionStep(step, title, summary, bodyHtml, opts = {}) {
    const isOpen = state.activeStep === step;
    const isDone = !!opts.done;
    const canOpen = opts.canOpen !== false;
    const statusClass = isOpen ? "is-open" : isDone ? "is-done" : "is-locked";

    return `
      <article class="plan-acc ${statusClass}" data-plan-step="${step}">
        <button
          type="button"
          class="plan-acc__header"
          data-plan-open="${step}"
          ${!canOpen && !isOpen ? "disabled" : ""}
          aria-expanded="${isOpen ? "true" : "false"}"
        >
          <span class="plan-acc__step ${isDone && !isOpen ? "is-done" : ""}">${
            isDone && !isOpen ? "✓" : step
          }</span>
          <span class="plan-acc__titles">
            <span class="plan-acc__title">${title}</span>
            ${
              !isOpen
                ? `<span class="plan-acc__summary">${summary}</span>`
                : `<span class="plan-acc__hint">${opts.hint || "Jetzt ausfüllen"}</span>`
            }
          </span>
          <span class="plan-acc__chevron" aria-hidden="true">${isOpen ? "▾" : "▸"}</span>
        </button>
        ${isOpen ? `<div class="plan-acc__body">${bodyHtml}</div>` : ""}
      </article>`;
  }

  function renderSuggestionBanner(ui) {
    const s = state.suggestion;
    if (!s || state.editingEntryId || state.existingEntry) return "";
    if (state.suggestionApplied) {
      return `
        <div class="plan-suggest plan-suggest--on">
          <p><strong>Vorschlag übernommen</strong> – aus deiner letzten Reflexion in ${ui.escapeHtml(s.subject)}. Du kannst alles noch ändern.</p>
        </div>`;
    }
    return `
      <div class="plan-suggest">
        <div class="plan-suggest__copy">
          <p class="plan-suggest__eyebrow">Aus deiner letzten Reflexion</p>
          <p class="plan-suggest__text">
            ${ui.escapeHtml(s.whatGoalText || "Dein letztes Ziel")}
            ${s.nextStepLabel ? ` → <strong>${ui.escapeHtml(s.nextStepLabel)}</strong>` : ""}
          </p>
        </div>
        <div class="plan-suggest__actions">
          <button type="button" class="today-app-btn" id="planApplySuggestion">Übernehmen</button>
          <button type="button" class="today-app-btn today-app-btn--ghost" id="planDismissSuggestion">Neu starten</button>
        </div>
      </div>`;
  }

  function applySuggestion() {
    const s = state.suggestion;
    if (!s) return;
    if (s.whatGoalId && state.whatGoalOptions.some((g) => String(g.id) === String(s.whatGoalId))) {
      state.whatGoalId = s.whatGoalId;
    }
    if (s.selectedLevel) state.selectedLevel = s.selectedLevel;
    syncLevelGoalText();
    refreshHowGoals();
    if (s.detailsHint) state.detailsText = s.detailsHint.slice(0, 100);
    state.suggestionApplied = true;
    syncActiveStep();
    render();
  }

  function renderMeinWegZumZiel(ui) {
    const V = window.LogbuchVisuals;
    if (!V || !state.whatGoalId || !state.selectedLevel) return "";

    return `
      <div class="way-to-goal">
        <p class="way-to-goal__intro">Wähle aus, <strong>wie</strong> du heute arbeiten willst.</p>
        ${renderStartSection(ui)}
        ${renderWorkSection(ui)}
        ${renderPlanBSection(ui)}
      </div>`;
  }

  function renderStartSection(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    const topic = topicStrategiesForSelection();
    return `
      <section class="way-section way-section--start way-section--embedded">
        <header class="way-section__head">
          <h4 class="way-section__title">Wie erreiche ich das?</h4>
          <p class="way-section__hint">eine Auswahl</p>
        </header>
        <p class="way-to-goal__intro">${
          topic.length
            ? "Zuerst die Strategien zum Unterthema, danach die Wie-Ziele fürs Fach. Allgemeine Karten nur als Ergänzung."
            : "Wähle ein Wie-Ziel fürs Fach. Allgemeine Karten nur als Ergänzung."
        }</p>
        ${V.strategyTileGrid(startGoalTiles(), state.startGoals, "data-start-goal", { multi: false })}
      </section>`;
  }

  function renderWorkSection(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    return `
      <section class="way-section way-section--work way-section--embedded">
        <header class="way-section__head">
          <h4 class="way-section__title">Arbeitsweise</h4>
          <p class="way-section__hint">eine Auswahl</p>
        </header>
        <p class="way-to-goal__intro">Wie willst du während der Stunde arbeiten, zum Beispiel „Kein Handy“?</p>
        ${V.strategyTileGrid(arbeitGoalTiles(), state.workGoals, "data-work-goal", { multi: false })}
      </section>`;
  }

  /** Kompakte Personenwahl – auf jedem Schritt im Ein-Tablet-Modus. */
  function renderSharedHandoffStrip(ui) {
    if (!isSharedGroupDevice() || !state.groupContext?.hasGroup) return "";
    const members = groupMembers();
    if (members.length < 2) return "";
    const handoff = currentHandoffMember();
    const handoffPending = handoff && !memberPlanPhaseDone(handoff);
    const handoffAbsent = handoff && memberIsAbsent(handoff) && !memberHasPlan(handoff);
    const absentName = handoff?.displayName || "Person";
    return `
      <div class="plan-handoff-strip" role="group" aria-label="Person am Tablet">
        <p class="plan-handoff-strip__label">Am Tablet</p>
        <div class="plan-handoff-strip__row">
          ${members
            .map((m) => {
              const active = Number(m.userId) === Number(state.handoffUserId);
              const absent = memberIsAbsent(m);
              const done = memberHasPlan(m);
              const phaseDone = done || absent;
              const suffix = done ? " ✓" : absent ? " · fehlt" : "";
              return `<button type="button" class="plan-handoff-strip__btn${active ? " is-active" : ""}${
                done ? " is-done" : ""
              }${absent && !done ? " is-absent" : ""}" data-plan-handoff="${ui.escapeHtml(
                String(m.userId)
              )}" aria-pressed="${active ? "true" : "false"}">${ui.escapeHtml(
                m.displayName || "Person"
              )}${suffix}</button>`;
            })
            .join("")}
        </div>
        ${
          handoffPending
            ? `<button type="button" class="plan-handoff-strip__absent" data-plan-absent="${ui.escapeHtml(
                String(handoff.userId)
              )}" ${state.absentSaving ? "disabled" : ""}>${
                state.absentSaving
                  ? "Speichern…"
                  : `${ui.escapeHtml(absentName)} fehlt / nicht da`
              }</button>`
            : handoffAbsent
              ? `<button type="button" class="plan-handoff-strip__absent plan-handoff-strip__absent--undo" data-plan-absent="${ui.escapeHtml(
                  String(handoff.userId)
                )}" data-plan-absent-undo="1" ${state.absentSaving ? "disabled" : ""}>${
                  state.absentSaving ? "Speichern…" : "Wieder da – Ziel setzen"
                }</button>`
              : ""
        }
        <p class="plan-handoff-strip__hint">Andere Person tippen = Tablet weitergeben · Fehlt = ohne Ziel weiter</p>
      </div>
      <style>
        .plan-handoff-strip{margin:0 0 14px;padding:12px;border-radius:14px;border:1px solid rgba(242, 196, 0,.45);background:rgba(8,10,18,.55)}
        .plan-handoff-strip__label{margin:0 0 8px;font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#ffffff}
        .plan-handoff-strip__row{display:flex;flex-wrap:wrap;gap:8px}
        .plan-handoff-strip__btn{min-height:44px;padding:8px 14px;border-radius:12px;border:2px solid rgba(148,163,184,.4);background:rgba(15,23,42,.45);color:#cbd5e1;font-weight:800;font-size:.95rem;cursor:pointer}
        .plan-handoff-strip__btn.is-active{border-color:#f2c400;background:linear-gradient(145deg,rgba(14,116,144,.95),rgba(8,10,18,.98));color:#fff;box-shadow:0 0 0 2px rgba(242, 196, 0,.3)}
        .plan-handoff-strip__btn.is-done:not(.is-active){border-color:rgba(52,211,153,.55);color:#a7f3d0}
        .plan-handoff-strip__btn.is-absent:not(.is-active){border-color:rgba(251,191,36,.55);color:#fde68a}
        .plan-handoff-strip__absent{display:block;width:100%;margin:10px 0 0;min-height:44px;padding:8px 14px;border-radius:12px;border:2px dashed rgba(251,191,36,.65);background:rgba(69,26,3,.35);color:#fde68a;font-weight:800;font-size:.92rem;cursor:pointer}
        .plan-handoff-strip__absent--undo{border-style:solid;border-color:rgba(52,211,153,.55);background:rgba(6,78,59,.28);color:#a7f3d0}
        .plan-handoff-strip__absent:disabled{opacity:.55;cursor:wait}
        .plan-handoff-strip__hint{margin:8px 0 0;font-size:.78rem;color:#94a3b8}
      </style>`;
  }

  function renderControlSection(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    const isPhysik = subjectKey() === "physik";
    return `
      <section class="way-section way-section--control way-section--embedded">
        <header class="way-section__head">
          <h4 class="way-section__title">Ich kontrolliere so</h4>
          <p class="way-section__hint">1 bis 3 Auswahlen</p>
        </header>
        <p class="way-to-goal__intro">${
          isPhysik
            ? "Woran merkst du, dass Versuch und Vermutung zusammenpassen?"
            : "Woran merkst du, dass du auf dem Weg bist?"
        }</p>
        ${V.strategyTileGrid(controlGoalTiles(), state.controlGoals, "data-control-goal", { multi: true, max: 3 })}
      </section>`;
  }

  function renderPlanBSection(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    const isPhysik = subjectKey() === "physik";
    return `
      <section class="way-section way-section--planb way-section--embedded">
        <header class="way-section__head">
          <h4 class="way-section__title">Plan B, wenn ich hänge</h4>
          <p class="way-section__hint">bis 3 Auswahlen · optional</p>
        </header>
        <p class="way-to-goal__intro">${
          isPhysik
            ? "Hilfekarten, Partner oder Versuch neu ansetzen?"
            : "Was machst du, wenn du feststeckst?"
        }</p>
        ${V.strategyTileGrid(planBTilesAll(), state.planBStrategies, "data-plan-b", { multi: true, max: 3 })}
      </section>`;
  }

  function renderLevelTiles(ui) {
    const V = window.LogbuchVisuals;
    if (!V || !state.whatGoalId) return "";
    const tiles = state.levelOptions.map((o) => ({
      value: o.value,
      ...(LEVEL_TILE_META[o.value] || {
        title: o.label,
        desc: "Level wählen",
        icon: "◆",
        accent: "#f2c400"
      })
    }));
    return ui.fieldWrap(
      ui.fieldLabel("Auf welchem Level arbeitest du?", { required: true }),
      `<div class="level-tile-grid">${V.strategyTileGrid(tiles, state.selectedLevel, "data-level")}</div>`
    );
  }

  function renderStrategyLoadout(ui) {
    return renderMeinWegZumZiel(ui);
  }

  function confidenceScale() {
    const fromConst = C()?.CONFIDENCE_SCALE;
    if (Array.isArray(fromConst) && fromConst.length) return fromConst;
    return [
      { value: 1, label: "Ich weiß noch nicht, wie das geht" },
      { value: 2, label: "Ich brauche noch Hilfe" },
      { value: 3, label: "Mit Beispiel schaffe ich es" },
      { value: 4, label: "Ich schaffe es meist allein" },
      { value: 5, label: "Ich kann es jemandem erklären" }
    ];
  }

  function confidenceLabel(value) {
    const hit = confidenceScale().find((item) => Number(item.value) === Number(value));
    return hit?.label || "";
  }

  function renderConfidenceCards(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    return ui.fieldWrap(
      ui.fieldLabel("Wie sicher fühlst du dich vorher?", { required: true }),
      V.confidenceSelector(
        confidenceScale().map((item) => ({
          value: item.value,
          label: item.label,
          icon: String(item.value),
          accent: Number(item.value) <= 2 ? "#f472b6" : Number(item.value) >= 5 ? "#22c55e" : "#f2c400"
        })),
        state.confidenceBefore
      )
    );
  }

  function renderSocialTiles(ui) {
    const V = window.LogbuchVisuals;
    if (!V) return "";
    const tiles = socialFormOptions().map((opt) => ({
      value: opt.value,
      title: opt.label.replace(" (Operator/Street Legend)", ""),
      desc: opt.disabled ? "Noch gesperrt" : "Sozialform wählen",
      icon: "◉",
      accent: "#f2c400",
      disabled: opt.disabled
    }));
    return ui.fieldWrap(
      ui.fieldLabel("Sozialform", { optional: true }),
      V.strategyTileGrid(
        tiles.filter((t) => !t.disabled),
        state.socialForm,
        "data-social-form"
      )
    );
  }

  function overviewTitles(raw, allowed, tileFn) {
    const parts = parseMulti(raw, allowed);
    if (parts.length) return parts.map((p) => tileFn(p).title);
    const text = String(raw || "").trim();
    return text ? [text] : [];
  }

  function overviewTileHtml(ui, { label, value, chips, accent, wide }) {
    const hasChips = Array.isArray(chips) && chips.length;
    const text = String(value || "").trim();
    if (!hasChips && !text) return "";
    return `
      <article class="plan-overview-tile${wide ? " plan-overview-tile--wide" : ""}" style="--accent:${accent || "#f2c400"}">
        <p class="plan-overview-tile__label">${ui.escapeHtml(label)}</p>
        ${
          hasChips
            ? `<div class="plan-overview-tile__chips">${chips
                .map((c) => `<span class="plan-overview-chip">${ui.escapeHtml(c)}</span>`)
                .join("")}</div>`
            : `<p class="plan-overview-tile__value">${ui.escapeHtml(text)}</p>`
        }
      </article>`;
  }

  function renderReadonlyHero(ui, dateLabel, entry) {
    const chips = [dateLabel, entry.timeslot, entry.subject].filter(Boolean);
    const today = window.LogbuchDate?.berlinTodayIso?.() || "";
    const entryDate = String(entry?.date || state.date || "").slice(0, 10);
    const closed = !!(
      entry?.hasReflection ||
      entry?.has_reflection ||
      (entry?.canEdit === false && today && entryDate === today)
    );
    const locked = entry?.canEdit === false;
    const otherDay = !!(today && entryDate && entryDate !== today);
    const eyebrow = closed
      ? "Abgeschlossen · nur Ansicht"
      : otherDay
        ? "Ziel für diesen Tag"
        : locked
          ? "Nur Ansicht"
          : "Tagesziel gesetzt";
    const meta = closed
      ? "Nach dem Tagesabschluss festgehalten – nicht mehr änderbar."
      : otherDay
        ? "Gespeichert – du siehst hier Datum, Fach, Mission und Stufe."
        : locked
          ? "Dieses Tagesziel kann gerade nicht geändert werden."
          : "Gespeichert – du kannst heute noch daran arbeiten.";
    return `
      <article class="plan-app-hero plan-app-hero--compact plan-app-hero--plan" data-kachel="zielsetzung">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="plan-app-hero__content">
          <div class="plan-app-hero__icon hub-line-icon-wrap" aria-hidden="true">
            <svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </div>
          <div class="plan-app-hero__copy">
            <p class="plan-app-hero__eyebrow">${eyebrow}</p>
            <h2 class="plan-app-hero__title">${state.practice ? "Dein Übungsziel" : "Dein Tagesziel"}</h2>
            <p class="plan-app-hero__meta">${meta}</p>
            ${
              chips.length
                ? `<div class="plan-app-hero__chips">${chips
                    .map((c) => `<span class="plan-app-hero__chip">${ui.escapeHtml(c)}</span>`)
                    .join("")}</div>`
                : ""
            }
          </div>
        </div>
      </article>`;
  }

  function savedGoalFacts(ui, entry, dateLabel) {
    const mission = entry.level_goal_text || entry.what_goal_text || "Dein Tagesziel";
    const stage =
      entry.level_label ||
      (entry.selected_level === "rookie"
        ? "Rookie"
        : entry.selected_level === "operator"
          ? "Operator"
          : entry.selected_level === "street_legend"
            ? "Street Legend"
            : entry.selected_level || "–");
    return `
      <section class="plan-saved-goal" aria-label="Gespeichertes Ziel">
        <p class="plan-saved-goal__kicker">${state.justSavedGoal ? "Gerade gespeichert" : "Dein Ziel"}</p>
        <dl class="plan-saved-goal__list">
          <div><dt>Datum</dt><dd>${ui.escapeHtml(dateLabel || "–")}</dd></div>
          <div><dt>Fach</dt><dd>${ui.escapeHtml(entry.subject || "–")}</dd></div>
          <div><dt>Mission</dt><dd>${ui.escapeHtml(mission)}</dd></div>
          <div><dt>Stufe</dt><dd>${ui.escapeHtml(stage)}</dd></div>
        </dl>
      </section>`;
  }

  function renderExistingEntry(ui, dateLabel) {
    const e = state.existingEntry;
    const rec = window.LogbuchRecommend;
    const workGoals = rec?.parseList ? rec.parseList(e.work_goals) : Array.isArray(e.work_goals) ? e.work_goals : [];
    const workTitles = workGoals.map((g) => arbeitTile(g).title);
    const planBRaw = e.plan_b_strategy_text || "";
    const planBTitles = overviewTitles(planBRaw, PLAN_B_ALL(), planBTile);
    const planBShown = planBTitles.length ? planBTitles : planBRaw ? [planBRaw] : [];
    const learn = rec?.learnStrategy ? rec.learnStrategy(e) : "";
    const learnTitle = learn ? shortLearnTitle(learn) : "";
    const details = String(e.details_text || e.freitext || "").trim();
    const mission = e.level_goal_text || "";

    const factTiles = [
      overviewTileHtml(ui, { label: "Fach", value: e.subject, accent: "#f2c400" }),
      overviewTileHtml(ui, { label: "Unterthema", value: e.what_goal_text, accent: "#f2c400" }),
      ...(e.role_goal_text
        ? [
            overviewTileHtml(ui, {
              label: e.role_goal_role_name ? `Was-Ziel (${e.role_goal_role_name})` : "Was-Ziel zur Rolle",
              value: e.role_goal_text,
              accent: "#f2c400"
            })
          ]
        : mission
          ? [
              overviewTileHtml(ui, {
                label: "Was-Ziel",
                value: mission,
                accent: "#f2c400"
              })
            ]
          : []),
      overviewTileHtml(ui, {
        label: "Nachweis",
        value: e.checkpoint_title || "Kein kommender Nachweis",
        accent: "#f59e0b"
      })
    ]
      .filter(Boolean)
      .join("");

    const pathTiles = [
      overviewTileHtml(ui, { label: "Lernstrategie", value: learnTitle, accent: "#f2c400" }),
      overviewTileHtml(ui, { label: "Arbeitsweise", chips: workTitles, accent: "#f2c400" }),
      overviewTileHtml(ui, { label: "Plan B", chips: planBShown, accent: "#f59e0b" }),
      overviewTileHtml(ui, {
        label: "Sozialform",
        value: e.social_form ? labelForSocialForm(e.social_form) : "",
        accent: "#f2c400"
      }),
      overviewTileHtml(ui, {
        label: "Sicherheit vorher",
        value:
          e.confidence_before != null
            ? `${e.confidence_before} · ${confidenceLabel(e.confidence_before)}`
            : "",
        accent: "#34d399"
      })
    ]
      .filter(Boolean)
      .join("");

    const recLine = learningRecLine();
    return `
      <div class="plan-overview">
        ${savedGoalFacts(ui, e, dateLabel)}
        ${renderReadonlyHero(ui, dateLabel, e)}
        ${
          recLine
            ? `<p class="plan-app-hero__meta">Nächster Lernschritt: ${ui.escapeHtml(recLine)}</p>`
            : ""
        }
        ${
          mission
            ? `<article class="plan-overview-mission">
                <p class="plan-overview-mission__kicker">Ich arbeite an diesem Ziel</p>
                <h3 class="plan-overview-mission__title">${ui.escapeHtml(mission)}</h3>
                ${
                  details
                    ? `<p class="plan-overview-mission__detail">${ui.escapeHtml(details)}</p>`
                    : ""
                }
              </article>`
            : ""
        }
        ${factTiles ? `<div class="plan-overview-grid">${factTiles}</div>` : ""}
        ${
          pathTiles
            ? `<section class="plan-overview-path">
                <p class="plan-overview-path__title">Dein Weg</p>
                <div class="plan-overview-grid plan-overview-grid--path">${pathTiles}</div>
              </section>`
            : ""
        }
        ${ui.btnGhost(state.practice ? "Zurück zu Üben" : "Zurück zu Mein Tag", "planBackBtn", "today-app-btn today-app-btn--ghost")}
      </div>`;
  }

  function pickedCheckpoint() {
    if (!state.checkpoints.length) return state.nextCheckpoint;
    return (
      state.checkpoints.find((c) => String(c.id) === String(state.selectedCheckpointId)) ||
      state.nextCheckpoint
    );
  }

  function renderGoalStepCard(step, title, bodyHtml, wide = false) {
    return `
      <article class="goal-step-card ${wide ? "goal-step-card--wide" : ""}">
        <header class="goal-step-card__head">
          <span class="goal-step-card__step">${step}</span>
          <h3 class="goal-step-card__title">${title}</h3>
        </header>
        <div class="goal-step-card__body">${bodyHtml}</div>
      </article>`;
  }

  function renderLevelChips(ui) {
    return renderLevelTiles(ui);
  }

  function renderHowGoalChips(ui) {
    return "";
  }

  function renderSocialChips(ui) {
    return renderSocialTiles(ui);
  }

  function renderConfidenceSegments(ui) {
    return renderConfidenceCards(ui);
  }

  function renderPlanSummaryContent(ui) {
    if (!step1Complete() && !step2Complete()) {
      return `<p class="plan-summary-empty">Dein Ziel wächst hier mit – Schritt für Schritt.</p>`;
    }

    const arbeitLines = state.workGoals.map((goal) => {
      const tile = arbeitTile(goal);
      return tile.title;
    });

    const controlLines = state.controlGoals.map((g) => {
      const tile = allControlTiles().find((t) => t.value === g);
      return tile?.desc || `Ich kontrolliere: ${controlLabel(g)}`;
    });

    const wegLines = [
      ...arbeitLines.map((line) => `Ich arbeite: ${line}`),
      ...controlLines
    ].filter(Boolean);

    const groupRole = groupRoleSummary();
    return `
      <div class="mission-summary">
        ${
          groupRole
            ? `<div class="mission-summary__block">
          <p class="mission-summary__label">Meine Gruppenrolle</p>
          <p class="mission-summary__value"><strong>${ui.escapeHtml(groupRole.roleText)}</strong>${
            groupRole.person ? ` · ${ui.escapeHtml(groupRole.person)}` : ""
          }</p>
        </div>`
            : ""
        }
        ${
          state.subject
            ? `<div class="mission-summary__block">
          <p class="mission-summary__label">Fach${state.whatGoalText ? " · Unterthema" : ""}</p>
          <p class="mission-summary__value">${ui.escapeHtml(
            [state.subject, state.whatGoalText].filter(Boolean).join(" · ")
          )}</p>
        </div>`
            : ""
        }
        ${
          selectedRoleGoal()
            ? `<div class="mission-summary__block">
          <p class="mission-summary__label">Was-Ziel zur Rolle</p>
          <p class="mission-summary__value">${ui.escapeHtml(selectedRoleGoal().text)}</p>
        </div>`
            : state.levelGoalText
              ? `<div class="mission-summary__block">
          <p class="mission-summary__label">Was-Ziel</p>
          <p class="mission-summary__value">${ui.escapeHtml(state.levelGoalText)}</p>
        </div>`
              : ""
        }
        ${
          wegLines.length
            ? `<div class="mission-summary__block">
          <p class="mission-summary__label">Mein Weg zum Ziel</p>
          <ul class="mission-summary__list">
            ${wegLines.map((line) => `<li>${ui.escapeHtml(line)}</li>`).join("")}
          </ul>
        </div>`
            : ""
        }
        ${
          state.planBStrategies.length
            ? `<div class="mission-summary__block">
                <p class="mission-summary__label">Mein Plan B</p>
                <p class="mission-summary__value">${ui.escapeHtml(joinMulti(state.planBStrategies))}</p>
              </div>`
            : ""
        }
        ${
          state.confidenceBefore != null
            ? `<div class="mission-summary__block">
                <p class="mission-summary__label">Sicherheitsgefühl</p>
                <p class="mission-summary__value">${ui.escapeHtml(String(state.confidenceBefore))} / 5</p>
              </div>`
            : ""
        }
        <div class="mission-summary__reward">
          <span class="mission-summary__reward-label">Belohnung</span>
          <span class="mission-summary__reward-value">${state.editingEntryId ? "Kein zusätzliches XP" : "+2 XP"}</span>
        </div>
      </div>`;
  }

  function renderPlanHero(ui, dateLabel) {
    const chips = [
      dateLabel,
      state.timeslot,
      state.subject
    ].filter(Boolean);

    return `
      <article class="plan-app-hero plan-app-hero--compact plan-app-hero--plan" data-kachel="zielsetzung">
        <span class="hub-tile-photo" aria-hidden="true"></span>
        <div class="plan-app-hero__content">
          <div class="plan-app-hero__icon hub-line-icon-wrap" aria-hidden="true">
            <svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </div>
          <div class="plan-app-hero__copy">
            <p class="plan-app-hero__eyebrow">${
              state.practice
                ? "Üben zu Hause · Fach selbst wählen"
                : isQuickGroup()
                  ? "Gruppe · ein Tablet"
                  : `Schritt ${Math.min(state.activeStep, PLAN_ASK_STEPS)} von ${PLAN_ASK_STEPS} · Planen`
            }</p>
            <h2 class="plan-app-hero__title">${state.practice ? "Übungsziel setzen" : "Tagesziel setzen"}</h2>
            <p class="plan-app-hero__meta">${
              state.practice
                ? "Wie in Mein Tag – aber du wählst das Fach selbst."
                : isQuickGroup()
                  ? "Kurz planen, Tablet weitergeben, los geht’s."
                  : "Eine Frage nach der anderen – so bleibt der Fokus klar."
            }</p>
            ${
              chips.length
                ? `<div class="plan-app-hero__chips">${chips
                    .map((c) => `<span class="plan-app-hero__chip">${ui.escapeHtml(c)}</span>`)
                    .join("")}</div>`
                : ""
            }
          </div>
        </div>
        <nav class="phase-rail" aria-label="Lernschritte">
          <span class="phase-rail__item is-active">1 · Tagesziel</span>
          <span class="phase-rail__item">2 · Check</span>
          <span class="phase-rail__item">3 · Abschluss</span>
        </nav>
      </article>`;
  }

  function renderCheckpointField(ui) {
    if (!state.checkpoints.length) {
      const fallbackMsg =
        state.goalSource === "levelplan_fallback"
          ? `<div class="logbuch-msg logbuch-msg-info" style="margin-top:8px">Kein Nachweis geplant – du kannst ein Ziel aus dem Levelplan wählen.</div>`
          : "";
      return ui.fieldWrap(
        ui.fieldLabel("Nachweis"),
        `<div class="plan-subject-locked">Kein Nachweis geplant.</div>${fallbackMsg}`
      );
    }

    if (state.checkpoints.length === 1) {
      const cp = state.checkpoints[0];
      return ui.fieldWrap(
        ui.fieldLabel("Nachweis"),
        `<div class="plan-subject-locked">${ui.escapeHtml(cp.label)}</div>`
      );
    }

    return ui.fieldWrap(
      ui.fieldLabel("Für welchen Nachweis arbeitest du?", { required: true }),
      ui.select(
        "selectedCheckpointId",
        state.checkpoints.map((c) => ({ value: c.id, label: c.label })),
        state.selectedCheckpointId,
        { phase: "plan", placeholder: "Nachweis wählen…" }
      )
    );
  }

  function renderGroupContextBanner(ui) {
    const gc = state.groupContext;
    if (!gc?.enabled) return "";
    if (!gc.hasGroup) {
      const params = new URLSearchParams({ subject: state.subject || gc.subject || "" });
      if (state.date) params.set("date", state.date);
      return `<div class="logbuch-msg logbuch-msg-info">
        Für dieses Fach ist Gruppenmodus an – bitte zuerst die <strong>Gruppe bilden</strong>.
        <button type="button" class="logbuch-link-btn" id="planGoGruppenmodus" data-query="${ui.escapeHtml(
          params.toString()
        )}">Zur Gruppenbildung</button>
      </div>`;
    }
    const names = (gc.members || [])
      .map((m) => m.displayName)
      .filter(Boolean)
      .join(", ");
    const shared = isSharedGroupDevice();
    const handoff = currentHandoffMember();
    const roles = planningTargetRoles()
      .map((r) => r.name)
      .filter(Boolean)
      .join(", ");
    return `<div class="logbuch-msg logbuch-msg-info">
      <strong>Gruppe</strong>${names ? `: ${ui.escapeHtml(names)}` : ""}.
      ${
        shared
          ? handoff
            ? ` Nacheinander am Tablet – jetzt: <strong>${ui.escapeHtml(handoff.displayName || "jemand")}</strong>.`
            : " Nacheinander am Tablet planen."
          : roles
            ? ` Rolle: <strong>${ui.escapeHtml(roles)}</strong>.`
            : " Als Nächstes: <strong>Rolle wählen</strong>."
      }
    </div>`;
  }

  function renderGroupRolePicker(ui) {
    const gc = state.groupContext;
    if (!gc?.enabled || !gc.hasGroup || gc.needsSetup) return "";
    const roles = gc.availableRoles || [];
    if (!roles.length) return "";
    const shared = isSharedGroupDevice();
    const handoff = currentHandoffMember();
    const activeIds = shared
      ? memberRoleIds(handoff)
      : new Set((gc.myRoles || []).map((r) => String(r.id)));
    const members = groupMembers();
    const handoffName = handoff?.displayName || "jemand";
    const doneCount = members.filter((m) => memberHasRole(m)).length;
    return `
      <style>
        .plan-group-roles{display:flex;flex-direction:column;gap:16px;margin:0 0 18px}
        .plan-group-nowbar{position:sticky;top:0;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 2px;padding:10px 12px;border-radius:12px;border:2px solid rgba(242, 196, 0,.75);background:rgba(8,10,18,.96);box-shadow:0 8px 20px rgba(0,0,0,.35)}
        .plan-group-nowbar__label{margin:0;font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#ffffff}
        .plan-group-nowbar__name{margin:2px 0 0;font-size:16px;font-weight:700;color:#f8fafc;line-height:1.25}
        .plan-group-nowbar__meta{margin:0;font-size:12px;color:#94a3b8;white-space:nowrap}
        .plan-group-section{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:16px;border:1px solid rgba(148,163,184,.28);background:rgba(15,23,42,.55)}
        .plan-group-section--roles{border-color:rgba(242, 196, 0,.4);background:linear-gradient(160deg,rgba(8,10,18,.55),rgba(15,23,42,.5))}
        .plan-group-section__title{margin:0;font-size:15px;font-weight:700;line-height:1.45;color:#e2e8f0}
        .plan-group-section__hint{margin:0;font-size:13px;line-height:1.45;color:#94a3b8}
        .plan-group-member-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(148px,1fr))}
        .plan-group-member-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:72px;padding:14px 14px 12px;border-radius:14px;border:2px solid rgba(148,163,184,.4);background:rgba(15,23,42,.35);color:#94a3b8;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .plan-group-member-card__name{font-size:14px;font-weight:700;color:#cbd5e1;line-height:1.3}
        .plan-group-member-card__role{font-size:.75rem;color:#64748b;line-height:1.25}
        .plan-group-member-card__badge{position:absolute;top:8px;right:8px;width:22px;height:22px;border-radius:999px;display:grid;place-items:center;font-size:.75rem;font-weight:800;background:rgba(15,23,42,.7);border:1px solid rgba(148,163,184,.35);color:#94a3b8}
        .plan-group-member-card:not(.is-active){opacity:.72}
        .plan-group-member-card.is-active{opacity:1;border-color:#f2c400;background:linear-gradient(145deg,rgba(14,116,144,.95),rgba(8,10,18,.98));color:#ecfeff;box-shadow:0 0 0 2px rgba(242, 196, 0,.35),0 10px 24px rgba(0,0,0,.35);transform:scale(1.02)}
        .plan-group-member-card.is-active .plan-group-member-card__name{color:#fff;font-size:14px}
        .plan-group-member-card.is-active .plan-group-member-card__role{color:#ffffff}
        .plan-group-member-card.is-active .plan-group-member-card__badge{background:#f2c400;border-color:#ffffff;color:#082f49}
        .plan-group-member-card.is-done:not(.is-active){border-color:rgba(52,211,153,.55);background:rgba(6,78,59,.28)}
        .plan-group-member-card.is-done:not(.is-active) .plan-group-member-card__name{color:#a7f3d0}
        .plan-group-member-card.is-done:not(.is-active) .plan-group-member-card__badge{border-color:rgba(52,211,153,.55);color:#6ee7b7}
        .plan-group-member-card.is-absent:not(.is-active){border-color:rgba(251,191,36,.55);background:rgba(69,26,3,.28)}
        .plan-group-member-card.is-absent:not(.is-active) .plan-group-member-card__name{color:#fde68a}
        .plan-group-member-card.is-absent:not(.is-active) .plan-group-member-card__badge{border-color:rgba(251,191,36,.55);color:#fbbf24}
        .plan-group-role-grid{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));margin-top:2px}
        .plan-group-role-tile{display:grid;gap:4px;text-align:left;padding:12px;border-radius:12px;border:2px solid rgba(242, 196, 0,.35);background:rgba(8,10,18,.45);color:inherit;cursor:pointer}
        .plan-group-role-tile strong{font-size:14px;line-height:1.3}
        .plan-group-role-tile span,.plan-group-role-tile em{font-size:.8rem;color:#94a3b8;font-style:normal}
        .plan-group-role-tile.is-active{border-color:#f2c400;box-shadow:0 0 0 2px rgba(242, 196, 0,.35);background:rgba(8,10,18,.85);color:#ecfeff}
        .plan-group-role-tile:disabled{opacity:.6;cursor:wait}
        .plan-group-topic-section{margin-top:4px;padding-top:14px;border-top:1px solid rgba(148,163,184,.22)}
      </style>
      <div class="plan-group-roles">
        ${
          shared
            ? `<div class="plan-group-nowbar" role="status" aria-live="polite">
                <div>
                  <p class="plan-group-nowbar__label">Wer ist jetzt dran?</p>
                  <p class="plan-group-nowbar__name">${ui.escapeHtml(handoffName)}</p>
                </div>
                <p class="plan-group-nowbar__meta">${doneCount}/${members.length} mit Rolle</p>
              </div>
              <section class="plan-group-section" aria-label="Person wählen">
                <p class="plan-group-section__title">1. Wer füllt jetzt aus?</p>
                <p class="plan-group-section__hint">Nach dem Speichern kommt der Hinweis zum Weitergeben.</p>
                <div class="plan-group-member-grid" role="group" aria-label="Gruppenteilnehmer">
                  ${members
                    .map((m) => {
                      const absent = memberIsAbsent(m);
                      const planDone = memberHasPlan(m);
                      const done = memberHasRole(m) || planDone || absent;
                      const active = Number(m.userId) === Number(state.handoffUserId);
                      const roleLabel = memberRoleNames(m).join(", ");
                      const name = m.displayName || "Person";
                      const statusLabel = planDone
                        ? "Tagesziel fertig"
                        : absent
                          ? "Fehlt heute"
                          : active
                            ? "Jetzt am Tablet"
                            : roleLabel
                              ? roleLabel
                              : "Noch keine Rolle";
                      return `<button type="button"
                        class="plan-group-member-card ${active ? "is-active" : ""} ${
                          planDone ? "is-done" : ""
                        }${absent && !planDone ? " is-absent" : ""}"
                        data-plan-handoff="${ui.escapeHtml(String(m.userId))}"
                        aria-pressed="${active ? "true" : "false"}"
                        aria-label="${ui.escapeHtml(name)}${active ? " – jetzt dran" : ""}${
                          absent ? " – fehlt" : done ? " – fertig" : ""
                        }">
                        <span class="plan-group-member-card__badge" aria-hidden="true">${
                          active ? "✓" : planDone ? "●" : absent ? "–" : ""
                        }</span>
                        <span class="plan-group-member-card__name">${ui.escapeHtml(name)}</span>
                        <span class="plan-group-member-card__role">${ui.escapeHtml(statusLabel)}</span>
                      </button>`;
                    })
                    .join("")}
                </div>
              </section>`
            : ""
        }
        <section class="plan-group-section plan-group-section--roles" aria-label="Rolle wählen">
          <p class="plan-group-section__title">${
            shared ? `2. Rolle für ${ui.escapeHtml(handoffName)}` : "Gruppenrolle"
          } <span class="req">*</span></p>
          <p class="plan-group-section__hint">Gleiche Rolle für mehrere Personen ist ok.</p>
          <div class="plan-group-role-grid">
            ${roles
              .map((role) => {
                const active = activeIds.has(String(role.id));
                const holders = (role.holders || [])
                  .map((h) => h.displayName)
                  .filter(Boolean)
                  .join(", ");
                const desc = shortRoleDescription(role.description || role.name);
                return `
                <button type="button"
                  class="plan-group-role-tile ${active ? "is-active" : ""}"
                  data-plan-role-pick="${ui.escapeHtml(String(role.id))}"
                  data-claim="${active ? "0" : "1"}"
                  ${state.roleSaving ? "disabled" : ""}>
                  <strong>${ui.escapeHtml(role.name)}</strong>
                  ${desc ? `<span>${ui.escapeHtml(desc)}</span>` : ""}
                  <em>${
                    holders
                      ? ui.escapeHtml(holders)
                      : active
                        ? shared
                          ? "Gewählt"
                          : "Du"
                        : "Tippen"
                  }</em>
                </button>`;
              })
              .join("")}
          </div>
        </section>
      </div>`;
  }

  function primaryLearning() {
    return (
      window.LogbuchRecommend?.primaryRec(state.nextStepsBySubject, state.hasGoalsBySubject) || null
    );
  }

  function learningRecLine() {
    return window.LogbuchRecommend?.recLine(primaryLearning()) || "";
  }

  function recommendedGoal() {
    const primary = primaryLearning();
    const step =
      primary && String(primary.subject || "") === String(state.subject || "")
        ? primary
        : state.nextStep;
    if (!step?.goalId || step.done) return null;
    return (state.whatGoalOptions || []).find((g) => String(g.id) === String(step.goalId)) || null;
  }

  function lastWorkedGoal() {
    const last = state.lastWorked;
    if (!last?.goalId) return null;
    const goal = (state.whatGoalOptions || []).find((g) => String(g.id) === String(last.goalId)) || null;
    if (!goal) return null;
    if ((goal.planGroup || "aktuell") !== "aktuell") return null;
    return goal;
  }

  function groupedSelfSelectHtml(ui) {
    const groups = [
      { id: "aktuell", label: "Aktuelles Thema" },
      { id: "vorbereitung", label: "Vorbereitung Klassenarbeit" },
      { id: "wiederholung", label: "Wiederholung" }
    ];
    const opts = state.whatGoalOptions || [];
    return groups
      .map((group) => {
        const items = opts.filter((g) => (g.planGroup || "aktuell") === group.id);
        if (!items.length) return "";
        const tiles = items.map((g) => ({
          value: g.id,
          label: g.levelCheckName ? `${g.levelCheckName} · ${g.text}` : g.text
        }));
        return `
          <p class="way-to-goal__intro">${ui.escapeHtml(group.label)}</p>
          ${quickOptList(ui, tiles, "data-what-goal", (it) => String(it.value) === String(state.whatGoalId))}`;
      })
      .join("");
  }

  function renderWhatGoalTiles(ui) {
    const opts = whatGoalSelectOptions();
    if (!opts.length) return whatGoalMessage(ui);
    const rec = recommendedGoal();
    const last = lastWorkedGoal();
    const recActive = rec && String(state.whatGoalId) === String(rec.id);
    const lastActive = last && String(state.whatGoalId) === String(last.id);
    const showList = state.selfSelectOpen || state.pathChoice === "selbst";
    return `
      <p class="way-to-goal__intro">Was möchtest du heute können?</p>
      <div class="pq-list">
        ${
          rec
            ? `<button type="button" class="pq-opt${recActive ? " is-active" : ""}" data-plan-path="empfohlen" data-what-goal="${ui.escapeHtml(String(rec.id))}">
                <span class="pq-opt__mark" aria-hidden="true">✓</span>
                <span><strong>Empfohlen:</strong> ${ui.escapeHtml(rec.text)}<br><small>${ui.escapeHtml(
                  (primaryLearning()?.subject === state.subject
                    ? primaryLearning()?.reason
                    : state.nextStep?.reason) || ""
                )}</small></span>
              </button>`
            : ""
        }
        ${
          last
            ? `<button type="button" class="pq-opt${lastActive ? " is-active" : ""}" data-plan-path="weiter" data-what-goal="${ui.escapeHtml(String(last.id))}">
                <span class="pq-opt__mark" aria-hidden="true">✓</span>
                <span><strong>Weitermachen:</strong> ${ui.escapeHtml(last.text)}</span>
              </button>`
            : ""
        }
        <button type="button" class="pq-opt${showList ? " is-active" : ""}" data-plan-path="selbst">
          <span class="pq-opt__mark" aria-hidden="true">✓</span>
          <span><strong>Selbst auswählen</strong></span>
        </button>
      </div>
      ${state.otherChoiceHint ? `<p class="logbuch-msg logbuch-msg-info">${ui.escapeHtml(state.otherChoiceHint)}</p>` : ""}
      ${showList ? groupedSelfSelectHtml(ui) : ""}`;
  }

  function renderRoleGoalTiles(ui) {
    const opts = state.roleWasGoalOptions || [];
    const multiRole = new Set(opts.map((g) => g.roleName).filter(Boolean)).size > 1;
    const items = opts.map((g) => ({
      value: g.id,
      label: multiRole && g.roleName ? `${g.roleName}: ${g.text}` : g.text
    }));
    const V = window.LogbuchVisuals;
    const tiles = items.map((o, i) => ({
      value: o.value,
      title: o.label,
      desc: "Was-Ziel zur Rolle",
      icon: "◈",
      accent: ["#f2c400", "#f2c400", "#f472b6", "#f2c400"][i % 4]
    }));
    if (V?.strategyTileGrid) {
      return `
        <p class="way-to-goal__intro">Was übernimmst du in deiner Rolle?</p>
        ${V.strategyTileGrid(tiles, state.roleGoalId, "data-role-goal", { multi: false })}`;
    }
    return quickOptList(ui, items, "data-role-goal", (it) =>
      String(it.value) === String(state.roleGoalId)
    );
  }

  function renderRoleGoalField(ui) {
    if (!roleGoalRequired() || !groupRoleComplete()) return "";
    const roles = planningTargetRoles()
      .map((r) => r.name)
      .filter(Boolean);
    const label = roles.length === 1 ? `Was-Ziel für ${roles[0]}` : "Was-Ziel zu deiner Rolle";
    if (!state.whatGoalId) {
      return ui.fieldWrap(
        ui.fieldLabel(label, { required: true }),
        `<div class="plan-subject-locked">Erst Unterthema wählen.</div>`
      );
    }
    return ui.fieldWrap(
      ui.fieldLabel(label, { required: true }),
      renderRoleGoalTiles(ui),
      "Was übernimmst du in deiner Rolle in dieser Stunde?"
    );
  }

  /** Mehrere Themen im zugewiesenen Levelplan: Thema vor das Unterthema setzen. */
  function whatGoalSelectOptions() {
    const options = state.whatGoalOptions || [];
    const topicIds = new Set(
      options.map((g) => g.levelCheckId).filter((id) => id != null && id !== "")
    );
    const showTopic = topicIds.size > 1;
    return options.map((g) => ({
      value: g.id,
      label:
        showTopic && g.levelCheckName && g.source !== "group_role"
          ? `${g.levelCheckName} · ${g.text}`
          : g.text
    }));
  }

  function whatGoalMessage(ui) {
    if (state.whatGoalOptions.length) return "";
    if (state.goalSource === "checkpoint_empty") {
      return ui.msg("Für diesen Nachweis wurden noch keine Ziele hinterlegt.");
    }
    if (state.goalSource === "levelplan_fallback") {
      return ui.msg(
        "Kein kommender Nachweis gefunden. Wähle ein Ziel aus dem Levelplan."
      );
    }
    if (!state.hasClass) {
      return ui.msg("Dir ist noch keine Klasse zugeordnet.");
    }
    return `
      <div class="logbuch-msg logbuch-msg-info">Für dieses Fach sind noch keine Ziele angelegt.</div>
      <button type="button" class="today-app-btn today-app-btn--ghost" id="planBackBtn">Zurück</button>`;
  }

  function restoreRoleGoalSelection(entry) {
    const opts = state.roleWasGoalOptions || [];
    if (!opts.length) return;
    const entryId = entry?.role_goal_id ?? state.roleGoalId;
    if (entryId != null && opts.some((g) => String(g.id) === String(entryId))) {
      state.roleGoalId = entryId;
      return;
    }
    const text = String(entry?.role_goal_text || state._editRoleGoalText || "").trim();
    if (text) {
      const byText = opts.find((g) => String(g.text || "").trim() === text);
      if (byText) {
        state.roleGoalId = byText.id;
        return;
      }
    }
    if (opts.length === 1) state.roleGoalId = opts[0].id;
  }

  function applyEntryToForm(entry) {
    state.editingEntryId = entry.id;
    state.entryId = entry.id;
    state.subject = entry.subject;
    if (entry.timeslot) state.timeslot = entry.timeslot;
    state.whatGoalId = entry.what_goal_id;
    state.roleGoalId = entry.role_goal_id || null;
    state._editRoleGoalText = entry.role_goal_text || "";
    state.whatGoalText = entry.what_goal_text || "";
    state.selectedLevel = entry.selected_level;
    state.levelGoalText = entry.level_goal_text || "";

    const how = entry.how_goal_text || entry.goal || null;
    // Kein Allowlist-Filter auf HOW_GOAL_OPTIONS – sonst gehen Fach-Wie-Ziele verloren
    state.startGoals = parseMulti(how, null);
    if (!state.startGoals.length && how) {
      const trimmed = String(how).trim();
      if (trimmed) state.startGoals = [trimmed];
    }
    state.howGoalText = joinMulti(state.startGoals);

    const controlAllowed = allControlTiles().map((t) => t.value);
    state.controlGoals = parseMulti(entry.strategy, controlAllowed);
    if (!state.controlGoals.length && how) {
      const mapped = HOW_TO_CONTROL_STRATEGY[how];
      if (mapped) state.controlGoals = [mapped];
    }

    state.planBStrategies = parseMulti(entry.plan_b_strategy_text, PLAN_B_ALL());
    state.detailsText = entry.details_text || entry.freitext || "";
    state.workGoals = Array.isArray(entry.work_goals) ? entry.work_goals : [];
    state.socialForm = entry.social_form || null;
    state.confidenceBefore = entry.confidence_before ?? null;
    state.selectedCheckpointId = entry.checkpoint_id || null;
    state.existingEntry = null;
    refreshHowGoals();
  }

  /* ------------------------------------------------------------------
   * Shared-Tablet (ein Tablet): Schnell-Flow – ein kompakter Bildschirm
   * Person → Rolle → Thema → Ziel zur Rolle → Level → Start → Speichern.
   * Arbeiten/Kontrolle/Plan B bekommen sinnvolle Standardwerte.
   * ------------------------------------------------------------------ */

  const QUICK_START_MAX = 2;
  const QUICK_ROLE_PATTERNS = [
    {
      role: /versuch/i,
      keys: [/versuch/i, /aufbau|aufbauen/i, /durchführ|durchfuehr/i, /phänomen|phaenomen/i, /vermut|hypothes/i, /sicher/i],
      control: "Sicherheit und Aufbau prüfen"
    },
    {
      role: /protokoll/i,
      keys: [/protokoll/i, /notier|festhalt|aufschreib|dokument/i, /messwert|beobacht/i, /skizze|zeichn/i],
      control: "Beobachtung vs. Vermutung"
    },
    {
      role: /ergebnis/i,
      keys: [/ergebnis/i, /erklär|erklaer/i, /regel|ableit/i, /begründ|begruend|übertrag|uebertrag/i, /recherch/i, /phänomen|phaenomen/i],
      control: "Ergebnis erklären"
    },
    {
      role: /produkt/i,
      keys: [/produkt/i, /bau|konstru|modell|prototyp/i, /plan/i, /skizze|entwurf/i, /verbesser|optimier/i],
      control: "Versuchsplan checken"
    }
  ];
  const QUICK_LEVEL_PREFIX = /^\s*(rookie|operator|street[\s-]?legend)\b/i;

  /** Früherer Ein-Tablet-Quick-Pfad: absichtlich aus – normales App-Design + alle Schritte. */
  function isQuickGroup() {
    return false;
  }

  function memberHasPlan(member) {
    if (!member) return false;
    const uid = Number(member.userId);
    const fromCtx = groupMembers().find((m) => Number(m.userId) === uid);
    const serverFlag =
      fromCtx && typeof fromCtx.hasPlan === "boolean" ? fromCtx.hasPlan : !!member.hasPlan;
    return serverFlag || state.quickDoneIds.includes(uid);
  }

  /** Nächste Person (nach der aktuellen), die noch kein Tagesziel hat (fehlt zählt als erledigt). */
  function nextPendingMember(currentUserId) {
    const members = groupMembers();
    const cur = Number(currentUserId);
    const idx = members.findIndex((m) => Number(m.userId) === cur);
    const ordered =
      idx >= 0
        ? members.slice(idx + 1).concat(members.slice(0, idx))
        : members.filter((m) => Number(m.userId) !== cur);
    return ordered.find((m) => !memberPlanPhaseDone(m)) || null;
  }

  /** Shared-Tablet: Person als erledigt markieren und zur nächsten wechseln (oder false). */
  async function advanceSharedHandoffAfterSave(savedUserId) {
    if (!isSharedGroupDevice()) return false;
    const members = groupMembers();
    const cur = Number(savedUserId || state.handoffUserId);
    const saved = members.find((m) => Number(m.userId) === cur);
    if (Number.isFinite(cur) && cur > 0) {
      if (!state.quickDoneIds.includes(cur)) state.quickDoneIds.push(cur);
      if (saved) {
        saved.hasPlan = true;
        saved.planPhaseDone = true;
      }
    }
    const next = nextPendingMember(cur);
    if (!next) return false;
    state.handoffNotice = {
      savedName: saved?.displayName || "Gespeichert",
      nextUserId: Number(next.userId),
      nextName: next.displayName || "nächste Person"
    };
    state.handoffUserId = Number(next.userId);
    // Kein entryId – sonst endet die Shared-Plan-Phase
    state.entryId = null;
    state.editingEntryId = null;
    resetPlanFormForHandoff();
    // Altes Missions-Popup sofort weg + Handoff zeigen (nicht auf loadContext warten)
    teardownPlanNextModal();
    state.submitting = false;
    render();
    try {
      await loadContext();
      // Handoff-Notice beibehalten – loadContext soll sie nicht verwerfen
      render();
    } catch (err) {
      console.error("handoff loadContext:", err);
    }
    return true;
  }

  function setMemberAbsentLocal(userId, absent) {
    const uid = Number(userId);
    const members = state.groupContext?.members;
    if (!Array.isArray(members)) return;
    for (const m of members) {
      if (Number(m.userId) !== uid) continue;
      m.absent = !!absent;
      m.planPhaseDone = !!m.hasPlan || !!absent;
    }
  }

  async function markMemberAttendance(userId, absent) {
    const sessionId = state.groupContext?.sessionId;
    const uid = Number(userId);
    if (!sessionId || !Number.isFinite(uid) || uid <= 0 || state.absentSaving) return;
    state.absentSaving = true;
    state.errorMsg = "";
    render();
    try {
      const r = await fetch(
        `/api/student/group-sessions/${sessionId}/members/attendance`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ userId: uid, absent: !!absent })
        }
      );
      const data = await r.json().catch(() => ({}));
      if (!r.ok || data.success === false) {
        throw new Error(data.message || data.error || "Abwesenheit konnte nicht gespeichert werden.");
      }
      setMemberAbsentLocal(uid, !!absent);
      if (absent) {
        const saved = groupMembers().find((m) => Number(m.userId) === uid);
        const next = nextPendingMember(uid);
        if (next) {
          state.handoffNotice = {
            savedName: `${saved?.displayName || "Person"} fehlt`,
            nextUserId: Number(next.userId),
            nextName: next.displayName || "nächste Person"
          };
          state.handoffUserId = Number(next.userId);
          resetPlanFormForHandoff();
        } else {
          state.handoffNotice = null;
          state.absentSaving = false;
          goToTodayFromPlan();
          return;
        }
      } else {
        state.handoffUserId = uid;
        state.handoffNotice = null;
        resetPlanFormForHandoff();
      }
      await loadContext();
      state.absentSaving = false;
      render();
    } catch (err) {
      state.absentSaving = false;
      state.errorMsg = err.message || "Abwesenheit speichern fehlgeschlagen.";
      render();
    }
  }

  function quickRolePatternFor() {
    const names = planningTargetRoles()
      .map((r) => r.name)
      .filter(Boolean)
      .join(" ");
    return QUICK_ROLE_PATTERNS.filter((p) => p.role.test(names));
  }

  /** 3–5 Start-Karten, passend zu Rolle und Level (statt aller Fach-Ziele). */
  function quickStartTiles() {
    const all = startGoalTiles();
    const lvl = state.selectedLevel;
    const levelOk = (t) => {
      const m = QUICK_LEVEL_PREFIX.exec(t.value);
      if (!m) return true;
      const key = m[1].toLowerCase().replace(/[\s-]+/g, "_");
      return !lvl || key === lvl;
    };
    const pool = all.filter(levelOk);

    const gc = state.groupContext;
    const roleIds = new Set(planningTargetRoles().map((r) => String(r.id)));
    const ownTexts = new Set();
    for (const r of gc?.availableRoles || []) {
      if (!roleIds.has(String(r.id))) continue;
      for (const g of r.howGoals || []) {
        const t = String(g.text || "").trim();
        if (t) ownTexts.add(t);
      }
    }
    const own = pool.filter((t) => ownTexts.has(t.value));

    const patterns = quickRolePatternFor();
    const scored = pool
      .filter((t) => !ownTexts.has(t.value))
      .map((t, i) => {
        let score = 0;
        for (const p of patterns) {
          for (const k of p.keys) if (k.test(t.value)) score += 1;
        }
        if (/meiner rolle|meinen teil/i.test(t.value)) score += 0.5;
        return { t, i, score };
      });
    const matched = scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .map((s) => s.t);

    const out = [...own, ...matched].slice(0, Math.max(4, own.length));
    if (out.length < 3) {
      for (const s of scored) {
        if (out.length >= 3) break;
        if (!out.includes(s.t)) out.push(s.t);
      }
    }
    return out;
  }

  function quickControlDefault() {
    const tiles = controlGoalTiles();
    const allowed = new Set(tiles.map((t) => t.value));
    for (const p of quickRolePatternFor()) {
      if (allowed.has(p.control)) return p.control;
    }
    return tiles[0]?.value || null;
  }

  function applyQuickDefaults() {
    if (!state.workGoals.length) state.workGoals = [C().WORK_GOALS[0]];
    if (!state.controlGoals.length) {
      const c = quickControlDefault();
      if (c) state.controlGoals = [c];
    }
    state.planBAcknowledged = true;
  }

  function quickLevelStorageKey() {
    return `sol.quickLevel.${state.handoffUserId || "x"}`;
  }

  /** Level-Vorschlag: zuletzt gewähltes Level der Person, sonst erstes mit Zieltext. */
  function applyQuickLevelDefault() {
    if (state.selectedLevel && state.levelGoalText) return;
    const goal = pickedWhatGoal();
    if (!goal) return;
    const order = (state.levelOptions || []).map((o) => o.value);
    let remembered = null;
    try {
      remembered = window.localStorage.getItem(quickLevelStorageKey());
    } catch (_) {}
    const pick = [remembered, ...order]
      .filter(Boolean)
      .find((l) => levelGoalTextFor(goal, l));
    if (pick) state.selectedLevel = pick;
    syncLevelGoalText();
    refreshHowGoals();
  }

  function rememberQuickLevel() {
    if (!state.selectedLevel) return;
    try {
      window.localStorage.setItem(quickLevelStorageKey(), state.selectedLevel);
    } catch (_) {}
  }

  function quickReady() {
    return !!(whatStepComplete() && roleGoalSatisfied() && ensureSilentLevel());
  }

  function quickMissingLabel() {
    if (!groupRoleComplete()) return "Rolle wählen";
    if (!state.whatGoalId) return "Thema wählen";
    if (!roleGoalSatisfied()) return "Ziel wählen";
    if (state.checkpoints.length > 1 && !state.selectedCheckpointId) return "Nachweis wählen";
    if (!ensureSilentLevel()) return "Ziel fehlt";
    return "";
  }

  function quickStyles() {
    return `<style>
      .pq{display:flex;flex-direction:column;gap:12px;margin-top:6px}
      .pq-label{margin:0 0 5px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#ffffff}
      .pq-row{display:flex;flex-wrap:wrap;gap:8px}
      .pq-list{display:grid;gap:6px}
      .pq-person,.pq-chip{min-height:46px;padding:8px 16px;border-radius:12px;border:2px solid rgba(148,163,184,.4);background:rgba(15,23,42,.45);color:#cbd5e1;font-weight:800;font-size:14px;cursor:pointer;-webkit-tap-highlight-color:transparent}
      .pq-person.is-done:not(.is-active){border-color:rgba(52,211,153,.55);color:#a7f3d0;background:rgba(6,78,59,.28)}
      .pq-person.is-absent:not(.is-active){border-color:rgba(251,191,36,.55);color:#fde68a;background:rgba(69,26,3,.28)}
      .pq-person.is-active,.pq-chip.is-active{border-color:#f2c400;background:linear-gradient(145deg,rgba(14,116,144,.95),rgba(8,10,18,.98));color:#fff;box-shadow:0 0 0 2px rgba(242, 196, 0,.3)}
      .pq-absent{width:100%;margin-top:8px;min-height:44px;padding:8px 14px;border-radius:12px;border:2px dashed rgba(251,191,36,.65);background:rgba(69,26,3,.35);color:#fde68a;font-weight:800;font-size:.92rem;cursor:pointer}
      .pq-absent:disabled{opacity:.55;cursor:wait}
      .pq-chip:disabled{opacity:.45;cursor:default}
      .pq-opt{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;padding:9px 12px;border-radius:12px;border:2px solid rgba(242, 196, 0,.28);background:rgba(8,10,18,.4);color:#e2e8f0;text-align:left;font-size:.92rem;font-weight:600;line-height:1.3;cursor:pointer;-webkit-tap-highlight-color:transparent}
      .pq-opt__mark{flex:0 0 22px;height:22px;border-radius:999px;border:2px solid rgba(148,163,184,.5);display:grid;place-items:center;font-size:.72rem;font-weight:800;color:transparent}
      .pq-opt.is-active{border-color:#f2c400;background:rgba(14,116,144,.55);color:#fff}
      .pq-opt.is-active .pq-opt__mark{background:#f2c400;border-color:#ffffff;color:#082f49}
      .pq-muted{margin:0;font-size:.78rem;color:#94a3b8}
      .pq-foot{position:sticky;bottom:-16px;margin:8px -16px -16px;padding:12px 16px 16px;background:linear-gradient(180deg,rgba(8,14,35,0),rgba(8,14,35,.97) 28%);display:flex;flex-direction:column;gap:6px}
      .pq-foot .today-app-btn{width:100%;min-height:50px;font-size:14px}
      .pq-next{margin:0;text-align:center;font-size:.8rem;color:#94a3b8}
      .pq-handoff{text-align:center}
      .pq-handoff__name{margin:6px 0 14px;font-family:Orbitron,system-ui,sans-serif;font-size:clamp(22px,4vw,30px);font-weight:700;line-height:1.15;letter-spacing:.04em;color:#f2c400}
      .pq-handoff .today-app-btn{width:100%;min-height:58px;font-size:14px}
      .pq-dots{display:flex;justify-content:center;gap:6px;margin:0 0 12px}
      .pq-dots span{width:10px;height:10px;border-radius:50%;background:rgba(148,163,184,.4)}
      .pq-dots span.is-done{background:#4ade80}
      .pq-dots span.is-next{background:#f2c400;box-shadow:0 0 10px rgba(242, 196, 0,.6)}
    </style>`;
  }

  function quickOptList(ui, items, attr, activeFn) {
    return `<div class="pq-list">${items
      .map((it) => {
        const active = activeFn(it);
        return `<button type="button" class="pq-opt${active ? " is-active" : ""}" ${attr}="${ui.escapeHtml(
          String(it.value)
        )}" aria-pressed="${active ? "true" : "false"}"><span class="pq-opt__mark" aria-hidden="true">✓</span><span>${ui.escapeHtml(
          it.label
        )}</span></button>`;
      })
      .join("")}</div>`;
  }

  function renderQuickPopup(ui) {
    const gc = state.groupContext;
    const members = groupMembers();
    const handoff = currentHandoffMember();
    const name = handoff?.displayName || "Person";
    const roles = gc.availableRoles || [];
    const activeIds = memberRoleIds(handoff);
    const roleDone = groupRoleComplete();
    const topicOptions = whatGoalSelectOptions();
    const goal = pickedWhatGoal();
    const roleGoalOpts = state.roleWasGoalOptions || [];
    const multiRole =
      new Set(roleGoalOpts.map((g) => g.roleName).filter(Boolean)).size > 1;
    const roleNames = planningTargetRoles()
      .map((r) => r.name)
      .filter(Boolean);
    const ready = quickReady();
    const next = nextPendingMember(state.handoffUserId);
    const missing = quickMissingLabel();

    const handoffPending = handoff && !memberPlanPhaseDone(handoff);
    const personRow = `
      <div>
        <div class="pq-row" role="group" aria-label="Person">
          ${members
            .map((m) => {
              const active = Number(m.userId) === Number(state.handoffUserId);
              const absent = memberIsAbsent(m);
              const done = memberHasPlan(m);
              const suffix = done ? " ✓" : absent ? " · fehlt" : "";
              return `<button type="button" class="pq-person${active ? " is-active" : ""}${
                done ? " is-done" : ""
              }${absent && !done ? " is-absent" : ""}" data-plan-handoff="${ui.escapeHtml(
                String(m.userId)
              )}" aria-pressed="${active ? "true" : "false"}">${ui.escapeHtml(
                m.displayName || "Person"
              )}${suffix}</button>`;
            })
            .join("")}
        </div>
        ${
          handoffPending
            ? `<button type="button" class="pq-absent" data-plan-absent="${ui.escapeHtml(
                String(handoff.userId)
              )}" ${state.absentSaving ? "disabled" : ""}>${
                state.absentSaving
                  ? "Speichern…"
                  : `${ui.escapeHtml(name)} fehlt / nicht da`
              }</button>`
            : ""
        }
      </div>`;

    const subjectRow = state.subjectLocked ? "" : renderSubjectField(ui);

    const checkpointRow =
      state.checkpoints.length > 1
        ? renderCheckpointField(ui)
        : state.checkpoints.length === 1
          ? `<p class="pq-muted">Nachweis: ${ui.escapeHtml(state.checkpoints[0].label)}</p>`
          : "";

    const roleRow = `
      <div>
        <p class="pq-label">Rolle für ${ui.escapeHtml(name)}</p>
        <div class="pq-row" role="group" aria-label="Rolle">
          ${roles
            .map((role) => {
              const active = activeIds.has(String(role.id));
              return `<button type="button" class="pq-chip${active ? " is-active" : ""}" data-plan-role-pick="${ui.escapeHtml(
                String(role.id)
              )}" data-claim="${active ? "0" : "1"}" ${state.roleSaving ? "disabled" : ""}>${ui.escapeHtml(
                role.name
              )}</button>`;
            })
            .join("")}
        </div>
      </div>`;

    let topicRow = "";
    if (roleDone) {
      if (!state.whatGoalOptions.length) {
        topicRow = `<div>${whatGoalMessage(ui)}</div>`;
      } else {
        topicRow = `
      <div data-pq-section="topic">
        <p class="pq-label">Thema</p>
        ${quickOptList(ui, topicOptions, "data-quick-topic", (it) =>
          String(it.value) === String(state.whatGoalId)
        )}
      </div>`;
      }
    }

    let roleGoalRow = "";
    if (roleDone && state.whatGoalId && roleGoalRequired()) {
      roleGoalRow = `
      <div data-pq-section="rolegoal">
        <p class="pq-label">${
          roleNames.length === 1 ? `Mein Ziel als ${ui.escapeHtml(roleNames[0])}` : "Mein Ziel in der Rolle"
        }</p>
        ${quickOptList(
          ui,
          roleGoalOpts.map((g) => ({
            value: g.id,
            label: multiRole && g.roleName ? `${g.roleName}: ${g.text}` : g.text
          })),
          "data-quick-rolegoal",
          (it) => String(it.value) === String(state.roleGoalId)
        )}
      </div>`;
    }

    if (roleDone && state.whatGoalId && roleGoalSatisfied()) ensureSilentLevel();

    const submitLabel = state.submitting
      ? "Speichern…"
      : state.editingEntryId
        ? "Änderungen speichern"
        : "Speichern · +2 XP";

    return `
      ${quickStyles()}
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Tagesziel Gruppe">
        <div class="plan-next-modal plan-next-modal--ask">
          <p class="plan-next-modal__kicker">Tagesziel · ${ui.escapeHtml(state.subject || "")} · ${
            members.filter(memberPlanPhaseDone).length
          }/${members.length} fertig</p>
          ${state.errorMsg ? `<p class="plan-next-modal__text" style="color:#fca5a5;margin:4px 0 0">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
          <div class="pq">
            ${personRow}
            ${subjectRow}
            ${checkpointRow}
            ${roleRow}
            ${topicRow}
            ${roleGoalRow}
          </div>
          <div class="pq-foot">
            <button type="button" class="btn-primary logbuch-submit today-app-btn" id="planSubmitBtn" ${
              state.submitting || !ready ? "disabled" : ""
            }>${ready || state.submitting ? submitLabel : `Noch: ${ui.escapeHtml(missing)}`}</button>
            ${
              ready && !state.editingEntryId && next
                ? `<p class="pq-next">Danach: Tablet an ${ui.escapeHtml(next.displayName || "nächste Person")}</p>`
                : ""
            }
            <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planBackBtn">Abbrechen</button>
          </div>
        </div>
      </div>`;
  }

  function renderHandoffPopup(ui) {
    const n = state.handoffNotice;
    if (!n) return "";
    const members = groupMembers();
    const done = members.filter(memberPlanPhaseDone).length;
    return `
      ${quickStyles()}
      <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="dialog" aria-modal="true" aria-label="Tablet weitergeben">
        <div class="plan-next-modal plan-next-modal--ask pq-handoff">
          <p class="plan-next-modal__kicker">✓ ${ui.escapeHtml(n.savedName || "Gespeichert")} gespeichert</p>
          <div class="pq-dots" aria-label="${done} von ${members.length} fertig">
            ${members
              .map((m) => {
                const isNext = Number(m.userId) === Number(n.nextUserId);
                return `<span class="${memberPlanPhaseDone(m) ? "is-done" : isNext ? "is-next" : ""}"></span>`;
              })
              .join("")}
          </div>
          <h3 class="plan-next-modal__title">Gib das Tablet jetzt an</h3>
          <p class="pq-handoff__name">${ui.escapeHtml(n.nextName || "nächste Person")}</p>
          <button type="button" class="btn-primary logbuch-submit today-app-btn" id="planHandoffGo">${ui.escapeHtml(
            n.nextName || "Weiter"
          )} ist dran →</button>
        </div>
      </div>`;
  }

  function askMetaLine() {
    const nachweis = !state.checkpoints.length
      ? "kein Nachweis geplant"
      : state.checkpoints.length === 1
        ? state.checkpoints[0].label || state.checkpoints[0].title || "Nachweis"
        : pickedCheckpoint()?.label || "Nachweis wählen";
    const dateLabel = state.date
      ? new Date(state.date + "T12:00:00").toLocaleDateString("de-DE", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit"
        })
      : "";
    return [dateLabel, state.subject, state.timeslot, nachweis].filter(Boolean).join(" · ");
  }

  function topicCardTitle(goal) {
    const topic = String(goal?.levelCheckName || "").trim();
    const sub = String(goal?.text || "").trim();
    if (!topic || topic === sub) return sub || topic;
    return sub;
  }

  function strategyKey(text) {
    const t = String(text || "")
      .toLowerCase()
      .replace(/ß/g, "ss")
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue");
    if (/rookie/.test(t) && /(start|aufgabe)/.test(t)) return "tier-rookie";
    if (/operator/.test(t) && /aufgabe/.test(t)) return "tier-operator";
    if (/legend/.test(t)) return "tier-legend";
    if (/beispiel/.test(t) && /nachrechn/.test(t)) return "nachrechnen";
    if (/beispiel/.test(t)) return "beispiel";
    if (/probe|rueckwaerts/.test(t)) return "probe";
    if (/fehler/.test(t)) return "fehler";
    if (/hilfe/.test(t) && /allein/.test(t)) return "hilfe-allein";
    if (/schritt/.test(t)) return "schritte";
    if (/gegeben|gesucht/.test(t)) return "gegeben";
    return t.replace(/[^a-z0-9]+/g, " ").trim();
  }

  function isTierStrategy(text) {
    const key = strategyKey(text);
    return key.startsWith("tier-") || /rookie starten/i.test(String(text || ""));
  }

  function shortLearnTitle(text) {
    const raw = String(text || "").trim();
    const exact = {
      "Ich schaue mir zuerst ein Beispiel an.": "Beispiel ansehen",
      "Ich schaue mir zuerst eine Beispielaufgabe an.": "Beispiel ansehen",
      "Ich löse erst mit Hilfe und danach alleine.": "Erst mit Hilfe, dann allein",
      "Ich suche gezielt meine Fehler.": "Fehler suchen",
      "Ich vergleiche meinen Lösungsweg mit der Musterlösung.": "Mit Musterlösung vergleichen",
      "Ich schreibe meinen Lösungsweg sauber auf.": "Weg aufschreiben",
      "Ich erkläre am Ende eine Aufgabe jemandem.": "Aufgabe erklären",
      "Ich schaue ein Lernvideo und notiere drei wichtige Punkte.": "Lernvideo nutzen",
      "Ich wiederhole ein unsicheres Ziel.": "Ziel wiederholen",
      "Ich mache eine Probe oder kontrolliere rückwärts.": "Probe machen",
      "Ich teile die Aufgabe in kleine Schritte.": "In kleine Schritte zerlegen",
      "Ich markiere gegeben und gesucht.": "Gegeben/gesucht markieren"
    };
    if (exact[raw]) return exact[raw];
    const key = strategyKey(raw);
    const map = {
      beispiel: "Beispiel ansehen",
      probe: "Probe machen",
      fehler: "Fehler suchen",
      "hilfe-allein": "Erst mit Hilfe, dann allein",
      schritte: "In kleine Schritte zerlegen",
      gegeben: "Gegeben/gesucht markieren",
      nachrechnen: "Beispiel nachrechnen"
    };
    if (map[key]) return map[key];
    if (raw.length <= 36) return raw.replace(/\.$/, "");
    return `${raw.slice(0, 34).trim()}…`;
  }

  function shortWorkTitle(goal) {
    const map = {
      "Konzentriert arbeiten": "Konzentriert",
      "Hilfe holen wenn nötig": "Hilfe gezielt nutzen"
    };
    return map[goal] || goal;
  }

  function topicLearnTitle(text) {
    const clean = String(text || "").trim().replace(/\.$/, "");
    if (clean.length <= 72) return clean;
    return `${clean.slice(0, 70).trim()}…`;
  }

  function learnStrategyItems() {
    const seen = new Set();
    const topicItems = [];
    const rest = [];
    const push = (text, isTopic) => {
      const raw = String(text || "").trim();
      if (!raw || isTierStrategy(raw)) return;
      const key = strategyKey(raw);
      if (!key || seen.has(key)) return;
      seen.add(key);
      const item = {
        value: raw,
        title: isTopic ? topicLearnTitle(raw) : shortLearnTitle(raw),
        long: raw
      };
      (isTopic ? topicItems : rest).push(item);
    };
    for (const text of topicStrategiesForSelection()) push(text, true);
    for (const text of state.howGoalsBase || []) push(text, false);
    for (const text of HOW_GOAL_OPTIONS) push(text, false);
    const preferred = ["hilfe-allein", "probe", "fehler", "schritte", "nachrechnen", "gegeben"];
    rest.sort((a, b) => {
      const ia = preferred.indexOf(strategyKey(a.value));
      const ib = preferred.indexOf(strategyKey(b.value));
      const sa = ia < 0 ? 50 : ia;
      const sb = ib < 0 ? 50 : ib;
      return sa - sb;
    });
    return [...topicItems, ...rest];
  }

  function workAskTiles() {
    const wanted = [
      "Konzentriert arbeiten",
      "Kein Handy",
      "Tablet nur für Aufgaben",
      "Ruhig arbeiten",
      "Hilfe holen wenn nötig",
      "Bei Unsicherheit nachfragen"
    ];
    return wanted.map((value) => ({ value, title: shortWorkTitle(value) }));
  }

  const ASK_PLAN_B_CHOICES = [
    { value: "Ich schaue mir eine Beispielaufgabe an.", title: "Beispiel ansehen" },
    { value: "Ich frage eine Partnerin oder einen Partner.", title: "Lernpartner fragen" },
    { value: "Ich nutze eine Hilfestellung.", title: "Hilfekarte öffnen" }
  ];

  function planBAskTiles() {
    return ASK_PLAN_B_CHOICES;
  }

  function planBAskTitle(value) {
    const hit = ASK_PLAN_B_CHOICES.find((item) => item.value === value);
    if (hit) return hit.title;
    return value ? planBTile(value).title : "";
  }

  function askCardHtml(ui, { value, title, attr, active, extra = "" }) {
    return `<button type="button" class="tz-ask__card${active ? " is-selected" : ""}" ${attr}="${ui.escapeHtml(
      String(value)
    )}" aria-pressed="${active ? "true" : "false"}">
      <span class="tz-ask__card-title">${ui.escapeHtml(title)}</span>
      ${extra}
    </button>`;
  }

  function renderAskChrome(ui, { step, title, lead, body, showBack = true }) {
    const dots = Array.from({ length: PLAN_ASK_STEPS }, (_, i) => {
      const n = i + 1;
      const cls = n < step ? " is-done" : n === step ? " is-current" : "";
      return `<span class="tz-ask__dot${cls}" aria-hidden="true"></span>`;
    }).join("");
    return `
      <div class="tz-ask">
        <header class="tz-ask__top">
          ${
            showBack
              ? `<button type="button" class="tz-ask__back" id="planAskBack" aria-label="Zurück">←</button>`
              : `<button type="button" class="tz-ask__back" id="planBackBtn" aria-label="Zurück">←</button>`
          }
          <div class="tz-ask__dots" role="navigation" aria-label="Schritte">${dots}</div>
        </header>
        <p class="tz-ask__meta">${ui.escapeHtml(askMetaLine())}</p>
        <h2 class="tz-ask__title">${ui.escapeHtml(title)}</h2>
        ${lead ? `<p class="tz-ask__lead">${ui.escapeHtml(lead)}</p>` : ""}
        ${state.errorMsg ? `<p class="tz-ask__error">${ui.escapeHtml(state.errorMsg)}</p>` : ""}
        ${isSharedGroupDevice() ? renderSharedHandoffStrip(ui) : ""}
        <div class="tz-ask__body">${body}</div>
      </div>`;
  }

  function renderAskStep1(ui) {
    const rec = recommendedGoal();
    const last = lastWorkedGoal();
    const recTitle = rec ? topicCardTitle(rec) : "";
    const lastTitle = last ? topicCardTitle(last) : "";
    const showLast = last && (!rec || String(last.id) !== String(rec.id));
    const cards = [];
    if (rec) {
      cards.push(`<button type="button" class="tz-ask__card${
        String(state.whatGoalId) === String(rec.id) ? " is-selected" : ""
      }" data-plan-path="empfohlen" data-what-goal="${ui.escapeHtml(String(rec.id))}">
        <span class="tz-ask__card-title">Empfohlen: ${ui.escapeHtml(recTitle)}</span>
        ${
          (recommendedGoal() && (primaryLearning()?.subject === state.subject
            ? primaryLearning()?.reason
            : state.nextStep?.reason))
            ? `<span class="tz-ask__card-reason">${ui.escapeHtml(
                primaryLearning()?.subject === state.subject
                  ? primaryLearning()?.reason || ""
                  : state.nextStep?.reason || ""
              )}</span>`
            : ""
        }
      </button>`);
    }
    if (showLast) {
      cards.push(`<button type="button" class="tz-ask__card${
        String(state.whatGoalId) === String(last.id) ? " is-selected" : ""
      }" data-plan-path="weiter" data-what-goal="${ui.escapeHtml(String(last.id))}">
        <span class="tz-ask__card-title">Weitermachen: ${ui.escapeHtml(lastTitle)}</span>
      </button>`);
    }
    cards.push(`<button type="button" class="tz-ask__card${
      state.pathChoice === "selbst" ? " is-selected" : ""
    }" data-plan-path="selbst">
      <span class="tz-ask__card-title">Selbst auswählen</span>
    </button>`);
    const recLine = learningRecLine();
    return renderAskChrome(ui, {
      step: 1,
      title: "Was übst du heute?",
      lead: recLine ? `Nächster Lernschritt: ${recLine}` : "",
      body: `<div class="tz-ask__grid tz-ask__grid--paths">${cards.join("")}</div>
        ${
          state.otherChoiceHint
            ? `<p class="tz-ask__lead">${ui.escapeHtml(state.otherChoiceHint)}</p>`
            : ""
        }`,
      showBack: false
    });
  }

  function renderAskSelfSelect(ui) {
    const groups = [
      { id: "aktuell", label: "Aktuelles Thema", open: true },
      { id: "vorbereitung", label: "Vorbereitung Klassenarbeit", open: false },
      { id: "wiederholung", label: "Wiederholung", open: false }
    ];
    const opts = state.whatGoalOptions || [];
    const body = groups
      .map((group) => {
        const items = opts.filter((g) => (g.planGroup || "aktuell") === group.id);
        if (!items.length) return "";
        return `<details class="tz-ask__group"${group.open ? " open" : ""}>
          <summary>${ui.escapeHtml(group.label)}</summary>
          <div class="tz-ask__list">
            ${items
              .map((g) => {
                const active = String(g.id) === String(state.whatGoalId);
                return `<button type="button" class="tz-ask__choice${active ? " is-selected" : ""}" data-what-goal="${ui.escapeHtml(
                  String(g.id)
                )}" data-plan-path="selbst">${ui.escapeHtml(topicCardTitle(g))}</button>`;
              })
              .join("")}
          </div>
        </details>`;
      })
      .join("");
    return renderAskChrome(ui, {
      step: 1,
      title: "Was übst du heute?",
      lead: "Wähle ein Thema.",
      body
    });
  }

  function renderAskGroupGate(ui) {
    const gc = state.groupContext;
    if (isSharedGroupDevice() && !state.handoffUserId) {
      const cards = groupMembers()
        .slice(0, 6)
        .map((m) =>
          askCardHtml(ui, {
            value: m.userId,
            title: m.displayName || "Person",
            attr: "data-plan-handoff",
            active: false
          })
        )
        .join("");
      return renderAskChrome(ui, {
        step: 1,
        title: "Wer ist jetzt dran?",
        lead: "",
        body: `<div class="tz-ask__grid">${cards}</div>`,
        showBack: false
      });
    }
    if (gc?.enabled && gc.hasGroup && !groupRoleComplete()) {
      const roles = gc.availableRoles || [];
      const cards = roles
        .slice(0, 6)
        .map((role) =>
          `<button type="button" class="tz-ask__card" data-plan-role-pick="${ui.escapeHtml(
            String(role.id)
          )}" data-claim="1"><span class="tz-ask__card-title">${ui.escapeHtml(role.name)}</span></button>`
        )
        .join("");
      return renderAskChrome(ui, {
        step: 1,
        title: "Welche Rolle hast du?",
        lead: "",
        body: `<div class="tz-ask__grid">${cards}</div>`,
        showBack: false
      });
    }
    if (state.checkpoints.length > 1 && !state.selectedCheckpointId) {
      const cards = state.checkpoints
        .slice(0, 6)
        .map((cp) =>
          askCardHtml(ui, {
            value: cp.id,
            title: cp.title || cp.label,
            attr: "data-plan-checkpoint",
            active: false
          })
        )
        .join("");
      return renderAskChrome(ui, {
        step: 1,
        title: "Für welchen Nachweis?",
        lead: "",
        body: `<div class="tz-ask__grid">${cards}</div>`,
        showBack: false
      });
    }
    return "";
  }

  function renderAskStep2(ui) {
    if (roleGoalRequired()) {
      const opts = state.roleWasGoalOptions || [];
      const cards = opts
        .slice(0, 6)
        .map((g) =>
          askCardHtml(ui, {
            value: g.id,
            title: g.text,
            attr: "data-role-goal",
            active: String(g.id) === String(state.roleGoalId)
          })
        )
        .join("");
      return renderAskChrome(ui, {
        step: 2,
        title: "Was willst du heute können?",
        lead: "",
        body: `<div class="tz-ask__grid">${cards}</div>`
      });
    }
    const recTier = state.nextStep?.tier;
    if (!state.selectedLevel && recTier && String(state.nextStep?.goalId) === String(state.whatGoalId)) {
      state.selectedLevel = recTier;
      syncLevelGoalText();
      refreshHowGoals();
    }
    const opts = wasZielTierOptions();
    const cards = opts
      .map((o) => {
        const active = String(state.selectedLevel) === String(o.value);
        const pill = levelLabel(o.value);
        return `<button type="button" class="tz-ask__card${active ? " is-selected" : ""}" data-was-tier="${ui.escapeHtml(
          o.value
        )}">
          <span class="tz-ask__pill tz-ask__pill--${ui.escapeHtml(o.value)}">${ui.escapeHtml(pill)}</span>
          <span class="tz-ask__card-title">${ui.escapeHtml(o.label)}</span>
        </button>`;
      })
      .join("");
    return renderAskChrome(ui, {
      step: 2,
      title: "Was willst du heute können?",
      lead: "",
      body: cards
        ? `<div class="tz-ask__grid">${cards}</div>`
        : `<p class="tz-ask__lead">Für dieses Unterthema sind noch keine Was-Ziele hinterlegt.</p>`
    });
  }

  function renderAskStep3(ui) {
    const items = learnStrategyItems();
    const visible = state.showAllLearn ? items : items.slice(0, 6);
    const selected = state.startGoals[0] || "";
    const selectedItem = items.find((it) => it.value === selected);
    const cards = visible
      .map((it) =>
        askCardHtml(ui, {
          value: it.value,
          title: it.title,
          attr: "data-start-goal",
          active: it.value === selected
        })
      )
      .join("");
    const more =
      !state.showAllLearn && items.length > 6
        ? `<button type="button" class="tz-ask__more" id="planLearnMore">Mehr anzeigen</button>`
        : "";
    const long = selectedItem
      ? `<p class="tz-ask__long">${ui.escapeHtml(selectedItem.long)}</p>`
      : "";
    return renderAskChrome(ui, {
      step: 3,
      title: "Wie lernst du heute?",
      lead: "",
      body: `<div class="tz-ask__grid">${cards}</div>${more}${long}`
    });
  }

  function renderAskStep4(ui) {
    const selected = state.workGoals[0] || "";
    const cards = workAskTiles()
      .map((it) =>
        askCardHtml(ui, {
          value: it.value,
          title: it.title,
          attr: "data-work-goal",
          active: it.value === selected
        })
      )
      .join("");
    return renderAskChrome(ui, {
      step: 4,
      title: "Wie arbeitest du?",
      lead: "",
      body: `<div class="tz-ask__grid">${cards}</div>`
    });
  }

  function renderAskStep5(ui) {
    const dots = confidenceScale()
      .map((item) => {
        const n = Number(item.value);
        const active = Number(state.confidenceBefore) === n;
        return `<button type="button" class="tz-ask__conf${active ? " is-selected" : ""}" data-confidence="${n}" aria-label="${n}: ${ui.escapeHtml(item.label)}"><span>${n}</span><small>${ui.escapeHtml(item.label)}</small></button>`;
      })
      .join("");
    const chosen = state.confidenceBefore != null ? confidenceLabel(state.confidenceBefore) : "";
    const planBCards = planBAskTiles()
      .map((it) =>
        askCardHtml(ui, {
          value: it.value,
          title: it.title,
          attr: "data-plan-b",
          active: state.planBStrategies.includes(it.value)
        })
      )
      .join("");
    return renderAskChrome(ui, {
      step: 5,
      title: "Wie sicher bist du gerade?",
      lead: "",
      body: `<div class="tz-ask__conf-row">${dots}</div>
        ${chosen ? `<p class="tz-ask__conf-meaning">${ui.escapeHtml(chosen)}</p>` : `<p class="tz-ask__conf-meaning">1: Ich weiß noch nicht, wie das geht · 3: Mit Beispiel schaffe ich es · 5: Ich kann es jemandem erklären</p>`}
        <p class="tz-ask__lead">Plan B, falls es hakt</p>
        <div class="tz-ask__grid">${planBCards}</div>
        ${
          state.confidenceBefore != null && state.planBStrategies.length
            ? `<button type="button" class="tz-ask__more" id="planStep5Continue">Weiter</button>`
            : ""
        }`
    });
  }

  function renderAskSummary(ui) {
    const learn = shortLearnTitle(state.startGoals[0] || "");
    const work = shortWorkTitle(state.workGoals[0] || "");
    const planB = state.planBStrategies[0]
      ? planBAskTitle(state.planBStrategies[0])
      : "Lernpartner fragen";
    const conf = Number(state.confidenceBefore) || 0;
    const dots = [1, 2, 3, 4, 5]
      .map((n) => `<span class="tz-ask__conf tz-ask__conf--mini${n <= conf ? " is-selected" : ""}">${n}</span>`)
      .join("");
    return renderAskChrome(ui, {
      step: 6,
      title: "Dein Tagesziel",
      lead: "",
      body: `<div class="tz-ask__summary">
        <p class="tz-ask__kann">${ui.escapeHtml(state.levelGoalText || state.whatGoalText || "")}</p>
        <p class="tz-ask__sumline"><span aria-hidden="true">◎</span> So lerne ich: ${ui.escapeHtml(learn || "–")}</p>
        <p class="tz-ask__sumline"><span aria-hidden="true">▣</span> So arbeite ich: ${ui.escapeHtml(work || "–")}</p>
        <p class="tz-ask__sumline"><span aria-hidden="true">↩</span> Plan B: ${ui.escapeHtml(planB)}</p>
        <div class="tz-ask__conf-row tz-ask__conf-row--mini">${dots}</div>
        <button type="button" class="today-app-btn tz-ask__go" id="planSubmitBtn" ${
          state.submitting ? "disabled" : ""
        }>${state.submitting ? "Speichern…" : "Los geht's"}</button>
      </div>`
    });
  }

  function renderAskWizard(ui) {
    if (state.xpFlash) {
      return `<div class="tz-ask tz-ask--flash"><p class="tz-ask__xp">+2 XP</p></div>`;
    }
    const gate = renderAskGroupGate(ui);
    if (gate) return gate;
    if (state.selfSelectOpen) return renderAskSelfSelect(ui);
    if (state.activeStep <= 1) return renderAskStep1(ui);
    if (state.activeStep === 2) return renderAskStep2(ui);
    if (state.activeStep === 3) return renderAskStep3(ui);
    if (state.activeStep === 4) return renderAskStep4(ui);
    if (state.activeStep === 5) return renderAskStep5(ui);
    return renderAskSummary(ui);
  }

  function scheduleAskAdvance(nextStep) {
    clearTimeout(askAdvanceTimer);
    askAdvanceTimer = setTimeout(() => {
      state.selfSelectOpen = false;
      state.activeStep = nextStep;
      render();
    }, ASK_ADVANCE_MS);
  }

  function pickQuickTopic(id) {
    if (!id || String(id) === String(state.whatGoalId)) return;
    state.whatGoalId = id;
    state.roleGoalId =
      state.roleWasGoalOptions.length === 1 ? state.roleWasGoalOptions[0].id : null;
    state.selectedLevel = null;
    state.levelGoalText = "";
    state.startGoals = [];
    state.howGoalText = null;
    state.controlGoals = [];
    state.errorMsg = "";
    syncLevelGoalText();
    applyQuickLevelDefault();
  }

  function render() {
    const root = document.getElementById("plan-screen-root");
    if (!root) return;

    const ui = UI();
    const dateLabel = new Date(state.date + "T12:00:00").toLocaleDateString("de-DE", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit"
    });

    if (state.existingEntry) {
      teardownPlanNextModal();
      root.innerHTML = renderExistingEntry(ui, dateLabel);
      bindStaticHandlers(root);
      return;
    }

    if (state.subject && !state.whatGoalOptions.length && !state.practice) {
      teardownPlanNextModal();
      root.innerHTML = `
        <div class="plan-app">
          ${renderPlanHero(ui, dateLabel)}
          <div class="logbuch-msg logbuch-msg-info">Für dieses Fach sind noch keine Ziele angelegt.</div>
          <button type="button" class="today-app-btn" id="planBackBtn">Zurück</button>
        </div>`;
      bindStaticHandlers(root);
      return;
    }

    if (state.handoffNotice) {
      root.innerHTML = `
        <div class="plan-app plan-app--ask">
          ${renderPlanHero(ui, dateLabel)}
          ${renderHandoffPopup(ui)}
        </div>`;
      // Altes Missions-Popup von body entfernen, sonst wirkt die App nach dem Speichern „hängend“
      portalPlanNextModal(root);
      bindHandlers(root);
      return;
    }

    const absentHandoff = currentHandoffMember();
    if (
      isSharedGroupDevice() &&
      absentHandoff &&
      memberIsAbsent(absentHandoff) &&
      !memberHasPlan(absentHandoff)
    ) {
      const name = absentHandoff.displayName || "Person";
      root.innerHTML = `
        <div class="plan-app plan-app--ask">
          ${renderPlanHero(ui, dateLabel)}
          ${renderSharedHandoffStrip(ui)}
          <div class="plan-next-modal-backdrop plan-next-modal-backdrop--ask" role="status">
            <div class="plan-next-modal plan-next-modal--ask">
              <p class="plan-next-modal__kicker">Fehlt heute</p>
              <h3 class="plan-next-modal__title">${ui.escapeHtml(name)}</h3>
              <p class="plan-next-modal__text">Kein Tagesziel und kein Abschluss nötig. Tippe „Wieder da“, wenn die Person doch mitmacht – oder wähle jemand anderen.</p>
              <button type="button" class="btn-primary logbuch-submit today-app-btn" data-plan-absent="${ui.escapeHtml(
                String(absentHandoff.userId)
              )}" data-plan-absent-undo="1" ${state.absentSaving ? "disabled" : ""}>${
                state.absentSaving ? "Speichern…" : "Wieder da – Ziel setzen"
              }</button>
              <button type="button" class="logbuch-btn-ghost today-app-btn today-app-btn--ghost" id="planBackBtn" style="margin-top:10px;width:100%">Zurück zu Mein Tag</button>
            </div>
          </div>
        </div>`;
      portalPlanNextModal(root);
      bindHandlers(root);
      return;
    }

    const sWhat = whatStepComplete();
    const sWas = wasZielStepComplete();
    const sWork = workStepComplete();
    const sControl = controlStepComplete();
    const sPlanB = planBStepComplete();
    const sStrategy = strategyStepComplete();
    const missionReady = sWhat && sWas && sStrategy && sWork;

    const sharedGroup = isSharedGroupDevice() && state.groupContext?.hasGroup && !state.groupContext?.needsSetup;
    const handoffForTopic = sharedGroup ? currentHandoffMember() : null;
    const topicLabel = handoffForTopic
      ? `3. Unterthema · ${handoffForTopic.displayName || "Person"}`
      : "Unterthema";
    const whatBody = `
      <div class="goal-step-card__stack">
        ${renderSubjectField(ui)}
        ${renderGroupRolePicker(ui)}
        <div class="${sharedGroup ? "plan-group-topic-section" : ""}">
          ${renderCheckpointField(ui)}
          ${ui.fieldWrap(
            ui.fieldLabel(topicLabel, { required: true }),
            !groupRoleComplete()
              ? `<div class="logbuch-msg logbuch-msg-info">${
                  sharedGroup
                    ? "Zuerst Person und Rolle wählen — dann Unterthema."
                    : "Zuerst Rolle wählen."
                }</div>`
              : renderWhatGoalTiles(ui)
          )}
        </div>
        ${
          sWhat && sWas
            ? continueRow("planWasContinue", "Weiter", true)
            : ""
        }
      </div>`;

    if (state.activeStep === 1 && whatStepComplete()) {
      if (roleGoalRequired()) {
        ensureSilentLevel();
      } else {
        const opts = wasZielTierOptions();
        if (opts.length === 1 && state.selectedLevel !== opts[0].value) {
          state.selectedLevel = opts[0].value;
          syncLevelGoalText();
          refreshHowGoals();
        }
      }
    }

    const wasZielBody = (() => {
      if (roleGoalRequired()) {
        return `<div class="goal-step-card__stack">${renderRoleGoalField(ui)}${continueRow(
          "planWasContinue",
          "Weiter",
          roleGoalSatisfied() && !!state.levelGoalText
        )}</div>`;
      }
      const opts = wasZielTierOptions();
      if (!opts.length) {
        return `<div class="goal-step-card__stack"><div class="logbuch-msg logbuch-msg-info">Für dieses Unterthema sind noch keine Was-Ziele hinterlegt.</div></div>`;
      }
      const V = window.LogbuchVisuals;
      const tiles = opts.map((o) => ({
        value: o.value,
        title: o.label,
        desc: "",
        icon: "◆",
        accent: "#f2c400"
      }));
      return `<div class="goal-step-card__stack">
        <p class="way-to-goal__intro">Wähle dein Was-Ziel für heute.</p>
        ${
          V
            ? V.strategyTileGrid(tiles, state.selectedLevel, "data-was-tier", {
                multi: false
              })
            : ui.select(
                "selectedLevel",
                opts,
                state.selectedLevel,
                { phase: "plan", placeholder: "Was-Ziel wählen…" }
              )
        }
        ${continueRow("planWasContinue", "Weiter", !!(state.selectedLevel && state.levelGoalText))}
      </div>`;
    })();

    const strategyBody = `<div class="goal-step-card__stack">${renderStartSection(ui)}</div>`;
    const workBody = `<div class="goal-step-card__stack">${renderWorkSection(ui)}</div>`;
    const planBBody = `<div class="goal-step-card__stack">${renderPlanBSection(ui)}${continueRow(
      "planPlanBContinue",
      step2Complete() ? "Weiter" : "Zuerst Strategie und Arbeitsweise wählen",
      step2Complete()
    )}</div>`;
    const confidenceBody = `<div class="goal-step-card__stack">
      ${renderConfidenceCards(ui)}
      ${continueRow(
        "planStep3Continue",
        "Weiter zur Mission",
        state.confidenceBefore != null
      )}
    </div>`;

    if (state.handoffNotice) {
      root.innerHTML = `
        <div class="plan-app plan-app--ask">
          ${renderHandoffPopup(ui)}
        </div>`;
      portalPlanNextModal(root);
      bindHandlers(root);
      return;
    }

    root.innerHTML = `
      <div class="plan-app plan-app--ask">
        ${renderGroupContextBanner(ui)}
        ${renderAskWizard(ui)}
      </div>
      ${renderAfterSaveModal()}`;

    portalPlanNextModal(root);
    bindHandlers(root);
  }

  function bindStaticHandlers(root) {
    root.querySelector("#planBackBtn")?.addEventListener("click", () => {
      goToTodayFromPlan();
    });
    root.querySelector("#planGoGruppenmodus")?.addEventListener("click", () => {
      const q = new URLSearchParams(
        root.querySelector("#planGoGruppenmodus")?.dataset?.query || ""
      );
      window.StudentRouter?.navigateToSection("gruppenmodus", { query: q });
    });
  }

  function updatePlanningPreview(root) {
    const box = root.querySelector("#planSummaryCard");
    if (!box) return;
    box.innerHTML = renderPlanSummaryContent(UI());
    const submitBtn = root.querySelector("#planSubmitBtn");
    if (submitBtn) submitBtn.disabled = state.submitting;
  }

  function afterChoiceChange(root) {
    const prev = state.activeStep;
    syncActiveStep();
    if (state.activeStep !== prev || [3, 4, 5].includes(state.activeStep)) {
      render();
      return;
    }
    updatePlanningPreview(root);
  }

  function bindChoiceChips(root, selector, onPick) {
    root.querySelectorAll(selector).forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        onPick(btn);
      });
    });
  }

  function syncRankedTiles(root, selector, datasetKey, selected) {
    const list = selected || [];
    root.querySelectorAll(selector).forEach((chip) => {
      const rank = list.indexOf(chip.dataset[datasetKey]);
      const active = rank >= 0;
      const full = !active && list.length >= 3;
      chip.classList.toggle("is-active", active);
      chip.disabled = full;
      chip.setAttribute("aria-pressed", active ? "true" : "false");
      let badge = chip.querySelector(".strategy-tile__check");
      if (active) {
        const label = String(rank + 1);
        if (!badge) {
          chip.insertAdjacentHTML(
            "afterbegin",
            `<span class="strategy-tile__check" aria-hidden="true">${label}</span>`
          );
        } else if (badge.textContent !== label) {
          badge.textContent = label;
        }
      } else if (badge) {
        badge.remove();
      }
    });
  }

  function bindChipGroups(root) {
    bindChoiceChips(root, "[data-level]", (btn) => {
      state.selectedLevel = btn.dataset.level;
      state.startGoals = [];
      state.howGoalText = null;
      syncLevelGoalText();
      refreshHowGoals();
      syncActiveStep();
      render();
    });

    bindChoiceChips(root, "[data-start-goal]", (btn) => {
      const goal = btn.dataset.startGoal;
      state.startGoals = goal ? [goal] : [];
      syncStartGoalFromHowGoal();
      render();
      scheduleAskAdvance(4);
    });

    bindChoiceChips(root, "[data-control-goal]", (btn) => {
      toggleMulti(state.controlGoals, btn.dataset.controlGoal, 3);
      syncRankedTiles(root, "[data-control-goal]", "controlGoal", state.controlGoals);
      afterChoiceChange(root);
    });

    bindChoiceChips(root, "[data-plan-b]", (btn) => {
      const raw = btn.getAttribute("data-plan-b") || btn.dataset.planB;
      if (!raw) return;
      state.planBStrategies = [raw];
      state.planBAcknowledged = true;
      state.planBOpen = true;
      render();
      if (state.confidenceBefore != null) scheduleAskAdvance(6);
    });

    bindChoiceChips(root, "[data-confidence]", (btn) => {
      state.confidenceBefore = Number(btn.dataset.confidence);
      state.step3Skipped = false;
      render();
      if (state.planBStrategies.length) scheduleAskAdvance(6);
    });
  }

  function bindWorkGoalChips(root) {
    root.querySelectorAll("[data-work-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goal = btn.dataset.workGoal;
        if (!goal) return;
        state.workGoals = [goal];
        render();
        scheduleAskAdvance(5);
      });
    });
  }

  function planModalScope(root) {
    return document.querySelector("body > .plan-next-modal-backdrop") || root;
  }

  function bindHandlers(root) {
    const scope = planModalScope(root);
    document.getElementById("planGoGruppenmodus")?.addEventListener("click", () => {
      const btn = document.getElementById("planGoGruppenmodus");
      const q = new URLSearchParams(btn?.dataset?.query || "");
      window.StudentRouter?.navigateToSection("gruppenmodus", { query: q });
    });
    scope.querySelectorAll("[data-plan-handoff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.getAttribute("data-plan-handoff"));
        if (!Number.isFinite(uid) || uid <= 0) return;
        if (uid === Number(state.handoffUserId) && !state.handoffNotice) return;
        state.handoffUserId = uid;
        state.handoffNotice = null;
        state.pqSeenSection = null;
        resetPlanFormForHandoff();
        loadContext().then(render).catch(() => render());
      });
    });
    scope.querySelectorAll("[data-plan-absent]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = Number(btn.getAttribute("data-plan-absent"));
        if (!Number.isFinite(uid) || uid <= 0) return;
        const undo = btn.getAttribute("data-plan-absent-undo") === "1";
        markMemberAttendance(uid, !undo);
      });
    });
    scope.querySelector("#planHandoffGo")?.addEventListener("click", () => {
      const nextId = Number(state.handoffNotice?.nextUserId);
      state.handoffNotice = null;
      if (Number.isFinite(nextId) && nextId > 0) {
        state.handoffUserId = nextId;
      }
      resetPlanFormForHandoff();
      loadContext().then(render).catch(() => render());
    });
    scope.querySelectorAll("[data-quick-topic]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pickQuickTopic(btn.getAttribute("data-quick-topic"));
        render();
      });
    });
    scope.querySelectorAll("[data-quick-rolegoal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roleGoalId = btn.getAttribute("data-quick-rolegoal");
        state.errorMsg = "";
        render();
      });
    });
    scope.querySelectorAll("[data-quick-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lvl = btn.getAttribute("data-quick-level");
        if (!lvl || lvl === state.selectedLevel) return;
        state.selectedLevel = lvl;
        state.startGoals = [];
        state.howGoalText = null;
        state.errorMsg = "";
        syncLevelGoalText();
        refreshHowGoals();
        render();
      });
    });
    scope.querySelectorAll("[data-quick-start]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = btn.getAttribute("data-quick-start");
        if (!state.startGoals.includes(v) && state.startGoals.length >= QUICK_START_MAX) {
          state.startGoals.shift();
        }
        toggleMulti(state.startGoals, v, QUICK_START_MAX);
        syncStartGoalFromHowGoal();
        state.errorMsg = "";
        render();
      });
    });
    scope.querySelectorAll("[data-plan-role-pick]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sessionId = state.groupContext?.sessionId;
        const roleId = btn.getAttribute("data-plan-role-pick");
        const claim = btn.getAttribute("data-claim") !== "0";
        if (!sessionId || !roleId || state.roleSaving) return;
        const shared = isSharedGroupDevice();
        const handoff = currentHandoffMember();
        const targetUserId = shared
          ? Number(handoff?.userId || state.handoffUserId)
          : null;
        if (shared && (!Number.isFinite(targetUserId) || targetUserId <= 0)) {
          state.errorMsg = "Bitte zuerst eine Person wählen.";
          render();
          return;
        }
        state.roleSaving = true;
        state.errorMsg = "";
        try {
          const url = shared
            ? `/api/student/group-sessions/${sessionId}/roles/assign`
            : `/api/student/group-sessions/${sessionId}/roles/claim`;
          const body = shared
            ? { userId: targetUserId, roleId, claim }
            : { roleId, claim };
          const r = await fetch(url, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(body)
          });
          const data = await r.json().catch(() => ({}));
          if (!r.ok || data.success === false) {
            throw new Error(data.message || data.error || "Rolle konnte nicht gespeichert werden.");
          }
          if (shared && targetUserId) state.handoffUserId = targetUserId;
          if (isQuickGroup()) {
            // Rolle geändert: passende Start-Auswahl neu
            state.startGoals = [];
            state.howGoalText = null;
            state.controlGoals = [];
            state.roleGoalId = null;
          }
          await loadContext();
          state.roleSaving = false;
          render();
        } catch (err) {
          state.roleSaving = false;
          state.errorMsg = err.message || "Rolle speichern fehlgeschlagen.";
          render();
        }
      });
    });
    UI().bindSelects(scope, state, async (field) => {
      if (field === "subject") {
        state.whatGoalId = null;
        state.roleGoalId = null;
        state.whatGoalText = "";
        state.selectedLevel = null;
        state.levelGoalText = "";
        state.startGoals = [];
        state.howGoalText = null;
        state.controlGoals = [];
        state.planBStrategies = [];
        state.selectedCheckpointId = null;
        state.activeStep = 1;
        state.step3Skipped = false;
        state.planBAcknowledged = false;
        state.suggestionApplied = false;
        await loadContext();
        render();
        return;
      }
      if (field === "selectedCheckpointId") {
        state.whatGoalId = null;
        state.roleGoalId = null;
        state.whatGoalText = "";
        state.selectedLevel = null;
        state.levelGoalText = "";
        state.startGoals = [];
        state.howGoalText = null;
        state.controlGoals = [];
        state.activeStep = 1;
        await loadContext();
        render();
        return;
      }
      if (field === "roleGoalId") {
        ensureSilentLevel();
        if (wasZielStepComplete() && state.activeStep === 2) state.activeStep = 3;
        else syncActiveStep();
        render();
        return;
      }
      if (field === "whatGoalId") {
        state.selectedLevel = null;
        state.levelGoalText = "";
        state.roleGoalId = null;
        state.startGoals = [];
        state.howGoalText = null;
        state.controlGoals = [];
        state.planBAcknowledged = false;
        syncLevelGoalText();
        if (isQuickGroup() && roleGoalSatisfied()) ensureSilentLevel();
        syncActiveStep();
        render();
        return;
      }
      if (field === "selectedLevel") {
        state.startGoals = [];
        state.howGoalText = null;
        state.controlGoals = [];
        syncLevelGoalText();
        refreshHowGoals();
        if (wasZielStepComplete() && state.activeStep === 2) state.activeStep = 3;
        else syncActiveStep();
        render();
        return;
      }
      if (field === "howGoalText" || field === "planBStrategyText") {
        updatePlanningPreview(root);
        return;
      }
    });

    bindWorkGoalChips(scope);
    bindChipGroups(scope);

    scope.querySelectorAll("[data-plan-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = Number(btn.dataset.planOpen);
        if (!step) return;
        if (step >= 2 && !whatStepComplete() && state.activeStep !== step) return;
        if (step >= 3 && !wasZielStepComplete() && state.activeStep !== step) return;
        if (step >= 4 && !strategyStepComplete() && state.activeStep !== step) return;
        if (step >= 5 && !workStepComplete() && state.activeStep !== step) return;
        if (step >= 6 && state.confidenceBefore == null && state.activeStep !== step) return;
        openStep(step);
      });
    });

    scope.querySelector("#planPracticeSubjectBtn")?.addEventListener("click", () => {
      openPracticeSubjectModal();
    });

    scope.querySelector("#planAskBack")?.addEventListener("click", () => {
      clearTimeout(askAdvanceTimer);
      if (state.selfSelectOpen) {
        state.selfSelectOpen = false;
        render();
        return;
      }
      state.activeStep = Math.max(1, Number(state.activeStep) - 1);
      render();
    });

    scope.querySelector("#planTopicContinue")?.addEventListener("click", () => {
      if (!whatStepComplete()) return;
      state.activeStep = 2;
      render();
    });
    scope.querySelector("#planWasContinue")?.addEventListener("click", () => {
      if (roleGoalRequired()) ensureSilentLevel();
      if (!step1Complete()) return;
      state.activeStep = 2;
      render();
    });
    scope.querySelector("[data-plan-path='selbst']")?.addEventListener("click", () => {
      if (scope.querySelector("[data-plan-path='selbst']")?.hasAttribute("data-what-goal")) return;
      state.pathChoice = "selbst";
      state.selfSelectOpen = true;
      render();
    });
    bindChoiceChips(scope, "[data-what-goal]", (btn) => {
      const id = btn.getAttribute("data-what-goal");
      if (!id) return;
      const recId = state.nextStep?.goalId;
      state.pathChoice = btn.getAttribute("data-plan-path") || state.pathChoice || "selbst";
      state.otherChoiceHint =
        recId && String(id) !== String(recId)
          ? "Du kannst auch etwas anderes wählen. Die Empfehlung bleibt nur ein Hinweis."
          : "";
      state.whatGoalId = id;
      state.selectedLevel = null;
      state.levelGoalText = "";
      state.roleGoalId = null;
      state.startGoals = [];
      state.howGoalText = null;
      state.controlGoals = [];
      state.planBAcknowledged = false;
      state.showAllLearn = false;
      syncLevelGoalText();
      if (state.nextStep?.tier && String(state.nextStep.goalId) === String(id)) {
        state.selectedLevel = state.nextStep.tier;
        syncLevelGoalText();
      }
      if (roleGoalRequired() && state.roleWasGoalOptions.length === 1) {
        state.roleGoalId = state.roleWasGoalOptions[0].id;
        ensureSilentLevel();
      }
      refreshHowGoals();
      render();
      scheduleAskAdvance(2);
    });
    bindChoiceChips(scope, "[data-role-goal]", (btn) => {
      const id = btn.getAttribute("data-role-goal");
      if (!id) return;
      state.roleGoalId = id;
      ensureSilentLevel();
      render();
      scheduleAskAdvance(3);
    });
    bindChoiceChips(scope, "[data-was-tier]", (btn) => {
      state.selectedLevel = btn.dataset.wasTier;
      syncLevelGoalText();
      refreshHowGoals();
      state.startGoals = [];
      state.howGoalText = null;
      render();
      scheduleAskAdvance(3);
    });
    bindChoiceChips(scope, "[data-plan-checkpoint]", async (btn) => {
      const id = btn.getAttribute("data-plan-checkpoint");
      if (!id) return;
      state.selectedCheckpointId = id;
      await loadContext();
      render();
    });
    scope.querySelector("#planLearnMore")?.addEventListener("click", () => {
      state.showAllLearn = true;
      render();
    });
    scope.querySelector("#planStep5Continue")?.addEventListener("click", () => {
      if (state.confidenceBefore == null || !state.planBStrategies.length) return;
      state.planBAcknowledged = true;
      state.activeStep = 6;
      render();
    });
    scope.querySelector("#planWorkContinue")?.addEventListener("click", () => {
      if (!step2Complete()) return;
      state.activeStep = 3;
      render();
    });
    scope.querySelector("#planPlanBContinue")?.addEventListener("click", () => {
      state.planBAcknowledged = true;
      if (!step2Complete()) return;
      state.activeStep = 3;
      render();
    });
    scope.querySelector("#planStep3Continue")?.addEventListener("click", () => {
      if (state.confidenceBefore == null) return;
      state.activeStep = 4;
      render();
    });

    root.querySelector("#planApplySuggestion")?.addEventListener("click", applySuggestion);
    root.querySelector("#planDismissSuggestion")?.addEventListener("click", () => {
      state.suggestion = null;
      state.suggestionApplied = false;
      render();
    });

    const details = scope.querySelector("#planDetailsText");
    details?.addEventListener("input", () => {
      state.detailsText = details.value.slice(0, 100);
      const count = scope.querySelector("#planDetailsCount");
      if (count) count.textContent = String(state.detailsText.length);
      updatePlanningPreview(scope);
    });

    document.getElementById("planSubmitBtn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      submitPlan();
    });
    scope.querySelector("#planBackBtn")?.addEventListener("click", () => {
      goToTodayFromPlan();
    });
  }

  async function submitPlan() {
    if (state.submitting) return;

    function fail(msg, step) {
      state.submitting = false;
      state.errorMsg = msg;
      if (step) state.activeStep = step;
      render();
    }

    if (!state.subject) {
      fail("Bitte wähle ein Fach.", 1);
      return;
    }
    if (!state.whatGoalId) {
      fail("Bitte wähle ein Unterthema.", 1);
      return;
    }
    if (state.checkpoints.length > 1 && !state.selectedCheckpointId) {
      fail("Bitte wähle den Nachweis, für den du arbeitest.", 1);
      return;
    }
    if (!roleGoalSatisfied()) {
      fail(
        roleGoalRequired()
          ? "Bitte wähle ein Was-Ziel zu deiner Rolle."
          : "Bitte wähle ein Was-Ziel.",
        2
      );
      return;
    }
    if (isSharedGroupDevice() && !state.handoffUserId) {
      fail("Bitte zuerst die Person am Tablet wählen.");
      return;
    }
    ensureSilentLevel();
    syncLevelGoalText();
    if (!state.selectedLevel || !state.levelGoalText) {
      fail("Bitte wähle ein Was-Ziel.", 2);
      return;
    }
    if (!state.startGoals.length) {
      fail("Bitte wähle eine Lernstrategie.", 3);
      return;
    }
    if (state.workGoals.length < 1) {
      fail("Bitte wähle eine Arbeitsweise, zum Beispiel „Kein Handy“.", 4);
      return;
    }
    if (state.confidenceBefore == null) {
      fail("Bitte wähle, wie sicher du gerade bist.", 5);
      return;
    }
    if (!state.planBStrategies.length) {
      fail("Bitte wähle einen Plan B.", 5);
      return;
    }
    state.planBAcknowledged = true;

    syncStartGoalFromHowGoal();

    if (state.confidenceBefore != null) {
      state.confidenceBefore = Number(state.confidenceBefore);
    }

    state.errorMsg = "";
    state.submitting = true;
    render();

    const checkpoint = pickedCheckpoint();
    const howJoined = joinMulti(state.startGoals);
    const planBJoined = joinMulti(state.planBStrategies);

    try {
      // Nur echtes Bearbeiten → PATCH; sonst POST (legt an oder aktualisiert denselben Slot)
      const isEdit = !!state.editingEntryId;
      const res = await fetch(
        isEdit
          ? `/api/student/log/plan/${encodeURIComponent(state.editingEntryId)}`
          : "/api/student/log/plan",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
          date: state.date,
          timeslot: state.timeslot || null,
          subject: state.subject,
          checkpointId: checkpoint?.id || state.selectedCheckpointId || null,
          checkpointTitle: checkpoint
            ? `${checkpoint.typeLabel || "Nachweis"}: ${checkpoint.title}`
            : null,
          whatGoalId: state.whatGoalId,
          roleGoalId: state.roleGoalId || null,
          whatGoalText: state.whatGoalText.trim(),
          selectedLevel: state.selectedLevel,
          howGoalText: state.startGoals,
          goal: howJoined,
          detailsText: state.detailsText.trim() || null,
          workGoals: state.workGoals,
          socialForm: state.socialForm,
          strategy: state.controlGoals,
          confidenceBefore:
            state.confidenceBefore != null ? Number(state.confidenceBefore) : null,
          planBStrategyText: planBJoined,
          freitext: state.detailsText.trim() || null,
          practice: state.practice || undefined,
          entryKind: state.practice ? "practice" : undefined,
          forUserId:
            isSharedGroupDevice() && state.handoffUserId
              ? Number(state.handoffUserId)
              : undefined
        })
      });

      let data = null;
      try {
        data = await res.json();
      } catch (_) {
        state.submitting = false;
        state.errorMsg = `Speichern fehlgeschlagen (Server ${res.status}).`;
        render();
        return;
      }

      if (!data.success) {
        state.submitting = false;
        // Shared-Tablet: bereits gespeichertes Ziel nicht still schlucken – Person als fertig,
        // weiter zur nächsten (sonst hängt die Gruppe ohne Handoff).
        if (data.readOnly && isSharedGroupDevice()) {
          const doneId = Number(data.planningUserId || state.handoffUserId);
          const advanced = await advanceSharedHandoffAfterSave(doneId);
          if (advanced) return;
          state.handoffNotice = null;
          state.afterSaveOpen = false;
          goToTodayFromPlan();
          return;
        }
        if (data.readOnly && data.entryId) {
          state.entryId = data.entryId;
          await loadContext();
          render();
          return;
        }
        state.errorMsg = data.message || "Speichern fehlgeschlagen.";
        render();
        return;
      }

      // XP-Leiste nicht blockierend laden – sonst hängt „Speichern…“ nach erfolgreichem Ziel
      if (typeof window.loadMe === "function") {
        Promise.resolve(window.loadMe()).catch((err) => console.error("loadMe:", err));
      }

      state.submitting = false;
      teardownPlanNextModal();
      // Shared-Tablet: erst nach Speichern weitergeben – großer Handoff-Screen
      if (isSharedGroupDevice()) {
        const doneId = Number(data.planningUserId || state.handoffUserId);
        const advanced = await advanceSharedHandoffAfterSave(doneId);
        if (advanced) return;
      }
      state.handoffNotice = null;
      state.savedCityMap = data.cityMap || null;
      state.afterSaveOpen = false;
      if (!isEdit) {
        state.xpFlash = true;
        render();
        setTimeout(async () => {
          state.xpFlash = false;
          if (isOtherDayPlan()) {
            if (data.entry?.id) state.entryId = data.entry.id;
            try {
              await loadContext();
            } catch (err) {
              console.error(err);
            }
            if (!state.existingEntry) rememberSavedGoal(data.entry);
            state.justSavedGoal = true;
            render();
            return;
          }
          goToTodayFromPlan();
        }, 900);
        return;
      }
      if (isOtherDayPlan()) {
        if (data.entry?.id) state.entryId = data.entry.id;
        try {
          await loadContext();
        } catch (err) {
          console.error(err);
        }
        if (!state.existingEntry) rememberSavedGoal(data.entry);
        state.justSavedGoal = true;
        render();
        return;
      }
      goToTodayFromPlan();
    } catch (err) {
      console.error(err);
      state.submitting = false;
      teardownPlanNextModal();
      state.errorMsg = "Netzwerkfehler – bitte erneut versuchen.";
      render();
    }
  }

  async function loadContext() {
    const params = new URLSearchParams({ date: state.date });
    if (state.practice) params.set("practice", "1");
    if (state.entryId) params.set("entryId", state.entryId);
    if (!state.practice && state.timeslot) params.set("timeslot", state.timeslot);
    if (state.subject) params.set("subject", state.subject);
    if (state.selectedCheckpointId) {
      params.set("checkpointId", state.selectedCheckpointId);
    }
    if (state.handoffUserId && isSharedGroupDevice()) {
      params.set("forUserId", String(state.handoffUserId));
    }

    const res = await fetch(`/api/student/log/plan-context?${params}`);
    if (!res.ok) {
      throw new Error(`Plan-Kontext konnte nicht geladen werden (${res.status})`);
    }
    const data = await res.json();

    state.socialUnlock = data.socialUnlock || { gruppe: false, frei: false };
    state.groupContext = data.groupContext || null;
    const inSharedPlanPhase = sharedPlanPhaseActive(params);
    if (inSharedPlanPhase) {
      state.handoffUserId = resolveSharedPlanTargetId(params);
      params.set("forUserId", String(state.handoffUserId));
    }
    const planningId =
      data.planningUserId != null ? Number(data.planningUserId) : null;
    let existing = inSharedPlanPhase ? null : data.existingEntry || null;
    const existingOwner =
      existing?.user_id != null ? Number(existing.user_id) : null;
    // Nur Tagesziel der Person am Tablet – nie das des Login-Accounts „mitnehmen“
    // (user_id fehlt → Eintrag behalten, nicht verwerfen)
    if (
      existing &&
      planningId &&
      existingOwner != null &&
      Number.isFinite(existingOwner) &&
      existingOwner !== planningId
    ) {
      existing = null;
    }
    state.existingEntry = existing;
    if (
      existing &&
      (!planningId ||
        existingOwner == null ||
        !Number.isFinite(existingOwner) ||
        existingOwner === planningId)
    ) {
      // Gespeichertes Tagesziel anzeigen – nicht erneut den Wizard öffnen
      state.editingEntryId = null;
      state.entryId = existing.id;
      state.existingEntry = existing;
    } else if (existing && planningId && planningId !== Number(data.actorUserId)) {
      // Andere Person hat schon ein Ziel – Formular leer lassen (Handoff-Übersicht)
      state.existingEntry = null;
      state.editingEntryId = null;
      state.entryId = null;
    } else if (!existing) {
      state.editingEntryId = null;
      state.entryId = inSharedPlanPhase ? null : params.get("entryId") || null;
      state.existingEntry = null;
    }
    state.hasClass = data.hasClass !== false;
    state.howGoalsBase = Array.isArray(data.howGoals) ? data.howGoals : HOW_GOAL_OPTIONS;
    refreshHowGoals();
    state.whatGoalOptions = Array.isArray(data.whatGoalOptions) ? data.whatGoalOptions : [];
    state.roleWasGoalOptions = Array.isArray(data.roleWasGoalOptions)
      ? data.roleWasGoalOptions
      : [];
    state.levelOptions = Array.isArray(data.levelOptions) ? data.levelOptions : LEVEL_OPTIONS;
    state.checkpoints = Array.isArray(data.checkpoints) ? data.checkpoints : [];
    state.nextCheckpoint = data.selectedCheckpoint || data.nextCheckpoint || null;
    state.selectedCheckpointId =
      data.selectedCheckpoint?.id ||
      state.selectedCheckpointId ||
      (state.checkpoints.length === 1 ? state.checkpoints[0].id : null);
    state.goalSource = data.goalSource || "none";
    state.nextStep = data.nextStep || null;
    state.nextStepsBySubject = data.nextStepsBySubject || {};
    state.hasGoalsBySubject = data.hasGoalsBySubject || {};
    if (!Object.keys(state.nextStepsBySubject).length) {
      try {
        const todayRes = await fetch("/api/student/log/today");
        if (todayRes.ok) {
          const todayData = await todayRes.json();
          state.nextStepsBySubject = todayData.nextStepsBySubject || {};
          state.hasGoalsBySubject = todayData.hasGoalsBySubject || state.hasGoalsBySubject;
        }
      } catch (_) {}
    }
    state.lastWorked = data.lastWorked || null;
    state.hasLearningGoals = data.hasLearningGoals !== false;
    state.practice = !!(data.practice || state.practice);
    state.subjectLocked = state.practice ? false : !!data.subjectLocked;
    if (data.planningUserId) {
      const planned = Number(data.planningUserId);
      const wanted = params.has("forUserId") ? Number(params.get("forUserId")) : null;
      if (inSharedPlanPhase && wanted && Number.isFinite(wanted) && wanted > 0) {
        state.handoffUserId = wanted;
        state.editingEntryId = null;
        state.entryId = null;
        state.existingEntry = null;
      } else if (wanted && Number.isFinite(wanted) && wanted > 0 && planned !== wanted) {
        state.handoffUserId = wanted;
        state.editingEntryId = null;
        state.entryId = null;
        state.existingEntry = null;
      } else {
        state.handoffUserId = planned;
      }
    } else if (state.groupContext) {
      syncHandoffMember();
    }

    // Shared: solange nicht alle Ziele da sind → Kontext für die gewählte Person ohne Ziel
    if (inSharedPlanPhase) {
      state.existingEntry = null;
      state.editingEntryId = null;
      state.entryId = null;
      const wantTarget = Number(state.handoffUserId);
      const gotTarget = data.planningUserId != null ? Number(data.planningUserId) : null;
      if (wantTarget && gotTarget !== wantTarget) {
        params.set("forUserId", String(wantTarget));
        const resPending = await fetch(`/api/student/log/plan-context?${params}`);
        if (resPending.ok) {
          const dataPending = await resPending.json();
          state.groupContext = dataPending.groupContext || state.groupContext;
          state.whatGoalOptions = Array.isArray(dataPending.whatGoalOptions)
            ? dataPending.whatGoalOptions
            : state.whatGoalOptions;
          state.roleWasGoalOptions = Array.isArray(dataPending.roleWasGoalOptions)
            ? dataPending.roleWasGoalOptions
            : [];
          state.howGoalsBase = Array.isArray(dataPending.howGoals)
            ? dataPending.howGoals
            : state.howGoalsBase;
          refreshHowGoals();
          if (dataPending.planningUserId) {
            state.handoffUserId = Number(dataPending.planningUserId);
          }
          state.existingEntry = null;
          state.entryId = null;
        }
      }
    }

    if (data.lockedSubject) {
      state.subject = data.lockedSubject;
    } else if (!state.subject && data.suggestedSubject) {
      state.subject = data.suggestedSubject;
    }

    if (!state.editingEntryId && !state.existingEntry) {
      state.suggestion = data.previousSuggestion || null;
    } else {
      state.suggestion = null;
    }

    syncSubjectScopedSelections();

    restoreRoleGoalSelection(
      state.editingEntryId
        ? {
            role_goal_id: state.roleGoalId,
            role_goal_text: state._editRoleGoalText
          }
        : null
    );
    if (state.roleGoalId && !selectedRoleGoal()) {
      restoreRoleGoalSelection({
        role_goal_id: null,
        role_goal_text: state._editRoleGoalText
      });
    }
    if (!state.roleGoalId && state.roleWasGoalOptions.length === 1) {
      state.roleGoalId = state.roleWasGoalOptions[0].id;
    }

    if (state.startGoals.length) {
      state.startGoals = state.startGoals.filter((g) => isAllowedStartGoal(g));
      state.howGoalText = joinMulti(state.startGoals);
    }
    if (state.whatGoalId) {
      const picked = state.whatGoalOptions.find((g) => String(g.id) === String(state.whatGoalId));
      if (picked) {
        syncLevelGoalText();
      } else if (state.editingEntryId) {
        // Beim Bearbeiten Option behalten, auch wenn die Liste neu gefiltert ist
        if (!state.levelGoalText) ensureSilentLevel();
      } else {
        state.whatGoalId = null;
        state.whatGoalText = "";
        state.selectedLevel = null;
        state.levelGoalText = "";
      }
    }
    if (state.editingEntryId) ensureSilentLevel();
    if (!state.editingEntryId) syncActiveStep();

    // Shared: nach erstem Kontext die aktuelle Handoff-Person nachladen (Rollen-/Zielkontext)
    const shared = isSharedGroupDevice();
    const wantFor = shared ? Number(state.handoffUserId) : null;
    const gotFor = data.planningUserId != null ? Number(data.planningUserId) : null;
    if (
      shared &&
      wantFor &&
      gotFor !== wantFor &&
      !params.has("forUserId")
    ) {
      params.set("forUserId", String(wantFor));
      const res2 = await fetch(`/api/student/log/plan-context?${params}`);
      if (res2.ok) {
        const data2 = await res2.json();
        state.groupContext = data2.groupContext || state.groupContext;
        state.whatGoalOptions = Array.isArray(data2.whatGoalOptions)
          ? data2.whatGoalOptions
          : state.whatGoalOptions;
        state.roleWasGoalOptions = Array.isArray(data2.roleWasGoalOptions)
          ? data2.roleWasGoalOptions
          : [];
        if (state.roleGoalId && !selectedRoleGoal()) state.roleGoalId = null;
        state.howGoalsBase = Array.isArray(data2.howGoals) ? data2.howGoals : state.howGoalsBase;
        refreshHowGoals();
        if (data2.planningUserId) state.handoffUserId = Number(data2.planningUserId);
        const e2 = data2.existingEntry;
        if (
          !sharedPlanPhaseActive(params) &&
          e2 &&
          Number(data2.planningUserId) === wantFor &&
          Number(e2.user_id) === wantFor
        ) {
          state.existingEntry = e2;
          state.editingEntryId = null;
          state.entryId = e2.id;
        } else {
          state.editingEntryId = null;
          state.entryId = null;
          state.existingEntry = null;
        }
        if (!state.editingEntryId) syncActiveStep();
      }
    }
  }

  async function init(query) {
    const q = query || new URLSearchParams(location.search);

    state.date = q.get("date") || todayIso();
    state.entryId = q.get("entryId") || null;
    state.practice =
      q.get("practice") === "1" || String(q.get("entryKind") || "").toLowerCase() === "practice";
    state.timeslot = state.practice ? null : q.get("timeslot") || null;
    state.subject = q.get("subject") || null;
    state.whatGoalId = null;
    state.roleGoalId = null;
    state.whatGoalText = "";
    state.selectedLevel = null;
    state.levelGoalText = "";
    state.howGoalText = null;
    state.startGoals = [];
    state.controlGoals = [];
    state.planBStrategies = parseMulti(
      window.LogbuchStrategies?.rememberedPlanB() || null,
      PLAN_B(state.subject)
    );
    syncSubjectScopedSelections();
    state.workGoals = [];
    state.socialForm = null;
    state.confidenceBefore = null;
    state.detailsText = "";
    state.whatGoalOptions = [];
    state.roleWasGoalOptions = [];
    state.checkpoints = [];
    state.selectedCheckpointId = null;
    state.nextCheckpoint = null;
    state.goalSource = "none";
    state.existingEntry = null;
    state.editingEntryId = null;
    state.hasClass = true;
    state.subjectLocked = false;
    state.submitting = false;
    state.errorMsg = "";
    state.activeStep = 1;
    state.step3Skipped = false;
    state.planBAcknowledged = false;
    state.selfSelectOpen = false;
    state.showAllLearn = false;
    state.planBOpen = false;
    state.xpFlash = false;
    state.pathChoice = null;
    state.otherChoiceHint = "";
    state.suggestion = null;
    state.suggestionApplied = false;
    state.afterSaveOpen = false;
    state.justSavedGoal = false;
    state.savedCityMap = null;
    state.groupContext = null;
    state.handoffUserId = null;
    const forUserInit = q.get("forUserId");
    if (forUserInit && Number.isFinite(Number(forUserInit)) && Number(forUserInit) > 0) {
      state.handoffUserId = Number(forUserInit);
    }
    state.roleSaving = false;
    teardownPlanNextModal();

    const root = document.getElementById("plan-screen-root");
    if (root) {
      root.innerHTML = `<div class="logbuch-loading">Lade Planung…</div>`;
    }

    try {
      await loadContext();
      render();
      if (state.practice && !state.subject && !state.existingEntry && !state.editingEntryId) {
        openPracticeSubjectModal();
      }
    } catch (err) {
      console.error(err);
      if (root) {
        root.innerHTML = UI().msg("Planung konnte nicht geladen werden.");
      }
    }
  }

  window.LogbuchPlan = { init };
})();
