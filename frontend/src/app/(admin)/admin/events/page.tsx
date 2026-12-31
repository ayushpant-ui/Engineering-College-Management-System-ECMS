"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
import EventFormModal from "@/components/modules/admin/events/EventFormModal";
import { CollegeEvent, CreateEventPayload } from "@/types/event";
import {
  createEvent,
  deleteEvent,
  fetchAdminEvents,
  updateEvent,
} from "@/lib/eventsApi";

export default function AdminEventsPage() {
  const [events, setEvents] = useState<CollegeEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CollegeEvent | null>(null);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        setError(null);
        const data = await fetchAdminEvents();
        setEvents(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load admin events."
        );
      } finally {
        setIsLoading(false);
      }
    };

    loadEvents();
  }, []);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (event: CollegeEvent) => {
    setEditingEvent(event);
    setModalOpen(true);
  };

  const handleSave = async (payload: CreateEventPayload) => {
    setIsSubmitting(true);
    setError(null);

    try {
      if (editingEvent) {
        const updated = await updateEvent(editingEvent.id, payload);
        setEvents((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      } else {
        const created = await createEvent(payload);
        setEvents((prev) => [created, ...prev]);
      }
      setModalOpen(false);
      setEditingEvent(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save event."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePublish = async (event: CollegeEvent) => {
    setError(null);
    try {
      const updated = await updateEvent(event.id, {
        isPublished: !event.isPublished,
      });
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update event status."
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this event permanently?")) return;

    setError(null);
    try {
      await deleteEvent(id);
      setEvents((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete event."
      );
    }
  };

  return (
    <section className="min-h-screen bg-secondary px-4 py-8 text-foreground md:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Manage Events
            </h1>
            <p className="text-sm text-muted-foreground">
              Create, edit, publish, or remove campus events.
            </p>
          </div>

          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add Event
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-muted-foreground"
                    >
                      Loading events...
                    </td>
                  </tr>
                ) : events.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-muted-foreground"
                    >
                      No events created yet. Click &quot;Add Event&quot; to get started.
                    </td>
                  </tr>
                ) : (
                  events.map((event) => (
                    <tr
                      key={event.id}
                      className="transition hover:bg-muted/50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">
                          {event.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {event.location}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                          {event.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <p>{event.date.slice(0, 10)}</p>
                        <p>{event.time}</p>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleTogglePublish(event)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                            event.isPublished
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {event.isPublished ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEdit(event)}
                            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Edit event"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(event.id)}
                            className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Delete event"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <EventFormModal
        isOpen={modalOpen}
        editingEvent={editingEvent}
        isSubmitting={isSubmitting}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </section>
  );
}
