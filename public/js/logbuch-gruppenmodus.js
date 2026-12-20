/**
 * Schüler – Gruppenmodus (Ein-Gerät-Assistent für Laborarbeit).
 */
(function () {
  const LS_KEY = "sol-group-mode-draft";

  const state = {
    bootstrap: null,
    sessionId: null,
    bundle: null,
    screen: "home", // home | pick-subject | pick-topic | members | roles | shared | handoff | what | how | confirm | overview | work | mid-handoff | mid | reflect-handoff | reflect | done
    selectedMembers: [],
    roleAssignments: {}, // roleId -> [userId, ...] (Rollen dürfen doppelt)
    sharedGoal: "",
    currentMemberIdx: 0,
    draftGoal: {
      whatGoalId: null,
      whatGoalText: "",
      whatGoals: [],
      selectedLevel: null,
      howGoalId: null,
      howGoalText: "",
      howGoals: [],
      customHow: false
    },
    draftSharedGoalId: null,
    midDraft: { changeFocuses: [], changeStrategy: null, changeStrategies: [] },
    reflectDraft: {},
    midStep: 1,
    reflectStep: 1,
    midEditMode: false,
    missionFactIndex: 0,
    saveState: "idle", // idle | saving | saved | error
    message: "",
    error: "",
    loading: false
  };

  let pollTimer = null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function root() {
    return document.getElementById("gruppenmodus-screen-root");
  }

  function settings() {
    return state.bundle?.settings || {};
  }

  function isPersonal() {
    return String(settings().deviceMode || "shared") === "personal";
  }

  function myUserId() {
    return Number(state.bootstrap?.studentId || 0);
  }

  function isAcceptedMember(member) {
    return String(member?.inviteStatus || "accepted") !== "pending";
  }

  function allMembers() {
    return state.bundle?.members || [];
  }

  function members() {
    // Fortschritt/Checks nur für angenommene Mitglieder (wie sessionProgress serverseitig)
    return allMembers().filter(isAcceptedMember);
  }

  function pendingMembers() {
    return allMembers().filter((m) => !isAcceptedMember(m));
  }

  function myMember() {
    const uid = myUserId();
    return allMembers().find((m) => Number(m.userId) === uid) || null;
  }

  function focusSelf() {
    const uid = myUserId();
    const idx = members().findIndex((m) => Number(m.userId) === uid);
    state.currentMemberIdx = idx >= 0 ? idx : 0;
    return currentMember();
  }

  function fillDraftFromMember(m) {
    const whatGoals = (m?.whatGoals || []).length
      ? m.whatGoals
      : m?.whatGoalText
        ? [{ id: m.whatGoalId, text: m.whatGoalText }]
        : [];
    const howGoals = (m?.howGoals || []).length
      ? m.howGoals
      : m?.howGoalText
        ? [{ id: m.howGoalId, text: m.howGoalText }]
        : [];
    state.draftGoal = {
      ...emptyDraftGoal(),
      whatGoals,
      howGoals,
      whatGoalId: whatGoals[0]?.id || null,
      whatGoalText: whatGoals.map((g) => g.text).join(" · "),
      howGoalId: howGoals[0]?.id || null,
      howGoalText: howGoals.map((g) => g.text).join(" · ")
    };
  }

  function goOwnGoals() {
    const me = focusSelf();
    if (!me) {
      state.screen = "members";
      return;
    }
    if (me.goalsComplete) {
      state.screen = "overview";
      return;
    }
    fillDraftFromMember(me);
    state.screen = "what";
  }

  function afterOwnStep(kind) {
    if (kind === "goals") {
      state.screen = "overview";
      return;
    }
    if (kind === "mid") {
      state.screen = "work";
      return;
    }
    const me = myMember();
    state.screen = me?.reflectionAt && state.bundle?.progress?.reflectComplete ? "done" : "work";
  }

  function currentMember() {
    return members()[state.currentMemberIdx] || null;
  }

  function topicGoals() {
    const me = myMember();
    const focus = memberTopicFocus();
    const topicId =
      focus?.topicId || me?.topicId || state.bundle?.session?.topicId || null;
    const topicName =
      focus?.topicName || me?.topicName || state.bundle?.session?.topicName || null;
    const topics = state.bundle?.topics || [];
    // Thema-ID (level_check) oder Unterthema-ID (goal) auflösen
    let topic = topics.find((t) => String(t.id) === String(topicId));
    if (!topic && topicId) {
      topic = topics.find((t) =>
        (t.goals || []).some((g) => String(g.id) === String(topicId))
      );
    }
    if (!topic && topicName) {
      topic = topics.find(
        (t) =>
          String(t.name || "")
            .trim()
            .toLowerCase() === String(topicName).trim().toLowerCase()
      );
      if (!topic) {
        topic = topics.find((t) =>
          (t.goals || []).some(
            (g) =>
              String(g.text || "")
                .trim()
                .toLowerCase() === String(topicName).trim().toLowerCase()
          )
        );
      }
    }
    if (!topic) topic = topics[0];
    return topic?.goals || [];
  }

  /** Unterthemen (goals) flach für die Auswahl – Themen sind nur Gruppierung. */
  function selectableSubtopics() {
    const topics = state.bundle?.topics || [];
    const out = [];
    for (const t of topics) {
      for (const g of t.goals || []) {
        if (!g?.id) continue;
        out.push({
          id: g.id,
          title: g.text || "Unterthema",
          sub: t.name || t.catalogName || "",
          themaId: t.id,
          themaName: t.name || ""
        });
      }
    }
    // Fallback: alte Sessions / Pläne ohne Goals → Themen selbst anbieten
    if (!out.length && topics.length) {
      return topics.map((t) => ({
        id: t.id,
        title: t.name,
        sub: t.catalogName || `${(t.goals || []).length} Kompetenzen`,
        disabled: !(t.goals || []).length && !settings().allowFreeWhatGoal,
        themaId: t.id,
        themaName: t.name || ""
      }));
    }
    return out;
  }

  function parentThemaName(topicId) {
    const topics = state.bundle?.topics || [];
    const id = String(topicId || "");
    const asThema = topics.find((t) => String(t.id) === id);
    if (asThema) return asThema.name || "";
    for (const t of topics) {
      if ((t.goals || []).some((g) => String(g.id) === id)) return t.name || "";
    }
    return "";
  }

  /** Aktive Rollen-Was-/Wie-Ziele für das aktuelle Mitglied (nach zugewiesenen Rollen). */
  function roleGoalsForCurrentMember(type) {
    const m = currentMember();
    const want = String(type || "WAS").toUpperCase() === "WIE" ? "WIE" : "WAS";
    const assigned = m?.roles || [];
    const defs = settings().roles || [];
    const out = [];
    const seen = new Set();
    for (const role of assigned) {
      const def =
        defs.find((r) => String(r.id) === String(role.roleId)) ||
        defs.find((r) => normalizeText(r.name) === normalizeText(role.name));
      if (!def || def.active === false) continue;
      const list = want === "WIE" ? def.howGoals || [] : def.wasGoals || [];
      for (const g of list) {
        if (g.active === false) continue;
        const key = String(g.id || g.text);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          ...g,
          roleName: role.name || def.name,
          roleId: def.id
        });
      }
    }
    return out;
  }

  function normalizeText(s) {
    return String(s || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function levelGoalCardText(goal) {
    const tiers = state.bundle?.levelOptions || [];
    const bits = [goal.text];
    if (goal.rookieGoalText || goal.operatorGoalText || goal.streetLegendGoalText) {
      const labels = [];
      if (goal.rookieGoalText) labels.push("Rookie");
      if (goal.operatorGoalText) labels.push("Operator");
      if (goal.streetLegendGoalText) labels.push("Street Legend");
      if (labels.length) bits.push(labels.join(" · "));
    } else if (tiers.length) {
      /* no-op */
    }
    return bits;
  }

  function persistLocal() {
    try {
      localStorage.setItem(
        LS_KEY,
        JSON.stringify({
          userId: myUserId(),
          sessionId: state.sessionId,
          screen: state.screen,
          currentMemberIdx: state.currentMemberIdx,
          selectedMembers: state.selectedMembers,
          roleAssignments: state.roleAssignments,
          sharedGoal: state.sharedGoal,
          draftGoal: state.draftGoal,
          midDraft: state.midDraft,
          reflectDraft: state.reflectDraft
        })
      );
    } catch (_) {}
  }

  function restoreLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw);
      // Entwurf gehört evtl. einem anderen Konto auf demselben Gerät
      if (!draft || !myUserId() || Number(draft.userId) !== myUserId()) {
        localStorage.removeItem(LS_KEY);
        return null;
      }
      return draft;
    } catch {
      return null;
    }
  }

  function setSave(s) {
    state.saveState = s;
    const el = document.getElementById("gmSaveBadge");
    if (!el) return;
    el.textContent =
      s === "saving"
        ? "Wird gespeichert …"
        : s === "saved"
          ? "Gespeichert"
          : s === "error"
            ? "Noch nicht synchronisiert"
            : "";
    el.className = `gm-save-badge gm-save-badge--${s}`;
  }

  async function api(url, options = {}) {
    setSave("saving");
    try {
      const r = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setSave("error");
        throw new Error(data.message || data.error || "Das hat nicht geklappt.");
      }
      if (data.success === false) {
        setSave("error");
        throw new Error(data.message || "Das hat nicht geklappt.");
      }
      setSave("saved");
      return data;
    } catch (err) {
      setSave("error");
      throw err;
    }
  }

  /** Gruppe steht → direkt in Mein Tag (Rollen, Unterthema, Ziele dort). */
  function goToMeinTag(subject) {
    const date = state.bootstrap?.date || "";
    state.sessionId = null;
    state.bundle = null;
    state.screen = "home";
    try {
      localStorage.removeItem(LS_KEY);
    } catch (_) {}
    const q = new URLSearchParams();
    if (date) q.set("date", date);
    if (subject) q.set("subject", subject);
    if (window.StudentRouter?.navigateToSection) {
      window.StudentRouter.navigateToSection("today", { query: q });
    } else {
      window.location.assign(`/student/today${q.toString() ? `?${q}` : ""}`);
    }
  }

  function applyBundle(data) {
    if (data.session) {
      const prevTopics = state.bundle?.topics;
      state.bundle = data;
      state.sessionId = data.session.id;
      state.sharedGoal = data.session.sharedGoal || state.sharedGoal;
      if (data.pulseRolledOver) {
        state.message =
          state.message ||
          "Neuer Tag: Der offene Abschlusscheck von gestern wurde zurückgesetzt.";
      }
      // Levelplan-Themen nicht verlieren, wenn eine Antwort sie nicht mitschickt
      if (!Array.isArray(state.bundle.topics) || !state.bundle.topics.length) {
        if (Array.isArray(data.topics) && data.topics.length) {
          state.bundle.topics = data.topics;
        } else if (Array.isArray(prevTopics) && prevTopics.length) {
          state.bundle.topics = prevTopics;
        }
      }
      if (Array.isArray(data.members)) {
        state.selectedMembers = data.members
          .filter((m) => String(m.inviteStatus || "accepted") !== "pending")
          .map((m) => Number(m.userId));
      }
      if (
        data.members?.length &&
        (isPersonal() || Object.keys(state.roleAssignments).length === 0)
      ) {
        const nextAssign = {};
        for (const m of data.members) {
          if (String(m.inviteStatus || "accepted") === "pending") continue;
          for (const role of m.roles || []) {
            if (!role.roleId) continue;
            const rid = String(role.roleId);
            if (!nextAssign[rid]) nextAssign[rid] = [];
            const uid = Number(m.userId);
            if (!nextAssign[rid].includes(uid)) nextAssign[rid].push(uid);
          }
        }
        state.roleAssignments = nextAssign;
      }
    }
    persistLocal();
  }

  function holdersForRole(roleId) {
    const v = state.roleAssignments[String(roleId)];
    if (Array.isArray(v)) return v.map(Number).filter((n) => Number.isFinite(n));
    if (v != null && v !== "") return [Number(v)].filter((n) => Number.isFinite(n));
    return [];
  }

  function roleAssignmentsList() {
    const out = [];
    for (const [roleId, users] of Object.entries(state.roleAssignments || {})) {
      for (const uid of holdersForRole(roleId)) {
        out.push({ roleId, userId: uid });
      }
    }
    return out;
  }

  function everyMemberHasRole(mems = members()) {
    const assigned = new Set(roleAssignmentsList().map((a) => Number(a.userId)));
    return mems.length > 0 && mems.every((m) => assigned.has(Number(m.userId)));
  }

  function setRoleHolders(roleId, userIds) {
    const rid = String(roleId);
    const uniq = [...new Set((userIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0))];
    if (!uniq.length) delete state.roleAssignments[rid];
    else state.roleAssignments[rid] = uniq;
  }

  function toggleRoleHolder(roleId, userId) {
    const uid = Number(userId);
    const cur = holdersForRole(roleId);
    if (cur.includes(uid)) {
      setRoleHolders(
        roleId,
        cur.filter((id) => id !== uid)
      );
      return;
    }
    // Gleiche Rolle für mehrere Personen ist immer erlaubt
    setRoleHolders(roleId, [...cur, uid]);
  }

  function memberTopicFocus() {
    if (isPersonal()) return myMember();
    const pending = members().find((m) => !m.topicId);
    return pending || members()[state.currentMemberIdx] || members()[0] || null;
  }

  async function ensureTopicsLoaded() {
    const subject = state.bundle?.session?.subject;
    if (!subject) return;
    if ((state.bundle?.topics || []).some((t) => (t.goals || []).length)) return;
    try {
      const t = await fetch(
        `/api/student/group-mode/topics?subject=${encodeURIComponent(subject)}`,
        { credentials: "same-origin", cache: "no-store" }
      );
      const topicData = await t.json().catch(() => ({}));
      if (t.ok && state.bundle) {
        state.bundle.topics = topicData.topics || [];
      }
    } catch (_) {}
  }

  function sessionStatusLabel(session) {
    if (!session) return "";
    const members =
      Array.isArray(session.memberNames) && session.memberNames.length
        ? session.memberNames.join(", ")
        : "";
    if (session.sharedGoal) {
      return members ? `${session.sharedGoal} · ${members}` : session.sharedGoal;
    }
    const step = session.setupStep;
    let status = "";
    if (session.status === "standing") status = "Stammgruppe bereit";
    else if (session.status === "setup") {
      if (step === "members") status = "Mitglieder wählen";
      else if (step === "roles") status = "Rollen verteilen";
      else if (step === "ready") status = "Stammgruppe bereit";
      else if (step === "shared_goal") status = "Gemeinsames Vorhaben";
      else if (step === "personal_goals") status = "Persönliche Ziele";
      else if (step === "overview") status = "Bereit zum Start";
      else status = "Wird eingerichtet";
    } else if (session.status === "active" || session.status === "midcheck") status = "In Arbeit";
    else if (session.status === "reflecting") status = "Abschluss";
    else if (session.status === "closed") status = "Fertig";
    else status = session.status || "";
    return members ? `${status} · ${members}` : status;
  }

  function shell(stepLabel, title, body, footer, opts = {}) {
    const meta = opts.meta || "Einrichtungsbereich · Gruppenmodus am Gerät";
    const chips = (opts.chips || []).filter(Boolean);
    return `
      <div class="gm-app plan-app plan-app--accordion">
        <article class="plan-app-hero plan-app-hero--compact plan-app-hero--plan" data-kachel="gruppenarbeit">
          <span class="hub-tile-photo" aria-hidden="true"></span>
          <div class="plan-app-hero__content">
            <div class="plan-app-hero__icon hub-line-icon-wrap" aria-hidden="true">
              <svg class="hub-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div class="plan-app-hero__copy">
              ${stepLabel ? `<p class="plan-app-hero__eyebrow">${esc(stepLabel)}</p>` : `<p class="plan-app-hero__eyebrow">Laborarbeit</p>`}
              <h2 class="plan-app-hero__title">${esc(title)}</h2>
              <p class="plan-app-hero__meta">${esc(meta)}</p>
              ${
                chips.length
                  ? `<div class="plan-app-hero__chips">${chips
                      .map((c) => `<span class="plan-app-hero__chip">${esc(c)}</span>`)
                      .join("")}</div>`
                  : ""
              }
            </div>
          </div>
          <div class="gm-hero-tools">
            <button type="button" class="gm-back" id="gmBackBtn" aria-label="Zurück">←</button>
            <span id="gmSaveBadge" class="gm-save-badge gm-save-badge--${state.saveState}"></span>
          </div>
        </article>
        ${state.error ? `<div class="gm-banner gm-banner--err">${esc(state.error)}</div>` : ""}
        ${state.message ? `<div class="gm-banner gm-banner--ok">${esc(state.message)}</div>` : ""}
        <div class="gm-body">${body}</div>
        <div class="gm-footer">${footer || ""}</div>
      </div>`;
  }

  function gmAccDone(stepNum, title, summary) {
    return `
      <article class="plan-acc is-done gm-acc-static">
        <div class="plan-acc__header" aria-disabled="true">
          <span class="plan-acc__step is-done">✓</span>
          <span class="plan-acc__titles">
            <span class="plan-acc__title">${esc(title)}</span>
            <span class="plan-acc__summary">${esc(summary || "–")}</span>
          </span>
        </div>
      </article>`;
  }

  function gmAccOpen(stepNum, title, hint, bodyHtml) {
    return `
      <article class="plan-acc is-open">
        <div class="plan-acc__header">
          <span class="plan-acc__step">${stepNum}</span>
          <span class="plan-acc__titles">
            <span class="plan-acc__title">${esc(title)}</span>
            <span class="plan-acc__hint">${esc(hint || "Jetzt ausfüllen")}</span>
          </span>
          <span class="plan-acc__chevron" aria-hidden="true">▾</span>
        </div>
        <div class="plan-acc__body">${bodyHtml}</div>
      </article>`;
  }

  function gmAccLocked(stepNum, title) {
    return `
      <article class="plan-acc is-locked gm-acc-static">
        <div class="plan-acc__header" aria-disabled="true">
          <span class="plan-acc__step">${stepNum}</span>
          <span class="plan-acc__titles">
            <span class="plan-acc__title">${esc(title)}</span>
            <span class="plan-acc__summary">Noch offen</span>
          </span>
        </div>
      </article>`;
  }

  function tileAccentFor(item) {
    if (item.accent) return item.accent;
    const hay = `${item.meta || ""} ${item.sub || ""} ${item.badge || ""} ${item.title || ""}`.toLowerCase();
    if (/versuch|experiment|mess/.test(hay)) return "#f2c400";
    if (/protokoll|dokument|notiz/.test(hay)) return "#f2c400";
    if (/produkt|modell|bau|prototyp/.test(hay)) return "#f472b6";
    if (/partner|team|gruppe/.test(hay)) return "#34d399";
    return "#f2c400";
  }

  function tileIconFor(item) {
    if (item.icon) return item.icon;
    const hay = `${item.meta || ""} ${item.sub || ""} ${item.badge || ""} ${item.title || ""}`.toLowerCase();
    if (/versuch|experiment|mess/.test(hay)) return "⚗";
    if (/protokoll|dokument|notiz/.test(hay)) return "▤";
    if (/produkt|modell|bau|prototyp/.test(hay)) return "◈";
    if (/partner|team|gruppe/.test(hay)) return "◎";
    if (/hilfe|frage/.test(hay)) return "?";
    return "◆";
  }

  function cardGrid(items, selectedId, dataAttr) {
    return `<div class="strategy-tile-grid gm-tile-grid">${items
      .map((item) => {
        const selected = String(item.id) === String(selectedId) || item.selected;
        const accent = tileAccentFor(item);
        const desc = item.desc || item.sub || item.meta || item.badge || "";
        const extra = item.dataShared
          ? ` data-shared="${esc(item.dataShared)}"`
          : "";
        return `
        <button type="button"
          class="strategy-tile ${selected ? "is-active" : ""} ${item.disabled ? "is-disabled" : ""}"
          data-${dataAttr}="${esc(item.id)}"${extra}
          style="--tile-accent:${accent}"
          ${item.disabled ? "disabled" : ""}>
          ${selected ? `<span class="strategy-tile__check" aria-hidden="true">✓</span>` : ""}
          <span class="strategy-tile__icon" aria-hidden="true">${esc(tileIconFor(item))}</span>
          <span class="strategy-tile__title">${esc(item.title)}</span>
          ${desc ? `<span class="strategy-tile__desc">${esc(desc)}</span>` : ""}
        </button>`;
      })
      .join("")}</div>`;
  }

  function missionBlock(label, valueHtml) {
    return `<div class="mission-summary__block">
      <p class="mission-summary__label">${esc(label)}</p>
      ${valueHtml}
    </div>`;
  }

  function missionValue(text) {
    return `<p class="mission-summary__value">${esc(text || "–")}</p>`;
  }

  function missionList(items) {
    const list = (items || []).map((g) => (typeof g === "string" ? g : g?.text)).filter(Boolean);
    if (!list.length) return missionValue("–");
    return `<ul class="mission-summary__list">${list
      .map((t) => `<li>${esc(t)}</li>`)
      .join("")}</ul>`;
  }

  function renderMissionCard({ title, step, ready, blocks, status }) {
    return `
      <article class="goal-step-card goal-step-card--wide plan-mission-live gm-mission-card ${
        ready ? "is-ready" : ""
      }">
        <header class="goal-step-card__head">
          <span class="goal-step-card__step">${ready ? "✓" : step || "★"}</span>
          <h3 class="goal-step-card__title">${esc(title)}</h3>
          ${
            status
              ? `<span class="gm-mission-status ${ready ? "is-ready" : ""}">${esc(status)}</span>`
              : ""
          }
        </header>
        <div class="mission-summary">${blocks}</div>
      </article>`;
  }

  function emptyDraftGoal() {
    return {
      whatGoalId: null,
      whatGoalText: "",
      whatGoals: [],
      selectedLevel: null,
      howGoalId: null,
      howGoalText: "",
      howGoals: [],
      customHow: false
    };
  }

  /** Pro Rolle bis zu 3 Ziele – bei mehreren Rollen entsprechend mehr. */
  function perRoleGoalLimit() {
    return 3;
  }

  function memberRoleCount(member) {
    const roles = (member || currentMember())?.roles || [];
    return Math.max(1, roles.length);
  }

  function goalPickLimit(member) {
    return perRoleGoalLimit() * memberRoleCount(member);
  }

  function countGoalsForRole(list, roleName) {
    const key = String(roleName || "").trim().toLowerCase();
    return (list || []).filter(
      (g) => String(g.roleName || "").trim().toLowerCase() === key
    ).length;
  }

  function toggleDraftGoal(kind, goal) {
    const key = kind === "how" ? "howGoals" : "whatGoals";
    const max = goalPickLimit();
    const perRole = perRoleGoalLimit();
    const list = [...(state.draftGoal[key] || [])];
    const idx = list.findIndex((g) => String(g.id) === String(goal.id));
    if (idx >= 0) list.splice(idx, 1);
    else {
      // gleiche Texte nicht doppelt
      if (list.some((g) => String(g.text).trim() === String(goal.text || "").trim())) {
        return true;
      }
      if (list.length >= max) {
        state.error = `Höchstens ${max} verschiedene ${kind === "how" ? "Wie" : "Was"}-Ziele (${perRole} pro Rolle).`;
        return false;
      }
      if (countGoalsForRole(list, goal.roleName) >= perRole) {
        state.error = goal.roleName
          ? `Für „${goal.roleName}“ höchstens ${perRole} Ziele.`
          : `Höchstens ${perRole} Ziele pro Rolle.`;
        return false;
      }
      list.push({ id: goal.id, text: goal.text, roleName: goal.roleName || null });
    }
    state.draftGoal[key] = list;
    if (kind === "how") {
      state.draftGoal.howGoalId = list[0]?.id || null;
      state.draftGoal.howGoalText = list.map((g) => g.text).join(" · ");
      state.draftGoal.customHow = false;
    } else {
      state.draftGoal.whatGoalId = list[0]?.id || null;
      state.draftGoal.whatGoalText = list.map((g) => g.text).join(" · ");
    }
    return true;
  }

  function selectedGoalsPanel(kind) {
    const list = kind === "how" ? state.draftGoal.howGoals || [] : state.draftGoal.whatGoals || [];
    const max = goalPickLimit();
    const perRole = perRoleGoalLimit();
    const roles = memberRoleCount();
    const label = kind === "how" ? "Wie-Ziele" : "Was-Ziele";
    const hint =
      roles > 1
        ? `Bis zu ${perRole} pro Rolle (max. ${max} ${label}).`
        : `Bis zu ${max} verschiedene ${label}.`;
    if (!list.length) {
      return `<p class="gm-muted">Noch keine Auswahl – tippe auf die Karten. ${hint}</p>`;
    }
    return `<div class="gm-selected-panel open">
      <p class="gm-label">Deine Auswahl (${list.length}/${max})</p>
      <ul class="gm-selected-list">${list
        .map(
          (g) =>
            `<li><strong>${esc(g.text)}</strong>${
              g.roleName ? ` <span class="gm-muted">(${esc(g.roleName)})</span>` : ""
            }</li>`
        )
        .join("")}</ul>
    </div>`;
  }

  function renderHome() {
    const enabled = state.bootstrap?.enabledSubjects || [];
    const active = state.bootstrap?.activeSessions || [];
    const mine = active.filter((s) => !!s.isMine);
    const joinable = state.bootstrap?.joinableGroups || [];
    const invites = state.bootstrap?.pendingInvites || [];
    const standing = state.bootstrap?.standingGroups || [];
    const setupRosters = (state.bootstrap?.setupRosters || []).filter((s) => !!s.isMine);
    const fixed = state.bootstrap?.fixedGroups || [];
    const standingOrFixed = standing.length
      ? standing
      : fixed.map((s) => ({ ...s, isMine: true }));
    const subjectsWithStanding = new Set(
      standingOrFixed.map((s) => String(s.subject || "").toLowerCase().trim())
    );
    const subjectsWithSetup = new Set(
      setupRosters.map((s) => String(s.subject || "").toLowerCase().trim())
    );
    const canCreate = enabled.filter((s) => {
      const key = String(s.subject || "").toLowerCase().trim();
      return !subjectsWithStanding.has(key) && !subjectsWithSetup.has(key);
    });
    const body = `
      <p class="gm-lead"><strong>Gruppenmodus = wer ist in welcher Gruppe.</strong> Rolle, Unterthema und Ziele setzt ihr jeden Tag nur in <strong>Mein Tag</strong> – gleiches Thema und gleiche Rolle sind erlaubt.</p>
      ${
        invites.length
          ? `<h3 class="gm-h3">Einladungen zur Stammgruppe</h3>
             <div class="gm-cards">
               ${invites
                 .map((s) => {
                   const from = s.hostName
                     ? `Einladung von ${s.hostName}`
                     : "Du wurdest eingeladen";
                   const who = (s.memberNames || []).join(", ") || "Gruppe";
                   return `
                 <div class="gm-card-wrap">
                   <div class="gm-card gm-card--static">
                     <span class="gm-card-title">${esc(s.subject)}${
                       s.groupName ? `: ${esc(s.groupName)}` : ""
                     }</span>
                     <span class="gm-card-sub">${esc(from)}</span>
                     <span class="gm-card-meta">${esc(who)} · ${s.memberCount || 0}/${
                       s.maxMembers || 4
                     } Personen</span>
                   </div>
                   <div class="gm-footer-row">
                     <button type="button" class="gm-primary" data-invite-accept="${esc(
                       s.id
                     )}">Annehmen</button>
                     <button type="button" class="gm-ghost" data-invite-decline="${esc(
                       s.id
                     )}">Ablehnen</button>
                   </div>
                 </div>`;
                 })
                 .join("")}
             </div>`
          : ""
      }
      ${
        standingOrFixed.length
          ? `<h3 class="gm-h3">Eure Gruppen</h3>
             <p class="gm-muted">Gruppe steht – täglich in Mein Tag: Rolle → Unterthema → Ziele. Hier nur Mitglieder ändern.</p>
             <div class="gm-cards">
               ${standingOrFixed
                 .map(
                   (s) => `
                 <div class="gm-card-wrap">
                   <button type="button" class="gm-card" data-goto-today="${esc(s.subject || "")}">
                     <span class="gm-card-title">${esc(s.subject)}${
                       s.groupName ? `: ${esc(s.groupName)}` : ""
                     }</span>
                     <span class="gm-card-sub">${esc((s.memberNames || []).join(", ") || "Gruppe")}</span>
                     <span class="gm-card-meta">Weiter zu Mein Tag</span>
                   </button>
                   <button type="button" class="gm-ghost" data-resume="${esc(s.id)}">Mitglieder/Rollen</button>
                   <button type="button" class="gm-delete" data-delete="${esc(s.id)}" aria-label="Gruppe auflösen">Gruppe auflösen</button>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
      ${
        mine.length
          ? `<h3 class="gm-h3">Alte Arbeits-Sessions</h3>
             <p class="gm-muted">Nur noch zum Aufräumen – neues Lernen läuft über Mein Tag.</p>
             <div class="gm-cards">
               ${mine
                 .map(
                   (s) => `
                 <div class="gm-card-wrap">
                   <button type="button" class="gm-card" data-goto-today="${esc(s.subject || "")}">
                     <span class="gm-card-title">${esc(s.subject)}${
                       s.groupName ? `: ${esc(s.groupName)}` : ""
                     }</span>
                     <span class="gm-card-sub">${esc(
                       (s.memberNames || []).join(", ") || sessionStatusLabel(s)
                     )}</span>
                     <span class="gm-card-meta">Zu Mein Tag</span>
                   </button>
                   <button type="button" class="gm-delete" data-delete="${esc(s.id)}" aria-label="Session löschen">Löschen</button>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
      ${
        setupRosters.length
          ? `<h3 class="gm-h3">Einrichtungsbereich – Entwurf</h3>
             <p class="gm-muted">Stammgruppe noch nicht fertig (Personen/Rollen).</p>
             <div class="gm-cards">
               ${setupRosters
                 .map(
                   (s) => `
                 <div class="gm-card-wrap">
                   <button type="button" class="gm-card" data-resume="${esc(s.id)}">
                     <span class="gm-card-title">${esc(s.subject)}${
                       s.groupName ? `: ${esc(s.groupName)}` : ""
                     }</span>
                     <span class="gm-card-sub">${esc(
                       (s.memberNames || []).join(", ") || "Personen wählen"
                     )}</span>
                     <span class="gm-card-meta">Einrichtung fortsetzen</span>
                   </button>
                   <button type="button" class="gm-delete" data-delete="${esc(s.id)}" aria-label="Entwurf löschen">Entwurf löschen</button>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
      ${
        joinable.length
          ? `<h3 class="gm-h3">Stammgruppe beitreten</h3>
             <p class="gm-muted">Offene Einrichtung in der Tabletklasse – tippe, wenn du mitmachen willst.</p>
             <div class="gm-cards">
               ${joinable
                 .map(
                   (s) => `
                 <div class="gm-card-wrap">
                   <button type="button" class="gm-card" data-join="${esc(s.id)}">
                     <span class="gm-card-title">${esc(s.subject)}${
                       s.groupName ? `: ${esc(s.groupName)}` : ""
                     }</span>
                     <span class="gm-card-sub">${esc(
                       (s.memberNames || []).join(", ") || "Noch frei"
                     )}</span>
                     <span class="gm-card-meta">${s.memberCount || 0} von ${s.maxMembers || 4}</span>
                   </button>
                 </div>`
                 )
                 .join("")}
             </div>`
          : ""
      }
      ${
        canCreate.length
          ? `<h3 class="gm-h3">Einrichtungsbereich – neue Stammgruppe</h3>
             <p class="gm-muted">Personen festlegen. Die tägliche Arbeit startet danach unter „am Gerät“.</p>
             ${cardGrid(
               canCreate.map((s) => ({
                 id: s.subject,
                 title: s.subject,
                 sub:
                   s.deviceMode === "personal"
                     ? `${s.minMembers}–${s.maxMembers} Personen · eigenes Gerät`
                     : `${s.minMembers}–${s.maxMembers} Personen`
               })),
               null,
               "subject"
             )}`
          : enabled.length
            ? `<p class="gm-muted">Für freigeschaltete Fächer gibt es schon eine Stammgruppe oder einen Entwurf.</p>`
            : `<div class="gm-empty">Eure Lehrkraft hat den Gruppenmodus noch nicht freigeschaltet.</div>`
      }`;
    return shell(null, "Gruppe bilden", body, "", {
      meta: "Nur Mitglieder – Rolle & Ziele in Mein Tag."
    });
  }

  function renderPickTopic() {
    const subtopics = selectableSubtopics();
    const focus = memberTopicFocus();
    const names = members()
      .map((m) => {
        const mark = m.topicId ? "✓" : "…";
        return `${m.displayName}${m.topicName ? ` (${m.topicName})` : ` ${mark}`}`;
      })
      .filter(Boolean)
      .join(", ");
    const focusLabel = focus
      ? isPersonal()
        ? "Dein Unterthema für heute"
        : `Unterthema für ${focus.displayName}`
      : "Unterthema wählen";
    const selectedId = focus?.topicId || null;
    const body =
      subtopics.length === 0
        ? `<div class="gm-empty">Für dieses Fach gibt es noch keinen Levelplan.
             ${
               settings().allowFreeWhatGoal
                 ? "Ihr könnt trotzdem starten und freie Ziele nutzen."
                 : "Bitte fragt eure Lehrkraft oder wählt ein anderes Fach."
             }</div>`
        : `${
            names
              ? `<p class="gm-muted">Jede Person wählt ein eigenes Unterthema (gleiche Rolle möglich). ${esc(names)}</p>`
              : ""
          }
          <p class="gm-lead">${esc(focusLabel)}</p>
          ${cardGrid(
            subtopics.map((t) => ({
              id: t.id,
              title: t.title,
              sub: t.sub ? `Thema: ${t.sub}` : "",
              disabled: !!t.disabled
            })),
            selectedId,
            "topic"
          )}`;

    const allDone = members().every((m) => m.topicId);
    const footer =
      subtopics.length === 0 && settings().allowFreeWhatGoal
        ? `<button type="button" class="gm-primary" id="gmSkipTopic">Ohne Raster weiter</button>`
        : `<button type="button" class="gm-primary" id="gmTopicNext" ${
            selectedId || allDone ? "" : "disabled"
          }">${allDone ? "Weiter" : "Unterthema speichern"}</button>`;

    return shell("Schritt 3 von 5", "Welches Ziel heute?", body, footer, {
      meta: "Gleiche Rollen dürfen am gleichen oder an unterschiedlichen Unterthemen arbeiten.",
      chips: [state.bundle?.session?.subject, focus?.displayName].filter(Boolean)
    });
  }

  function renderMembers() {
    const classmates = state.bundle?.classmates || state.bootstrap?.classmates || [];
    const min = settings().minMembers || 2;
    const max = settings().maxMembers || 4;
    if (isPersonal()) {
      const accepted = members();
      const pending = pendingMembers();
      const taken = new Set(
        allMembers().map((m) => Number(m.userId))
      );
      const invitees = classmates.filter((c) => !taken.has(Number(c.id)));
      const ok = accepted.length >= min && accepted.length <= max;
      const body = `
        <p class="gm-lead">Bildet eure Gruppe auf den eigenen Tablets. Lade Leute ein oder lass sie über „Gruppe beitreten“ dazukommen. (${accepted.length} dabei, ${min}–${max})</p>
        <p class="gm-muted">Danach: Rolle, Unterthema und Ziele in <strong>Mein Tag</strong>.</p>
        <h3 class="gm-h3">Dabei</h3>
        ${
          accepted.length
            ? cardGrid(
                accepted.map((m) => ({
                  id: m.userId,
                  title: m.displayName,
                  desc: Number(m.userId) === myUserId() ? "Du" : "in der Gruppe",
                  icon: "✓",
                  accent: "#f2c400",
                  selected: true
                })),
                null,
                "member-static"
              )
            : `<div class="gm-empty">Du bist die erste Person in dieser Gruppe.</div>`
        }
        ${
          pending.length
            ? `<h3 class="gm-h3">Eingeladen · wartet auf Zusage</h3>
               ${cardGrid(
                 pending.map((m) => ({
                   id: m.userId,
                   title: m.displayName,
                   desc: "noch nicht angenommen",
                   icon: "◎",
                   accent: "#f2c400"
                 })),
                 null,
                 "member-static"
               )}`
            : ""
        }
        ${
          invitees.length
            ? `<h3 class="gm-h3">Mitschüler einladen</h3>
               ${cardGrid(
                 invitees.map((c) => ({
                   id: c.id,
                   title: c.displayName,
                   desc: c.busyInOtherGroup ? "schon in Gruppe" : "Tippen zum Einladen",
                   icon: "＋",
                   accent: "#f2c400",
                   disabled: !!c.busyInOtherGroup
                 })),
                 null,
                 "invite"
               )}`
            : ""
        }`;
      return shell(
        "Schritt 1 von 1",
        "Wer arbeitet mit dir?",
        body,
        `<div class="gm-footer-row gm-footer-row--stack">
          <button type="button" class="gm-primary" id="gmMembersReady" ${ok ? "" : "disabled"}>Gruppe fertig · zu Mein Tag</button>
          <button type="button" class="gm-ghost" id="gmLeaveGroup">Gruppe verlassen</button>
          <button type="button" class="gm-ghost gm-danger-text" id="gmDissolveGroup">Gruppe auflösen</button>
        </div>`
      );
    }

    const body = `
      <p class="gm-lead">Tippt auf alle, die in der Gruppe sind. (${state.selectedMembers.length} gewählt, ${min}–${max})</p>
      <p class="gm-muted">Rollen und Ziele folgen in Mein Tag.</p>
      ${cardGrid(
        classmates.map((c) => ({
          id: c.id,
          title: c.displayName,
          desc: c.busyInOtherGroup ? "schon in Gruppe" : "Tippen zum Auswählen",
          icon: "◎",
          accent: "#f2c400",
          selected: state.selectedMembers.some((id) => Number(id) === Number(c.id)),
          disabled: !!c.busyInOtherGroup
        })),
        null,
        "member"
      )}`;
    const okShared = state.selectedMembers.length >= min && state.selectedMembers.length <= max;
    return shell(
      "Schritt 1 von 1",
      "Wer arbeitet zusammen?",
      body,
      `<div class="gm-footer-row gm-footer-row--stack">
        <button type="button" class="gm-primary" id="gmMembersNext" ${
          okShared ? "" : "disabled"
        }>Gruppe speichern · zu Mein Tag</button>
        ${
          state.sessionId
            ? `<button type="button" class="gm-ghost gm-danger-text" id="gmDissolveGroup">Gruppe auflösen</button>`
            : ""
        }
      </div>`
    );
  }

  function renderRoles() {
    const roles = (settings().roles || []).filter((r) => r && r.active !== false);
    const mems = members();
    if (!mems.length) {
      return shell(
        "Schritt 2 von 5",
        "Wer übernimmt welche Aufgabe?",
        `<div class="gm-empty">Es sind keine Gruppenmitglieder gespeichert. Bitte einen Schritt zurück und die Personen erneut wählen.</div>`,
        `<button type="button" class="gm-primary" id="gmRolesBackMembers">Zurück zu den Personen</button>`
      );
    }
    if (isPersonal()) {
      const uid = myUserId();
      const allAssigned = everyMemberHasRole(mems);
      const iHaveRole = roleAssignmentsList().some((a) => Number(a.userId) === uid);
      const body = `
        <p class="gm-lead">Optional: Übernimm eine Aufgabe – dieselbe Rolle dürfen mehrere wählen. Unterthema und Ziele setzt ihr danach in Mein Tag.</p>
        <div class="gm-role-board">
          ${roles
            .map((role, idx) => {
              const roleId = String(role.id);
              const holders = holdersForRole(roleId)
                .map((id) => mems.find((m) => Number(m.userId) === Number(id)))
                .filter(Boolean);
              const mine = holders.some((p) => Number(p.userId) === uid);
              const accent = tileAccentFor({ meta: role.name, title: role.name });
              const names = holders.map((p) => p.displayName).join(", ");
              return `
              <article class="goal-step-card goal-step-card--wide plan-mission-live gm-mission-card ${
                holders.length ? "is-ready" : ""
              }">
                <header class="goal-step-card__head">
                  <span class="goal-step-card__step" style="--tile-accent:${accent}">${
                    holders.length ? "✓" : String(idx + 1)
                  }</span>
                  <h3 class="goal-step-card__title">${esc(role.name)}</h3>
                  ${
                    holders.length
                      ? `<span class="gm-mission-status is-ready">${esc(names)}</span>`
                      : `<span class="gm-mission-status">Noch frei</span>`
                  }
                </header>
                <div class="mission-summary">
                  ${missionBlock("Aufgabe", missionValue(role.description || "Rollenaufgabe in der Gruppe"))}
                  <button type="button" class="gm-primary" data-role-claim="${esc(roleId)}" data-claim="${
                    mine ? "0" : "1"
                  }">${
                    mine
                      ? "Wieder freigeben"
                      : holders.length
                        ? "Ich übernehme das auch"
                        : "Ich übernehme das"
                  }</button>
                </div>
              </article>`;
            })
            .join("")}
        </div>`;
      return shell(
        "Schritt 2 von 2",
        "Welche Aufgabe übernimmst du?",
        body,
        `<div class="gm-footer-row gm-footer-row--stack">
          <button type="button" class="gm-primary" id="gmRolesNext" ${
            iHaveRole ? "" : "disabled"
          }>Rollen speichern · zu Mein Tag</button>
          <button type="button" class="gm-ghost" id="gmSkipRoles">Ohne Rollen zu Mein Tag</button>
        </div>`
      );
    }
    const body = `
      <p class="gm-lead">Optional: Tippt Personen zu den Aufgaben – dieselbe Rolle darf mehrfach vergeben werden. Lernen danach in Mein Tag.</p>
      <div class="gm-role-board">
        ${roles
          .map((role, idx) => {
            const roleId = String(role.id);
            const holderIds = holdersForRole(roleId);
            const people = holderIds
              .map((id) => mems.find((m) => Number(m.userId) === Number(id)))
              .filter(Boolean);
            const accent = tileAccentFor({ meta: role.name, title: role.name });
            return `
            <article class="goal-step-card goal-step-card--wide plan-mission-live gm-mission-card ${
              people.length ? "is-ready" : ""
            }">
              <header class="goal-step-card__head">
                <span class="goal-step-card__step" style="--tile-accent:${accent}">${
                  people.length ? "✓" : String(idx + 1)
                }</span>
                <h3 class="goal-step-card__title">${esc(role.name)}</h3>
                ${
                  people.length
                    ? `<span class="gm-mission-status is-ready">${esc(
                        people.map((p) => p.displayName).join(", ")
                      )}</span>`
                    : `<span class="gm-mission-status">Noch frei</span>`
                }
              </header>
              <div class="mission-summary">
                ${missionBlock(
                  "Aufgabe",
                  missionValue(role.description || "Rollenaufgabe in der Gruppe")
                )}
                ${missionBlock(
                  "Wer übernimmt das? (mehrere möglich)",
                  cardGrid(
                    mems.map((m) => ({
                      id: `${roleId}:${m.userId}`,
                      title: m.displayName,
                      desc: holderIds.includes(Number(m.userId))
                        ? `Macht ${role.name}`
                        : "Tippen zum Zuweisen",
                      meta: role.name,
                      icon: "◎",
                      accent,
                      selected: holderIds.includes(Number(m.userId))
                    })),
                    null,
                    "role-assign"
                  )
                )}
              </div>
            </article>`;
          })
          .join("")}
      </div>
      <button type="button" class="gm-ghost" id="gmSuggestRoles">Vorschlag übernehmen</button>`;
    const allAssigned = everyMemberHasRole(mems);
    return shell(
      "Schritt 2 von 2",
      "Wer übernimmt welche Aufgabe?",
      body,
      `<div class="gm-footer-row gm-footer-row--stack">
        <button type="button" class="gm-primary" id="gmRolesNext" ${
          allAssigned ? "" : "disabled"
        }>Rollen speichern · zu Mein Tag</button>
        <button type="button" class="gm-ghost" id="gmSkipRoles">Ohne Rollen zu Mein Tag</button>
      </div>`
    );
  }

  function renderShared() {
    const goals = topicGoals();
    const topicId = state.bundle?.session?.topicId;
    const topicName =
      parentThemaName(topicId) || state.bundle?.session?.topicName || "";
    const subtopicName = state.bundle?.session?.topicName || "";

    const body = `
      <p class="gm-lead">Woran möchtet ihr heute gemeinsam arbeiten?</p>
      ${
        topicName
          ? `<p class="gm-muted">Thema: <strong>${esc(topicName)}</strong>${
              subtopicName && subtopicName !== topicName
                ? ` · Unterthema: <strong>${esc(subtopicName)}</strong>`
                : ""
            }</p>`
          : ""
      }
      ${
        goals.length
          ? cardGrid(
              goals.map((g) => {
                const selected =
                  state.sharedGoal === g.text ||
                  String(state.draftSharedGoalId) === String(g.id);
                const meta = levelGoalCardText(g);
                return {
                  id: g.id,
                  title: g.text,
                  desc: meta[1] || "Gemeinsames Levelplan-Ziel",
                  meta: meta[1] || "",
                  icon: "★",
                  accent: "#f2c400",
                  selected,
                  dataShared: g.text
                };
              }),
              null,
              "shared-goal-id"
            )
          : `<div class="gm-empty">Kein Levelplan für dieses Thema hinterlegt. Schreibt euer gemeinsames Ziel kurz selbst.</div>`
      }
      <label class="gm-label">Oder kurz selbst schreiben
        <textarea id="gmSharedInput" class="gm-textarea" maxlength="400" rows="3">${esc(state.sharedGoal)}</textarea>
      </label>`;
    return shell(
      "Schritt 4 von 5",
      "Woran möchtet ihr heute gemeinsam arbeiten?",
      body,
      `<button type="button" class="gm-primary" id="gmSharedNext">Das ist unser Ziel</button>`
    );
  }

  function renderHandoff(kind) {
    const m = currentMember();
    if (!m) return shell(null, "Fertig", `<p>Alle sind durch.</p>`, "");
    const body = `
      <div class="gm-handoff">
        <p class="gm-handoff-text">Gib das iPad jetzt an <strong>${esc(m.displayName)}</strong>.</p>
        <p class="gm-muted">Die anderen schauen bitte nicht mit.</p>
      </div>`;
    return shell(
      null,
      `Jetzt ist ${m.displayName} dran`,
      body,
      `<button type="button" class="gm-primary" id="gmHandoffGo" data-kind="${esc(kind)}">Ich bin ${esc(m.displayName)} – weiter</button>`
    );
  }

  function renderWhat() {
    const m = currentMember();
    const goals = roleGoalsForCurrentMember("WAS");
    const roles = (m?.roles || []).map((r) => r.name).join(", ");
    const shared = state.bundle?.session?.sharedGoal || state.sharedGoal || "";
    const multi = (m?.roles || []).length > 1;
    const selectedIds = new Set((state.draftGoal.whatGoals || []).map((g) => String(g.id)));
    const maxWhat = goalPickLimit();
    const perRole = perRoleGoalLimit();
    const rolesN = memberRoleCount();
    const whatHint =
      rolesN > 1
        ? `Bis zu ${perRole} Was-Ziele pro Rolle (max. ${maxWhat}).`
        : `Mehrere möglich – bis zu ${maxWhat} verschiedene Was-Ziele.`;
    const pickBody = `
      <p class="gm-lead">${esc(m.displayName)}, das ist heute deine Aufgabe: <strong>${esc(roles || "–")}</strong></p>
      <p class="gm-muted">${whatHint}</p>
      ${selectedGoalsPanel("what")}
      ${
        goals.length
          ? cardGrid(
              goals.map((g) => ({
                id: g.id,
                title: g.text,
                meta: g.roleName || "",
                desc: g.roleName ? `Rolle: ${g.roleName}` : "Was-Ziel",
                selected: selectedIds.has(String(g.id))
              })),
              null,
              "what"
            )
          : settings().allowFreeWhatGoal
            ? `<textarea id="gmFreeWhat" class="gm-textarea" rows="3" placeholder="Dein Beitrag in deiner Rolle…">${esc(state.draftGoal.whatGoalText)}</textarea>`
            : `<div class="gm-empty">Für deine Rolle sind noch keine Was-Ziele hinterlegt. Bitte deine Lehrkraft, Rollen-Ziele zu importieren.</div>`
      }`;
    const body = `
      <div class="plan-acc-stack">
        ${gmAccDone(1, "Deine Rolle", roles || "–")}
        ${shared ? gmAccDone(2, "Gemeinsames Ziel", shared) : ""}
        ${gmAccOpen(shared ? 3 : 2, "Was ist heute dein Beitrag?", whatHint, pickBody)}
        ${gmAccLocked(shared ? 4 : 3, "Wie setzt du das um?")}
      </div>`;
    return shell(
      null,
      "Was ist heute dein Beitrag?",
      body,
      `<button type="button" class="gm-primary" id="gmWhatNext">Weiter zum Wie-Ziel</button>`
    );
  }

  function renderHow() {
    const roleHow = roleGoalsForCurrentMember("WIE");
    const fallback = settings().howGoalOptions || [];
    const multi = (currentMember()?.roles || []).length > 1;
    const selectedIds = new Set((state.draftGoal.howGoals || []).map((g) => String(g.id)));
    const selectedTexts = new Set((state.draftGoal.howGoals || []).map((g) => g.text));
    const maxHow = goalPickLimit();
    const perRoleHow = perRoleGoalLimit();
    const rolesHow = memberRoleCount();
    const howHint =
      rolesHow > 1
        ? `Bis zu ${perRoleHow} Wie-Ziele pro Rolle (max. ${maxHow}).`
        : `Mehrere möglich – bis zu ${maxHow} verschiedene Wie-Ziele.`;
    const whatSummary =
      (state.draftGoal.whatGoals || []).map((g) => g.text).join(" · ") ||
      state.draftGoal.whatGoalText ||
      "–";
    const options = roleHow.length
      ? roleHow.map((g) => ({
          id: g.id,
          title: g.text,
          meta: g.roleName || "",
          desc: g.roleName ? `Rolle: ${g.roleName}` : "Wie-Ziel",
          selected: selectedIds.has(String(g.id))
        }))
      : fallback.map((t) => ({
          id: t,
          title: t,
          desc: "Wie-Ziel",
          selected: !state.draftGoal.customHow && selectedTexts.has(t)
        }));
    const pickBody = `
      <p class="gm-lead">Wie möchtest du deinen Beitrag umsetzen?</p>
      <p class="gm-muted">${howHint}</p>
      ${selectedGoalsPanel("how")}
      ${cardGrid(options, null, roleHow.length ? "how-id" : "how")}
      ${
        settings().allowFreeHowGoal
          ? `<button type="button" class="gm-ghost ${state.draftGoal.customHow ? "is-selected" : ""}" id="gmCustomHow">Eigenes Wie-Ziel schreiben</button>
             ${
               state.draftGoal.customHow
                 ? `<textarea id="gmHowInput" class="gm-textarea" rows="3">${esc(state.draftGoal.howGoalText)}</textarea>`
                 : ""
             }`
          : ""
      }`;
    const body = `
      <div class="plan-acc-stack">
        ${gmAccDone(1, "Dein Was-Ziel", whatSummary)}
        ${gmAccOpen(2, "Wie setzt du das um?", howHint, pickBody)}
        ${gmAccLocked(3, "Bestätigung")}
      </div>`;
    return shell(
      null,
      "Wie möchtest du dabei arbeiten?",
      body,
      `<button type="button" class="gm-primary" id="gmHowNext">Weiter</button>`
    );
  }

  function renderConfirm() {
    const m = currentMember();
    const draftMember = {
      ...(m || {}),
      whatGoals: state.draftGoal.whatGoals || [],
      howGoals: state.draftGoal.howGoals || [],
      whatGoalText: state.draftGoal.whatGoalText,
      howGoalText: state.draftGoal.howGoalText
    };
    const factsDone = missionFactsComplete(draftMember);
    const body = `
      <div class="plan-acc-stack">
        ${gmAccOpen(
          1,
          "Meine Mission",
          "Eintrag für Eintrag ansehen",
          `${renderMemberMissionPager(draftMember)}
           ${
             factsDone
               ? `<div class="plan-acc__continue">
                    <p class="gm-muted">${
                      isPersonal()
                        ? "Passt alles? Dann bestätigen."
                        : "Passt alles? Dann weitergeben oder ändern."
                    }</p>
                  </div>`
               : ""
           }`
        )}
        ${factsDone ? gmAccDone(2, "Gruppenübersicht", "bereit") : gmAccLocked(2, "Gruppenübersicht")}
      </div>
      ${
        factsDone
          ? `<div class="gm-overview-stack">
        <p class="gm-label">Gruppenübersicht</p>
        ${renderGroupOverviewInner()}
      </div>`
          : ""
      }`;
    return shell(
      null,
      "Passt alles?",
      body,
      factsDone
        ? `<div class="gm-footer-row">
        <button type="button" class="gm-ghost" id="gmConfirmEdit">Ändern</button>
        <button type="button" class="gm-primary" id="gmConfirmOk">${
          isPersonal() ? "Passt so" : "Passt so – weitergeben"
        }</button>
      </div>`
        : ""
    );
  }

  function renderGroupOverviewInner(opts = {}) {
    const shared = state.bundle?.session?.sharedGoal || state.sharedGoal || "";
    const withProgress = !!opts.withProgress;
    return `<div class="gm-overview-missions">
      ${members()
        .map((m, idx) => {
          const roles = (m.roles || []).map((r) => r.name).join(", ");
          const whatList = m.whatGoals || [];
          const howList = m.howGoals || [];
          const phases = [
            { label: "Ziele gesetzt", done: !!m.goalsComplete },
            { label: "Abschluss", done: !!m.reflectionAt }
          ];
          const openPhases = phases.filter((p) => !p.done);
          const allDone = openPhases.length === 0;
          const blocks = [
            shared ? missionBlock("Gemeinsames Ziel", missionValue(shared)) : "",
            missionBlock("Rolle", missionValue(roles || "–")),
            missionBlock(
              "Unterthema",
              missionValue(m.topicName || state.bundle?.session?.topicName || "–")
            ),
            missionBlock(
              "Was-Ziele",
              whatList.length
                ? missionList(whatList)
                : missionValue(m.whatGoalText || "–")
            ),
            missionBlock(
              "Wie-Ziele",
              howList.length
                ? missionList(howList)
                : missionValue(m.howGoalText || "–")
            )
          ];
          if (withProgress) {
            blocks.push(
              missionBlock(
                allDone ? "Alles erledigt" : "Was fehlt noch?",
                `<ul class="mission-summary__list gm-progress-list">${phases
                  .map(
                    (p) =>
                      `<li class="${p.done ? "is-done" : "is-open"}">${
                        p.done ? "✓" : "○"
                      } ${esc(p.label)}${p.done ? "" : " – noch offen"}</li>`
                  )
                  .join("")}</ul>`
              )
            );
          }
          return renderMissionCard({
            title: m.displayName,
            step: String(idx + 1),
            ready: withProgress ? allDone : !!m.goalsComplete,
            status: withProgress
              ? allDone
                ? "Fertig"
                : `${openPhases.length} offen`
              : m.goalsComplete
                ? "Fertig"
                : "Offen",
            blocks: blocks.join("")
          });
        })
        .join("")}
    </div>`;
  }

  function renderOverview() {
    const shared = state.bundle?.session?.sharedGoal || "";
    const body = `
      ${
        shared
          ? renderMissionCard({
              title: "Euer gemeinsames Ziel",
              step: "★",
              ready: true,
              blocks: missionBlock("Levelplan", missionValue(shared))
            })
          : ""
      }
      <div class="gm-overview-stack">
        <p class="gm-label">Gruppenübersicht</p>
        ${renderGroupOverviewInner()}
      </div>`;
    const ready = state.bundle?.progress?.goalsComplete;
    return shell(
      "Schritt 5 von 5",
      "Ihr könnt starten!",
      body,
      `<button type="button" class="gm-primary" id="gmStartWork" ${ready ? "" : "disabled"}>Laborarbeit starten</button>`
    );
  }

  function renderWork() {
    const p = state.bundle?.progress || {};
    const body = `
      ${renderMissionCard({
        title: state.bundle?.session?.sharedGoal || "Gemeinsame Arbeit",
        step: "★",
        ready: true,
        blocks: missionBlock(
          "Fach / Unterthemen",
          missionValue(
            [
              state.bundle?.session?.subject,
              members()
                .map((m) =>
                  m.topicName ? `${m.displayName}: ${m.topicName}` : null
                )
                .filter(Boolean)
                .join(" · ") || state.bundle?.session?.topicName
            ]
              .filter(Boolean)
              .join(" · ") || "–"
          )
        )
      })}
      <div class="gm-overview-stack">
        <p class="gm-label">Gruppenübersicht – was fehlt noch?</p>
        ${renderGroupOverviewInner({ withProgress: true })}
      </div>
      <h3 class="gm-h3">Ergebnis festhalten</h3>
      <textarea id="gmDocInput" class="gm-textarea" rows="3" placeholder="Kurze Beobachtung oder Ergebnis…"></textarea>
      <button type="button" class="gm-ghost" id="gmDocSave">Speichern</button>
      <div class="gm-docs">
        ${(state.bundle?.docs || [])
          .map((d) => `<p class="gm-doc">${esc(d.content)}</p>`)
          .join("")}
      </div>`;
    return shell(
      `Fortschritt Ziele ${p.goalsDone}/${p.total}`,
      "Laborarbeit",
      body,
      `<div class="gm-footer-row gm-footer-row--stack">
        ${
          settings().enableReflection
            ? `<button type="button" class="gm-primary" id="gmStartReflect">${
                isPersonal() ? "Meinen Abschluss" : "Abschlussrunde starten"
              }</button>`
            : ""
        }
      </div>`
    );
  }

  function memberWhatList(m) {
    if ((m?.whatGoals || []).length) return m.whatGoals;
    if (m?.whatGoalText) {
      return String(m.whatGoalText)
        .split(/\s*[·•|]\s*/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text }));
    }
    return [];
  }

  function memberHowList(m) {
    if ((m?.howGoals || []).length) return m.howGoals;
    if (m?.howGoalText) {
      return String(m.howGoalText)
        .split(/\s*[·•|]\s*/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text }));
    }
    return [];
  }

  function memberMissionFacts(m, opts = {}) {
    const facts = [];
    const shared = state.bundle?.session?.sharedGoal || state.sharedGoal || "";
    if (shared) facts.push(["Gemeinsames Ziel", shared]);

    const roles = (m?.roles || []).map((r) => r.name).filter(Boolean);
    if (roles.length === 1) facts.push(["Meine Rolle", roles[0]]);
    else if (roles.length > 1) {
      roles.forEach((r, i) => facts.push([`Rolle ${i + 1}`, r]));
    } else {
      facts.push(["Meine Rolle", "–"]);
    }

    const whatList = memberWhatList(m);
    if (!whatList.length) facts.push(["Was-Ziel", "–"]);
    else {
      whatList.forEach((g, i) => {
        const label = g.roleName
          ? `Was-Ziel · ${g.roleName}`
          : whatList.length > 1
            ? `Was-Ziel ${i + 1}`
            : "Was-Ziel";
        facts.push([label, g.text || "–"]);
      });
    }

    const howList = memberHowList(m);
    if (!howList.length) facts.push(["Wie-Ziel", "–"]);
    else {
      howList.forEach((g, i) => {
        const label = g.roleName
          ? `Wie-Ziel · ${g.roleName}`
          : howList.length > 1
            ? `Wie-Ziel ${i + 1}`
            : "Wie-Ziel";
        facts.push([label, g.text || "–"]);
      });
    }

    if (opts.withMid && m?.midCheckAt) {
      const mid = parseMidCheck(m);
      const focuses = midFocusList(mid);
      facts.push(["Zwischencheck · Weg", mid.onTrack || "–"]);
      facts.push(["Zwischencheck · Vorankommen", mid.progress || "–"]);
      facts.push([
        "Zwischencheck · Ändern",
        [mid.changeNeeded, ...focuses].filter(Boolean).join(" · ") || "–"
      ]);
      const strategy =
        mid.changeStrategy || (mid.changeStrategies || []).filter(Boolean)[0] || null;
      if (strategy) facts.push(["Strategie", strategy]);
    }
    return facts;
  }

  function parseMidCheck(m) {
    const midRaw = m?.midCheck;
    if (!midRaw) return {};
    if (typeof midRaw === "string") {
      try {
        return JSON.parse(midRaw) || {};
      } catch {
        return {};
      }
    }
    return midRaw || {};
  }

  function midFocusList(mid) {
    if (Array.isArray(mid?.changeFocuses) && mid.changeFocuses.length) {
      return mid.changeFocuses.map((f) => String(f || "").trim()).filter(Boolean);
    }
    if (Array.isArray(mid?.changeFocus)) {
      return mid.changeFocus.map((f) => String(f || "").trim()).filter(Boolean);
    }
    if (mid?.changeFocus) return [String(mid.changeFocus).trim()].filter(Boolean);
    return [];
  }

  function emptyMidDraft() {
    return { changeFocuses: [], changeStrategy: null, changeStrategies: [] };
  }

  function loadMidDraftFromMember(m) {
    const mid = parseMidCheck(m);
    const focuses = midFocusList(mid).slice(0, 3);
    const strategy =
      mid.changeStrategy || (mid.changeStrategies || []).filter(Boolean)[0] || null;
    state.midDraft = {
      ...emptyMidDraft(),
      onTrack: mid.onTrack || null,
      progress: mid.progress || null,
      changeNeeded: mid.changeNeeded || null,
      changeFocuses: focuses,
      changeStrategy: strategy,
      changeStrategies: strategy ? [strategy] : []
    };
  }

  function missionFactsComplete(m, opts = {}) {
    const facts = memberMissionFacts(m, opts);
    if (!facts.length) return true;
    return (Number(state.missionFactIndex) || 0) >= facts.length - 1;
  }

  /** Wie Tagesziel-Check: Mission Feld für Feld. */
  function renderMemberMissionPager(m, opts = {}) {
    const facts = memberMissionFacts(m, opts);
    if (!facts.length) {
      return `<div class="check-daily-goal-card"><p>Noch keine Ziele hinterlegt.</p></div>`;
    }
    const idx = Math.min(
      Math.max(0, Number(state.missionFactIndex) || 0),
      facts.length - 1
    );
    const [label, value] = facts[idx];
    const isLast = idx >= facts.length - 1;
    return `
      <section class="check-daily-goal">
        <p class="plan-acc__hint" style="margin:0 0 10px">Mission ${idx + 1} von ${facts.length}</p>
        <div class="check-daily-goal-card">
          <p><strong>${esc(label)}:</strong><br>${esc(value)}</p>
        </div>
        ${
          !isLast
            ? `<div class="plan-acc__continue">
                <button type="button" class="gm-primary" id="gmMissionFactNext">Weiter</button>
              </div>`
            : ""
        }
      </section>`;
  }

  function renderMemberMissionSummary(m, opts = {}) {
    // Kompakte Gesamtansicht (z. B. Übersicht) – Pager separat
    const roles = (m?.roles || []).map((r) => r.name).join(", ");
    const blocks = [
      missionBlock("Rolle", missionValue(roles || "–")),
      missionBlock("Was-Ziele", missionList(memberWhatList(m))),
      missionBlock("Wie-Ziele", missionList(memberHowList(m)))
    ];
    return renderMissionCard({
      title: opts.title || "Deine Mission",
      step: "★",
      ready: true,
      blocks: blocks.join("")
    });
  }

  /** Wie Tagesabschluss: alle Missionsfelder auf einen Blick. */
  function renderMemberMissionOverview(m, opts = {}) {
    const facts = memberMissionFacts(m, opts);
    if (!facts.length) {
      return `<div class="check-daily-goal-card"><p>Noch keine Ziele hinterlegt.</p></div>`;
    }
    return `
      <section class="check-daily-goal">
        <h3 class="check-daily-goal-title">${esc(opts.title || "Meine Mission")}</h3>
        <div class="mission-facts">
          ${facts
            .map(
              ([label, value]) => `
            <div class="mission-fact">
              <span class="mission-fact__label">${esc(label)}</span>
              <span class="mission-fact__value">${esc(value)}</span>
            </div>`
            )
            .join("")}
        </div>
      </section>`;
  }

  function findStrategyByValue(val) {
    const key = String(val || "").trim();
    if (!key) return null;
    return (
      (window.LOGBUCH_STRATEGIES || []).find(
        (s) => s.id === key || s.nextStep === key || s.name === key
      ) || null
    );
  }

  function closeGmStrategyModal() {
    document.getElementById("gmStrategyOverlay")?.remove();
  }

  function openGmStrategyModal(strategy) {
    closeGmStrategyModal();
    if (!strategy) return;
    const steps = (strategy.steps || []).map((s) => `<li>${esc(s)}</li>`).join("");
    const overlay = document.createElement("div");
    overlay.id = "gmStrategyOverlay";
    overlay.className = "strategy-overlay";
    overlay.innerHTML = `
      <div class="strategy-modal" role="dialog" aria-modal="true">
        <p class="strategy-modal-kicker">${esc(strategy.problem || strategy.category || "")}</p>
        <h3 class="strategy-modal-title">${esc(strategy.name)}</h3>
        ${
          strategy.whenHelps
            ? `<div class="strategy-tutorial-block">
                 <h4>Wann hilft dir das?</h4>
                 <p>${esc(strategy.whenHelps)}</p>
               </div>`
            : ""
        }
        ${
          steps
            ? `<div class="strategy-tutorial-block">
                 <h4>So geht's:</h4>
                 <ol class="strategy-steps">${steps}</ol>
               </div>`
            : ""
        }
        ${
          strategy.nextStep
            ? `<div class="strategy-tutorial-block strategy-next-block">
                 <h4>Dein nächster Schritt:</h4>
                 <p>${esc(strategy.nextStep)}</p>
               </div>`
            : ""
        }
        <div class="strategy-modal-actions">
          <button type="button" class="today-app-btn" id="gmStrategyApply">Diese Strategie nutzen?</button>
          <button type="button" class="today-app-btn today-app-btn--ghost" id="gmStrategyCancel">Abbrechen</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector("#gmStrategyApply")?.addEventListener("click", () => {
      const value = strategy.nextStep || strategy.name;
      state.midDraft.changeStrategy = value;
      state.midDraft.changeStrategies = value ? [value] : [];
      closeGmStrategyModal();
      render();
    });
    overlay.querySelector("#gmStrategyCancel")?.addEventListener("click", () => {
      closeGmStrategyModal();
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeGmStrategyModal();
    });
  }

  const MID_ON_TRACK = [
    { value: "Ja", title: "Gut unterwegs", desc: "Ich bin auf dem richtigen Weg.", icon: "✓", accent: "#22c55e" },
    { value: "Noch unsicher", title: "Noch unsicher", desc: "Es könnte noch kippen.", icon: "?", accent: "#f2c400" },
    { value: "Nein", title: "Ich hänge fest", desc: "So komme ich nicht weiter.", icon: "!", accent: "#f472b6" }
  ];
  const MID_PROGRESS = [
    { value: "Ja", title: "Gut voran", desc: "Ich komme klar voran.", icon: "◎", accent: "#22c55e" },
    { value: "Teilweise", title: "Teilweise", desc: "Etwas läuft, etwas stockt.", icon: "◑", accent: "#f2c400" },
    { value: "Nein", title: "Stockt", desc: "Kaum Fortschritt bisher.", icon: "◌", accent: "#f472b6" }
  ];
  const MID_CHANGE = [
    { value: "Nein", title: "Nichts ändern", desc: "Ich bleibe bei meinem Plan.", icon: "✓", accent: "#22c55e" },
    { value: "Vielleicht", title: "Vielleicht", desc: "Kleine Anpassung prüfen.", icon: "↻", accent: "#f2c400" },
    { value: "Ja", title: "Ja, ändern", desc: "Ich stelle etwas um.", icon: "✎", accent: "#f2c400" }
  ];
  const MID_CHANGE_FOCUS = [
    { value: "Vorgehen", title: "Vorgehen", desc: "Reihenfolge oder Methode anpassen.", icon: "↻", accent: "#f2c400" },
    { value: "Versuch", title: "Versuch", desc: "Aufbau oder Durchführung verbessern.", icon: "⚗", accent: "#f2c400" },
    { value: "Erklärung", title: "Erklärung", desc: "Besser erklären oder nachfragen.", icon: "◎", accent: "#f2c400" },
    { value: "Zusammenarbeit", title: "Zusammenarbeit", desc: "Rollen oder Absprache klären.", icon: "👥", accent: "#f2c400" },
    { value: "Zeitplanung", title: "Zeitplanung", desc: "Tempo und Prioritäten neu setzen.", icon: "⏱", accent: "#f2c400" },
    { value: "anderes", title: "Anderes", desc: "Etwas anderes anpassen.", icon: "◆", accent: "#f472b6" }
  ];

  function midStrategyTiles() {
    const fromLib = (window.LOGBUCH_STRATEGIES || []).map((s) => ({
      value: s.nextStep || s.name,
      title: s.name,
      desc: s.whenHelps || s.problem || "",
      icon: "◆",
      accent: "#f2c400",
      meta: s.category || ""
    }));
    if (fromLib.length) return fromLib;
    return (window.LOGBUCH_PLAN_B_OPTIONS || []).map((t) => ({
      value: t,
      title: t.length > 34 ? `${t.slice(0, 31)}…` : t,
      desc: "Lernstrategie für den Zwischencheck",
      icon: "◆",
      accent: "#f2c400"
    }));
  }

  function renderSelectedMidStrategy() {
    const value = state.midDraft.changeStrategy;
    if (!value) return "";
    const s = findStrategyByValue(value);
    return `
      <div class="check-strategy-selected glow-panel glow-panel--violet">
        <span class="check-strategy-selected-label">Gewählte Strategie</span>
        <strong>${esc(s?.name || value)}</strong>
      </div>`;
  }

  function pickTiles(tiles, active, dataAttr, multi = false) {
    const V = window.LogbuchVisuals;
    if (V?.strategyTileGrid) {
      return V.strategyTileGrid(tiles, active, dataAttr, { multi });
    }
    return cardGrid(
      tiles.map((t) => ({
        id: t.value,
        title: t.title,
        desc: t.desc,
        icon: t.icon,
        accent: t.accent,
        selected: multi
          ? (Array.isArray(active) ? active : []).includes(t.value)
          : String(active) === String(t.value)
      })),
      null,
      dataAttr.replace(/^data-/, "")
    );
  }

  function renderMid() {
    const m = currentMember();
    const step = Math.min(4, Math.max(1, Number(state.midStep) || 1));
    const needsChange =
      state.midDraft.changeNeeded === "Vielleicht" || state.midDraft.changeNeeded === "Ja";
    const focuses = state.midDraft.changeFocuses || [];
    const strategyActive = state.midDraft.changeStrategy || null;

    const step1Body = `
      ${renderMemberMissionPager(m)}
      ${
        missionFactsComplete(m)
          ? `<div class="plan-acc__continue">
        <button type="button" class="gm-primary" id="gmMidStep1Next">Weiter zum Check</button>
      </div>`
          : ""
      }`;
    const step2Body = pickTiles(MID_ON_TRACK, state.midDraft.onTrack, "data-mid-onTrack");
    const step3Body = pickTiles(MID_PROGRESS, state.midDraft.progress, "data-mid-progress");
    const step4Body = `
      ${pickTiles(MID_CHANGE, state.midDraft.changeNeeded, "data-mid-changeNeeded")}
      ${
        needsChange
          ? `<p class="way-section__title" style="margin-top:14px">Was möchtest du ändern?</p>
             <p class="gm-muted">Bis zu 3 Schwerpunkte wählen.</p>
             ${pickTiles(MID_CHANGE_FOCUS, focuses, "data-mid-changeFocus", true)}
             <p class="way-section__title" style="margin-top:14px">Welche Strategie hilft dir jetzt?</p>
             <p class="gm-muted">Eine Strategie wählen – kurz ansehen, dann bestätigen.</p>
             ${pickTiles(midStrategyTiles(), strategyActive, "data-mid-strategy")}
             ${renderSelectedMidStrategy()}`
          : ""
      }`;

    const body = `
      <div class="plan-acc-stack">
        ${
          step === 1
            ? gmAccOpen(1, "Meine Ziele", "Kurz ansehen, dann weiter", step1Body)
            : gmAccDone(1, "Meine Ziele", "angesehen")
        }
        ${
          step === 2
            ? gmAccOpen(2, "Bist du auf dem richtigen Weg?", "Eine Karte wählen", step2Body)
            : step > 2
              ? gmAccDone(2, "Auf dem Weg?", state.midDraft.onTrack || "–")
              : gmAccLocked(2, "Auf dem Weg?")
        }
        ${
          step === 3
            ? gmAccOpen(3, "Kommst du gut voran?", "Eine Karte wählen", step3Body)
            : step > 3
              ? gmAccDone(3, "Vorankommen", state.midDraft.progress || "–")
              : gmAccLocked(3, "Vorankommen")
        }
        ${
          step === 4
            ? gmAccOpen(4, "Musst du etwas ändern?", "Bei Bedarf Strategie wählen", step4Body)
            : gmAccLocked(4, "Etwas ändern?")
        }
      </div>`;

    return shell(
      null,
      "Zeit für euren kurzen Check",
      body,
      step === 4
        ? `<button type="button" class="gm-primary" id="gmMidSave">Zwischencheck speichern</button>`
        : ""
    );
  }

  function renderReflect() {
    const m = currentMember();
    const step = Math.min(5, Math.max(1, Number(state.reflectStep) || 1));
    const reachedTiles = [
      { value: "Erreicht", title: "Erreicht", desc: "Mein Was-Ziel ist geschafft.", icon: "✓", accent: "#22c55e" },
      {
        value: "Teilweise erreicht",
        title: "Teilweise",
        desc: "Ein Teil hat schon geklappt.",
        icon: "◑",
        accent: "#f2c400"
      },
      {
        value: "Noch nicht erreicht",
        title: "Noch nicht",
        desc: "Heute noch nicht geschafft.",
        icon: "○",
        accent: "#f472b6"
      }
    ];
    const evidenceTiles = [
      "Ich konnte es erklären.",
      "Ich konnte es selbst durchführen.",
      "Ich habe ein richtiges Ergebnis erhalten.",
      "Ich konnte meine Beobachtung begründen.",
      "Ich brauche noch Hilfe.",
      "Ich bin noch unsicher."
    ].map((t, i) => ({
      value: t,
      title: t.replace(/^Ich |^Ich konnte |^Ich habe /, "").replace(/\.$/, ""),
      desc: t,
      icon: String(i + 1),
      accent: i < 4 ? "#f2c400" : "#f2c400"
    }));
    const helpedTiles = [
      "der Versuch",
      "die Skizze",
      "die Messwerte",
      "meine Gruppe",
      "eine Erklärung",
      "die Recherche",
      "das Ausprobieren",
      "etwas anderes"
    ].map((t) => ({
      value: t,
      title: t,
      desc: `Heute hat mir ${t} geholfen.`,
      icon: "◆",
      accent: "#f2c400"
    }));
    const continueTiles = [
      {
        value: "Ja",
        title: "Ja, weiter",
        desc: "Beim nächsten Mal weiter daran arbeiten.",
        icon: "✓",
        accent: "#22c55e"
      },
      {
        value: "Vielleicht",
        title: "Vielleicht",
        desc: "Noch unklar.",
        icon: "?",
        accent: "#f2c400"
      },
      {
        value: "Beendet",
        title: "Ziel beendet",
        desc: "Fertig – nächstes Mal ein neues Ziel.",
        icon: "★",
        accent: "#22c55e"
      },
      {
        value: "Nein",
        title: "Neues Ziel wählen",
        desc: "Nächstes Mal etwas anderes wählen.",
        icon: "○",
        accent: "#94a3b8"
      }
    ];

    const step1Body = `
      ${renderMemberMissionOverview(m, { withMid: true, title: "Meine Mission" })}
      <div class="plan-acc__continue">
        <button type="button" class="gm-primary" id="gmReflectStep1Next">Weiter zur Reflexion</button>
      </div>`;

    const body = `
      <div class="plan-acc-stack">
        ${
          step === 1
            ? gmAccOpen(1, "Meine Mission", "Alles auf einen Blick", step1Body)
            : gmAccDone(1, "Meine Mission", "angesehen")
        }
        ${
          step === 2
            ? gmAccOpen(
                2,
                "Ziel erreicht?",
                "Eine Karte wählen",
                pickTiles(reachedTiles, state.reflectDraft.goalReached, "data-ref-goalReached")
              )
            : step > 2
              ? gmAccDone(2, "Ziel erreicht?", state.reflectDraft.goalReached || "–")
              : gmAccLocked(2, "Ziel erreicht?")
        }
        ${
          step === 3
            ? gmAccOpen(
                3,
                "Woran erkennst du das?",
                "Eine Karte wählen",
                pickTiles(evidenceTiles, state.reflectDraft.evidence, "data-ref-evidence")
              )
            : step > 3
              ? gmAccDone(3, "Woran erkennst du das?", state.reflectDraft.evidence || "–")
              : gmAccLocked(3, "Woran erkennst du das?")
        }
        ${
          step === 4
            ? gmAccOpen(
                4,
                "Was hat geholfen?",
                "Eine Karte wählen",
                `${pickTiles(helpedTiles, state.reflectDraft.helped, "data-ref-helped")}
                 <p class="way-section__title" style="margin-top:14px">Nächstes Mal besser?</p>
                 <textarea id="gmNextImprove" class="gm-textarea" rows="2" placeholder="Kurz notieren…">${esc(
                   state.reflectDraft.nextImprove || ""
                 )}</textarea>
                 <p class="way-section__title" style="margin-top:14px">Weiter an diesem Ziel?</p>
                 ${pickTiles(
                   continueTiles,
                   state.reflectDraft.continueNextSession,
                   "data-ref-continueNextSession"
                 )}
                 <div class="plan-acc__continue">
                   <button type="button" class="gm-primary" id="gmReflectStep4Next">Weiter</button>
                 </div>`
              )
            : step > 4
              ? gmAccDone(4, "Was hat geholfen?", state.reflectDraft.helped || "–")
              : gmAccLocked(4, "Was hat geholfen?")
        }
        ${
          step === 5
            ? gmAccOpen(
                5,
                "Mit der Gruppe",
                "Kurz austauschen",
                `<p class="way-section__title">Das habe ich meiner Gruppe erklärt</p>
                 <textarea id="gmExplained" class="gm-textarea" rows="2" placeholder="Optional…">${esc(
                   state.reflectDraft.explainedToGroup || ""
                 )}</textarea>
                 <p class="way-section__title" style="margin-top:12px">Darüber haben mich die anderen informiert</p>
                 <textarea id="gmLearned" class="gm-textarea" rows="2" placeholder="Optional…">${esc(
                   state.reflectDraft.learnedFromGroup || ""
                 )}</textarea>`
              )
            : gmAccLocked(5, "Mit der Gruppe")
        }
      </div>`;

    return shell(
      null,
      "Wie ist es heute gelaufen?",
      body,
      step === 5
        ? `<button type="button" class="gm-primary" id="gmReflectSave">${
            isPersonal() ? "Fertig" : "Fertig – weitergeben"
          }</button>`
        : ""
    );
  }

  function renderDone() {
    const body = `
      <div class="gm-handoff">
        <p class="gm-handoff-text">Für heute fertig.</p>
        <p class="gm-muted">Eure Gruppe bleibt bestehen. Nächste Stunde wählt ihr ein neues Ziel aus dem Levelplan.</p>
      </div>
      <div class="gm-cards">
        ${members()
          .map((m) => {
            const roles = (m.roles || []).map((r) => r.name).join(", ");
            return `
            <div class="gm-card gm-card--static is-selected">
              <span class="gm-card-title">${esc(m.displayName)} ✓</span>
              <span class="gm-card-sub">${esc(roles)}</span>
            </div>`;
          })
          .join("")}
      </div>`;
    return shell(
      null,
      "Geschafft!",
      body,
      `<button type="button" class="gm-primary" id="gmBackHome">Zur Übersicht</button>`,
      { meta: "Gruppe bleibt – nächstes Mal neues Ziel." }
    );
  }

  function render() {
    const el = root();
    if (!el) return;
    if (
      (state.screen === "shared" || state.screen === "pick-topic") &&
      !(state.bundle?.topics || []).some((t) => (t.goals || []).length) &&
      !state._topicsLoading
    ) {
      state._topicsLoading = true;
      const before = JSON.stringify(
        (state.bundle?.topics || []).map((t) => [t.id, (t.goals || []).length])
      );
      ensureTopicsLoaded().finally(() => {
        state._topicsLoading = false;
        const after = JSON.stringify(
          (state.bundle?.topics || []).map((t) => [t.id, (t.goals || []).length])
        );
        if (after !== before) render();
      });
    }
    // Zwischencheck im Gruppenmodus entfernt – alte Drafts/LocalStorage umleiten
    if (state.screen === "mid" || state.screen === "mid-handoff") {
      state.screen = "work";
      state.midEditMode = false;
    }

    let html = "";
    switch (state.screen) {
      case "home":
        html = renderHome();
        break;
      case "members":
        html = renderMembers();
        break;
      case "roles":
      case "shared":
      case "handoff":
      case "what":
      case "how":
      case "confirm":
      case "pick-topic":
      case "overview":
      case "work":
      case "mid":
      case "mid-handoff":
      case "reflect-handoff":
      case "reflect":
      case "done":
        // Lernen nur noch in Mein Tag
        state.message =
          state.message ||
          "Rolle, Unterthema und Ziele setzt ihr in Mein Tag – hier nur die Gruppe.";
        html = state.sessionId ? renderMembers() : renderHome();
        break;
      default:
        html = renderHome();
    }
    el.innerHTML = styles() + html;
    bind();
    persistLocal();
    syncPoll();
  }

  function syncPoll() {
    const want =
      isPersonal() &&
      state.sessionId &&
      ["members", "roles", "overview", "work"].includes(state.screen);
    if (!want) {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      return;
    }
    if (pollTimer) return;
    pollTimer = setInterval(refreshSessionQuiet, 4000);
  }

  async function refreshSessionQuiet() {
    if (!state.sessionId || document.hidden) return;
    try {
      const full = await api(`/api/student/group-sessions/${state.sessionId}`);
      const prev = state.screen;
      applyBundle(full);
      if (state.screen === prev) render();
    } catch (_err) {}
  }

  function styles() {
    return `<style>
      .gm-app{width:100%;max-width:none;margin:0;padding:0 0 110px;font-size:13px;line-height:1.45;color:inherit}
      .gm-hero-tools{position:absolute;top:12px;right:12px;display:flex;align-items:center;gap:8px;z-index:2}
      .gm-app .plan-app-hero{position:relative}
      .gm-back{min-width:44px;min-height:44px;border-radius:14px;border:1px solid rgba(242, 196, 0,.28);background:rgba(8,24,48,.72);color:#e0f2fe;font-size:16px;line-height:1;cursor:pointer}
      .gm-muted{margin:0 0 10px;opacity:.72;font-size:13px;line-height:1.45}
      .gm-label{margin:0 0 6px;font-family:Arial,sans-serif;font-weight:800;letter-spacing:.14em;text-transform:uppercase;font-size:10px;color:#ffffff}
      .gm-lead{margin:0 0 14px;font-size:13px;line-height:1.45}
      .gm-h3{margin:16px 0 8px;font-family:Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;line-height:1.3}
      .gm-acc-static .plan-acc__header{cursor:default}
      .gm-tile-grid{margin:10px 0 4px}
      .gm-app .strategy-tile{min-height:100px}
      .gm-app .strategy-tile__title{font-size:14px;line-height:1.35;padding-right:22px}
      .gm-app .strategy-tile.is-disabled,.gm-app .strategy-tile:disabled{opacity:.45;cursor:not-allowed;transform:none}
      .gm-overview-stack{margin-top:18px;display:grid;gap:12px}
      .gm-overview-missions{display:grid;gap:14px}
      .gm-mission-card .goal-step-card__head{justify-content:flex-start}
      .gm-mission-status{margin-left:auto;font-size:10px;letter-spacing:.1em;text-transform:uppercase;padding:6px 10px;border-radius:999px;border:1px solid rgba(148,163,184,.35);color:#94a3b8}
      .gm-mission-status.is-ready{border-color:rgba(242, 196, 0,.55);color:#ffffff;background:rgba(242, 196, 0,.12);box-shadow:0 0 14px rgba(242, 196, 0,.2)}
      .gm-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
      .gm-card-wrap{display:flex;flex-direction:column;gap:6px}
      .gm-card{position:relative;text-align:left;min-height:88px;padding:16px 44px 16px 16px;border-radius:16px;border:1px solid rgba(148,163,184,.28);background:rgba(8,24,48,.55);color:inherit;cursor:pointer;display:flex;flex-direction:column;gap:6px;transition:border-color .15s,box-shadow .15s,transform .15s}
      .gm-card-check{position:absolute;right:14px;top:14px;width:22px;height:22px;border-radius:999px;border:1px solid rgba(148,163,184,.45);display:flex;align-items:center;justify-content:center;font-size:.8rem;color:transparent;background:transparent}
      .gm-card.is-selected .gm-card-check{background:#f2c400;border-color:#f2c400;color:#082f49;font-weight:800}
      .gm-card--static{cursor:default;padding:16px}
      .gm-card.is-selected,.gm-choice-btn.is-selected,.gm-chip.is-selected,.gm-role-card.is-picked{
        border-color:rgba(242, 196, 0,.85);
        box-shadow:0 0 0 1px rgba(242, 196, 0,.45),0 0 18px rgba(242, 196, 0,.22);
        background:rgba(8,10,18,.42);
      }
      .gm-card.is-disabled{opacity:.45;cursor:not-allowed}
      .gm-card-title{font-family:Orbitron,system-ui,sans-serif;font-weight:700;font-size:16px;letter-spacing:.04em;line-height:1.25}
      .gm-card-sub,.gm-card-meta{opacity:.75;font-size:12px;line-height:1.45}
      .gm-card-badge{font-size:11px;opacity:.8}
      .gm-delete{min-height:40px;border-radius:12px;border:1px solid rgba(255,120,120,.35);background:rgba(180,40,40,.18);color:inherit;font-size:13px;cursor:pointer}
      .gm-primary,.gm-ghost{min-height:52px;padding:12px 18px;border-radius:14px;font-size:14px;font-weight:800;letter-spacing:.03em;border:0;cursor:pointer}
      .gm-primary{background:linear-gradient(90deg,#f2c400,#f2c400);color:#fff;width:100%;box-shadow:0 8px 28px rgba(242, 196, 0,.28)}
      .gm-primary:disabled{opacity:.4;cursor:not-allowed;box-shadow:none}
      .gm-ghost{background:transparent;border:1px solid rgba(242, 196, 0,.35);color:inherit}
      .gm-footer{position:sticky;bottom:0;padding:12px 0;background:linear-gradient(transparent, rgba(8,16,24,.94) 28%);backdrop-filter:blur(8px);pointer-events:none}
      .gm-footer > *{pointer-events:auto}
      .gm-footer-row{display:flex;gap:10px}
      .gm-footer-row .gm-primary,.gm-footer-row .gm-ghost{flex:1}
      .gm-footer-row--stack{flex-direction:column}
      .gm-danger-text{color:#b91c1c!important}
      .gm-textarea,.gm-select{width:100%;border-radius:14px;border:1px solid rgba(242, 196, 0,.35);background:rgba(8,24,48,.9);color:#f9fafb;padding:12px;font-size:14px}
      .gm-banner{padding:10px 12px;border-radius:12px;margin-bottom:10px}
      .gm-banner--err{background:rgba(220,60,60,.2)}
      .gm-banner--ok{background:rgba(242, 196, 0,.16);border:1px solid rgba(242, 196, 0,.28)}
      .gm-save-badge{font-size:11px;opacity:.85;white-space:nowrap;padding:6px 8px;border-radius:999px;background:rgba(8,24,48,.55)}
      .gm-handoff{min-height:220px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:8px}
      .gm-handoff-text{font-family:Orbitron,system-ui,sans-serif;font-size:17px;font-weight:700;letter-spacing:.05em;line-height:1.25;margin:0}
      .gm-role-board{display:grid;gap:16px;margin-bottom:12px}
      .gm-progress-list li.is-done{color:#ffffff}
      .gm-progress-list li.is-open{color:#94a3b8}
      .gm-role-assign-label{display:grid;gap:6px;font-size:13px;line-height:1.45}
      .gm-select{min-height:52px;font-weight:600;-webkit-appearance:menulist;appearance:auto}
      .gm-people-row,.gm-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0}
      .gm-chip{min-height:48px;padding:10px 14px;border-radius:999px;border:1px solid rgba(148,163,184,.35);background:rgba(8,24,48,.45);color:inherit;cursor:pointer;font-size:14px;font-weight:700}
      .gm-choice{display:grid;grid-template-columns:1fr;gap:10px;margin-bottom:12px}
      .gm-choice-btn{min-height:56px;border-radius:16px;border:1px solid rgba(148,163,184,.35);background:rgba(8,24,48,.45);color:inherit;font-size:14px;font-weight:800;letter-spacing:.03em}
      .gm-summary,.gm-selected-panel{display:grid;gap:12px;padding:16px;border-radius:16px;background:rgba(8,24,48,.55);border:1px solid rgba(242, 196, 0,.22);margin-bottom:14px}
      .gm-summary.open,.gm-selected-panel.open{display:grid}
      .gm-summary p{display:grid;gap:4px;margin:0}
      .gm-summary span{opacity:.7;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
      .gm-selected-list{margin:0;padding-left:1.1em;display:grid;gap:6px}
      .gm-status-list{display:grid;gap:8px;margin:16px 0}
      .gm-status-row{display:grid;gap:2px;padding:12px;border-radius:14px;background:rgba(8,24,48,.45)}
      .gm-docs{margin-top:10px;display:grid;gap:8px}
      .gm-doc{margin:0;padding:10px;border-radius:12px;background:rgba(8,24,48,.45)}
      .gm-empty{padding:20px;border-radius:16px;background:rgba(8,24,48,.45);border:1px dashed rgba(242, 196, 0,.35)}
      @media (min-width:700px){
        .gm-choice{grid-template-columns:repeat(3,1fr)}
      }
      @media (prefers-reduced-motion:reduce){
        .gm-card,.gm-primary{transition:none}
      }
    </style>`;
  }

  function clearFlash() {
    state.error = "";
    state.message = "";
  }

  function nextPendingMember(predicate) {
    const list = members();
    for (let i = 0; i < list.length; i++) {
      if (!predicate(list[i])) return i;
    }
    return -1;
  }

  function bind() {
    document.getElementById("gmBackBtn")?.addEventListener("click", onBack);

    document.querySelectorAll("[data-subject]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await startSubject(btn.getAttribute("data-subject"));
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-resume]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        try {
          const id = btn.getAttribute("data-resume");
          state.selectedMembers = [];
          state.roleAssignments = {};
          const full = await api(`/api/student/group-sessions/${id}`);
          applyBundle(full);
          resumeScreenFromBundle();
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-join]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        try {
          const id = btn.getAttribute("data-join");
          const data = await api(`/api/student/group-sessions/${id}/join`, {
            method: "POST",
            body: "{}"
          });
          applyBundle(data);
          resumeScreenFromBundle();
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-invite-accept]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        if (btn.disabled) return;
        btn.disabled = true;
        const declineBtn = btn.parentElement?.querySelector("[data-invite-decline]");
        if (declineBtn) declineBtn.disabled = true;
        try {
          const id = btn.getAttribute("data-invite-accept");
          const data = await api(`/api/student/group-sessions/${id}/invite-respond`, {
            method: "POST",
            body: JSON.stringify({ accept: true })
          });
          await loadBootstrap();
          window.dispatchEvent(
            new CustomEvent("sol:group-invite-resolved", {
              detail: { sessionId: id, accept: true, data }
            })
          );
          window.LogbuchGroupInvites?.refresh?.({ force: true });
          if (data.session) {
            applyBundle(data);
            state.message = "Zusage gespeichert – du bist in der Gruppe.";
            state.screen = "members";
          } else {
            state.sessionId = null;
            state.bundle = null;
            state.screen = "home";
            state.message = "Zusage gespeichert.";
          }
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-invite-decline]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        if (btn.disabled) return;
        btn.disabled = true;
        const acceptBtn = btn.parentElement?.querySelector("[data-invite-accept]");
        if (acceptBtn) acceptBtn.disabled = true;
        try {
          const id = btn.getAttribute("data-invite-decline");
          await api(`/api/student/group-sessions/${id}/invite-respond`, {
            method: "POST",
            body: JSON.stringify({ accept: false })
          });
          state.sessionId = null;
          state.bundle = null;
          await loadBootstrap();
          window.dispatchEvent(
            new CustomEvent("sol:group-invite-resolved", {
              detail: { sessionId: id, accept: false }
            })
          );
          window.LogbuchGroupInvites?.refresh?.({ force: true });
          state.screen = "home";
          state.message = "Einladung abgelehnt.";
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-invite]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const userId = Number(btn.getAttribute("data-invite"));
          const data = await api(`/api/student/group-sessions/${state.sessionId}/invite`, {
            method: "POST",
            body: JSON.stringify({ userId })
          });
          applyBundle(data);
          state.message = "Einladung gesendet – die Person kann zusagen oder ablehnen.";
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.getElementById("gmMembersReady")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const data = await api(`/api/student/group-sessions/${state.sessionId}/members/ready`, {
          method: "POST",
          body: JSON.stringify({ finalize: true })
        });
        applyBundle(data);
        const subject = data.session?.subject || state.bundle?.session?.subject || "";
        await loadBootstrap();
        goToMeinTag(subject);
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmLeaveGroup")?.addEventListener("click", async () => {
      clearFlash();
      if (!window.confirm("Diese Gruppe wirklich verlassen?")) return;
      try {
        const data = await api(`/api/student/group-sessions/${state.sessionId}/leave`, {
          method: "POST",
          body: "{}"
        });
        if (data.deleted || !data.session) {
          state.sessionId = null;
          state.bundle = null;
          await loadBootstrap();
          state.screen = "home";
        } else {
          applyBundle(data);
        }
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmDissolveGroup")?.addEventListener("click", async () => {
      clearFlash();
      if (!state.sessionId) return;
      if (
        !window.confirm(
          "Gruppe wirklich auflösen? Alle Mitglieder werden freigegeben und können neue Gruppen bilden."
        )
      ) {
        return;
      }
      try {
        await api(`/api/student/group-sessions/${state.sessionId}/delete`, { method: "POST" });
        state.sessionId = null;
        state.bundle = null;
        state.selectedMembers = [];
        state.roleAssignments = {};
        try {
          localStorage.removeItem(LS_KEY);
        } catch (_) {}
        state.message = "Gruppe aufgelöst – alle sind wieder frei.";
        await loadBootstrap();
        state.screen = "home";
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.querySelectorAll("[data-role-claim]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        try {
          const roleId = btn.getAttribute("data-role-claim");
          const claim = btn.getAttribute("data-claim") !== "0";
          const data = await api(`/api/student/group-sessions/${state.sessionId}/roles/claim`, {
            method: "PATCH",
            body: JSON.stringify({ roleId, claim })
          });
          applyBundle(data);
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        clearFlash();
        const id = btn.getAttribute("data-delete");
        if (!id) return;
        if (
          !window.confirm(
            "Gruppe wirklich auflösen? Alle Mitglieder werden freigegeben und können neue Gruppen bilden."
          )
        ) {
          return;
        }
        try {
          await api(`/api/student/group-sessions/${id}/delete`, { method: "POST" });
          if (String(state.sessionId) === String(id)) {
            state.sessionId = null;
            state.bundle = null;
            state.selectedMembers = [];
            state.roleAssignments = {};
            try {
              localStorage.removeItem(LS_KEY);
            } catch (_) {}
          }
          state.message = "Gruppe aufgelöst – alle sind wieder frei.";
          await loadBootstrap();
          state.screen = "home";
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.querySelectorAll("[data-goto-today]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const subject = btn.getAttribute("data-goto-today") || "";
        const q = new URLSearchParams();
        if (subject) q.set("subject", subject);
        if (state.bootstrap?.date) q.set("date", state.bootstrap.date);
        window.StudentRouter?.navigateToSection("today", { query: q });
      });
    });

    document.getElementById("gmSkipRoles")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const data = await api(`/api/student/group-sessions/${state.sessionId}/members/ready`, {
          method: "POST",
          body: JSON.stringify({ finalize: true })
        });
        applyBundle(data);
        const subject = data.session?.subject || state.bundle?.session?.subject || "";
        await loadBootstrap();
        goToMeinTag(subject);
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.querySelectorAll("[data-new-lesson], [data-start-work]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const subject =
          state.bundle?.session?.subject ||
          btn.closest(".gm-card-wrap")?.querySelector(".gm-card-title")?.textContent ||
          "";
        const q = new URLSearchParams();
        if (subject) q.set("subject", String(subject).split(":")[0].trim());
        window.StudentRouter?.navigateToSection("today", { query: q });
      });
    });

    document.querySelectorAll("[data-topic]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        clearFlash();
        try {
          const topicId = btn.getAttribute("data-topic");
          const focus = memberTopicFocus();
          const payload = { topicId };
          if (focus?.userId) payload.userId = focus.userId;
          const data = await api(`/api/student/group-sessions/${state.sessionId}/topic`, {
            method: "PATCH",
            body: JSON.stringify(payload)
          });
          applyBundle(data);
          if (data.topicComplete) {
            if (settings().enableSharedGoal) {
              state.screen = "shared";
            } else if (isPersonal()) {
              goOwnGoals();
            } else {
              state.screen = "handoff";
              state.currentMemberIdx = nextPendingMember((m) => m.goalsComplete);
              if (state.currentMemberIdx < 0) state.currentMemberIdx = 0;
            }
          } else {
            state.screen = "pick-topic";
            state.message = "Unterthema gespeichert – als Nächstes die nächste Person.";
          }
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    function advanceAfterTopics() {
      if (settings().enableSharedGoal) state.screen = "shared";
      else if (isPersonal()) goOwnGoals();
      else {
        state.screen = "handoff";
        state.currentMemberIdx = nextPendingMember((m) => m.goalsComplete);
        if (state.currentMemberIdx < 0) state.currentMemberIdx = 0;
      }
      render();
    }

    document.getElementById("gmTopicNext")?.addEventListener("click", () => {
      if (!members().every((m) => m.topicId)) {
        state.error = "Jede Person braucht noch ein eigenes Unterthema.";
        render();
        return;
      }
      advanceAfterTopics();
    });
    document.getElementById("gmSkipTopic")?.addEventListener("click", () => {
      advanceAfterTopics();
    });

    document.querySelectorAll("[data-member]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-member"));
        const max = settings().maxMembers || 4;
        if (state.selectedMembers.some((x) => Number(x) === id)) {
          state.selectedMembers = state.selectedMembers.filter((x) => Number(x) !== id);
        } else if (state.selectedMembers.length < max) {
          state.selectedMembers = [...state.selectedMembers, id];
        }
        render();
      });
    });

    document.getElementById("gmMembersNext")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const data = await api(`/api/student/group-sessions/${state.sessionId}/members`, {
          method: "PATCH",
          body: JSON.stringify({ memberIds: state.selectedMembers })
        });
        applyBundle(data);
        const subject = data.session?.subject || state.bundle?.session?.subject || "";
        await loadBootstrap();
        goToMeinTag(subject);
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.querySelectorAll("[data-role-assign]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const raw = String(btn.getAttribute("data-role-assign") || "");
        const sep = raw.indexOf(":");
        if (sep < 1) return;
        const roleId = raw.slice(0, sep);
        const uid = Number(raw.slice(sep + 1));
        if (!roleId || !Number.isFinite(uid) || uid <= 0) {
          state.error = "Diese Person konnte nicht zugeordnet werden.";
          render();
          return;
        }
        toggleRoleHolder(roleId, uid);
        render();
      });
    });
    document.getElementById("gmRolesBackMembers")?.addEventListener("click", () => {
      state.screen = "members";
      render();
    });
    document.getElementById("gmSuggestRoles")?.addEventListener("click", () => {
      const suggested = state.bundle?.suggestedAssignments || [];
      state.roleAssignments = {};
      for (const a of suggested) {
        if (a.roleId == null || a.userId == null) continue;
        setRoleHolders(a.roleId, [...holdersForRole(a.roleId), Number(a.userId)]);
      }
      if (!Object.keys(state.roleAssignments).length) {
        const roles = (settings().roles || []).filter((r) => r && r.active !== false);
        const mems = members();
        mems.forEach((m, idx) => {
          const role = roles[idx % Math.max(roles.length, 1)];
          if (role && m.userId != null) {
            setRoleHolders(role.id, [...holdersForRole(role.id), Number(m.userId)]);
          }
        });
      }
      render();
    });
    document.getElementById("gmRolesNext")?.addEventListener("click", async () => {
      clearFlash();
      try {
        let data;
        if (isPersonal()) {
          // Tabletklasse: eigene Rolle reicht; Gruppe freigeben für Mein Tag
          data = await api(`/api/student/group-sessions/${state.sessionId}/members/ready`, {
            method: "POST",
            body: JSON.stringify({ finalize: true })
          });
        } else {
          const assignments = roleAssignmentsList();
          data = await api(`/api/student/group-sessions/${state.sessionId}/roles`, {
            method: "PATCH",
            body: JSON.stringify({ assignments })
          });
        }
        applyBundle(data);
        if (data.rosterReady || data.session?.status === "standing") {
          const subject = data.session?.subject || "";
          await loadBootstrap();
          goToMeinTag(subject);
          return;
        } else if (String(data.session?.sessionKind || "") === "work") {
          // Legacy-Work: nicht mehr im Wizard halten → Mein Tag
          state.message = "Bitte Ziele in Mein Tag setzen.";
          state.screen = "home";
        } else {
          state.screen = "home";
          state.message = "Gruppe gespeichert – weiter in Mein Tag.";
        }
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.querySelectorAll("[data-shared]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sharedGoal = btn.getAttribute("data-shared");
        state.draftSharedGoalId = btn.getAttribute("data-shared-goal-id");
        render();
      });
    });
    document.getElementById("gmSharedInput")?.addEventListener("input", (e) => {
      state.sharedGoal = e.target.value;
      state.draftSharedGoalId = null;
    });
    document.getElementById("gmSharedNext")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const text =
          document.getElementById("gmSharedInput")?.value?.trim() || state.sharedGoal;
        if (!text) {
          state.error = "Bitte wählt ein gemeinsames Ziel.";
          render();
          return;
        }
        const data = await api(`/api/student/group-sessions/${state.sessionId}/shared-goal`, {
          method: "PATCH",
          body: JSON.stringify({ sharedGoal: text })
        });
        applyBundle(data);
        if (isPersonal()) {
          goOwnGoals();
        } else {
          state.currentMemberIdx = nextPendingMember((m) => m.goalsComplete);
          if (state.currentMemberIdx < 0) state.currentMemberIdx = 0;
          state.screen = "handoff";
        }
        state.draftGoal = emptyDraftGoal();
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmHandoffGo")?.addEventListener("click", (e) => {
      const kind = e.currentTarget.getAttribute("data-kind");
      if (kind === "mid") {
        const m = currentMember();
        if (state.midEditMode || m?.midCheckAt) loadMidDraftFromMember(m);
        else state.midDraft = emptyMidDraft();
        state.midStep = 1;
        state.missionFactIndex = 0;
        state.screen = "mid";
      } else if (kind === "reflect") {
        state.reflectDraft = {};
        state.reflectStep = 1;
        state.missionFactIndex = 0;
        state.screen = "reflect";
      } else {
        const m = currentMember();
        const whatGoals = (m?.whatGoals || []).length
          ? m.whatGoals
          : m?.whatGoalText
            ? [{ id: m.whatGoalId, text: m.whatGoalText }]
            : [];
        const howGoals = (m?.howGoals || []).length
          ? m.howGoals
          : m?.howGoalText
            ? [{ id: m.howGoalId, text: m.howGoalText }]
            : [];
        state.draftGoal = {
          ...emptyDraftGoal(),
          whatGoals,
          howGoals,
          whatGoalId: whatGoals[0]?.id || null,
          whatGoalText: whatGoals.map((g) => g.text).join(" · "),
          howGoalId: howGoals[0]?.id || null,
          howGoalText: howGoals.map((g) => g.text).join(" · ")
        };
        state.screen = "what";
      }
      render();
    });

    document.querySelectorAll("[data-what]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const id = btn.getAttribute("data-what");
        const goal = roleGoalsForCurrentMember("WAS").find((g) => String(g.id) === String(id));
        if (!goal) return;
        toggleDraftGoal("what", goal);
        render();
      });
    });
    document.getElementById("gmFreeWhat")?.addEventListener("input", (e) => {
      state.draftGoal.whatGoalText = e.target.value;
      state.draftGoal.whatGoalId = null;
      state.draftGoal.whatGoals = e.target.value.trim()
        ? [{ id: null, text: e.target.value.trim() }]
        : [];
    });
    document.getElementById("gmWhatNext")?.addEventListener("click", () => {
      if (!(state.draftGoal.whatGoals || []).length && !state.draftGoal.whatGoalText.trim()) {
        state.error = "Bitte wähle mindestens ein Was-Ziel.";
        render();
        return;
      }
      state.screen = "how";
      render();
    });

    document.querySelectorAll("[data-how-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const id = btn.getAttribute("data-how-id");
        const goal = roleGoalsForCurrentMember("WIE").find((g) => String(g.id) === String(id));
        if (!goal) return;
        toggleDraftGoal("how", goal);
        render();
      });
    });
    document.querySelectorAll("[data-how]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const textVal = btn.getAttribute("data-how");
        toggleDraftGoal("how", { id: textVal, text: textVal });
        render();
      });
    });
    document.getElementById("gmCustomHow")?.addEventListener("click", () => {
      state.draftGoal.customHow = true;
      state.draftGoal.howGoalId = null;
      state.draftGoal.howGoalText = "";
      state.draftGoal.howGoals = [];
      render();
    });
    document.getElementById("gmHowInput")?.addEventListener("input", (e) => {
      state.draftGoal.howGoalText = e.target.value;
      state.draftGoal.howGoalId = null;
      state.draftGoal.howGoals = e.target.value.trim()
        ? [{ id: null, text: e.target.value.trim() }]
        : [];
    });
    document.getElementById("gmHowNext")?.addEventListener("click", () => {
      const how =
        document.getElementById("gmHowInput")?.value?.trim() || state.draftGoal.howGoalText;
      if (!(state.draftGoal.howGoals || []).length && !how) {
        state.error = "Bitte wähle mindestens ein Wie-Ziel.";
        render();
        return;
      }
      if (state.draftGoal.customHow && how) {
        state.draftGoal.howGoals = [{ id: null, text: how }];
        state.draftGoal.howGoalText = how;
      }
      state.missionFactIndex = 0;
      state.screen = "confirm";
      render();
    });

    document.getElementById("gmConfirmEdit")?.addEventListener("click", () => {
      state.missionFactIndex = 0;
      state.screen = "what";
      render();
    });
    document.getElementById("gmConfirmOk")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const m = currentMember();
        const data = await api(`/api/student/group-sessions/${state.sessionId}/member-goals`, {
          method: "PUT",
          body: JSON.stringify({
            userId: m.userId,
            whatGoals: state.draftGoal.whatGoals || [],
            howGoals: state.draftGoal.howGoals || [],
            whatGoalId: state.draftGoal.whatGoalId,
            whatGoalText: state.draftGoal.whatGoalText,
            selectedLevel: state.draftGoal.selectedLevel,
            howGoalId: state.draftGoal.howGoalId,
            howGoalText: state.draftGoal.howGoalText
          })
        });
        applyBundle(data);
        // clear personal draft before next person
        state.draftGoal = emptyDraftGoal();
        if (isPersonal()) {
          afterOwnStep("goals");
        } else {
          const next = nextPendingMember((mem) => mem.goalsComplete);
          if (next >= 0) {
            state.currentMemberIdx = next;
            state.screen = "handoff";
          } else {
            state.screen = "overview";
          }
        }
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmStartWork")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const data = await api(`/api/student/group-sessions/${state.sessionId}/start`, {
          method: "POST",
          body: "{}"
        });
        applyBundle(data);
        state.screen = "work";
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmDocSave")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const content = document.getElementById("gmDocInput")?.value?.trim();
        const data = await api(`/api/student/group-sessions/${state.sessionId}/docs`, {
          method: "POST",
          body: JSON.stringify({ content, docType: "note" })
        });
        applyBundle(data);
        state.message = "Gespeichert.";
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmStartMid")?.addEventListener("click", () => {
      state.midEditMode = false;
      if (isPersonal()) {
        const me = focusSelf();
        if (me?.midCheckAt) {
          state.message = "Du hast den Check schon gemacht.";
          render();
          return;
        }
        state.midDraft = emptyMidDraft();
        state.midStep = 1;
        state.screen = "mid";
        render();
        return;
      }
      state.currentMemberIdx = nextPendingMember((m) => m.midCheckAt);
      if (state.currentMemberIdx < 0) {
        state.message = "Alle haben den Check schon gemacht.";
        render();
        return;
      }
      state.midDraft = emptyMidDraft();
      state.midStep = 1;
      state.screen = "mid-handoff";
      render();
    });

    document.getElementById("gmEditMid")?.addEventListener("click", () => {
      state.midEditMode = true;
      if (isPersonal()) {
        const me = focusSelf();
        loadMidDraftFromMember(me);
        state.midStep = 1;
        state.missionFactIndex = 0;
        state.screen = "mid";
        render();
        return;
      }
      state.currentMemberIdx = 0;
      state.midDraft = emptyMidDraft();
      state.midStep = 1;
      state.missionFactIndex = 0;
      state.screen = "mid-handoff";
      render();
    });

    document.getElementById("gmStartReflect")?.addEventListener("click", () => {
      state.midEditMode = false;
      if (isPersonal()) {
        const me = focusSelf();
        if (me?.reflectionAt) {
          state.screen = state.bundle?.progress?.reflectComplete ? "done" : "work";
          state.message = "Du hast den Abschluss schon gemacht.";
          render();
          return;
        }
        state.reflectDraft = {};
        state.reflectStep = 1;
        state.screen = "reflect";
        render();
        return;
      }
      state.currentMemberIdx = nextPendingMember((m) => m.reflectionAt);
      if (state.currentMemberIdx < 0) {
        state.screen = "done";
        render();
        return;
      }
      state.reflectDraft = {};
      state.reflectStep = 1;
      state.screen = "reflect-handoff";
      render();
    });

    document.getElementById("gmMissionFactNext")?.addEventListener("click", () => {
      state.missionFactIndex = (Number(state.missionFactIndex) || 0) + 1;
      render();
    });

    document.getElementById("gmMidStep1Next")?.addEventListener("click", () => {
      state.missionFactIndex = 0;
      state.midStep = 2;
      render();
    });

    const midFieldMap = {
      "data-mid-onTrack": "onTrack",
      "data-mid-progress": "progress",
      "data-mid-changeNeeded": "changeNeeded"
    };
    Object.entries(midFieldMap).forEach(([attr, field]) => {
      document.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener("click", () => {
          clearFlash();
          state.midDraft[field] = btn.getAttribute(attr);
          if (field === "changeNeeded" && state.midDraft.changeNeeded === "Nein") {
            state.midDraft.changeFocuses = [];
            state.midDraft.changeStrategy = null;
            state.midDraft.changeStrategies = [];
          }
          if (field === "onTrack") state.midStep = 3;
          else if (field === "progress") state.midStep = 4;
          render();
        });
      });
    });

    document.querySelectorAll("[data-mid-changeFocus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const val = btn.getAttribute("data-mid-changeFocus");
        const list = [...(state.midDraft.changeFocuses || [])];
        const idx = list.indexOf(val);
        if (idx >= 0) list.splice(idx, 1);
        else if (list.length < 3) list.push(val);
        else {
          state.error = "Höchstens 3 Schwerpunkte.";
          render();
          return;
        }
        state.midDraft.changeFocuses = list;
        render();
      });
    });

    document.querySelectorAll("[data-mid-strategy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearFlash();
        const val = btn.getAttribute("data-mid-strategy");
        if (state.midDraft.changeStrategy === val) {
          state.midDraft.changeStrategy = null;
          state.midDraft.changeStrategies = [];
          render();
          return;
        }
        const strategy = findStrategyByValue(val);
        if (strategy) {
          openGmStrategyModal(strategy);
          return;
        }
        state.midDraft.changeStrategy = val;
        state.midDraft.changeStrategies = val ? [val] : [];
        render();
      });
    });

    document.getElementById("gmMidSave")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const m = currentMember();
        if (!state.midDraft.onTrack || !state.midDraft.progress || !state.midDraft.changeNeeded) {
          state.error = "Bitte beantworte die kurzen Fragen.";
          render();
          return;
        }
        const focuses = state.midDraft.changeFocuses || [];
        if (
          (state.midDraft.changeNeeded === "Ja" || state.midDraft.changeNeeded === "Vielleicht") &&
          !focuses.length
        ) {
          state.error = "Bitte wähle kurz, was du ändern möchtest (bis zu 3).";
          render();
          return;
        }
        const strategy = state.midDraft.changeStrategy || null;
        const data = await api(`/api/student/group-sessions/${state.sessionId}/mid-check`, {
          method: "PUT",
          body: JSON.stringify({
            userId: m.userId,
            onTrack: state.midDraft.onTrack,
            progress: state.midDraft.progress,
            changeNeeded: state.midDraft.changeNeeded,
            changeFocus: focuses,
            changeFocuses: focuses,
            changeStrategy: strategy,
            changeStrategies: strategy ? [strategy] : [],
            note: strategy || null
          })
        });
        applyBundle(data);
        state.midDraft = emptyMidDraft();
        state.midStep = 1;
        if (isPersonal()) {
          state.midEditMode = false;
          state.message = "Danke! Zwischencheck gespeichert.";
          state.screen = "work";
        } else {
          let next = -1;
          if (state.midEditMode) {
            next = state.currentMemberIdx + 1 < members().length ? state.currentMemberIdx + 1 : -1;
          } else {
            next = nextPendingMember((mem) => mem.midCheckAt);
          }
          if (next >= 0) {
            state.currentMemberIdx = next;
            state.screen = "mid-handoff";
          } else {
            state.midEditMode = false;
            state.message = "Danke! Zwischencheck fertig.";
            state.screen = "work";
          }
        }
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmReflectStep1Next")?.addEventListener("click", () => {
      state.missionFactIndex = 0;
      state.reflectStep = 2;
      render();
    });
    document.getElementById("gmReflectStep4Next")?.addEventListener("click", () => {
      state.reflectDraft.nextImprove =
        document.getElementById("gmNextImprove")?.value || state.reflectDraft.nextImprove || "";
      if (!state.reflectDraft.helped) {
        state.error = "Bitte wähle, was dir geholfen hat.";
        render();
        return;
      }
      state.reflectStep = 5;
      render();
    });

    const refFieldMap = {
      "data-ref-goalReached": "goalReached",
      "data-ref-evidence": "evidence",
      "data-ref-helped": "helped",
      "data-ref-continueNextSession": "continueNextSession"
    };
    Object.entries(refFieldMap).forEach(([attr, field]) => {
      document.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.addEventListener("click", () => {
          clearFlash();
          state.reflectDraft[field] = btn.getAttribute(attr);
          if (field === "goalReached") state.reflectStep = 3;
          else if (field === "evidence") state.reflectStep = 4;
          render();
        });
      });
    });

    document.getElementById("gmReflectSave")?.addEventListener("click", async () => {
      clearFlash();
      try {
        const m = currentMember();
        state.reflectDraft.nextImprove =
          document.getElementById("gmNextImprove")?.value || state.reflectDraft.nextImprove || "";
        state.reflectDraft.explainedToGroup =
          document.getElementById("gmExplained")?.value || "";
        state.reflectDraft.learnedFromGroup =
          document.getElementById("gmLearned")?.value || "";
        if (
          !state.reflectDraft.goalReached ||
          !state.reflectDraft.evidence ||
          !state.reflectDraft.helped
        ) {
          state.error = "Bitte beantworte die wichtigsten Fragen.";
          render();
          return;
        }
        const data = await api(`/api/student/group-sessions/${state.sessionId}/reflection`, {
          method: "PUT",
          body: JSON.stringify({ userId: m.userId, ...state.reflectDraft })
        });
        applyBundle(data);
        state.reflectDraft = {};
        state.reflectStep = 1;
        if (data.session?.status === "closed") {
          state.screen = "done";
        } else if (isPersonal()) {
          afterOwnStep("reflect");
        } else {
          const next = nextPendingMember((mem) => mem.reflectionAt);
          if (next >= 0) {
            state.currentMemberIdx = next;
            state.screen = "reflect-handoff";
          } else {
            state.screen = "done";
          }
        }
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById("gmBackHome")?.addEventListener("click", async () => {
      state.screen = "home";
      state.sessionId = null;
      state.bundle = null;
      await loadBootstrap();
      render();
    });
  }

  function resumeScreenFromBundle() {
    const s = state.bundle?.session;
    if (!s) {
      state.screen = "home";
      return;
    }
    if (s.status === "closed") {
      state.screen = "done";
      return;
    }
    if (s.status === "standing") {
      // Nur Mitglieder pflegen – Rollen in Mein Tag
      state.screen = "members";
      return;
    }
    if (s.status === "active" || s.status === "midcheck" || s.status === "reflecting") {
      state.screen = "work";
      return;
    }
    const mems = members();
    const hasMembers = mems.length > 0;
    const hasRoles = mems.every((m) => (m.roles || []).length > 0);
    const step = s.setupStep;
    const kind = String(s.sessionKind || "roster");

    // Gruppenmodus: nur Mitglieder
    if (kind === "roster") {
      state.screen = "members";
      return;
    }

    // Gruppenmodus am Gerät (work)
    if (!hasMembers) {
      state.screen = "home";
      return;
    }
    if (!hasRoles || step === "roles") {
      state.screen = "roles";
      return;
    }
    if (
      step === "topic" ||
      !mems.every((m) => m.topicId) ||
      (!s.topicId && !mems.some((m) => m.topicId))
    ) {
      state.screen = "pick-topic";
      return;
    }
    if (step === "shared_goal" || (settings().enableSharedGoal && !s.sharedGoal)) {
      state.screen = "shared";
      return;
    }
    if (step === "personal_goals" || !state.bundle?.progress?.goalsComplete) {
      if (isPersonal()) {
        goOwnGoals();
        return;
      }
      state.currentMemberIdx = nextPendingMember((m) => m.goalsComplete);
      state.screen = state.currentMemberIdx >= 0 ? "handoff" : "overview";
      return;
    }
    state.screen = "overview";
  }

  function onBack() {
    clearFlash();
    const map = isPersonal()
      ? {
          members: "home",
          roles: "members",
          "pick-topic": "roles",
          shared: "pick-topic",
          what: "shared",
          how: "what",
          confirm: "how",
          overview: "what",
          mid: "work",
          reflect: "work",
          work: "home",
          done: "home"
        }
      : {
          members: "home",
          roles: "members",
          "pick-topic": "roles",
          shared: "pick-topic",
          handoff: "shared",
          what: "handoff",
          how: "what",
          confirm: "how",
          overview: "handoff",
          mid: "mid-handoff",
          "mid-handoff": "work",
          reflect: "reflect-handoff",
          "reflect-handoff": "work",
          work: "home",
          done: "home"
        };
    state.screen = map[state.screen] || "home";
    if (state.screen === "home") {
      state.sessionId = null;
      state.bundle = null;
    }
    render();
  }

  async function loadBootstrap() {
    const r = await fetch("/api/student/group-mode/bootstrap", {
      credentials: "same-origin",
      cache: "no-store"
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      try {
        localStorage.removeItem(LS_KEY);
      } catch (_) {}
      throw new Error(data.message || data.error || "Gruppenarbeit konnte nicht geladen werden.");
    }
    state.bootstrap = data;
  }

  async function startSubject(subject, date) {
    clearFlash();
    state.selectedMembers = [];
    state.roleAssignments = {};
    const subj = String(subject || "").toLowerCase();

    // Eigene offene Arbeits-Session dieses Fachs fortsetzen
    const myWork = (state.bootstrap?.activeSessions || []).find(
      (s) =>
        !!s.isMine &&
        String(s.subject || "").toLowerCase() === subj
    );
    if (myWork?.id) {
      try {
        const full = await api(`/api/student/group-sessions/${myWork.id}`);
        applyBundle(full);
        resumeScreenFromBundle();
        render();
        return;
      } catch (_) {}
    }

    // Eigene Stammgruppe → Arbeit starten
    const standing =
      (state.bootstrap?.standingGroups || []).find(
        (s) => !!s.isMine && String(s.subject || "").toLowerCase() === subj
      ) ||
      (state.bootstrap?.fixedGroups || []).find(
        (s) => String(s.subject || "").toLowerCase() === subj
      );
    if (standing?.id) {
      const data = await api(`/api/student/group-sessions/${standing.id}/start-work`, {
        method: "POST",
        body: JSON.stringify({ date: date || undefined })
      });
      applyBundle(data);
      state.selectedMembers = members().map((m) => Number(m.userId));
      resumeScreenFromBundle();
      render();
      return;
    }

    // Offenen Einrichtungs-Entwurf fortsetzen
    const setup = (state.bootstrap?.setupRosters || []).find(
      (s) => !!s.isMine && String(s.subject || "").toLowerCase() === subj
    );
    if (setup?.id) {
      const full = await api(`/api/student/group-sessions/${setup.id}`);
      applyBundle(full);
      resumeScreenFromBundle();
      render();
      return;
    }

    const data = await api("/api/student/group-sessions", {
      method: "POST",
      body: JSON.stringify({ subject, date: date || undefined })
    });
    if (data.alreadyStanding && data.session?.id) {
      state.message = data.message || "Stammgruppe existiert bereits.";
      await loadBootstrap();
      state.screen = "home";
      render();
      return;
    }
    applyBundle(data);
    try {
      const full = await api(`/api/student/group-sessions/${data.session.id}`);
      applyBundle(full);
    } catch (loadErr) {
      try {
        const t = await fetch(
          `/api/student/group-mode/topics?subject=${encodeURIComponent(subject)}`,
          { credentials: "same-origin" }
        );
        const topicData = await t.json();
        if (state.bundle) state.bundle.topics = topicData.topics || [];
      } catch (_) {}
      console.warn("group session reload:", loadErr);
    }
    if (data.resumed) resumeScreenFromBundle();
    else state.screen = "members";
    render();
  }

  let initPromise = null;
  async function init(query) {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      state.loading = true;
      clearFlash();
      const q = query instanceof URLSearchParams ? query : new URLSearchParams(query || "");
      const subjectFromQuery = (q.get("subject") || "").trim();
      const sessionFromQuery = (q.get("sessionId") || "").trim();
      const dateFromQuery = (q.get("date") || "").trim();

      try {
        await loadBootstrap();
        if (!state.bootstrap?.hasClass && state.bootstrap?.error) {
          state.error = state.bootstrap.message || state.bootstrap.error;
        }

        if (sessionFromQuery) {
          try {
            const full = await api(`/api/student/group-sessions/${sessionFromQuery}`);
            applyBundle(full);
            resumeScreenFromBundle();
            render();
            return;
          } catch (err) {
            state.error = err.message || "Gruppe konnte nicht geöffnet werden.";
          }
        }

        if (subjectFromQuery) {
          const enabled = (state.bootstrap?.enabledSubjects || []).some(
            (s) => s.subject === subjectFromQuery
          );
          if (enabled) {
            await startSubject(subjectFromQuery, dateFromQuery || state.bootstrap?.date);
            return;
          }
          state.error = `Gruppenmodus für ${subjectFromQuery} ist nicht freigeschaltet.`;
        }

        // Offene Einladungen haben Vorrang vor LocalStorage-Draft
        const hasPendingInvites = (state.bootstrap?.pendingInvites || []).length > 0;
        const draft = hasPendingInvites ? null : restoreLocal();
        if (draft?.sessionId && !subjectFromQuery) {
          try {
            state.selectedMembers = [];
            state.roleAssignments = {};
            const full = await api(`/api/student/group-sessions/${draft.sessionId}`);
            applyBundle(full);
            state.currentMemberIdx = draft.currentMemberIdx || 0;
            if (full.session?.status === "setup") {
              resumeScreenFromBundle();
            } else if (["what", "how", "confirm", "mid", "mid-handoff", "reflect"].includes(draft.screen)) {
              resumeScreenFromBundle();
            } else {
              state.screen = draft.screen || "work";
              if (state.screen === "mid" || state.screen === "mid-handoff") {
                state.screen = "work";
              }
            }
          } catch {
            try {
              localStorage.removeItem(LS_KEY);
            } catch (_) {}
            state.screen = "home";
            state.error = "";
          }
        } else if (!subjectFromQuery) {
          state.screen = "home";
        }
      } catch (err) {
        state.error =
          err.message ||
          "Die Gruppenarbeit konnte nicht geladen werden.";
        state.screen = "home";
      } finally {
        state.loading = false;
        render();
      }
    })();
    try {
      await initPromise;
    } finally {
      initPromise = null;
    }
  }

  window.LogbuchGruppenmodus = { init };
})();
