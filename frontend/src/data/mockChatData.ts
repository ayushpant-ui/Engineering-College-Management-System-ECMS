import { ChatSession, QuickAction } from "@/types/chat";

export const INITIAL_SESSIONS: ChatSession[] = [
  { id: "s1", title: "4th Sem Attendance Check", updatedAt: "Today" },
  { id: "s2", title: "Computer Graphics Lab Schedule", updatedAt: "Yesterday" },
  { id: "s3", title: "Exam Form Deadline Notice", updatedAt: "2 days ago" },
];

export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "qa1",
    title: "Check Attendance",
    description: "View your subject-wise attendance percentage",
    prompt: "Show my current semester attendance summary.",
    category: "Attendance",
  },
  {
    id: "qa2",
    title: "Exam Routine",
    description: "Get upcoming internal & board exam dates",
    prompt: "When are my next internal exams scheduled?",
    category: "Exams",
  },
  {
    id: "qa3",
    title: "Today's Classes",
    description: "Check lectures and lab timings for today",
    prompt: "What is my class and lab routine for today?",
    category: "Schedule",
  },
  {
    id: "qa4",
    title: "College Notices",
    description: "Latest announcements from the department",
    prompt: "Summarize the latest notices from the Engineering Department.",
    category: "Notices",
  },
];

// Simple mock responder — replace this with a fetch() to your backend API later
export function getMockReply(userMessage: string): string {
  const query = userMessage.toLowerCase();

  if (query.includes("attendance")) {
    return "Your current average attendance is 84%.\n• Microprocessor: 88%\n• Numerical Methods: 82%\n• Computer Graphics: 79%\n• Discrete Structures: 87%";
  }
  if (query.includes("exam")) {
    return "Internal Assessment II begins on Monday at 10:00 AM in Block B. Admit cards will be issued through the Student Portal 3 days prior.";
  }
  if (query.includes("routine") || query.includes("class") || query.includes("lab")) {
    return "Today's Schedule:\n• 09:00 AM – Numerical Methods (Room 204)\n• 10:45 AM – Computer Graphics (Room 204)\n• 01:00 PM – Microprocessor Lab (Lab 2)";
  }
  if (query.includes("notice")) {
    return "Latest Department Notices:\n1. Project proposal submissions close this Friday.\n2. Library hours are extended until 8:00 PM during exams.";
  }

  return "I can help with attendance, exam routines, class schedules, and department notices. Try asking about one of those!";
}
