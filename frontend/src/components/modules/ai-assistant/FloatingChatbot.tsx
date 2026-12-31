"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, X } from "lucide-react";
import ChatWidgetHeader from "./ChatWidgetHeader";
import QuickActionChips from "./QuickActionChips";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import { ChatMessage } from "@/types/chat";
import { QUICK_ACTIONS, getMockReply } from "@/data/mockChatData";

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function FloatingChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  const handleNewChat = () => {
    setMessages([]);
    setIsLoading(false);
  };

  const handleSendMessage = (text: string) => {
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    // Replace with your real backend fetch() later
    setTimeout(() => {
      const botMessage: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: getMockReply(text),
        timestamp: formatTime(),
      };
      setMessages((prev) => [...prev, botMessage]);
      setIsLoading(false);
    }, 600);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Floating Chat Panel */}
      {isOpen && (
        <div className="flex h-[520px] max-h-[80vh] w-[calc(100vw-2.5rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
          <ChatWidgetHeader
            onNewChat={handleNewChat}
            onClose={() => setIsOpen(false)}
          />

          {/* Scrollable Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-4">
            <div className="flex flex-col gap-3">
              {messages.length === 0 ? (
                <QuickActionChips
                  actions={QUICK_ACTIONS}
                  onSelect={handleSendMessage}
                />
              ) : (
                messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))
              )}

              {isLoading && (
                <div className="flex items-center gap-2 px-1 text-xs text-slate-500">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
                  Thinking...
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <ChatInput onSend={handleSendMessage} disabled={isLoading} />
        </div>
      )}

      {/* Bottom-Right Floating Logo Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:scale-105 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
        aria-label={isOpen ? "Close AI Assistant" : "Open AI Assistant"}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <Bot className="h-7 w-7" />
        )}
      </button>
    </div>
  );
}
