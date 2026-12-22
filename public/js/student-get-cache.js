/**
 * Kurzer GET-Cache für Schüler-APIs.
 * Verhindert doppelte Abrufe von Profil, Klassenfortschritt und Lernkatalog
 * beim Öffnen von Mein Tag und Ziele. Nach jedem Schreiben wird der Cache geleert.
 */
(function () {
  if (window.__solStudentGetCache) return;
  window.__solStudentGetCache = true;

  const TTL_MS = 5000;
  const CACHEABLE = [
    "/api/student/me",
    "/api/student/classProgress",
    "/api/student/log/today",
    "/api/student/zielsetzung",
    "/api/student/levelplan",
    "/api/student/training"
  ];

  const innerFetch = window.fetch.bind(window);
  const entries = new Map();

  function requestUrl(input) {
    if (typeof input === "string") return input;
    if (input && typeof input.url === "string") return input.url;
    return "";
  }

  function requestMethod(input, init) {
    const raw = init?.method || (input && typeof input !== "string" ? input.method : "") || "GET";
    return String(raw).toUpperCase();
  }

  function cacheKey(url) {
    try {
      const parsed = new URL(url, window.location.origin);
      return parsed.pathname + parsed.search;
    } catch (_) {
      return String(url || "");
    }
  }

  function isCacheableGet(url, method) {
    if (method !== "GET") return false;
    const key = cacheKey(url);
    return CACHEABLE.some((prefix) => key === prefix || key.startsWith(prefix + "?"));
  }

  function cloneResponse(cached) {
    return new Response(cached.body, {
      status: cached.status,
      statusText: cached.statusText,
      headers: cached.headers
    });
  }

  function invalidateStudentGets() {
    entries.clear();
  }

  window.SolStudentGetCache = { invalidate: invalidateStudentGets };

  window.fetch = async function solCachedFetch(input, init) {
    const url = requestUrl(input);
    const method = requestMethod(input, init);

    if (method !== "GET" && method !== "HEAD" && cacheKey(url).startsWith("/api/student/")) {
      invalidateStudentGets();
      return innerFetch(input, init);
    }

    if (!isCacheableGet(url, method)) {
      return innerFetch(input, init);
    }

    const key = cacheKey(url);
    const now = Date.now();
    const hit = entries.get(key);
    if (hit?.response && now - hit.at < TTL_MS) {
      return cloneResponse(hit.response);
    }
    if (hit?.pending) {
      const cached = await hit.pending;
      return cloneResponse(cached);
    }

    const pending = innerFetch(input, init).then(async (res) => {
      const body = await res.text();
      const cached = {
        body,
        status: res.status,
        statusText: res.statusText,
        headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" }
      };
      if (res.ok) {
        entries.set(key, { at: Date.now(), response: cached, pending: null });
      } else {
        entries.delete(key);
      }
      return cached;
    });

    entries.set(key, { at: now, response: null, pending });
    try {
      const cached = await pending;
      return cloneResponse(cached);
    } catch (err) {
      entries.delete(key);
      throw err;
    }
  };
})();
