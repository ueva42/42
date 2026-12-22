/**
 * Test- und Lehrkraftkonten, die nicht in Klassenzählungen gehören.
 * Maßgeblich ist das Feld is_test_account. Der Name bleibt als Fallback.
 */

export function istTestkonto(name, staffNames = [], flag = false) {
  if (flag === true || flag === "t" || flag === "true" || flag === 1) return true;
  const raw = String(name || "").trim();
  if (!raw) return false;
  const n = raw.toLowerCase();
  if (/^t\d+$/i.test(raw)) return true;
  if (/^test\d*$/i.test(raw)) return true;
  if (/^s\d+$/i.test(raw)) return true;
  if (n === "test" || n.startsWith("test ") || n.startsWith("test-") || n.startsWith("test")) return true;
  if (/\btest(konto|schueler|schülerin|schuler)?\b/i.test(n)) return true;
  const staff = (staffNames || []).map((item) => String(item || "").trim().toLowerCase()).filter(Boolean);
  if (staff.includes(n)) return true;
  return false;
}

export function istTestkontoRow(row, staffNames = []) {
  return istTestkonto(row?.name, staffNames, row?.is_test_account ?? row?.isTestAccount ?? row?.istTestkonto);
}

export function isTestAccountName(name, staffNames = []) {
  return istTestkonto(name, staffNames);
}

/** In echten Klassen Testkonten ausblenden. In einer reinen Testklasse zählen sie als Klasse. */
export function rosterForClassView(roster) {
  const list = Array.isArray(roster) ? roster : [];
  const real = list.filter((row) => !row?.istTestkonto);
  const tests = list.filter((row) => row?.istTestkonto);
  const pureTestClass = real.length === 0 && tests.length > 0;
  return {
    students: pureTestClass ? tests : real,
    testStudents: pureTestClass ? [] : tests,
    pureTestClass
  };
}
