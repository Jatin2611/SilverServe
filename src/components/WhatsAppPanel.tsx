import { useEffect, useRef, useState } from "react";
import {
  Mic, MicOff, Send, Phone, Video, MoreVertical, CheckCheck, Play,
  Volume2, CheckCircle2, XCircle, Store, ShoppingBag, Truck, IndianRupee,
  ChevronDown, Loader2, ListOrdered, SkipForward, ShoppingCart, Scale,
  Bike, Car, CarTaxiFront, Timer, QrCode, ShieldAlert, MapPin, Navigation,
  Headset, PhoneCall, BellRing, HeartHandshake,
} from "lucide-react";
import type { ChatMessage, ConciergeOrderCard, ProductOption, VoiceChip } from "@/types";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";

const VOICE_CHIPS: VoiceChip[] = [
  { id: "chip-1", emoji: "🎤", label: "Order 1L Amul milk & diabetes strips", subtitle: "Low-value test", amount: 706, category: "Groceries" },
  { id: "chip-2", emoji: "🎤", label: "Book Rapido auto to Lilavati Hospital", subtitle: "Mobility test", amount: 185, category: "Mobility" },
  { id: "chip-3", emoji: "🎤", label: "Order monthly groceries & blood pressure monitor", subtitle: "High-value test", amount: 2450, category: "Groceries" },
];

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "concierge",
  text: "Namaste! Tell me what groceries, auto ride, or tickets you need today.",
  timestamp: Date.now(),
  hasAudio: true,
  audioDurationSec: 4,
};

/** Keywords that trigger the human care & emergency escalation */
const HUMAN_KEYWORDS = /\b(human|person|help|madad)\b/i;

interface WhatsAppPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string, chip?: VoiceChip) => void;
  onConfirmOrder: (messageId: string) => void;
  onCancelOrder: (messageId: string) => void;
  onSelectOption: (messageId: string, optionIndex: number) => void;
  onShowMoreOptions: (messageId: string) => void;
  onAddToCart: (messageId: string) => void;
  onSkipItem: (messageId: string) => void;
  onProvideRoute: (messageId: string, text: string) => void;
  onRemoveFromCart: (messageId: string, index: number) => void;
  onEscalateToHuman: (text?: string) => void;
  onSimulatePayment: (messageId: string) => void;
  activeChipId: string | null;
}

export default function WhatsAppPanel({
  messages, onSendMessage, onConfirmOrder, onCancelOrder,
  onSelectOption, onShowMoreOptions, onAddToCart, onSkipItem, onProvideRoute, onRemoveFromCart,
  onEscalateToHuman, onSimulatePayment, activeChipId,
}: WhatsAppPanelProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { supported, listening, transcript, start, stop, reset } = useSpeechRecognition({
    onResult: (text) => { setInput(text); },
  });

  useEffect(() => { if (transcript) setInput(transcript); }, [transcript]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  // The latest order card awaiting a route gets the next typed message
  const pendingRouteMsg = [...messages].reverse().find((m) => m.orderCard?.needsRoute);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;
    if (HUMAN_KEYWORDS.test(text)) {
      onEscalateToHuman(text);
    } else if (pendingRouteMsg) {
      onProvideRoute(pendingRouteMsg.id, text);
    } else {
      onSendMessage(text);
    }
    setInput("");
    reset();
  };

  const handleMicToggle = () => (listening ? stop() : start());

  const handleChipClick = (chip: VoiceChip) => {
    onSendMessage(chip.label, chip);
    setInput("");
    reset();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <div className="flex flex-col h-full bg-[#efeae2] rounded-xl overflow-hidden border border-slate-200 shadow-sm">
      {/* WhatsApp header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-[#075e54] text-white shrink-0">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-white/20 text-lg font-semibold shrink-0">S</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[15px] truncate">SilverServe Concierge</span>
            <span className="inline-flex items-center gap-0.5 text-[10px] bg-blue-500 text-white px-1.5 py-0.5 rounded-full font-medium shrink-0">
              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-current" aria-hidden>
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
              Verified
            </span>
          </div>
          <span className="text-[12px] text-white/80">online</span>
        </div>
        <div className="flex items-center gap-4 text-white/90 shrink-0">
          <button onClick={() => onEscalateToHuman()}
            title="Speak to a SilverServe Care Specialist"
            className="flex items-center gap-1.5 text-[12px] font-semibold bg-white/15 hover:bg-white/25 active:scale-95 rounded-full px-3 py-1.5 transition-all"
          >
            <Headset className="w-4 h-4" /> Speak to a Human
          </button>
          <Video className="w-5 h-5" />
          <Phone className="w-5 h-5" />
          <MoreVertical className="w-5 h-5" />
        </div>
      </div>

      {/* Chat scroll area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-3">
        {/* welcome */}
        <div className="max-w-[85%] bg-[#dcf8c6] rounded-lg rounded-tl-sm px-3 py-2 shadow-sm">
          <div className="flex items-center gap-2 mb-2 bg-white/60 rounded-md px-2 py-1.5">
            <button className="flex items-center justify-center w-8 h-8 rounded-full bg-[#075e54] text-white shrink-0">
              <Play className="w-4 h-4 fill-current" />
            </button>
            <div className="flex-1 flex items-center gap-[2px] h-6">
              {Array.from({ length: 28 }).map((_, i) => (
                <span key={i} className="w-[2px] bg-[#075e54]/70 rounded-full"
                  style={{ height: `${6 + Math.abs(Math.sin(i * 0.7)) * 14}px` }} />
              ))}
            </div>
            <span className="text-[12px] text-slate-600 font-medium shrink-0">0:04</span>
          </div>
          <p className="text-[16px] text-slate-800 leading-relaxed">{WELCOME.text}</p>
          <div className="flex items-center justify-end gap-1 mt-1">
            <span className="text-[10px] text-slate-500">now</span>
            <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
          </div>
        </div>

        {/* conversation */}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[92%] rounded-lg px-3 py-2 shadow-sm ${
              msg.role === "user" ? "bg-[#dcf8c6] rounded-tr-sm" : "bg-white rounded-tl-sm"
            }`}>
              {msg.orderCard ? (
                <OrderCard
                  card={msg.orderCard}
                  onConfirm={() => onConfirmOrder(msg.id)}
                  onCancel={() => onCancelOrder(msg.id)}
                  onSelectOption={(idx) => onSelectOption(msg.id, idx)}
                  onShowMoreOptions={() => onShowMoreOptions(msg.id)}
                  onAddToCart={() => onAddToCart(msg.id)}
                  onSkipItem={() => onSkipItem(msg.id)}
                  onRemoveFromCart={(idx) => onRemoveFromCart(msg.id, idx)}
                  onSimulatePayment={() => onSimulatePayment(msg.id)}
                />
              ) : msg.humanSupport ? (
                <HumanSupportCard />
              ) : (
                <p className="text-[16px] text-slate-800 leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
              )}
              <div className="flex items-center justify-end gap-1 mt-1">
                <span className="text-[10px] text-slate-500">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
                {msg.role === "user" && <CheckCheck className="w-3.5 h-3.5 text-blue-500" />}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Voice simulation chips */}
      <div className="px-3 pt-2 pb-1.5 bg-[#efeae2] shrink-0">
        <p className="text-[11px] text-slate-500 font-medium mb-1.5 px-1">Quick test simulations</p>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pb-1">
          {VOICE_CHIPS.map((chip) => (
            <button key={chip.id} onClick={() => handleChipClick(chip)}
              className={`flex flex-col items-start gap-1 px-3 py-2.5 rounded-lg text-left border transition-colors ${
                activeChipId === chip.id
                  ? "bg-emerald-600 border-emerald-700 text-white"
                  : "bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
              }`}>
              <span className="text-[13px] font-medium leading-snug break-words whitespace-normal">{chip.emoji} {chip.label}</span>
              <span className={`text-[10px] ${activeChipId === chip.id ? "text-white/80" : "text-slate-400"}`}>
                {chip.subtitle} · ₹{chip.amount.toLocaleString("en-IN")}
              </span>
            </button>
          ))}
          <button onClick={() => onEscalateToHuman()}
            className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-lg text-left border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition-colors">
            <span className="text-[13px] font-medium leading-snug break-words whitespace-normal">🎤 {'"'}I want to talk to a human{"'"}</span>
            <span className="text-[10px] text-red-400">Escalation test · Human support</span>
          </button>
          <button onClick={() => onSendMessage("How much did I spend this month?")}
            className="flex flex-col items-start gap-1 px-3 py-2.5 rounded-lg text-left border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors">
            <span className="text-[13px] font-medium leading-snug break-words whitespace-normal">🎤 How much did I spend this month?</span>
            <span className="text-[10px] text-blue-400">Expense ledger · Category breakdown</span>
          </button>
        </div>
      </div>

      {/* Input bar */}
      <div className="flex items-end gap-2 px-3 py-2.5 bg-[#f0f0f0] border-t border-slate-200 shrink-0">
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
          placeholder={pendingRouteMsg ? "Reply with pickup / dropoff location…" : listening ? "Listening…" : "Type or speak your request"}
          className="flex-1 min-w-0 px-4 py-3 text-[16px] bg-white rounded-full border border-slate-200 outline-none focus:border-emerald-500 placeholder:text-slate-400" />
        <button onClick={handleMicToggle}
          title={supported ? (listening ? "Stop speaking" : "Hold/Click to Speak") : "Voice not supported on this browser"}
          className={`flex items-center justify-center w-14 h-14 rounded-full text-white shrink-0 transition-all ${
            listening ? "bg-red-500 animate-pulse scale-110" : "bg-[#25d366] hover:bg-[#1da851] active:scale-95"
          }`}>
          {listening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>
        <button onClick={handleSend} disabled={!input.trim()}
          className="flex items-center justify-center w-12 h-12 rounded-full bg-[#075e54] text-white shrink-0 hover:bg-[#064c46] active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          <Send className="w-5 h-5" />
        </button>
      </div>

      {!supported && (
        <p className="text-[11px] text-amber-700 bg-amber-50 px-3 py-1.5 text-center border-t border-amber-200 shrink-0">
          Voice input isn&apos;t available in this browser — use the quick-test chips or type instead.
        </p>
      )}
    </div>
  );
}

function AudioReadBack({ summary }: { summary: string }) {
  const speak = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(summary);
      utter.lang = "en-IN";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  };

  return (
    <div className="flex items-center gap-2 mb-2.5 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-2">
      <button onClick={speak} title="Play audio read-back"
        className="flex items-center justify-center w-8 h-8 rounded-full bg-[#075e54] text-white shrink-0 hover:bg-[#064c46] transition-colors">
        <Volume2 className="w-4 h-4" />
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-medium text-emerald-800 leading-tight">🔊 Audio Read-Back — tap to play</p>
        <p className="text-[10px] text-emerald-600 truncate">{summary}</p>
      </div>
      <div className="flex items-center gap-[2px] h-5 shrink-0">
        {Array.from({ length: 16 }).map((_, i) => (
          <span key={i} className="w-[2px] bg-[#075e54]/60 rounded-full"
            style={{ height: `${4 + Math.abs(Math.sin(i * 0.9)) * 12}px` }} />
        ))}
      </div>
    </div>
  );
}

function OrderCard({
  card, onConfirm, onCancel, onSelectOption, onShowMoreOptions, onAddToCart, onSkipItem, onRemoveFromCart, onSimulatePayment,
}: {
  card: ConciergeOrderCard;
  onConfirm: () => void;
  onCancel: () => void;
  onSelectOption: (optionIndex: number) => void;
  onShowMoreOptions: () => void;
  onAddToCart: () => void;
  onSkipItem: () => void;
  onRemoveFromCart: (index: number) => void;
  onSimulatePayment: () => void;
}) {
  switch (card.phase) {
    case "selecting":
      return <OptionSelectionCard card={card} onSelectOption={onSelectOption} onShowMoreOptions={onShowMoreOptions} onAddToCart={onAddToCart} onSkipItem={onSkipItem} />;
    case "summary":
      return card.summary ? <SummaryCard card={card} onConfirm={onConfirm} onCancel={onCancel} onRemoveFromCart={onRemoveFromCart} /> : null;
    case "upi":
      return card.upiIntent ? <UpiCard card={card} onSimulatePayment={onSimulatePayment} /> : null;
    case "awaiting-approval":
      return <ApprovalCard card={card} />;
    case "confirmed":
      return (
        <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-[14px] font-semibold bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="w-5 h-5" /> Order Confirmed &amp; Paid
        </div>
      );
    case "cancelled":
      return (
        <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-[14px] font-semibold bg-red-100 text-red-700">
          <XCircle className="w-5 h-5" /> Order Cancelled
        </div>
      );
  }
}

/* ---------- Phase 1: per-item option selection ---------- */

function OptionSelectionCard({
  card, onSelectOption, onShowMoreOptions, onAddToCart, onSkipItem,
}: {
  card: ConciergeOrderCard;
  onSelectOption: (optionIndex: number) => void;
  onShowMoreOptions: () => void;
  onAddToCart: () => void;
  onSkipItem: () => void;
}) {
  const totalItems = card.cart.length + card.itemQueue.length + 1;
  const itemNumber = card.cart.length + 1;
  const isRapido = card.currentItem?.type === "rapido";
  const searching = card.allOptions.length === 0 && !card.regret && !card.needsRoute;
  const visible = card.allOptions.slice(0, card.visibleCount);
  const hasMore = card.visibleCount < card.allOptions.length;

  return (
    <div className="space-y-2.5">
      {/* Card title */}
      <div className="flex items-center gap-2 flex-wrap">
        <ListOrdered className="w-4 h-4 text-slate-500 shrink-0" />
        <span className="text-[13px] font-semibold text-slate-800 break-words">
          Options for: {card.currentItem?.raw}
        </span>
        {totalItems > 1 && (
          <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full shrink-0">
            Item {itemNumber} of {totalItems}
          </span>
        )}
        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
          isRapido ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
        }`}>
          {isRapido ? "RAPIDO_ONDC_ADAPTER" : "SWIGGY_INSTAMART_MCP"}
        </span>
      </div>

      {/* Missing route — ask for pickup/dropoff */}
      {card.needsRoute && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-[13px] text-amber-800">
          <Navigation className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Please reply with your pickup and dropoff location (e.g. &quot;from Bandra to Lilavati Hospital&quot;) to see ride options.</span>
        </div>
      )}

      {/* Regret message — bridge returned no options */}
      {card.regret && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-[13px] text-red-700">
          <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Sorry, we couldn&apos;t find &quot;{card.currentItem?.raw}&quot; right now. Could you clarify — maybe a brand or a different name? You can also skip this item.</span>
        </div>
      )}

      {/* Cart so far */}
      {card.cart.length > 0 && (
        <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5">
          In cart: {card.cart.map((c) => `${c.name} ×${c.qty}`).join(", ")}
        </div>
      )}

      {/* Radio option cards */}
      {searching ? (
        <div className="flex items-center gap-2 text-[13px] text-slate-400 py-3">
          <Loader2 className="w-4 h-4 animate-spin" /> Searching {isRapido ? "Rapido ONDC" : "Swiggy Instamart"}…
        </div>
      ) : (
        card.allOptions.length > 0 && (
          <div className="space-y-1.5">
            {visible.map((opt, idx) => (
              <OptionRadioCard
                key={opt.id}
                option={opt}
                isRide={isRapido}
                selected={card.selectedOptionIndex === idx}
                onClick={() => onSelectOption(idx)}
              />
            ))}

            {hasMore && (
              <button
                onClick={onShowMoreOptions}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600 hover:text-blue-700 hover:underline"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                Show {Math.min(2, card.allOptions.length - card.visibleCount)} more option{card.allOptions.length - card.visibleCount > 1 ? "s" : ""}
              </button>
            )}
          </div>
        )
      )}

      {/* Actions */}
      {card.allOptions.length > 0 && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            onClick={onAddToCart}
            disabled={card.selectedOptionIndex == null}
            className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ShoppingCart className="w-4 h-4" /> Add Selected to Cart
          </button>
          <button
            onClick={onSkipItem}
            className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-slate-600 bg-slate-200 hover:bg-slate-300 active:scale-[0.98] transition-all"
          >
            <SkipForward className="w-4 h-4" /> Skip Item
          </button>
        </div>
      )}
    </div>
  );
}

function OptionRadioCard({
  option, selected, onClick, isRide,
}: {
  option: ProductOption;
  selected: boolean;
  onClick: () => void;
  isRide?: boolean;
}) {
  const TierIcon = option.id.includes("bike") ? Bike : option.id.includes("auto") ? CarTaxiFront : Car;
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-lg border text-[14px] transition-colors ${
        selected
          ? "border-emerald-500 bg-emerald-100/70"
          : "border-slate-200 bg-white hover:border-emerald-300"
      }`}
    >
      <span className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
        selected ? "border-emerald-600" : "border-slate-300"
      }`}>
        {selected && <span className="w-2 h-2 rounded-full bg-emerald-600" />}
      </span>
      {isRide && <TierIcon className="w-4 h-4 text-slate-500 shrink-0" />}
      <span className="flex-1 min-w-0">
        <span className="block text-slate-800 break-words leading-snug">{option.name}</span>
        {option.weight && (
          <span className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
            {isRide ? <MapPin className="w-3 h-3" /> : <Scale className="w-3 h-3" />} {option.weight}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className={`block font-bold ${selected ? "text-emerald-700" : "text-slate-700"}`}>
          ₹{option.price.toLocaleString("en-IN")}
        </span>
        {option.mrp != null && (
          <span className="block text-[11px] text-slate-400 line-through">
            ₹{option.mrp.toLocaleString("en-IN")}
          </span>
        )}
      </span>
    </button>
  );
}

/* ---------- Phase 2: final order summary ---------- */

function SummaryCard({
  card, onConfirm, onCancel, onRemoveFromCart,
}: {
  card: ConciergeOrderCard;
  onConfirm: () => void;
  onCancel: () => void;
  onRemoveFromCart: (index: number) => void;
}) {
  const summary = card.summary!;
  const { lines, merchant, deliveryFee, total, audioSummary, freeCancellationSec } = summary;

  return (
    <div className="w-full min-w-[220px]">
      <AudioReadBack summary={audioSummary} />

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 pb-1 border-b border-slate-200">
          <Store className="w-3.5 h-3.5 text-slate-500" /> {merchant}
        </div>

        {lines.length === 0 ? (
          <p className="text-[13px] text-slate-400 py-1">No items selected — all items were skipped.</p>
        ) : (
          <div className="space-y-1.5">
            {lines.map((line, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                <p className="flex-1 min-w-0 text-[13px] text-slate-700 leading-snug break-words">
                  {line.name}{line.qty > 1 && <span className="text-slate-400"> ×{line.qty}</span>}
                </p>
                <span className="text-[13px] font-medium text-slate-700 shrink-0">
                  ₹{(line.price * line.qty).toLocaleString("en-IN")}
                </span>
                <button
                  onClick={() => onRemoveFromCart(i)}
                  title={`Remove ${line.name}`}
                  className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors text-[11px] font-bold"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-[12px] text-slate-500 pt-1 border-t border-slate-200">
          <Truck className="w-3.5 h-3.5" /> Delivery Fee
          <span className="ml-auto font-medium text-slate-600">₹{deliveryFee}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[14px] font-bold text-slate-800 pt-1 border-t border-slate-200">
          <IndianRupee className="w-4 h-4" /> Grand Total
          <span className="ml-auto">₹{total.toLocaleString("en-IN")}</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <Timer className="w-3.5 h-3.5" /> Free cancellation within {freeCancellationSec}s
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button onClick={onConfirm}
          className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all">
          <CheckCircle2 className="w-5 h-5" /> Confirm &amp; Pay
        </button>
        <button onClick={onCancel}
          className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-white bg-red-500 hover:bg-red-600 active:scale-[0.98] transition-all">
          <XCircle className="w-5 h-5" /> Cancel
        </button>
      </div>
    </div>
  );
}

/* ---------- Phase 3: NPCI UPI intent QR ---------- */

function UpiCard({ card, onSimulatePayment }: { card: ConciergeOrderCard; onSimulatePayment: () => void }) {
  const intent = card.upiIntent!;
  // Deterministic QR-style visual block encoding the UPI payload
  const cells = Array.from({ length: 144 }, (_, i) => {
    const ch = intent.qrPayload.charCodeAt(i % intent.qrPayload.length);
    return (ch + i) % 3 !== 0;
  });

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
        <QrCode className="w-4 h-4 text-slate-600" /> NPCI UPI Intent — Scan to Pay
      </div>
      <div className="flex items-center gap-3">
        <div className="grid grid-cols-12 gap-[1px] p-2 bg-white border border-slate-300 rounded-lg shrink-0" style={{ width: 128, height: 128 }}>
          {cells.map((on, i) => (
            <span key={i} className={on ? "bg-slate-900" : "bg-white"} style={{ aspectRatio: "1" }} />
          ))}
        </div>
        <div className="text-[12px] text-slate-600 space-y-1 min-w-0">
          <p><span className="text-slate-400">Payee:</span> {intent.payeeName}</p>
          <p className="truncate"><span className="text-slate-400">VPA:</span> {intent.payeeVpa}</p>
          <p><span className="text-slate-400">Amount:</span> <span className="font-bold text-slate-800">₹{intent.amount.toLocaleString("en-IN")}</span></p>
          <p className="text-[10px] text-slate-400">Scan with any UPI app (BHIM, GPay, PhonePe)</p>
        </div>
      </div>
      <button
        onClick={onSimulatePayment}
        className="w-full flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all"
      >
        <CheckCircle2 className="w-5 h-5" /> Simulate NPCI Payment Callback
      </button>
    </div>
  );
}

/* ---------- Phase 3b: caregiver approval (> ₹2,000) ---------- */

function ApprovalCard({ card }: { card: ConciergeOrderCard }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-2 bg-amber-50 border border-amber-300 rounded-lg px-3 py-3 text-[13px] text-amber-800">
        <ShieldAlert className="w-5 h-5 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Caregiver Approval Required</p>
          <p className="mt-1">
            This order totals <span className="font-bold">₹{card.summary?.total.toLocaleString("en-IN")}</span>,
            which exceeds the ₹2,000 ABAC threshold. Your caregiver has been notified to approve this payment.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg text-[13px] font-semibold bg-amber-100 text-amber-700">
        <Loader2 className="w-4 h-4 animate-spin" /> Waiting for caregiver approval…
      </div>
    </div>
  );
}

/* ---------- Human Care & Emergency Support escalation ---------- */

function HumanSupportCard() {
  return (
    <div className="w-full min-w-[220px] space-y-2.5">
      <div className="flex items-center gap-2 text-[14px] font-bold text-red-700">
        <HeartHandshake className="w-5 h-5" /> Human Care &amp; Emergency Support
      </div>

      <div className="bg-red-50 border-2 border-red-300 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-10 h-10 rounded-full bg-emerald-600 text-white text-base font-bold shrink-0">PS</span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-slate-800">Priya Sharma — Care Specialist</p>
            <p className="flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Live now · SilverServe Care Team
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-2 text-[12px] text-amber-800">
          <BellRing className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Caregiver <span className="font-semibold">Rohan</span> has been alerted and can see this conversation.</span>
        </div>

        <p className="text-[13px] text-slate-700 leading-relaxed">
          Connecting you to a live SilverServe Care Specialist. For medical emergencies, dial
          <span className="font-bold"> 112</span> or <span className="font-bold">108</span> immediately.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a href="tel:+911234567890"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[13px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all">
            <PhoneCall className="w-4 h-4" /> Call Specialist
          </a>
          <a href="tel:112"
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[13px] font-bold text-red-700 bg-white border-2 border-red-300 hover:bg-red-50 active:scale-[0.98] transition-all">
            <PhoneCall className="w-4 h-4" /> Emergency 112
          </a>
        </div>
      </div>
    </div>
  );
}
