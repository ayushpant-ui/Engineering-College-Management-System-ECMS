"use client";

import { QuickAction } from "@/types/chat";

interface QuickActionChipsProps {
  actions: QuickAction[];
  onSelect: (prompt: string) => void;
}

export default function QuickActionChips({
  actions,
  onSelect,
}: QuickActionChipsProps) {
  return (
    <div className="flex flex-col items-center justify-center py-6 text-center">
      <p className="text-sm font-semibold text-slate-800">
        Need help with your semester?
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Pick a quick option or ask anything below.
      </p>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {actions.map((action) => (
          <button
            key={action.id}
            onClick={() => onSelect(action.prompt)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
          >
            {action.title}
          </button>
        ))}
      </div>
    </div>
  );
}
