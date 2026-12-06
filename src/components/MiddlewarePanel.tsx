import { useEffect, useState } from "react";
import {
  Cpu, ShieldCheck, Lock, Clock, CheckCircle2, ShieldAlert, FileJson,
  Wifi, WifiOff, RefreshCw, Tag, ListOrdered, AlertTriangle, Wrench,
  Link2, ScrollText,
} from "lucide-react";
import type { MiddlewareState } from "@/types";
import { DEFAULT_BRIDGE_URL } from "@/lib/bridge";

interface MiddlewarePanelProps {
  state: MiddlewareState | null;
  bridgeUrl: string;
  onChangeBridgeUrl: (url: string) => void;
  onRetestBridge: () => void;
}

export default function MiddlewarePanel({ state, bridgeUrl, onChangeBridgeUrl, onRetestBridge }: MiddlewarePanelProps) {
  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 text-blue-700">
          <Cpu className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-slate-800">Middleware &amp; NLP Inspector</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <BridgeDiagnosticBox state={state} bridgeUrl={bridgeUrl} onChangeBridgeUrl={onChangeBridgeUrl} onRetestBridge={onRetestBridge} />
        {state?.order && (
          <>
            <StatusBox
              icon={<ShieldCheck className="w-4 h-4" />}
              title="DPDP Act Sec. 6 — Audio Privacy"
              badgeText="Raw Audio Buffer Purged (0 KB retained)"
              badgeColor="green"
            />
            <NlpEntitiesBox state={state} />
            <QueueTrackerBox state={state} />
            <JsonRpcBox state={state} bridgeUrl={bridgeUrl} />
            <AbacBox state={state} />
            <AuditLogBox state={state} />
          </>
        )}
        {!state?.order && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-full px-3 py-1">
              <Lock className="w-3.5 h-3.5" /> Attribute-Based Access Control
            </span>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-full px-3 py-1">
              <Clock className="w-3.5 h-3.5" /> Real-time policy check
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Bridge Diagnostic ---------- */

function BridgeDiagnosticBox({
  state, bridgeUrl, onChangeBridgeUrl, onRetestBridge,
}: {
  state: MiddlewareState | null;
  bridgeUrl: string;
  onChangeBridgeUrl: (url: string) => void;
  onRetestBridge: () => void;
}) {
  const health = state?.bridgeHealth;
  const status = health?.status ?? "idle";
  const isChecking = status === "idle" || status === "checking";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <Wifi className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">Swiggy MCP Bridge — Diagnostics</span>
      </div>

      {/* Endpoint URL config */}
      <div className="mb-3">
        <label htmlFor="bridge-url" className="flex items-center gap-1 text-[11px] font-medium text-slate-500 mb-1">
          <Link2 className="w-3 h-3" /> MCP Bridge URL
        </label>
        <div className="flex gap-2">
          <input
            id="bridge-url"
            type="text"
            value={bridgeUrl}
            onChange={(e) => onChangeBridgeUrl(e.target.value)}
            placeholder="https://*.trycloudflare.com or http://localhost:3001"
            spellCheck={false}
            className="flex-1 min-w-0 px-2.5 py-2 text-[12px] font-mono bg-white rounded-md border border-slate-300 outline-none focus:border-blue-500 placeholder:text-slate-300"
          />
          <button
            onClick={() => { onChangeBridgeUrl(bridgeUrl); onRetestBridge(); }}
            disabled={isChecking}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md px-3 py-2 transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`} />
            Connect &amp; Test
          </button>
        </div>
        <p className="text-[10px] text-slate-400 mt-1">
          Works with localhost or a Cloudflare Quick Tunnel (https://*.trycloudflare.com). Saved automatically.
        </p>
      </div>

      {isChecking ? (
        <div className="flex items-center gap-2 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Pinging {bridgeUrl || DEFAULT_BRIDGE_URL} …
        </div>
      ) : status === "connected" ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[12px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            ✅ Connected to Swiggy MCP Bridge ({bridgeUrl})
          </div>
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-slate-500">SWIGGY MCP SERVER</span>
            <span className="font-medium text-emerald-600">
              LIVE · mcp.swiggy.com/im · addressId: {health?.addressId ?? "active"}
            </span>
          </div>
          <button
            onClick={onRetestBridge}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md px-2.5 py-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-test Bridge
          </button>
        </div>
      ) : status === "error" ? (
        <ServerErrorCard message={health?.message} onRetestBridge={onRetestBridge} />
      ) : (
        <UnreachableCard bridgeUrl={bridgeUrl} onRetestBridge={onRetestBridge} />
      )}
    </div>
  );
}

function ServerErrorCard({ message, onRetestBridge }: { message?: string; onRetestBridge: () => void }) {
  return (
    <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-amber-800">
        <AlertTriangle className="w-4 h-4" /> Server returned 500 — OAuth Token Expired / Missing Address
      </div>
      {message && (
        <pre className="text-[11px] bg-amber-100 text-amber-900 rounded-md p-2 whitespace-pre-wrap break-words font-mono">
          {message}
        </pre>
      )}
      <p className="text-[12px] text-amber-800">
        Run <code className="bg-amber-100 rounded px-1 font-mono">npx mcp-remote https://mcp.swiggy.com/im</code> in
        VS Code terminal to refresh your Swiggy OTP session, then restart <code className="bg-amber-100 rounded px-1 font-mono">node server.js</code>.
      </p>
      <RetestButton onClick={onRetestBridge} />
    </div>
  );
}

function UnreachableCard({ bridgeUrl, onRetestBridge }: { bridgeUrl: string; onRetestBridge: () => void }) {
  const isLocal = bridgeUrl.includes("localhost") || bridgeUrl.includes("127.0.0.1");
  return (
    <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-3">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-amber-800">
        <WifiOff className="w-4 h-4" /> Could not reach {bridgeUrl || DEFAULT_BRIDGE_URL}
      </div>
      <div className="space-y-2">
        <div className="flex items-start gap-2 text-[12px] text-amber-900">
          <Wrench className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">1. Backend Not Running</p>
            <p className="mt-0.5">Open VS Code terminal in your MCP bridge folder and run:</p>
            <code className="block mt-1 bg-amber-100 rounded px-2 py-1 font-mono">node server.js</code>
          </div>
        </div>
        {isLocal && (
          <div className="flex items-start gap-2 text-[12px] text-amber-900">
            <Wrench className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">2. Chrome / Windows Blocking Localhost (Private Network Access)</p>
              <p className="mt-0.5">
                Click the Lock / Tune icon in Chrome&apos;s address bar → Site settings → set
                <span className="font-medium"> Local Network Access</span> (or <span className="font-medium">Insecure content</span>) to
                <span className="font-medium"> Allow</span>, then reload.
              </p>
            </div>
          </div>
        )}
        {!isLocal && (
          <div className="flex items-start gap-2 text-[12px] text-amber-900">
            <Wrench className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">2. Tunnel URL Expired</p>
              <p className="mt-0.5">
                Quick Tunnel URLs change on each restart. Re-run <code className="bg-amber-100 rounded px-1 font-mono">cloudflared tunnel --url 3001</code> and
                paste the new https://*.trycloudflare.com URL above.
              </p>
            </div>
          </div>
        )}
      </div>
      <RetestButton onClick={onRetestBridge} />
    </div>
  );
}

function RetestButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-md px-2.5 py-1.5 transition-colors"
    >
      <RefreshCw className="w-3.5 h-3.5" /> Re-test Bridge
    </button>
  );
}

/* ---------- NLP entities ---------- */

function NlpEntitiesBox({ state }: { state: MiddlewareState }) {
  const extraction = state.extraction;
  if (!extraction) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <Tag className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">POS-Tagged Entities &amp; Preferences (compromise NLP)</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {extraction.entities.map((e, i) => (
          <span key={i} className="inline-flex items-center text-[11px] font-medium bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-2 py-0.5">
            {e}
          </span>
        ))}
      </div>
      {extraction.preferences.length > 0 && (
        <div className="mt-2">
          <p className="text-[11px] font-medium text-slate-500 mb-1">Comparative / Superlative preferences</p>
          <div className="flex flex-wrap gap-1.5">
            {extraction.preferences.map((p, i) => (
              <span key={i} className="inline-flex items-center text-[11px] font-medium bg-purple-50 border border-purple-200 text-purple-700 rounded-full px-2 py-0.5">
                {p}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Queue tracker ---------- */

function QueueTrackerBox({ state }: { state: MiddlewareState }) {
  const total = state.itemQueue.length + state.cart.length;
  if (total === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <ListOrdered className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">Sequential Queue Tracker</span>
        <span className="ml-auto text-[11px] text-slate-400">
          {state.cart.length} in cart · {state.itemQueue.length} queued
        </span>
      </div>
      <div className="space-y-1.5">
        {/* Completed cart entries */}
        {state.cart.map((c, i) => (
          <div key={`cart-${i}`} className="flex items-center gap-2 text-[12px] px-2.5 py-1.5 rounded-md border bg-slate-50 border-slate-200 text-slate-400">
            <span className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0 bg-slate-300 text-white">
              {i + 1}
            </span>
            <span className="flex-1 min-w-0 truncate">
              {c.name}{c.weight ? ` · ${c.weight}` : ""} — ₹{(c.price * c.qty).toLocaleString("en-IN")}
            </span>
            <span className="text-[10px] font-medium shrink-0">✓ In cart</span>
          </div>
        ))}
        {/* Remaining queued items */}
        {state.itemQueue.map((q, i) => {
          const isActive = i === 0;
          return (
            <div key={`q-${i}`} className={`flex items-center gap-2 text-[12px] px-2.5 py-1.5 rounded-md border ${
              isActive ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-500"
            }`}>
              <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${
                isActive ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"
              }`}>
                {state.cart.length + i + 1}
              </span>
              <span className="flex-1 min-w-0 truncate">{q.raw}</span>
              <span className="text-[10px] font-medium shrink-0">
                {isActive ? (q.type === "rapido" ? "● Awaiting route" : "● Awaiting selection") : "Queued"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- JSON-RPC payload ---------- */

function JsonRpcBox({ state, bridgeUrl }: { state: MiddlewareState; bridgeUrl: string }) {
  const [showResponse, setShowResponse] = useState(true);
  if (!state.jsonRpcRequest) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <FileJson className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">Live JSON-RPC Payload</span>
        <button onClick={() => setShowResponse((v) => !v)} className="ml-auto text-[11px] text-blue-600 hover:underline">
          {showResponse ? "Hide response" : "Show response"}
        </button>
      </div>
      <p className="text-[11px] font-medium text-slate-500 mb-1">Request → {bridgeUrl}/api/mcp/search</p>
      <pre className="text-[11px] leading-relaxed bg-slate-900 text-sky-300 rounded-md p-3 overflow-x-auto font-mono">
{JSON.stringify(state.jsonRpcRequest, null, 2)}
      </pre>
      {showResponse && state.jsonRpcResponse != null && (
        <>
          <p className="text-[11px] font-medium text-slate-500 mb-1 mt-2">Response ←</p>
          <pre className="text-[11px] leading-relaxed bg-slate-900 text-emerald-300 rounded-md p-3 overflow-x-auto font-mono max-h-64 overflow-y-auto">
{JSON.stringify(state.jsonRpcResponse, null, 2).slice(0, 4000)}
          </pre>
        </>
      )}
    </div>
  );
}

/* ---------- ABAC ---------- */

function StatusBox({
  icon, title, badgeText, badgeColor,
}: {
  icon: React.ReactNode;
  title: string;
  badgeText: string;
  badgeColor: "green" | "red" | "amber";
}) {
  const colors = {
    green: "bg-emerald-50 border-emerald-200 text-emerald-700",
    red: "bg-red-50 border-red-200 text-red-700",
    amber: "bg-amber-50 border-amber-200 text-amber-700",
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">{icon}</span>
        <span className="text-[13px] font-semibold text-slate-700">{title}</span>
      </div>
      <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1.5 rounded-full border ${colors[badgeColor]}`}>
        <CheckCircle2 className="w-3.5 h-3.5" />
        {badgeText}
      </span>
    </div>
  );
}

function AbacBox({ state }: { state: MiddlewareState }) {
  const abac = state.abacDecision;
  if (!abac) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <ShieldCheck className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">ABAC Policy Check (textUPIρ)</span>
      </div>
      <div className="space-y-1.5">
        <AbacRow label="Device" value={abac.deviceVerified ? "Verified" : "Unverified"} ok={abac.deviceVerified} />
        <AbacRow label="Location" value={abac.location} ok={true} />
        <AbacRow
          label={`Threshold (≤ ₹${abac.threshold.toLocaleString("en-IN")})`}
          value={`₹${abac.totalAmount.toLocaleString("en-IN")}`}
          ok={abac.totalAmount <= abac.threshold}
        />
      </div>
      <div className={`mt-2.5 flex items-center gap-2 px-2.5 py-2 rounded-lg text-[12px] font-medium ${
        abac.passed ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
      }`}>
        {abac.passed ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
        {abac.reason}
      </div>
    </div>
  );
}

function AbacRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between text-[12px]">
      <span className="text-slate-500">{label}</span>
      <span className={`flex items-center gap-1 font-medium ${ok ? "text-emerald-600" : "text-red-600"}`}>
        <span className={`w-2 h-2 rounded-full ${ok ? "bg-emerald-500" : "bg-red-500"}`} />
        {value}
      </span>
    </div>
  );
}

/* ---------- Human-in-the-loop audit trail ---------- */

function AuditLogBox({ state }: { state: MiddlewareState }) {
  if (state.auditLog.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-slate-100 text-slate-600">
          <ScrollText className="w-4 h-4" />
        </span>
        <span className="text-[13px] font-semibold text-slate-700">Human-in-the-Loop Audit Trail</span>
        <span className="ml-auto text-[11px] text-slate-400">{state.auditLog.length} event{state.auditLog.length > 1 ? "s" : ""}</span>
      </div>
      <div className="space-y-1">
        {[...state.auditLog].reverse().map((entry, i) => {
          const isDecline = entry.startsWith("DECLINED");
          const isEscalation = entry.startsWith("ESCALATED");
          return (
            <div key={i} className={`flex items-center gap-2 text-[11px] font-mono px-2.5 py-1.5 rounded-md border ${
              isDecline
                ? "bg-red-50 border-red-200 text-red-700"
                : isEscalation
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}>
              {isDecline ? <XCircleMarker /> : isEscalation ? <EscalationMarker /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span className="break-all">{entry}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function XCircleMarker() {
  return <span className="w-3.5 h-3.5 shrink-0 rounded-full border-2 border-red-500 flex items-center justify-center"><span className="w-1.5 h-1.5 bg-red-500 rounded-full" /></span>;
}

function EscalationMarker() {
  return <span className="w-3.5 h-3.5 shrink-0 rounded-full border-2 border-blue-500 flex items-center justify-center"><span className="w-1.5 h-1.5 bg-blue-500 rounded-full" /></span>;
}
