import { BadRequestException } from "@nestjs/common";

// Admins pick plain dates ("2026-12-24"). Those are read as Nepal time (UTC+05:45, no daylight saving):
// an opening date starts at 00:00 and a closing date ends at 23:59:59 on that day.
// A full date-time such as "2026-12-24T10:00:00+05:45" is used exactly as given.
const NEPAL_OFFSET = "+05:45";

export const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

function valid(date: Date, label: string) {
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${label} is not a valid date.`);
  return date;
}

export const parseStart = (value: string, label: string) =>
  valid(isDateOnly(value) ? new Date(`${value}T00:00:00.000${NEPAL_OFFSET}`) : new Date(value), label);

export const parseEnd = (value: string, label: string) =>
  valid(isDateOnly(value) ? new Date(`${value}T23:59:59.999${NEPAL_OFFSET}`) : new Date(value), label);

// Timetable entries need a time, not just a date
export function parseDateTime(value: string, label: string) {
  if (isDateOnly(value)) throw new BadRequestException(`${label} needs a date and a time.`);
  return valid(new Date(value), label);
}

// Readable date for error messages, in Nepal time
export const describeDate = (date: Date) =>
  new Date(date.getTime() + (5 * 60 + 45) * 60 * 1000).toISOString().slice(0, 10);