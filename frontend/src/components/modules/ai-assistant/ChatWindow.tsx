"use client";

import { useEffect, useRef, useState } from "react";
import Sidebar from "./Sidebar";
import ChatHeader from "./ChatHeader";
import QuickActions from "./QuickActions";
import MessageBubble from "./MessageBubble";
import ChatInput from "./ChatInput";
import { ChatMessage } from "@/types/chat";
import {
  INITIAL_SESSIONS,
  QUICK_ACTIONS,
  getMockReply,
} from "@/data/mockChatData";

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatWindow() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions, setSessions] = useState(INITIAL_SESSIONS);
  const [activeSessionId, setActiveSessionId] = useState(INITIAL_SESSIONS[0].id);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleNewChat = () => {
    const newId = `s-${Date.now()}`;
    setSessions((prev) => [
      { id: newId, title: "New Conversation", updatedAt: "Just now" },
      ...prev,
    ]);
    setActiveSessionId(newId);
    setMessages([]);
    setSidebarOpen(false);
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

    // Replace this setTimeout with a real API call to your backend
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
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        isOpen={sidebarOpen}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setMessages([]);
        }}
        onNewChat={handleNewChat}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        <ChatHeader onOpenSidebar={() => setSidebarOpen(true)} />

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
            {messages.length === 0 ? (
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
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
                Thinking...
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <ChatInput onSend={handleSendMessage} disabled={isLoading} />
      </main>
    </div>
  );
}
