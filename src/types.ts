export type ChatRole = "user" | "concierge";

export type DomainRoute = "swiggy" | "rapido";

/** One NLP-extracted item awaiting its option fetch */
export interface ParsedQueueItem {
  raw: string;
  type: DomainRoute;
  /** Only for rapido items */
  route?: { pickup: string | null; dropoff: string | null };
}

export interface CatalogItem {
  id: string;
  name: string;
  price: number;
  merchant: string;
  keywords: string[];
}

export interface ParsedOrder {
  items: CatalogItem[];
  merchant: string;
  deliveryFee: number;
  total: number;
  confidence: string;
  tool: string;
  rawText: string;
}

export interface ProductOption {
  id: string;
  name: string;
  price: number;
  merchant: string;
  weight?: string;
  /** MRP (list price) — shown struck-through when higher than the selling price */
  mrp?: number;
}

/** A user-confirmed line item in the cart */
export interface CartEntry {
  id: string;
  name: string;
  weight?: string;
  price: number;
  qty: number;
}

export type OrderFlowPhase = "selecting" | "summary" | "upi" | "awaiting-approval" | "confirmed" | "cancelled";

export interface ConciergeOrderCard {
  /** NLP-extracted items still waiting (FIFO), with domain routing */
  itemQueue: ParsedQueueItem[];
  /** Queue item currently on screen (selection pause) */
  currentItem: ParsedQueueItem | null;
  /** Bridge/ride options for currentItem */
  allOptions: ProductOption[];
  /** How many options are revealed for currentItem */
  visibleCount: number;
  /** Radio selection index for currentItem; null until user clicks a card */
  selectedOptionIndex: number | null;
  /** Live cart (mirrored in the caregiver panel) */
  cart: CartEntry[];
  phase: OrderFlowPhase;
  /** Set when Swiggy returns no options — regret + clarification request */
  regret?: boolean;
  /** Mobility item missing pickup/dropoff — ask user in WhatsApp */
  needsRoute?: boolean;
  /** Populated when phase === "summary" */
  summary?: OrderSummary;
  /** NPCI UPI intent data (phase === "upi") */
  upiIntent?: { payeeVpa: string; payeeName: string; amount: number; qrPayload: string };
  /** Retained for middleware panel compatibility */
  order: ParsedOrder;
}

export interface OrderSummary {
  merchant: string;
  lines: { name: string; price: number; qty: number; weight?: string }[];
  deliveryFee: number;
  total: number;
  audioSummary: string;
  freeCancellationSec: number;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  timestamp: number;
  hasAudio?: boolean;
  audioDurationSec?: number;
  /** Human Care & Emergency Support escalation card */
  humanSupport?: boolean;
  orderCard?: ConciergeOrderCard;
}

export interface VoiceChip {
  id: string;
  label: string;
  emoji: string;
  subtitle: string;
  amount: number;
  category: string;
}

/* ---------- NLP extraction (compromise) ---------- */

export interface NlpExtraction {
  items: string[];
  preferences: string[];
  entities: string[];
}

/* ---------- MCP bridge ---------- */

export type BridgeStatus = "idle" | "checking" | "connected" | "unreachable" | "error";

export interface BridgeHealth {
  status: BridgeStatus;
  message?: string;
  addressId?: string;
  lastChecked?: number;
}

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface BridgeSearchResult {
  ok: boolean;
  options: ProductOption[];
  raw?: unknown;
}

export interface MiddlewareState {
  order: ParsedOrder | null;
  audioPurged: boolean;
  abacDecision: AbacDecision | null;
  extraction: NlpExtraction | null;
  bridgeHealth: BridgeHealth | null;
  itemQueue: ParsedQueueItem[];
  activeQueueIndex: number;
  cart: CartEntry[];
  jsonRpcRequest: JsonRpcRequest | null;
  jsonRpcResponse: JsonRpcResponse | BridgeSearchResult["raw"] | null;
  /** Human-in-the-loop audit trail (approvals, declines, escalations) */
  auditLog: string[];
}

export interface AbacDecision {
  deviceVerified: boolean;
  location: string;
  threshold: number;
  totalAmount: number;
  passed: boolean;
  reason: string;
}
