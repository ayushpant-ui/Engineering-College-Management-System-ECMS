"use client";

import { CalendarDays, ClipboardCheck, FileText, Bell } from "lucide-react";
import { QuickAction } from "@/types/chat";

interface QuickActionsProps {
  actions: QuickAction[];
  onSelect: (prompt: string) => void;
}

const ICON_MAP = {
  Attendance: ClipboardCheck,
  Exams: FileText,
  Schedule: CalendarDays,
  Notices: Bell,
};

export default function QuickActions({ actions, onSelect }: QuickActionsProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center py-10 text-center">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
        How can I help with your semester?
      </h2>
      <p className="mt-2 text-sm text-slate-500">
        Select a quick topic below or type your own question.
      </p>

      <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {actions.map((action) => {
          const Icon = ICON_MAP[action.category];
          return (
            <button
              key={action.id}
              onClick={() => onSelect(action.prompt)}
              className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:shadow-xs"
            >
              <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {action.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {action.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
