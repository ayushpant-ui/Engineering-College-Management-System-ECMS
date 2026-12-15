export const COMPONENT_TYPES = ["THEORY", "PRACTICAL"] as const;
export type ComponentType = (typeof COMPONENT_TYPES)[number];

export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;

export const typeLabel: Record<ComponentType, string> = { THEORY: "theory", PRACTICAL: "practical" };

// "cmp  201" and "CMP 201" are the same subject
export const normalizeCode = (code: string) => code.trim().replace(/\s+/g, " ").toUpperCase();

// Prisma error codes
export const isUniqueViolation = (e: unknown) => (e as { code?: string } | null)?.code === "P2002";

// CurriculumSubjectComponent.fullMarks is a required column in the current schema, but the college records
// grades, not marks, so it is never used. Make the column optional (or give it a default) and delete this.
export const UNUSED_FULL_MARKS = 0;