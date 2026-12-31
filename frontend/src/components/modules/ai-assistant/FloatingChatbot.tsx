"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Bot, Sparkles, X } from "lucide-react";
import Sidebar from "./Sidebar";
import ChatHeader from "./ChatHeader";
import QuickActions from "./QuickActions";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import { ChatMessage, ChatSession } from "@/types/chat";
import { QUICK_ACTIONS } from "@/data/mockChatData";
import {
  fetchChatSessions,
  fetchSessionMessages,
  sendChatMessage,
} from "@/lib/aiApi";

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function FloatingChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  // Lock background scroll + Escape key to close
  useEffect(() => {
    if (!isOpen) return;

    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Load chat sessions from backend when user opens the assistant
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadSessions = async () => {
      try {
        setError(null);
        const data = await fetchChatSessions();
        if (isMounted) setSessions(data);
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error ? err.message : "Could not load chat history."
          );
        }
      }
    };

    loadSessions();
    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const handleSelectSession = async (sessionId: string) => {
    setActiveSessionId(sessionId);
    setSidebarOpen(false);
    setError(null);
    setIsHistoryLoading(true);

    try {
      const history = await fetchSessionMessages(sessionId);
      setMessages(history);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load messages."
      );
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleNewChat = () => {
    setActiveSessionId("");
    setMessages([]);
    setError(null);
    setSidebarOpen(false);
  };

  const handleSendMessage = async (text: string) => {
    setError(null);

    // Optimistic UI: show the user's message immediately
    const tempUserMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: formatTime(),
    };

    setMessages((prev) => [...prev, tempUserMessage]);
    setIsLoading(true);

    try {
      const response = await sendChatMessage({
        sessionId: activeSessionId || undefined,
        message: text,
      });

      // If this was a brand new chat, save the new session ID and add it to the sidebar
      if (!activeSessionId && response.sessionId) {
        setActiveSessionId(response.sessionId);
        setSessions((prev) => [
          {
            id: response.sessionId,
            title: response.sessionTitle || text.slice(0, 32),
            updatedAt: "Just now",
          },
          ...prev,
        ]);
      }

      setMessages((prev) => [...prev, response.reply]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to get a response from the AI server."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Animated Floating Logo Button */}
      {!isOpen && (
        <div className="fixed bottom-6 right-6 z-40">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full bg-primary/40"
          />

          <button
            onClick={() => setIsOpen(true)}
            aria-label="Open AI Assistant"
            className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-2 ring-background transition duration-300 hover:scale-110 focus:outline-none focus:ring-4 focus:ring-ring/50"
          >
            <Bot className="h-7 w-7 transition-transform duration-300 group-hover:rotate-12" />
            <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-900 ring-2 ring-background">
              <Sparkles className="h-3 w-3 animate-pulse" />
            </span>
          </button>
        </div>
      )}

      {/* Full-Screen AI Assistant Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex h-dvh w-screen overflow-hidden bg-background text-foreground"
          role="dialog"
          aria-modal="true"
          aria-label="ECMS AI Assistant"
        >
          <Sidebar
            sessions={sessions}
            activeSessionId={activeSessionId}
            isOpen={sidebarOpen}
            onSelectSession={handleSelectSession}
            onNewChat={handleNewChat}
            onClose={() => setSidebarOpen(false)}
          />

          <main className="relative flex flex-1 flex-col overflow-hidden bg-secondary">
            {/* Header with Close Button */}
            <div className="flex items-center justify-between border-b border-border bg-card pr-3 md:pr-5">
              <div className="flex-1">
                <ChatHeader onOpenSidebar={() => setSidebarOpen(true)} />
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
                title="Close (Esc)"
                aria-label="Close AI Assistant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-6 md:px-6">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {isHistoryLoading ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    Loading conversation...
                  </div>
                ) : messages.length === 0 ? (
                  <QuickActions
                    actions={QUICK_ACTIONS}
                    onSelect={handleSendMessage}
                  />
                ) : (
                  messages.map((msg) => (
                    <MessageBubble key={msg.id} message={msg} />
                  ))
                )}

                {isLoading && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                    Thinking...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            </div>

            <ChatInput onSend={handleSendMessage} disabled={isLoading} />
          </main>
        </div>
      )}
    </>
  );
}
