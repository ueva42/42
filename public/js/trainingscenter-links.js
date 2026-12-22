/**
 * Eine Adresse fürs Trainingscenter im Browser.
 * Alte Übungsseiten werden auf die neue Landkarte oder Mission gelegt.
 */
(function () {
  const TRAININGSCENTER_URL = "https://streetsoflogic.de/trainingscenter";
  const LINKS = [
    { wz: "pw-01", n: 1, ordner: "potenzen", mission: "potenzen" },
    { wz: "pw-02", n: 2, ordner: "potenzen", mission: "zehnerpotenzen" },
    { wz: "pw-03", n: 3, ordner: "potenzen", mission: "quadratwurzeln" },
    { wz: "pw-04", n: 4, ordner: "potenzen", mission: "wurzeln-multiplizieren-dividieren" },
    { wz: "pw-05", n: 5, ordner: "potenzen", mission: "wurzeln-addieren-subtrahieren" },
    { wz: "pw-06", n: 6, ordner: "potenzen", mission: "teilweises-wurzelziehen" },
    { wz: "pw-07", n: 7, ordner: "potenzen", mission: "alle-rechenarten" },
    { wz: "qg-01", n: 1, ordner: "quadratische-gleichungen", mission: "binomische-formeln" },
    { wz: "qg-02", n: 2, ordner: "quadratische-gleichungen", mission: "rein-quadratische-gleichungen" },
    { wz: "qg-03", n: 3, ordner: "quadratische-gleichungen", mission: "satz-vom-nullprodukt" },
    { wz: "qg-04", n: 4, ordner: "quadratische-gleichungen", mission: "quadratische-ergaenzung" },
    { wz: "qg-05", n: 5, ordner: "quadratische-gleichungen", mission: "loesungsformel" },
    { wz: "qg-06", n: 6, ordner: "quadratische-gleichungen", mission: "ueben-klassenarbeit" },
    { wz: "py-01", n: 1, ordner: "pythagoras", mission: "satz-des-pythagoras" },
    { wz: "py-02", n: 2, ordner: "pythagoras", mission: "hypotenuse-und-kathete" },
    { wz: "py-03", n: 3, ordner: "pythagoras", mission: "pythagoras-in-flaechen" },
    { wz: "py-04", n: 4, ordner: "pythagoras", mission: "pythagoras-in-koerpern" },
    { wz: "py-05", n: 5, ordner: "pythagoras", mission: "ueben-klassenarbeit" },
    { wz: "trig-01", n: 1, ordner: "trigonometrie", mission: "startklar" },
    { wz: "trig-02", n: 2, ordner: "trigonometrie", mission: "sinus-kosinus-tangens" },
    { wz: "trig-03", n: 3, ordner: "trigonometrie", mission: "rechtwinkliges-dreieck" },
    { wz: "trig-04", n: 4, ordner: "trigonometrie", mission: "allgemeines-dreieck" },
    { wz: "trig-05", n: 5, ordner: "trigonometrie", mission: "trigonometrie-ebene" },
    { wz: "trig-06", n: 6, ordner: "trigonometrie", mission: "einheitskreis" },
    { wz: "trig-07", n: 7, ordner: "trigonometrie", mission: null, archiv: true },
    { wz: "fkt-01", n: 1, ordner: "funktionen", mission: "geraden-zeichnen" },
    { wz: "fkt-02", n: 2, ordner: "funktionen", mission: "geraden-ablesen" },
    { wz: "fkt-03", n: 3, ordner: "funktionen", mission: "m-bestimmen-c-ablesen" },
    { wz: "fkt-04", n: 4, ordner: "funktionen", mission: "m-gegeben-c-berechnen" },
    { wz: "fkt-05", n: 5, ordner: "funktionen", mission: "m-und-c-berechnen" },
    { wz: "fkt-06", n: 6, ordner: "funktionen", mission: "die-scheitelform" },
    { wz: "9-05b", n: 7, ordner: "funktionen", mission: "scheitel-auf-der-y-achse" },
    { wz: "fkt-08", n: 8, ordner: "funktionen", mission: "scheitel-auf-der-x-achse" },
    { wz: "fkt-09", n: 9, ordner: "funktionen", mission: "scheitelform-ueberall" },
    { wz: "fkt-10", n: 10, ordner: "funktionen", mission: "von-der-scheitelform-zur-normalform" },
    { wz: "fkt-11", n: 11, ordner: "funktionen", mission: "von-der-normalform-zur-scheitelform" },
    { wz: "fkt-12", n: 12, ordner: "funktionen", mission: "schnittpunkt-mit-der-y-achse" },
    { wz: "fkt-13", n: 13, ordner: "funktionen", mission: "schnittpunkt-mit-der-x-achse" },
    { wz: "fkt-14", n: 14, ordner: "funktionen", mission: "schnittpunkte-zweier-graphen" },
    { wz: "fkt-15", n: 15, ordner: "funktionen", mission: "funktion-grafisch-bestimmen" },
    { wz: "fkt-16", n: 16, ordner: "funktionen", mission: "b-oder-c-bestimmen" },
    { wz: "fkt-17", n: 17, ordner: "funktionen", mission: "b-und-c-bestimmen" },
    { wz: "fkt-18", n: 18, ordner: "funktionen", mission: "die-produktform" },
    { wz: "fkt-19", n: 19, ordner: "funktionen", mission: "der-streckfaktor-a" },
    { wz: "fkt-20", n: 20, ordner: "funktionen", mission: "a-grafisch-bestimmen" },
    { wz: "fkt-21", n: 21, ordner: "funktionen", mission: "a-oder-c-bestimmen" },
    { wz: "fkt-22", n: 22, ordner: "funktionen", mission: "skizze-erstellen" },
    { wz: "fkt-23", n: 23, ordner: "funktionen", mission: "gleichung-bestimmen" },
    { wz: "fkt-24", n: 24, ordner: "funktionen", mission: "hoehe-oder-weite" },
    { wz: "fkt-25", n: 25, ordner: "funktionen", mission: "typische-aufgaben" },
    { wz: "fkt-26", n: 26, ordner: "funktionen", mission: null, archiv: true }
  ];

  function mapUrl() {
    return TRAININGSCENTER_URL + "/";
  }

  function withQuery(path, params) {
    const clean = String(path || "").replace(/^\/+|\/+$/g, "");
    const base = clean ? TRAININGSCENTER_URL + "/" + clean + "/" : mapUrl();
    const query = params && typeof params.toString === "function" ? params.toString() : "";
    return query ? base + "?" + query : base;
  }

  function tokenNote(token, note) {
    if (!token || note == null || note === "") return null;
    return new URLSearchParams({ t: String(token), note: String(note) });
  }

  function topicUrl(ordner, token, note) {
    const params = tokenNote(token, note);
    if (!ordner) return mapUrl();
    return params ? withQuery(ordner, params) : withQuery(ordner);
  }

  function missionUrl(ordner, mission, token, note) {
    if (!ordner) return mapUrl();
    if (!mission) return topicUrl(ordner, token, note);
    const params = tokenNote(token, note);
    return params ? withQuery(ordner + "/" + mission, params) : withQuery(ordner + "/" + mission);
  }

  function archivUrl(token, note) {
    const params = tokenNote(token, note);
    return params ? withQuery("pruefungsarchiv", params) : withQuery("pruefungsarchiv");
  }

  function linkFor(ordner, haltN, wz) {
    if (wz) {
      const byWz = LINKS.find((row) => row.wz === wz);
      if (byWz) return byWz;
    }
    const n = Number(haltN);
    if (!ordner || !Number.isInteger(n)) return null;
    return LINKS.find((row) => row.ordner === ordner && row.n === n) || null;
  }

  function urlFor(row, token, note) {
    if (!row) return mapUrl();
    if (row.archiv) return archivUrl(token, note);
    if (row.mission) return missionUrl(row.ordner, row.mission, token, note);
    return topicUrl(row.ordner, token, note);
  }

  function rewriteTrainingscenterUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return raw;
    if (raw.indexOf(TRAININGSCENTER_URL) === 0) return raw.replace(/([^/])\?/, "$1/?");
    let parsed;
    try {
      parsed = new URL(raw);
    } catch (_err) {
      return /forschendphaenomenal/i.test(raw) ? mapUrl() : raw;
    }
    const host = String(parsed.hostname || "").toLowerCase().replace(/^www\./, "");
    const oldHost = host === "trainingscenter.streetsoflogic.de";
    const oldLernpfad = host === "forschendphaenomenal.de" || /forschendphaenomenal/i.test(raw);
    if (!oldHost && !oldLernpfad) return raw;
    if (oldLernpfad && !oldHost) return mapUrl();

    const token = parsed.searchParams.get("t");
    const note = parsed.searchParams.get("note");
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (path === "pruefungsarchiv") return archivUrl(token, note);
    if (path === "einstieg/tafel") {
      const params = new URLSearchParams();
      if (parsed.searchParams.get("code")) params.set("code", parsed.searchParams.get("code"));
      if (parsed.searchParams.get("k")) params.set("k", parsed.searchParams.get("k"));
      return withQuery("einstieg/tafel", params);
    }
    if (path === "einstieg/lehrer") return withQuery("einstieg/lehrer");
    if (path.indexOf("physik7/magnetox") === 0) {
      const m = parsed.searchParams.get("m");
      return m ? TRAININGSCENTER_URL + "/physik7/magnetox/?m=" + encodeURIComponent(m) : withQuery("physik7/magnetox");
    }
    const parts = path.split("/").filter(Boolean);
    if (parts.length >= 2) return missionUrl(parts[0], parts[1], token, note);
    if (parts.length === 1) return topicUrl(parts[0], token, note);
    const ordner = parsed.searchParams.get("d");
    const haltN = parsed.searchParams.get("h");
    const row = linkFor(ordner, haltN);
    if (row) return urlFor(row, token, note);
    if (ordner) return topicUrl(ordner, token, note);
    return mapUrl();
  }

  window.TRAININGSCENTER_URL = TRAININGSCENTER_URL;
  window.trainingscenterMapUrl = mapUrl;
  window.trainingscenterLehrerUrl = function () {
    return withQuery("einstieg/lehrer");
  };
  window.rewriteTrainingscenterUrl = rewriteTrainingscenterUrl;
})();
