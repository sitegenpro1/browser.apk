import { isLikelyUrl } from "./normalizeDomain";

export type SearchEngine = "google_web" | "google_normal" | "duckduckgo" | "brave";

const BLOCKED_SCHEMES = ["javascript:", "data:", "file:", "vbscript:"];

export function buildSearchUrl(input: string, engine: SearchEngine): string | null {
  if (!input || typeof input !== "string") return null;

  const trimmed = input.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  for (const scheme of BLOCKED_SCHEMES) {
    if (lower.startsWith(scheme)) return null;
  }

  if (isLikelyUrl(trimmed)) {
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "https://" + trimmed;
  }

  const maxLength = 2000;
  const query = trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
  const encoded = encodeURIComponent(query);

  switch (engine) {
    case "google_web":
      return `https://www.google.com/search?q=${encoded}&udm=14`;
    case "google_normal":
      return `https://www.google.com/search?q=${encoded}`;
    case "duckduckgo":
      return `https://duckduckgo.com/?q=${encoded}`;
    case "brave":
      return `https://search.brave.com/search?q=${encoded}`;
    default:
      return `https://www.google.com/search?q=${encoded}&udm=14`;
  }
}
