"use client";

import { RotateCcw, Sparkles, X } from "lucide-react";

interface ChatWidgetHeaderProps {
  onNewChat: () => void;
  onClose: () => void;
}

export default function ChatWidgetHeader({
  onNewChat,
  onClose,
}: ChatWidgetHeaderProps) {
  return (
    <div className="flex items-center justify-between rounded-t-2xl bg-slate-900 px-4 py-3 text-white">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
          <Sparkles className="h-4 w-4 text-blue-300" />
        </div>
        <div>
          <h3 className="text-sm font-semibold leading-tight">
            ECMS AI Assistant
          </h3>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Online
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={onNewChat}
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          title="New chat"
          aria-label="Start new chat"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          title="Close chat"
          aria-label="Close chat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
