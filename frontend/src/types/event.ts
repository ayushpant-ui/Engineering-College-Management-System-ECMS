export type EventCategory =
  | "Workshop"
  | "Seminar"
  | "Competition"
  | "Cultural"
  | "Notice";

export interface CollegeEvent {
  id: string;
  title: string;
  description: string;
  date: string;         // ISO date string, e.g. "2026-05-14"
  time: string;         // e.g. "10:00 AM"
  location: string;     // e.g. "Main Auditorium, Block A"
  category: EventCategory;
  imageUrl?: string;
  isPublished: boolean;
  createdAt?: string;
}

export type CreateEventPayload = Omit<CollegeEvent, "id" | "createdAt">;
export type UpdateEventPayload = Partial<CreateEventPayload>;
