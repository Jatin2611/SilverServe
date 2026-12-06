import { Heart, Wallet, ShieldAlert, Receipt, ShoppingCart, Trash2, ShoppingBag, X, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import type { CartEntry } from "@/types";

interface CaregiverPanelProps {
  cart: CartEntry[];
  onClearCart: () => void;
  onRemoveItem: (index: number) => void;
  approval?: { amount: number; onApprove: () => void; onDecline: () => void } | null;
}

export default function CaregiverPanel({ cart, onClearCart, onRemoveItem, approval }: CaregiverPanelProps) {
  const count = cart.reduce((s, c) => s + c.qty, 0);
  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-rose-100 text-rose-600">
          <Heart className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-800">Caregiver Co-Pilot</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Live Current Cart */}
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="flex items-center justify-center w-7 h-7 rounded-md bg-emerald-100 text-emerald-700">
              <ShoppingCart className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-800">
              Current Cart ({count} {count === 1 ? "item" : "items"} | ₹{subtotal.toLocaleString("en-IN")})
            </span>
            {cart.length > 0 && (
              <button
                onClick={onClearCart}
                title="Clear Cart"
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-md px-2 py-1 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Cart
              </button>
            )}
          </div>
          {cart.length === 0 ? (
            <p className="text-[12px] text-slate-400">Cart is empty — items the senior adds will appear here live.</p>
          ) : (
            <div className="space-y-1.5">
              {cart.map((c, i) => (
                <div key={`${c.id}-${i}`} className="flex items-center gap-2 text-[12px] bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-slate-700">
                    {c.name}{c.weight && <span className="text-slate-400"> · {c.weight}</span>}
                  </span>
                  <span className="text-slate-400 shrink-0">×{c.qty}</span>
                  <span className="font-medium text-slate-700 shrink-0">₹{(c.price * c.qty).toLocaleString("en-IN")}</span>
                  <button
                    onClick={() => onRemoveItem(i)}
                    title={`Remove ${c.name}`}
                    className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* High-value approval gate */}
        {approval && (
          <div className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 space-y-2.5">
            <div className="flex items-start gap-2 text-[13px] font-semibold text-amber-800">
              <ShieldAlert className="w-5 h-5 mt-0.5 shrink-0" />
              <div>
                Approval Needed — ₹{approval.amount.toLocaleString("en-IN")}
                <p className="text-[12px] font-normal text-amber-700 mt-0.5">
                  This order exceeds the ₹2,000 ABAC threshold. Your approval unlocks the UPI payment.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={approval.onApprove}
                className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all"
              >
                <CheckCircle2 className="w-4 h-4" /> Approve Order
              </button>
              <button
                onClick={approval.onDecline}
                className="flex items-center justify-center gap-1.5 py-3 rounded-lg text-[14px] font-bold text-red-700 bg-white border-2 border-red-300 hover:bg-red-50 active:scale-[0.98] transition-all"
              >
                <XCircle className="w-4 h-4" /> Decline Order
              </button>
            </div>
          </div>
        )}

        {/* Placeholder capabilities */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <Loader2 className="w-4 h-4 text-amber-500 shrink-0" />
            High-value alerts &amp; approval requests
          </div>
          <div className="flex items-center gap-2 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <Receipt className="w-4 h-4 text-emerald-600 shrink-0" />
            Auto-logged expenses &amp; receipts
          </div>
          <div className="flex items-center gap-2 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
            Monthly expense ledger
          </div>
        </div>
      </div>
    </div>
  );
}
