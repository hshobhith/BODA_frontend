/**
 * Validates and normalizes HTTP(S) URLs for store websites and social links.
 * Prepends `https://` to bare domains (e.g. `myshop.in`) while blocking
 * unsafe protocols such as `javascript:` or `data:`.
 */
export function normalizeClientHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch && !/^https?$/i.test(schemeMatch[1])) {
    throw new Error("URL must start with http:// or https://");
  }

  const candidate = schemeMatch ? trimmed : `https://${trimmed}`;
  const parsed = new URL(candidate);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("URL must start with http:// or https://");
  }
  const host = parsed.hostname;
  if (!host || (!host.includes(".") && host !== "localhost")) {
    throw new Error("Enter a valid domain name (e.g. https://yourstore.com)");
  }
  return parsed.toString();
}

export function isValidClientHttpUrl(raw: string): boolean {
  try {
    return Boolean(normalizeClientHttpUrl(raw));
  } catch {
    return false;
  }
}

export function safeExternalHref(raw?: string | null): string | null {
  if (!raw?.trim()) return null;
  try {
    return normalizeClientHttpUrl(raw);
  } catch {
    return null;
  }
}
