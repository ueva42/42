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
