import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  format,
  startOfDay,
  endOfDay,
  isSameDay,
  differenceInDays,
  addDays,
  subDays,
  eachDayOfInterval,
  parseISO,
  isValid,
} from "date-fns";

export {
  format,
  startOfDay,
  endOfDay,
  isSameDay,
  differenceInDays,
  addDays,
  subDays,
  eachDayOfInterval,
  parseISO,
  isValid,
};

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}

/** Format a date for local storage keys (YYYY-MM-DD) */
export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function parseDateKey(key: string): Date | null {
  const d = parseISO(`${key}T00:00:00`);
  return isValid(d) ? d : null;
}

/** Start of today in local time */
export function today(): Date {
  return startOfDay(new Date());
}

export function isToday(date: Date | string | null): boolean {
  if (!date) return false;
  const d = typeof date === "string" ? parseISO(date) : date;
  if (!isValid(d)) return false;
  return isSameDay(d, today());
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round(differenceInDays(endOfDay(a), startOfDay(b)));
}

export function range(size: number): number[] {
  return Array.from({ length: size }, (_, i) => i);
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return `${text.slice(0, length)}…`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function formatTime(dateOrTime: Date | string): string {
  if (!dateOrTime) return "";
  const d = typeof dateOrTime === "string" ? parseISO(`2000-01-01T${dateOrTime}`) : dateOrTime;
  if (!isValid(d)) return "";
  return format(d, "hh:mm a");
}

export function formatDuration(minutes?: number | null): string {
  const total = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

/** Add days to a YYYY-MM-DD key without timezone drift. */
export function addDaysKey(key: string, amount: number): string {
  const d = parseDateKey(key);
  if (!d) return key;
  return toDateKey(addDays(d, amount));
}

/** Human-friendly date label for a YYYY-MM-DD key. */
export function formatDateKey(key: string, pattern = "MMM d, yyyy"): string {
  const d = parseDateKey(key);
  if (!d) return key;
  return format(d, pattern);
}

/** Whole days from today until a YYYY-MM-DD key (negative = in the past). */
export function daysUntilKey(key: string): number {
  const d = parseDateKey(key);
  if (!d) return 0;
  return Math.round(differenceInDays(d, today()));
}

/** Convert "HH:MM" to minutes since midnight. */
export function timeToMinutes(t: string): number {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** Convert minutes since midnight to "HH:MM". */
export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Debounce helper */
export function debounce<T extends (...args: any[]) => any>(fn: T, wait: number): T {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return ((...args: any[]) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  }) as T;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
