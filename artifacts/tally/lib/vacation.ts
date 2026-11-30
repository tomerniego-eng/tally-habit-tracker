import { addDays, parseDate } from './calculations';
import type { AppData, Vacation } from './types';

export interface VacationInput { start: string; end: string; habitIds: string[] }
export function addVacation(data: AppData, input: VacationInput, id: string, now: number): AppData {
  parseDate(input.start); parseDate(input.end);
  if (input.end < input.start) throw new Error('The end date must be on or after the start date.');
  if (!input.habitIds.length) throw new Error('Select at least one habit to pause.');
  if (new Set(input.habitIds).size !== input.habitIds.length) throw new Error('Select each habit only once.');
  if (input.habitIds.some(key => !data.habits.some(h => h.id === key && !h.archived))) throw new Error('Choose active habits to pause.');
  if ((data.vacations ?? []).some(v => v.start === input.start && v.end === input.end && v.habitIds.some(key => input.habitIds.includes(key))))
    throw new Error('One of these habits already has a pause for these exact dates.');
  if (data.timer && input.habitIds.includes(data.timer.habitId) && data.timer.date >= input.start && data.timer.date <= input.end)
    throw new Error('Finish or discard the timer for this habit before pausing those dates.');
  const vacation: Vacation = { ...input, habitIds: [...input.habitIds], id, createdAt: now };
  return { ...data, vacations: [...(data.vacations ?? []), vacation], habits: data.habits.map(h => input.habitIds.includes(h.id)
    ? { ...h, inactivePeriods: [...(h.inactivePeriods ?? []), { start: input.start, end: addDays(input.end, 1), reason: 'vacation' as const }] } : h) };
}
export function removeVacation(data: AppData, id: string): AppData {
  const vacation = data.vacations?.find(v => v.id === id);
  if (!vacation) throw new Error('This pause no longer exists.');
  return { ...data, vacations: data.vacations!.filter(v => v.id !== id), habits: data.habits.map(h => {
    if (!vacation.habitIds.includes(h.id)) return h;
    // Remove only this pause, leaving overlapping pauses and archive history intact.
    const index = (h.inactivePeriods ?? []).findIndex(p => p.reason === 'vacation' && p.start === vacation.start && p.end === addDays(vacation.end, 1));
    return { ...h, inactivePeriods: (h.inactivePeriods ?? []).filter((_, i) => i !== index) };
  }) };
}
