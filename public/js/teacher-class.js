/**
 * Gewählte Lehrkraft-Klasse: URL (?klasse=) und localStorage.
 * Gilt für Cockpit, Werkzeuge und die globale Klassenauswahl.
 */
(function () {
  const KEY = "sol.teacher.class";

  function readStored() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "null");
    } catch {
      return null;
    }
  }

  function writeStored(cls) {
    if (!cls) return;
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          id: cls.id != null ? String(cls.id) : "",
          name: cls.name || ""
        })
      );
    } catch {
      /* Auswahl bleibt in der URL. */
    }
  }

  function params() {
    try {
      return new URLSearchParams(location.search || "");
    } catch {
      return new URLSearchParams();
    }
  }

  function findClass(classes, raw) {
    const list = Array.isArray(classes) ? classes : [];
    const value = String(raw || "").trim();
    if (!value) return null;
    return (
      list.find((item) => String(item.id) === value) ||
      list.find((item) => String(item.name || "").trim().toLowerCase() === value.toLowerCase()) ||
      null
    );
  }

  function resolve(classes) {
    const list = Array.isArray(classes) ? classes : [];
    const fromUrl = findClass(list, params().get("klasse") || params().get("classId"));
    if (fromUrl) {
      writeStored(fromUrl);
      return fromUrl;
    }
    const stored = readStored();
    const fromStore = stored ? findClass(list, stored.id) || findClass(list, stored.name) : null;
    if (fromStore) return fromStore;
    return list[0] || null;
  }

  function remember(cls) {
    if (!cls) return;
    writeStored(cls);
  }

  function query(cls) {
    const name = cls?.name || readStored()?.name || "";
    return name ? `klasse=${encodeURIComponent(name)}` : "";
  }

  function href(path, cls) {
    const q = query(cls);
    if (!q) return path;
    return path.includes("?") ? `${path}&${q}` : `${path}?${q}`;
  }

  function syncUrl(cls, replace) {
    if (!cls?.name) return;
    const next = new URLSearchParams(location.search || "");
    if (next.get("klasse") === cls.name) return;
    next.set("klasse", cls.name);
    const url = `${location.pathname}?${next.toString()}${location.hash || ""}`;
    history[replace === false ? "pushState" : "replaceState"]({}, "", url);
  }

  window.TeacherClass = { resolve, remember, query, href, syncUrl, findClass, readStored };
})();
