export function cn(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(iso: string) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function isValidEmail(email: string) {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.trim());
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isQuotaExceededError(error: unknown) {
  return error instanceof DOMException && (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22 ||
    error.code === 1014
  );
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Ein unbekannter Fehler ist aufgetreten.";
}

export function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[/\\:*?"<>|]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "guest";
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Das PDF für die E-Mail konnte nicht gelesen werden."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

/** Reads an amount like "5000 NOK", "5.000" or "1 200" as whole kroner. */
export function parseNok(value: string): number {
  return Number((value ?? "").replace(/[^\d]/g, "")) || 0;
}

/** 5000 -> "5.000 NOK" */
export function formatNok(n: number): string {
  return `${n.toLocaleString("de-DE")} NOK`;
}

/** "Fr, 10:00" */
export function formatWeekdayTime(iso: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  return `${d.toLocaleDateString("de-DE", { weekday: "short" })}, ${d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`;
}

/** "07.06." */
export function formatShortDate(iso: string) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
}

export function isValidBirthYear(year: string): boolean {
  const y = Number(year);
  return /^\d{4}$/.test(year) && y >= 1900 && y <= new Date().getFullYear();
}
