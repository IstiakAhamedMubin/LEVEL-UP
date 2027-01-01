import { useState, useCallback } from "react";
import {
  addDays,
  subDays,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
} from "date-fns";
import { toDateKey } from "@/lib/utils";

export function useDateNav(initialDate: Date = new Date()) {
  const [selected, setSelected] = useState(initialDate);

  const prevDay = useCallback(() => setSelected((d) => subDays(d, 1)), []);
  const nextDay = useCallback(() => setSelected((d) => addDays(d, 1)), []);
  const goToday = useCallback(() => setSelected(new Date()), []);

  return { selected, setSelected, prevDay, nextDay, goToday };
}

/**
 * Month view model. The grid is padded to full weeks (so the 1st always lands
 * under the correct weekday) and navigation uses calendar months, not ±1 day.
 */
export function useMonthView(date: Date = new Date(), weekStart: 0 | 1 = 1) {
  const [view, setView] = useState(startOfMonth(date));

  const monthStart = startOfMonth(view);
  const monthEnd = endOfMonth(view);

  const gridStart = startOfWeek(monthStart, { weekStartsOn: weekStart });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: weekStart });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  const prevMonth = useCallback(() => setView((v) => startOfMonth(subMonths(v, 1))), []);
  const nextMonth = useCallback(() => setView((v) => startOfMonth(addMonths(v, 1))), []);
  const goToday = useCallback(() => setView(startOfMonth(new Date())), []);

  return {
    view,
    monthStart,
    monthEnd,
    days,
    weeks,
    prevMonth,
    nextMonth,
    goToday,
    setView,
    formatMonth: (d: Date) => format(d, "MMMM yyyy"),
    isSameMonth: (d: Date) => isSameMonth(d, view),
    isSameDay: (d: Date) => isSameDay(d, view),
    toDateKey,
  };
}

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Weekday labels rotated so the week starts on `weekStart` (0 = Sunday, 1 = Monday). */
export function getWeekdayLabels(weekStart: 0 | 1): string[] {
  return Array.from({ length: 7 }, (_, i) => WEEKDAY_LABELS[(i + weekStart) % 7]);
}
