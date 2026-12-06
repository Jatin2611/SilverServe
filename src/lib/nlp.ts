import nlp from "compromise";
import type { NlpExtraction, ParsedQueueItem } from "@/types";

/** Words stripped from the start of noun phrases */
const STRIP_PREFIXES = new Set([
  "i", "me", "my", "we", "us",
  "things", "stuff", "items",
  "first", "second", "third",
  "a", "an", "the", "some",
  "please", "kindly",
  "want", "need", "order", "get", "buy", "book",
]);

const MOBILITY_KEYWORDS = /\b(cab|auto|ride|taxi|rapido)\b/i;

/** Split the raw input into segments on commas, "and", "then", "also", "&" */
export function splitSegments(text: string): string[] {
  return text
    .split(/,|\band\b|\bthen\b|\balso\b|&/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function cleanNounPhrase(segment: string): string {
  const doc = nlp(segment);
  const nouns = doc.nouns().out("array") as string[];
  const cleaned = nouns
    .map((phrase) => {
      let words = phrase.trim().split(/\s+/);
      while (words.length > 1 && STRIP_PREFIXES.has(words[0].toLowerCase())) {
        words = words.slice(1);
      }
      if (words.length === 1 && STRIP_PREFIXES.has(words[0].toLowerCase())) {
        return "";
      }
      return words.join(" ").trim();
    })
    .filter((p) => p.length > 0);

  if (cleaned.length > 0) return cleaned.join(" ");
  return segment.trim();
}

const SWIGGY_KEYWORDS = /\b(milk|strips|groceries|grocery|monitor|medicine|tablet|tablets|rice|atta|dal|oil|sugar|salt|bread|eggs?|vegetables?|fruits?|essentials?|healthcare|health|bp|blood\s?pressure|diabetes|insulin|ointment|syrup|mask|sanitizer)\b/i;

export function routeFor(segment: string): "swiggy" | "rapido" {
  if (MOBILITY_KEYWORDS.test(segment)) return "rapido";
  if (SWIGGY_KEYWORDS.test(segment)) return "swiggy";
  return "swiggy";
}

/** Extract "from X to Y" / "to Y" / "between X and Y" out of a mobility segment */
export function extractRoute(segment: string): { pickup: string | null; dropoff: string | null } {
  const toMatch = segment.match(/\bfrom\s+(.+?)\s+to\s+(.+)$/i);
  if (toMatch) return { pickup: toMatch[1].trim(), dropoff: toMatch[2].trim() };

  const dropOnly = segment.match(/\bto\s+(?:the\s+)?(.+)$/i);
  if (dropOnly) return { pickup: null, dropoff: dropOnly[1].replace(/\b(please|now|asap)\b/gi, "").trim() };

  const between = segment.match(/\bbetween\s+(.+?)\s+and\s+(.+)$/i);
  if (between) return { pickup: between[1].trim(), dropoff: between[2].trim() };

  return { pickup: null, dropoff: null };
}

/**
 * Full extraction pipeline:
 * 1. Pre-split input into segments on ,/and/then/also/&
 * 2. Mobility segments stay whole as a single routed item (pickup/dropoff parsed separately)
 * 3. Non-mobility segments run through compromise nouns, stripping determiners/ordinals
 * 4. Comparative/superlative adjectives captured for the Center Inspector
 */
export function extractAll(text: string): NlpExtraction & { queue: ParsedQueueItem[] } {
  const segments = splitSegments(text);
  const queue: ParsedQueueItem[] = [];
  const entities: string[] = [];
  const preferences: string[] = [];

  for (const segment of segments) {
    const doc = nlp(segment);
    const prefs = doc.match("#Comparative|#Superlative").out("array") as string[];
    preferences.push(...prefs);

    if (MOBILITY_KEYWORDS.test(segment)) {
      // Keep the entire segment as ONE mobility item — do not split pickup/dropoff nouns
      const route = extractRoute(segment);
      queue.push({ raw: segment.trim(), type: "rapido", route });
      entities.push(`${segment.trim()} [ROUTE: RAPIDO_ONDC_ADAPTER]`);
    } else {
      const item = cleanNounPhrase(segment);
      if (!item) continue;
      queue.push({ raw: item, type: "swiggy" });
      entities.push(`${item} [ROUTE: SWIGGY_INSTAMART_MCP]`);
    }
  }

  // Fallback: single word like "honey" — treat whole input as one item
  if (queue.length === 0) {
    const trimmed = text.trim();
    if (trimmed) {
      queue.push({ raw: trimmed, type: routeFor(trimmed) });
      entities.push(`${trimmed} [ROUTE: SWIGGY_INSTAMART_MCP]`);
    }
  }

  return { items: queue.map((q) => q.raw), preferences, entities, queue };
}
