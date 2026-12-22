/**
 * Test- und Lehrkraftkonten, die nicht in Klassenzählungen gehören.
 * Kein eigenes Datenbankfeld: Erkennung über den Namen.
 */

export function istTestkonto(name, staffNames = []) {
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

export function isTestAccountName(name, staffNames = []) {
  return istTestkonto(name, staffNames);
}
