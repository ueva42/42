/**
 * Kalendertag in Europe/Berlin – gleiches „Heute“ auf allen Schülerseiten.
 */
(function () {
  function berlinIsoDate(value) {
    const d = value instanceof Date ? value : value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return null;
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(d);
  }

  function berlinTodayIso() {
    return berlinIsoDate(new Date());
  }

  function addBerlinDays(dateStr, days) {
    const iso = String(dateStr || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return berlinTodayIso();
    const [y, m, day] = iso.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
    utc.setUTCDate(utc.getUTCDate() + Number(days || 0));
    return berlinIsoDate(utc);
  }

  function weekdayBerlin(dateStr) {
    const iso = isoDateOnly(dateStr) || berlinTodayIso();
    const wd = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Berlin",
      weekday: "short"
    }).format(new Date(`${iso}T12:00:00`));
    const map = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    return map[wd] || 1;
  }

  function nextSchoolDayIso(dateStr) {
    let next = addBerlinDays(dateStr || berlinTodayIso(), 1);
    for (let i = 0; i < 8; i++) {
      const day = weekdayBerlin(next);
      if (day >= 1 && day <= 5) return next;
      next = addBerlinDays(next, 1);
    }
    return next;
  }

  function isoDateOnly(value) {
    if (value == null || value === "") return null;
    if (value instanceof Date) return berlinIsoDate(value);
    const str = String(value);
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    return berlinIsoDate(str);
  }

  window.LogbuchDate = {
    berlinIsoDate,
    berlinTodayIso,
    addBerlinDays,
    nextSchoolDayIso,
    isoDateOnly
  };
})();
