import { ChatMessage, ChatSession } from "@/types/chat";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export interface SendMessagePayload {
  sessionId?: string;
  message: string;
}

export interface SendMessageResponse {
  sessionId: string;
  sessionTitle?: string;
  reply: ChatMessage;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function fetchChatSessions(): Promise<ChatSession[]> {
  const res = await fetch(`${API_BASE}/ai/sessions`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  return handleResponse<ChatSession[]>(res);
}

export async function fetchSessionMessages(
  sessionId: string
): Promise<ChatMessage[]> {
  const res = await fetch(`${API_BASE}/ai/sessions/${sessionId}/messages`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  return handleResponse<ChatMessage[]>(res);
}

export async function sendChatMessage(
  payload: SendMessagePayload
): Promise<SendMessageResponse> {
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  return handleResponse<SendMessageResponse>(res);
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/ai/sessions/${sessionId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Failed to delete session (${res.status})`);
  }
}
