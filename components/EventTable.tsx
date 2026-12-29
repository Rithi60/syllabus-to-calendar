"use client";

import type { SyllabusExtraction } from "@/lib/extract";

type CalendarEvent = SyllabusExtraction["events"][number];

type Props = {
  events: CalendarEvent[];
  onChange: (events: CalendarEvent[]) => void;
  selectedEvents: boolean[];
  onSelectionChange: (selected: boolean[]) => void;
};

const types = [
  "exam",
  "quiz",
  "assignment",
  "project",
  "presentation",
  "lab",
  "admin",
  "other",
] as const;

const categories = [
  { label: "Exams", types: ["exam"] },
  { label: "Quizzes", types: ["quiz"] },
  { label: "Projects & presentations", types: ["project", "presentation"] },
  { label: "Homework & assignments", types: ["assignment"] },
  { label: "Labs & other important dates", types: ["lab", "admin", "other"] },
] as const;

export default function EventTable({
  events,
  onChange,
  selectedEvents,
  onSelectionChange,
}: Props) {
  function update(index: number, changes: Partial<CalendarEvent>) {
    onChange(events.map((event, i) =>
      i === index ? { ...event, ...changes } : event
    ));
  }

  function remove(index: number) {
    onChange(events.filter((_, i) => i !== index));
    onSelectionChange(selectedEvents.filter((_, i) => i !== index));
  }

  function add() {
    onChange([...events, {
      title: "New event",
      type: "other",
      date: null,
      date_text: null,
      time: null,
      end_time: null,
      duration_minutes: null,
      source_line: "",
      source_found: true,
    }]);
    onSelectionChange([...selectedEvents, false]);
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass =
    "block text-xs font-medium text-neutral-600";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            Review your events
          </h2>
          <p className="text-sm text-neutral-500">
            Make corrections before exporting your calendar.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
          {events.length} events
        </span>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-neutral-900">
            Choose what to include
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            Selected categories will be included in your calendar export.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {categories.map((category) => {
            const hasEvents = events.some((event) =>
              (category.types as readonly string[]).includes(event.type)
            );

            const allSelected =
              hasEvents &&
              events.every(
                (event, index) =>
                  !(category.types as readonly string[]).includes(event.type) ||
                  Boolean(selectedEvents[index])
              );

            return (
              <label
                key={category.label}
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-3 text-sm text-neutral-700"
              >
                <input
                  type="checkbox"
                  checked={allSelected}
                  disabled={!hasEvents}
                  onChange={(e) => {
                    const nextSelected = [...selectedEvents];

                    events.forEach((event, index) => {
                      if ((category.types as readonly string[]).includes(event.type)) {
                        nextSelected[index] = e.target.checked;
                      }
                    });

                    onSelectionChange(nextSelected);
                  }}
                  className="h-4 w-4 rounded border-neutral-300 accent-blue-600"
                />
                <span>{category.label}</span>
              </label>
            );
          })}
        </div>

        <p className="mt-3 text-xs font-medium text-neutral-600">
          {events.length} events detected · {selectedEvents.filter(Boolean).length} selected
        </p>
        <p className="mt-1 text-xs text-neutral-500">
          You can also include or exclude individual events below.
        </p>
      </div>

      {events.map((event, index) => (
        <article
          key={index}
          className={`rounded-xl border bg-white p-4 shadow-sm ${
            !event.date ? "border-amber-300" : "border-neutral-200"
          }`}
        >
          <label className="mb-3 flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-600">
            <input
              type="checkbox"
              checked={Boolean(selectedEvents[index])}
              onChange={(e) => {
                const nextSelected = [...selectedEvents];
                nextSelected[index] = e.target.checked;
                onSelectionChange(nextSelected);
              }}
              className="h-4 w-4 rounded border-neutral-300 accent-blue-600"
            />
            Include in calendar
          </label>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <label className={labelClass}>Event title</label>
              <input
                className={inputClass}
                value={event.title}
                onChange={(e) => update(index, { title: e.target.value })}
              />
            </div>
            <div className="w-32 shrink-0">
              <label className={labelClass}>Category</label>
              <select
                className={inputClass}
                value={event.type}
                onChange={(e) =>
                  update(index, { type: e.target.value as CalendarEvent["type"] })
                }
              >
                {types.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                className={inputClass}
                value={event.date ?? ""}
                onChange={(e) => update(index, { date: e.target.value || null })}
              />
            </div>
            <div>
              <label className={labelClass}>Start time</label>
              <input
                type="time"
                className={inputClass}
                value={event.time ?? ""}
                onChange={(e) => update(index, { time: e.target.value || null })}
              />
            </div>
            <div>
              <label className={labelClass}>End time</label>
              <input
                type="time"
                className={inputClass}
                value={event.end_time ?? ""}
                onChange={(e) => update(index, { end_time: e.target.value || null })}
              />
            </div>
          </div>

          {!event.date && (
            <p className="mt-3 text-xs font-medium text-amber-700">
              ⚠ Date needed before calendar export
            </p>
          )}

          <div className="mt-4 rounded-lg bg-neutral-50 p-3">
            <p className="mb-1 text-xs font-semibold text-neutral-500">
              SOURCE
            </p>
            <p className="text-xs leading-relaxed text-neutral-600">
              {event.source_line || "Manually added event"}
            </p>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => remove(index)}
              className="rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              Delete event
            </button>
          </div>
        </article>
      ))}

      <button
        type="button"
        onClick={add}
        className="w-full rounded-xl border border-dashed border-neutral-300 px-4 py-3 text-sm font-medium text-neutral-700 hover:border-neutral-500 hover:bg-neutral-50"
      >
        + Add event
      </button>
    </section>
  );
}
