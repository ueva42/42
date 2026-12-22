/**
 * Banner für den Testmodus mit Zeitraffer.
 */
(function () {
  const STYLE_ID = "test-clock-banner-style";
  let timerId = null;
  let currentUrl = "";
  let lastDate = null;

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .test-clock-banner {
        position: sticky;
        top: 0;
        z-index: 45;
        padding: 8px 14px;
        text-align: center;
        font: 700 13px/1.35 "IBM Plex Sans", system-ui, sans-serif;
        color: #082f49;
        background: #fde68a;
        border-bottom: 1px solid rgba(146, 64, 14, 0.35);
      }
    `;
    document.head.appendChild(style);
  }

  function label(clock) {
    if (!clock?.enabled) return "";
    const day = String(clock.date || "").split("-").reverse().join(".");
    const run = clock.running ? ` · Zeitraffer ${clock.speed || 10}×` : "";
    return `Testmodus · ${day} · ${clock.time || ""}${run}`;
  }

  function paint(clock) {
    injectStyles();
    let bar = document.querySelector(".test-clock-banner");
    if (!clock?.enabled) {
      const hadDate = lastDate;
      lastDate = null;
      bar?.remove();
      document.body.classList.remove("test-clock-active");
      window.LogbuchDate?.setClockOverride?.(null);
      if (hadDate && window.StudentRouter) window.location.reload();
      return;
    }
    const dateChanged = Boolean(lastDate && lastDate !== clock.date);
    lastDate = clock.date;
    window.LogbuchDate?.setClockOverride?.({ date: clock.date, time: clock.time });
    document.body.classList.add("test-clock-active");
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "test-clock-banner";
      bar.setAttribute("role", "status");
      document.body.prepend(bar);
    }
    bar.textContent = label(clock);
    if (dateChanged && window.StudentRouter) window.location.reload();
  }

  async function refresh(url) {
    try {
      const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      paint(data);
      return data;
    } catch (_) {
      return null;
    }
  }

  function schedule(url, data) {
    if (timerId) clearInterval(timerId);
    const ms = data?.running ? 2000 : 5000;
    timerId = setInterval(async () => {
      const next = await refresh(url);
      if (next && Boolean(next.running) !== Boolean(data?.running)) schedule(url, next);
      data = next || data;
    }, ms);
  }

  window.TestClockBanner = {
    paint,
    refresh,
    start(url) {
      currentUrl = url;
      refresh(url).then((data) => schedule(currentUrl, data));
    }
  };
})();
