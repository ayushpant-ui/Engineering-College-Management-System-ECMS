export type MessageRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
}

export interface QuickAction {
  id: string;
  title: string;
  description: string;
  prompt: string;
  category: "Attendance" | "Exams" | "Schedule" | "Notices";
}
