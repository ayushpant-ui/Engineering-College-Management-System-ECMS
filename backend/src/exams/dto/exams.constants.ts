export const EXAM_TYPES = ["REGULAR", "BACKLOG"] as const;
export type ExamTypeValue = (typeof EXAM_TYPES)[number];

export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;

// Prisma error code for a unique-constraint violation
export const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

export type FormWindow = "UPCOMING" | "OPEN" | "CLOSED";

// Computed on the server so students and admins always see the same state
export function getFormWindow(exam: { formOpensAt: Date; formClosesAt: Date }, now = new Date()): FormWindow {
  if (now < exam.formOpensAt) return "UPCOMING";
  if (now > exam.formClosesAt) return "CLOSED";
  return "OPEN";
}