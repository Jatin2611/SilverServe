import { useCallback, useEffect, useState } from "react";
import { GripVertical, ShoppingCart, HeartPulse, CarTaxiFront, Receipt } from "lucide-react";
import Header from "@/components/Header";
import WhatsAppPanel from "@/components/WhatsAppPanel";
import MiddlewarePanel from "@/components/MiddlewarePanel";
import CaregiverPanel from "@/components/CaregiverPanel";
import type {
  AbacDecision, BridgeHealth, CartEntry, ChatMessage, ConciergeOrderCard,
  JsonRpcRequest, MiddlewareState, ParsedQueueItem, ProductOption, VoiceChip,
} from "@/types";
import { extractAll, extractRoute } from "@/lib/nlp";
import { generateRideOptions, missingDropoff } from "@/lib/rapido";
import { checkBridgeHealth, searchBridgeForItem, normalizeBridgeUrl, DEFAULT_BRIDGE_URL } from "@/lib/bridge";
import { useResizableColumns } from "@/hooks/useResizableColumns";

const STORAGE_KEY = "silverserve-demo-state";
const BRIDGE_URL_KEY = "bridgeUrl";
const LEDGER_KEY = "silverserve-expense-ledger";
const ABAC_THRESHOLD = 2000;
const INITIAL_VISIBLE = 3;
const SPEND_QUERY_RE = /\b(spend|expense)\b/i;

type ExpenseCategory = "Groceries" | "Medical" | "Mobility";

declare module "@/types" {
  interface CartEntry {
    category?: ExpenseCategory;
  }
}

const MEDICAL_ITEM_RE = /bp|blood pressure|monitor|medicine|tablet|strip|diabetes|glucometer|thermometer|pharmacy|syrup|capsule|bandage|first aid/i;

function classifyItem(name: string): ExpenseCategory {
  if (MEDICAL_ITEM_RE.test(name)) return "Medical";
  return "Groceries";
}

interface LedgerEntry {
  id: string;
  /** ISO timestamp of the completed payment */
  date: string;
  items: string;
  total: number;
  category: ExpenseCategory;
}

function loadLedger(): LedgerEntry[] {
  try {
    const raw = localStorage.getItem(LEDGER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch { /* ignore */ }
  return [];
}

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

function buildSpendAnswer(entries: LedgerEntry[]): { text: string; speak: string } {
  const month = new Date().toISOString().slice(0, 7);
  const monthEntries = entries.filter((e) => monthKey(e.date) === month);
  const totals: Record<ExpenseCategory, number> = { Groceries: 0, Medical: 0, Mobility: 0 };
  for (const e of monthEntries) totals[e.category] += e.total;
  const grand = monthEntries.reduce((s, e) => s + e.total, 0);
  const parts = (Object.entries(totals) as [ExpenseCategory, number][])
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${k} ₹${v.toLocaleString("en-IN")}`);
  const breakdown = parts.length > 0 ? parts.join(", ") : "no spending yet";
  return {
    text: `📊 This month you spent a total of ₹${grand.toLocaleString("en-IN")} — ${breakdown}.`,
    speak: parts.length > 0
      ? `This month you spent a total of ${grand.toLocaleString("en-IN")} rupees: ${parts.map((p) => p.replace("₹", "")).join(", ")}.`
      : "You have no expenses recorded this month.",
  };
}

function loadBridgeUrl(): string {
  try {
    const raw = localStorage.getItem(BRIDGE_URL_KEY);
    if (raw) return normalizeBridgeUrl(raw);
  } catch { /* ignore */ }
  return DEFAULT_BRIDGE_URL;
}

interface DemoState {
  messages: ChatMessage[];
  activeChipId: string | null;
  middleware: MiddlewareState | null;
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (Array.isArray(parsed.messages)) return parsed;
    }
  } catch { /* ignore */ }
  return { messages: [], activeChipId: null, middleware: null };
}

function buildAbacDecision(total: number): AbacDecision {
  const passed = total <= ABAC_THRESHOLD;
  return {
    deviceVerified: true,
    location: "Mumbai",
    threshold: ABAC_THRESHOLD,
    totalAmount: total,
    passed,
    reason: passed
      ? "Policy PASSED — auto-approved (within ₹2,000 threshold)"
      : "Policy FLAGGED — exceeds ₹2,000 threshold, caregiver approval required",
  };
}

const EMPTY_MIDDLEWARE: MiddlewareState = {
  order: null, audioPurged: true, abacDecision: null, extraction: null,
  bridgeHealth: null, itemQueue: [], activeQueueIndex: 0, cart: [],
  jsonRpcRequest: null, jsonRpcResponse: null, auditLog: [],
};

function buildParsedOrder(items: ParsedQueueItem[]): ConciergeOrderCard["order"] {
  return {
    items: items.map((item, i) => ({
      id: `nlp-${i}`, name: item.raw, price: 250, merchant: "Swiggy Instamart", keywords: [],
    })),
    merchant: "Swiggy Instamart",
    deliveryFee: 0,
    total: items.length * 250,
    confidence: "94.2%",
    tool: "swiggy_instamart_search",
    rawText: "",
  };
}

/** NPCI UPI intent QR payload (BHIM/UPI deep link format) */
function buildUpiIntent(amount: number) {
  const payeeVpa = "silverserve@upi";
  const payeeName = "SilverServe Concierge";
  const qrPayload = `upi://pay?pa=${encodeURIComponent(payeeVpa)}&pn=${encodeURIComponent(payeeName)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent("SilverServe order")}`;
  return { payeeVpa, payeeName, amount, qrPayload };
}

function buildAudioSummary(cart: CartEntry[], total: number): string {
  const names = cart.map((c) => c.name).join(", ");
  return `Your cart has ${names || "no items"}. Grand total ₹${total.toLocaleString("en-IN")}. Free cancellation within 60 seconds. Please confirm to proceed.`;
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeChipId, setActiveChipId] = useState<string | null>(null);
  const [middleware, setMiddleware] = useState<MiddlewareState | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [bridgeUrl, setBridgeUrl] = useState<string>(DEFAULT_BRIDGE_URL);

  const {
    containerRef, leftWidth, middleWidth, rightWidth,
    startDragLeft, startDragRight,
  } = useResizableColumns();

  const runHealthCheck = useCallback(() => {
    const url = normalizeBridgeUrl(bridgeUrl) || DEFAULT_BRIDGE_URL;
    setMiddleware((prev) => ({
      ...(prev ?? EMPTY_MIDDLEWARE),
      bridgeHealth: { status: "checking" },
    }));
    checkBridgeHealth(url).then((health: BridgeHealth) => {
      setMiddleware((prev) => prev ? { ...prev, bridgeHealth: health } : prev);
    });
  }, [bridgeUrl]);

  useEffect(() => {
    setBridgeUrl(loadBridgeUrl());
    setLedger(loadLedger());
    const state = loadState();
    setMessages(state.messages);
    setActiveChipId(state.activeChipId ?? null);
    setMiddleware((prev) => ({ ...EMPTY_MIDDLEWARE, ...prev, ...state.middleware }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { runHealthCheck(); }, [runHealthCheck]);

  useEffect(() => {
    const state: DemoState = { messages, activeChipId, middleware };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [messages, activeChipId, middleware]);

  useEffect(() => {
    try { localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger)); } catch { /* ignore */ }
  }, [ledger]);

  const updateOrderCard = useCallback((messageId: string, updater: (card: ConciergeOrderCard) => ConciergeOrderCard) => {
    setMessages((prev) => prev.map((m) =>
      m.id === messageId && m.orderCard
        ? { ...m, orderCard: updater(m.orderCard) }
        : m
    ));
  }, []);

  const appendConciergeBubble = useCallback((text: string) => {
    setMessages((prev) => [...prev, {
      id: `bubble-${Date.now()}`,
      role: "concierge",
      text,
      timestamp: Date.now(),
    }]);
  }, []);

  /** Plain-language monthly spend breakdown, posted in chat and read aloud */
  const answerSpendQuery = useCallback((entries: LedgerEntry[]) => {
    const { text, speak } = buildSpendAnswer(entries);
    appendConciergeBubble(text);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(speak);
      utter.lang = "en-IN";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  }, [appendConciergeBubble]);

  /** Save a completed order to the expense ledger, one entry per cart item (persists in localStorage) */
  const recordLedgerEntry = useCallback((cart: CartEntry[]) => {
    const date = new Date().toISOString();
    const entries: LedgerEntry[] = cart.map((c, i) => ({
      id: `led-${Date.now()}-${i}`,
      date,
      items: `${c.name}${c.qty > 1 ? ` ×${c.qty}` : ""}`,
      total: c.price * c.qty,
      category: c.category ?? "Groceries",
    }));
    setLedger((prev) => [...prev, ...entries]);
  }, []);

  /** Fetch/generate options for one routed queue item. */
  const fetchItemOptions = useCallback(async (item: ParsedQueueItem): Promise<{
    options: ProductOption[];
    regret?: boolean;
  }> => {
    if (item.type === "rapido") {
      // Rapido adapter: no bridge call — realistic Mumbai fare computation
      if (missingDropoff(item.route ?? { pickup: null, dropoff: null })) {
        return { options: [], regret: true };
      }
      return { options: generateRideOptions(item.raw, item.route ?? { pickup: null, dropoff: null }) };
    }

    const { options, raw, request } = await searchBridgeForItem(
      item.raw, 250, "Swiggy Instamart", bridgeUrl
    );
    setMiddleware((prev) => prev ? {
      ...prev,
      jsonRpcRequest: request as JsonRpcRequest,
      jsonRpcResponse: raw ?? { products: options },
    } : prev);
    checkBridgeHealth(bridgeUrl).then((health) => {
      setMiddleware((prev) => prev ? { ...prev, bridgeHealth: health } : prev);
    });

    // Regret message if Swiggy MCP returns nothing
    if (options.length === 0) return { options: [], regret: true };
    return { options };
  }, [bridgeUrl]);

  const handleSendMessage = async (text: string, chip?: VoiceChip) => {
    if (SPEND_QUERY_RE.test(text)) {
      setMessages((prev) => [...prev, {
        id: `msg-${Date.now()}`,
        role: "user",
        text,
        timestamp: Date.now(),
      }]);
      answerSpendQuery(ledger);
      return;
    }
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: "user",
      text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (chip) setActiveChipId(chip.id);

    const extraction = extractAll(text);
    const queue = extraction.queue;
    const parsedOrder = { ...buildParsedOrder(queue), rawText: text };

    // Cart persists across messages: seed the new flow with the existing cart
    const existingCart = (middleware?.cart ?? []).map((c) => ({ ...c }));

    setMiddleware({
      ...EMPTY_MIDDLEWARE,
      cart: existingCart,
      order: parsedOrder,
      abacDecision: buildAbacDecision(parsedOrder.total),
      extraction,
      bridgeHealth: { status: "checking" },
      itemQueue: queue,
    });

    const messageId = `reply-${Date.now()}`;
    const reply: ChatMessage = {
      id: messageId,
      role: "concierge",
      text: "",
      timestamp: Date.now(),
      orderCard: {
        itemQueue: queue.slice(1),
        currentItem: queue[0] ?? null,
        allOptions: [],
        visibleCount: INITIAL_VISIBLE,
        selectedOptionIndex: null,
        cart: existingCart,
        phase: "selecting",
        needsRoute: queue[0]?.type === "rapido" && missingDropoff(queue[0].route ?? { pickup: null, dropoff: null }),
        order: parsedOrder,
      },
    };
    setMessages((prev) => [...prev, reply]);

    // Fetch options for the FIRST item only, then pause for user selection
    if (queue.length > 0 && !reply.orderCard!.needsRoute) {
      const { options, regret } = await fetchItemOptions(queue[0]);
      updateOrderCard(messageId, (card) => ({ ...card, allOptions: options, regret }));
    }
  };

  /** Show options for the next queued item, or build the final summary card. */
  const advanceQueue = useCallback(async (messageId: string, card: ConciergeOrderCard) => {
    const remaining = card.itemQueue.slice(1);
    const next = card.itemQueue[0];

    if (next) {
      const needsRoute = next.type === "rapido" && missingDropoff(next.route ?? { pickup: null, dropoff: null });
      updateOrderCard(messageId, (c) => ({
        ...c,
        itemQueue: remaining,
        currentItem: next,
        allOptions: [],
        visibleCount: INITIAL_VISIBLE,
        selectedOptionIndex: null,
        regret: false,
        needsRoute,
      }));
      setMiddleware((prev) => prev ? { ...prev, activeQueueIndex: prev.activeQueueIndex + 1 } : prev);

      if (needsRoute) return;
      const { options, regret } = await fetchItemOptions(next);
      updateOrderCard(messageId, (c) => ({ ...c, allOptions: options, regret }));
    } else {
      // Queue exhausted — render final Order Summary Card
      const lines = card.cart.map((c) => ({ name: c.name, price: c.price, qty: c.qty, weight: c.weight }));
      const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
      const merchant = card.cart[0]?.name ? "Swiggy Instamart / Rapido" : "Swiggy Instamart";
      const itemNames = card.cart.map((c) => c.name).join(", ");
      const summary: ConciergeOrderCard["summary"] = {
        merchant,
        lines,
        deliveryFee: 0,
        total: subtotal,
        audioSummary: `Your cart has ${itemNames || "no items"}. Grand total ₹${subtotal.toLocaleString("en-IN")}. Free cancellation within 60 seconds. Please confirm to proceed.`,
        freeCancellationSec: 60,
      };
      updateOrderCard(messageId, (c) => ({
        ...c,
        phase: "summary",
        currentItem: null,
        summary,
        order: {
          ...c.order,
          items: lines.map((l, i) => ({ id: `cart-${i}`, name: l.name, price: l.price, merchant, keywords: [] })),
          total: subtotal,
          merchant,
        },
      }));
      setMiddleware((prev) => prev ? {
        ...prev,
        abacDecision: buildAbacDecision(subtotal),
        order: prev.order ? { ...prev.order, total: subtotal, merchant } : prev.order,
      } : prev);
    }
  }, [fetchItemOptions, updateOrderCard]);

  const handleAddToCart = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.orderCard) return;
    const card = target.orderCard;
    if (card.selectedOptionIndex == null) return;
    const option = card.allOptions[card.selectedOptionIndex];
    if (!option) return;

    const entry: CartEntry = {
      id: option.id,
      name: option.name,
      weight: option.weight,
      price: option.price,
      qty: 1,
      category: card.currentItem?.type === "rapido" ? "Mobility" : classifyItem(option.name),
    };
    appendConciergeBubble(`✅ Added ${option.name} (₹${option.price.toLocaleString("en-IN")}) to cart.`);
    updateOrderCard(messageId, (c) => ({ ...c, cart: [...c.cart, entry] }));
    setMiddleware((prev) => prev ? { ...prev, cart: [...prev.cart, entry] } : prev);
    // Advance with the fresh cart
    advanceQueue(messageId, { ...card, cart: [...card.cart, entry] });
  };

  const handleSkipItem = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.orderCard) return;
    appendConciergeBubble(`Skipped "${target.orderCard.currentItem?.raw ?? "item"}".`);
    advanceQueue(messageId, target.orderCard);
  };

  /** User supplied a pickup/dropoff route in chat for a mobility item */
  const handleProvideRoute = (messageId: string, text: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.orderCard?.currentItem) return;
    const item = target.orderCard.currentItem;
    // Accept "from A to B", "to B", or a bare dropoff ("Lilavati Hospital")
    const route = /\bto\b/i.test(text)
      ? extractRoute(text)
      : { pickup: null, dropoff: text.trim() };
    const updated: ParsedQueueItem = {
      ...item,
      route: { pickup: route.pickup ?? "Current location (Mumbai)", dropoff: route.dropoff ?? text.trim() },
    };
    updateOrderCard(messageId, (c) => ({ ...c, currentItem: updated, needsRoute: false }));
    fetchItemOptions(updated).then(({ options, regret }) => {
      updateOrderCard(messageId, (c) => ({ ...c, allOptions: options, regret }));
    });
  };

  const handleSelectOption = (messageId: string, optionIndex: number) => {
    updateOrderCard(messageId, (card) => ({ ...card, selectedOptionIndex: optionIndex }));
  };

  const handleShowMoreOptions = (messageId: string) => {
    updateOrderCard(messageId, (card) => ({
      ...card,
      visibleCount: Math.min(card.visibleCount + 2, card.allOptions.length),
    }));
  };

  const handleConfirmOrder = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.orderCard?.summary) return;
    const total = target.orderCard.summary.total;
    if (total > ABAC_THRESHOLD) {
      // High-value: caregiver approval gate
      updateOrderCard(messageId, (c) => ({ ...c, phase: "awaiting-approval" }));
    } else {
      updateOrderCard(messageId, (c) => ({ ...c, phase: "upi", upiIntent: buildUpiIntent(total) }));
    }
  };

  /** Simulated NPCI payment callback — fires only when the user clicks the simulate button */
  const handleSimulatePayment = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    const summary = target?.orderCard?.summary;
    if (!summary) return;

    updateOrderCard(messageId, (c) => (c.phase === "upi" ? { ...c, phase: "confirmed" } : c));
    setMiddleware((prev) => (prev ? { ...prev, cart: [] } : prev));
    recordLedgerEntry(target?.orderCard?.cart ?? []);
    appendConciergeBubble("✅ Payment received via NPCI UPI. Cart cleared and receipt saved to the ledger.");
  };

  const handleCancelOrder = (messageId: string) => {
    updateOrderCard(messageId, (card) => ({ ...card, phase: "cancelled" }));
  };

  /** Remove one cart line (by index) and recompute summary totals + ABAC threshold. */
  const handleRemoveFromCart = (messageId: string, index: number) => {
    const current = middleware?.cart ?? [];
    const newCart = current.filter((_, i) => i !== index);
    const newTotal = newCart.reduce((s, c) => s + c.price * c.qty, 0);

    setMiddleware((prev) => prev
      ? {
          ...prev,
          cart: newCart,
          abacDecision: buildAbacDecision(newTotal),
          order: prev.order ? { ...prev.order, total: newTotal } : prev.order,
        }
      : prev);

    updateOrderCard(messageId, (c) => {
      const lines = newCart.map((e) => ({ name: e.name, price: e.price, qty: e.qty, weight: e.weight }));
      return {
        ...c,
        cart: newCart,
        summary: c.summary
          ? { ...c.summary, lines, total: newTotal, audioSummary: buildAudioSummary(newCart, newTotal) }
          : undefined,
      };
    });

    // Re-evaluate caregiver guard: dropping below ₹2,000 releases the approval gate
    const target = messages.find((m) => m.id === messageId);
    if (target?.orderCard?.phase === "awaiting-approval" && newTotal <= ABAC_THRESHOLD) {
      updateOrderCard(messageId, (c) => ({ ...c, phase: "upi", upiIntent: buildUpiIntent(newTotal) }));
    }
  };

  /** Right-column cart card removal — targets the latest active order flow. */
  const handleRemoveFromCartAny = (index: number) => {
    const targetId = [...messages].reverse().find((m) => m.orderCard)?.id;
    if (targetId) {
      handleRemoveFromCart(targetId, index);
    } else {
      setMiddleware((prev) => prev ? { ...prev, cart: prev.cart.filter((_, i) => i !== index) } : prev);
    }
  };

  const handleClearCart = () => {
    setMiddleware((prev) => prev ? { ...prev, cart: [] } : prev);
    setMessages((prev) => prev.map((m) => {
      if (!m.orderCard) return m;
      const cleared = { ...m.orderCard, cart: [] };
      if (cleared.summary) {
        cleared.summary = {
          ...cleared.summary,
          lines: [],
          total: 0,
          audioSummary: buildAudioSummary([], 0),
        };
      }
      return { ...m, orderCard: cleared };
    }));
  };

  /** Human-in-the-loop escalation: user typed a help keyword or tapped "Speak to a Human" */
  const handleEscalateToHuman = (text?: string) => {
    setMessages((prev) => [
      ...prev,
      ...(text ? [{
        id: `msg-${Date.now()}`,
        role: "user" as const,
        text,
        timestamp: Date.now(),
      }] : []),
      {
        id: `human-${Date.now()}`,
        role: "concierge" as const,
        text: "",
        timestamp: Date.now(),
        humanSupport: true,
      },
    ]);
    setMiddleware((prev) => prev
      ? { ...prev, auditLog: [...prev.auditLog, `ESCALATED_TO_HUMAN · ${new Date().toLocaleTimeString("en-IN")}`] }
      : prev);
  };

  /** Caregiver approve/decline on a high-value order (₹2,000 guard) */
  const handleCaregiverDecision = (messageId: string, approved: boolean) => {
    const target = messages.find((m) => m.id === messageId);
    const total = target?.orderCard?.summary?.total ?? 0;
    const stamp = new Date().toLocaleTimeString("en-IN");

    if (approved) {
      updateOrderCard(messageId, (c) => ({
        ...c,
        phase: "upi",
        upiIntent: buildUpiIntent(total),
        order: c.order ? { ...c.order, total } : c.order,
      }));
      setMiddleware((prev) => prev
        ? {
            ...prev,
            abacDecision: prev.abacDecision
              ? { ...prev.abacDecision, passed: true, reason: "APPROVED_BY_CAREGIVER — caregiver override, UPI payment unlocked" }
              : prev.abacDecision,
            auditLog: [...prev.auditLog, `APPROVED_BY_CAREGIVER · ₹${total.toLocaleString("en-IN")} · ${stamp}`],
          }
        : prev);
      appendConciergeBubble("✅ Caregiver Rohan approved your order. UPI payment unlocked — scan the QR to pay.");
    } else {
      updateOrderCard(messageId, (c) => ({ ...c, phase: "cancelled" }));
      setMiddleware((prev) => prev
        ? {
            ...prev,
            abacDecision: prev.abacDecision
              ? { ...prev.abacDecision, passed: false, reason: "DECLINED_BY_CAREGIVER — order rejected, cart cleared" }
              : prev.abacDecision,
            auditLog: [...prev.auditLog, `DECLINED_BY_CAREGIVER · ₹${total.toLocaleString("en-IN")} · ${stamp}`],
          }
        : prev);
      appendConciergeBubble("❌ Caregiver Rohan declined this order. The cart has been cleared — let me know if you'd like anything else.");
      // Decline rejects the whole order: empty cart everywhere
      handleClearCart();
    }
  };

  // Latest order waiting on the caregiver gate surfaces in the right column
  const pendingApprovalMsg = [...messages].reverse().find((m) => m.orderCard?.phase === "awaiting-approval");
  const caregiverApproval = pendingApprovalMsg?.orderCard ? {
    amount: pendingApprovalMsg.orderCard.summary?.total ?? 0,
    onApprove: () => handleCaregiverDecision(pendingApprovalMsg.id, true),
    onDecline: () => handleCaregiverDecision(pendingApprovalMsg.id, false),
  } : null;

  const handleBridgeUrlChange = (url: string) => {
    const normalized = normalizeBridgeUrl(url);
    setBridgeUrl(normalized);
    try { localStorage.setItem(BRIDGE_URL_KEY, normalized); } catch { /* ignore */ }
  };

  const handleReset = () => {
    setMessages([]);
    setActiveChipId(null);
    setMiddleware(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100">
      <Header onReset={handleReset} />
      <main className="flex-1 min-h-0 p-3 overflow-hidden">
        {/* Desktop: resizable flex layout */}
        <div ref={containerRef} className="hidden lg:flex h-full items-stretch gap-0">
          <section style={{ width: `${leftWidth}%` }} className="min-h-0 h-full min-w-0">
            <WhatsAppPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              onConfirmOrder={handleConfirmOrder}
              onCancelOrder={handleCancelOrder}
              onSelectOption={handleSelectOption}
              onShowMoreOptions={handleShowMoreOptions}
              onAddToCart={handleAddToCart}
              onSkipItem={handleSkipItem}
              onProvideRoute={handleProvideRoute}
              onRemoveFromCart={handleRemoveFromCart}
              onEscalateToHuman={handleEscalateToHuman}
              onSimulatePayment={handleSimulatePayment}
              activeChipId={activeChipId}
            />
          </section>

          <Divider onPointerDown={startDragLeft} />

          <section style={{ width: `${middleWidth}%` }} className="min-h-0 h-full min-w-0">
            <MiddlewarePanel state={middleware} bridgeUrl={bridgeUrl} onChangeBridgeUrl={handleBridgeUrlChange} onRetestBridge={runHealthCheck} />
          </section>

          <Divider onPointerDown={startDragRight} />

          <section style={{ width: `${rightWidth}%` }} className="min-h-0 h-full min-w-0 flex flex-col gap-3">
            <div className="flex-1 min-h-0">
              <CaregiverPanel cart={middleware?.cart ?? []} onClearCart={handleClearCart} onRemoveItem={handleRemoveFromCartAny} approval={caregiverApproval} />
            </div>
            <ExpenseBreakdownCard ledger={ledger} />
          </section>
        </div>

        {/* Mobile / tablet: stacked */}
        <div className="flex flex-col lg:hidden h-full gap-3 overflow-y-auto">
          <section className="min-h-[60vh]">
            <WhatsAppPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              onConfirmOrder={handleConfirmOrder}
              onCancelOrder={handleCancelOrder}
              onSelectOption={handleSelectOption}
              onShowMoreOptions={handleShowMoreOptions}
              onAddToCart={handleAddToCart}
              onSkipItem={handleSkipItem}
              onProvideRoute={handleProvideRoute}
              onRemoveFromCart={handleRemoveFromCart}
              onEscalateToHuman={handleEscalateToHuman}
              onSimulatePayment={handleSimulatePayment}
              activeChipId={activeChipId}
            />
          </section>
          <section className="min-h-[35vh]">
            <MiddlewarePanel state={middleware} bridgeUrl={bridgeUrl} onChangeBridgeUrl={handleBridgeUrlChange} onRetestBridge={runHealthCheck} />
          </section>
          <section className="min-h-[35vh]">
            <CaregiverPanel cart={middleware?.cart ?? []} onClearCart={handleClearCart} onRemoveItem={handleRemoveFromCartAny} approval={caregiverApproval} />
            <div className="mt-3">
              <ExpenseBreakdownCard ledger={ledger} />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function Divider({ onPointerDown }: { onPointerDown: (e: React.PointerEvent) => void }) {
  return (
    <div
      onPointerDown={onPointerDown}
      className="group relative w-2 flex items-center justify-center cursor-col-resize shrink-0 hover:bg-slate-300/40 transition-colors"
      title="Drag to resize columns"
    >
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-slate-300 group-hover:bg-emerald-400 transition-colors" />
      <div className="relative z-10 flex items-center justify-center w-5 h-10 rounded-md bg-slate-200 group-hover:bg-emerald-100 text-slate-400 group-hover:text-emerald-600 shadow-sm transition-colors">
        <GripVertical className="w-4 h-4" />
      </div>
    </div>
  );
}

/* ---------- Monthly Expense Breakdown (right column, under caregiver panel) ---------- */

const CATEGORY_META: { key: ExpenseCategory; icon: typeof ShoppingCart; color: string; bg: string }[] = [
  { key: "Groceries", icon: ShoppingCart, color: "text-emerald-700", bg: "bg-emerald-100" },
  { key: "Medical", icon: HeartPulse, color: "text-rose-700", bg: "bg-rose-100" },
  { key: "Mobility", icon: CarTaxiFront, color: "text-amber-700", bg: "bg-amber-100" },
];

function ExpenseBreakdownCard({ ledger }: { ledger: LedgerEntry[] }) {
  const month = new Date().toISOString().slice(0, 7);
  const monthEntries = ledger.filter((e) => monthKey(e.date) === month);
  const totals: Record<ExpenseCategory, number> = { Groceries: 0, Medical: 0, Mobility: 0 };
  for (const e of monthEntries) totals[e.category] += e.total;
  const grand = monthEntries.reduce((s, e) => s + e.total, 0);
  const max = Math.max(...Object.values(totals), 1);
  const monthLabel = new Date().toLocaleString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-3 shrink-0">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 text-blue-700">
          <Receipt className="w-5 h-5" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Monthly Expense Breakdown</h3>
          <p className="text-[11px] text-slate-400">{monthLabel} · {monthEntries.length} completed order{monthEntries.length === 1 ? "" : "s"}</p>
        </div>
        <span className="ml-auto text-[15px] font-bold text-slate-800">₹{grand.toLocaleString("en-IN")}</span>
      </div>
      <div className="space-y-1.5">
        {CATEGORY_META.map(({ key, icon: Icon, color, bg }) => (
          <div key={key} className="flex items-center gap-2">
            <span className={`flex items-center justify-center w-6 h-6 rounded-md shrink-0 ${bg} ${color}`}>
              <Icon className="w-3.5 h-3.5" />
            </span>
            <span className="text-[12px] text-slate-600 w-20 shrink-0">{key}</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${key === "Groceries" ? "bg-emerald-500" : key === "Medical" ? "bg-rose-500" : "bg-amber-500"}`}
                style={{ width: `${(totals[key] / max) * 100}%` }}
              />
            </div>
            <span className="text-[12px] font-medium text-slate-700 w-16 text-right shrink-0">
              ₹{totals[key].toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
      {monthEntries.length === 0 && (
        <p className="text-[11px] text-slate-400 mt-2">
          Completed payments this month will appear here automatically.
        </p>
      )}
    </div>
  );
}
