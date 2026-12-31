"use client";

import { Menu, Sparkles } from "lucide-react";

interface ChatHeaderProps {
  onOpenSidebar: () => void;
}

export default function ChatHeader({ onOpenSidebar }: ChatHeaderProps) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-blue-600" />
            Academic AI Assistant
          </h1>
          <p className="text-xs text-slate-500">
            Ask about attendance, routines, exams, or notices
          </p>
        </div>
      </div>

      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Online
      </span>
    </header>
  );
}
