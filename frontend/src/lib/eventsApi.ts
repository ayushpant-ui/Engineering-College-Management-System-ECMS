import {
  CollegeEvent,
  CreateEventPayload,
  UpdateEventPayload,
} from "@/types/event";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Request failed (${res.status})`);
  }
  return res.json();
}

/** Public: fetch published events */
export async function fetchPublicEvents(): Promise<CollegeEvent[]> {
  const res = await fetch(`${API_BASE}/events`, {
    method: "GET",
    cache: "no-store",
  });
  return handleResponse<CollegeEvent[]>(res);
}

/** Admin: fetch all events (published + drafts) */
export async function fetchAdminEvents(): Promise<CollegeEvent[]> {
  const res = await fetch(`${API_BASE}/events/admin`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  return handleResponse<CollegeEvent[]>(res);
}

/** Admin: create a new event */
export async function createEvent(
  payload: CreateEventPayload
): Promise<CollegeEvent> {
  const res = await fetch(`${API_BASE}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  return handleResponse<CollegeEvent>(res);
}

/** Admin: update an existing event */
export async function updateEvent(
  id: string,
  payload: UpdateEventPayload
): Promise<CollegeEvent> {
  const res = await fetch(`${API_BASE}/events/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  return handleResponse<CollegeEvent>(res);
}

/** Admin: delete an event */
export async function deleteEvent(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/events/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to delete event (${res.status})`);
  }
}
