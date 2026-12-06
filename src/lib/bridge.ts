import type {
  BridgeHealth,
  BridgeSearchResult,
  JsonRpcRequest,
  ProductOption,
} from "@/types";

export const DEFAULT_BRIDGE_URL = "http://localhost:3001";
const HEALTH_TIMEOUT_MS = 2500;

let nextRpcId = 1;

/** Strip trailing slash so both localhost and Quick Tunnel URLs work. */
export function normalizeBridgeUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

/**
 * Ping GET http://localhost:3001/ with a 2.5s timeout.
 * Distinguishes: connected (200), server error (500), unreachable (fetch TypeError).
 */
export async function checkBridgeHealth(bridgeUrl: string = DEFAULT_BRIDGE_URL): Promise<BridgeHealth> {
  const base = normalizeBridgeUrl(bridgeUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/`, { signal: controller.signal });
    if (res.ok) {
      let addressId: string | undefined;
      try {
        const data = await res.json();
        addressId = data?.addressId ?? data?.result?.addressId;
      } catch { /* non-JSON body is fine */ }
      return { status: "connected", addressId, lastChecked: Date.now() };
    }
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body?.error?.message ?? body?.message ?? message;
    } catch { /* keep default */ }
    return { status: "error", message, lastChecked: Date.now() };
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    return {
      status: "unreachable",
      message: isTimeout
        ? "Request timed out after 2.5s — bridge did not respond"
        : "Failed to fetch",
      lastChecked: Date.now(),
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Search the local Swiggy MCP bridge for one item query.
 * Sends a JSON-RPC request to http://localhost:3001/api/mcp/search.
 * Returns product options; falls back to a single simulated option on failure
 * so the demo keeps working when the bridge is offline.
 */
export async function searchBridgeForItem(
  query: string,
  fallbackPrice: number,
  fallbackMerchant: string,
  bridgeUrl: string = DEFAULT_BRIDGE_URL
): Promise<BridgeSearchResult & { request: JsonRpcRequest; raw?: unknown }> {
  const searchEndpoint = `${normalizeBridgeUrl(bridgeUrl)}/api/mcp/search`;
  const request: JsonRpcRequest = {
    jsonrpc: "2.0",
    id: nextRpcId++,
    method: "tools/call",
    params: {
      name: "swiggy_instamart_search",
      arguments: { query, addressId: "current", limit: 5 },
    },
  };

  try {
    const res = await fetch(searchEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        message = body?.error?.message ?? body?.message ?? message;
      } catch { /* keep default */ }
      return { ok: false, options: fallbackOptions(query, fallbackPrice, fallbackMerchant), request, raw: { error: message } };
    }

    const json = await res.json();
    const options = parseOptions(json, query, fallbackPrice, fallbackMerchant);
    return { ok: true, options, request, raw: json };
  } catch (err) {
    const message = err instanceof DOMException && err.name === "AbortError"
      ? "Request timed out after 5s"
      : "Failed to fetch";
    return {
      ok: false,
      options: fallbackOptions(query, fallbackPrice, fallbackMerchant),
      request,
      raw: { error: message },
    };
  }
}

function parseOptions(
  json: unknown,
  query: string,
  fallbackPrice: number,
  fallbackMerchant: string
): ProductOption[] {
  // Normalized per bridge contract: data.products || data.result?.products
  const obj = json as Record<string, any> | null;
  let list: unknown =
    (obj && typeof obj === "object" && Array.isArray((obj as any).products))
      ? (obj as any).products
      : (obj && typeof obj === "object" && obj.result && Array.isArray((obj.result as any)?.products))
        ? (obj.result as any).products
        : null;

  if (Array.isArray(list)) {
    const options = list
      .map((item: any, i: number): ProductOption => {
        // Whole rupees only: never divide by 100 in the frontend.
        const parseFlexible = (v: unknown): number | undefined => {
          if (v == null) return undefined;
          if (typeof v === "string") {
            const cleaned = Number(v.replace(/[^\d.]/g, ""));
            return Number.isFinite(cleaned) && cleaned > 0 ? Math.round(cleaned) : undefined;
          }
          const n = Number(v);
          return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
        };

        const selling = parseFlexible(item.finalPrice ?? item.price ?? item.discountedPrice)
          ?? parseFlexible(item.mrp)
          ?? fallbackPrice;
        const mrp = parseFlexible(item.mrp ?? item.listingPrice ?? item.price);
        return {
          id: item.id ?? `${query}-opt-${i}`,
          name: item.name ?? item.title ?? item.productName ?? query,
          price: selling,
          merchant: item.merchant ?? item.seller ?? fallbackMerchant,
          weight: item.weight ?? item.quantity ?? item.size,
          mrp: mrp != null && mrp > selling ? mrp : undefined,
        };
      })
      .filter((o) => o.name);
    if (options.length > 0) return options;
  }

  return fallbackOptions(query, fallbackPrice, fallbackMerchant);
}

function fallbackOptions(query: string, price: number, merchant: string): ProductOption[] {
  return [
    { id: `${query}-fb-1`, name: capitalize(query), price, merchant, weight: "500 g" },
    { id: `${query}-fb-2`, name: `${capitalize(query)} (Value Pack)`, price: Math.round(price * 1.35), merchant, weight: "1 kg" },
    { id: `${query}-fb-3`, name: `${capitalize(query)} (Premium)`, price: Math.round(price * 1.7), merchant, weight: "1 kg" },
  ];
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
