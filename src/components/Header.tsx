import { RotateCcw, ShieldCheck } from "lucide-react";

interface HeaderProps {
  onReset: () => void;
}

export default function Header({ onReset }: HeaderProps) {
  return (
    <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-slate-900 text-white shadow-lg z-10">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-600 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-semibold truncate leading-tight">
            SilverServe: Conversational Middleware Prototype
          </h1>
          <p className="text-[11px] text-slate-400 truncate hidden sm:block">
            Voice-first FinTech for senior citizens
          </p>
        </div>
      </div>
      <button
        onClick={onReset}
        className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-slate-700 hover:bg-slate-600 active:bg-slate-800 rounded-lg transition-colors shrink-0"
      >
        <RotateCcw className="w-4 h-4" />
        <span className="hidden xs:inline sm:inline">Reset Demo State</span>
      </button>
    </header>
  );
}
