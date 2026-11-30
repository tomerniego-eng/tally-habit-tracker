import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { AppData, DEFAULT_SETTINGS, Habit, HabitInput, HabitLog, Reminder, ReminderInput, Settings, TimerSession } from '@/lib/types';
import { effectiveDate, parseDate, periodBounds, validateHabit, isScheduled } from '@/lib/calculations';
import { persistData, readData } from '@/lib/storage';
import { createSampleData } from '@/lib/sampleData';
import { prepareAmount, setArchiveState } from '@/lib/mutations';
import { finishTimerData, pauseTimer, resumeTimer, timeUnit, validateReminder } from '@/lib/phase2';
import { playFeedback } from '@/lib/sounds';
import { QuitData, emptyQuitData } from '@/lib/quitTypes';
import { JournalData, MoodInput, emptyJournalData } from '@/lib/journalTypes';
import { journalMutation, journalTimeline } from '@/lib/journal';
import { addVacation, removeVacation, VacationInput } from '@/lib/vacation';
import { BackupEnvelope, parseBackup, photoUris, restoreData, validateReferences } from '@/lib/backup';
import { prepareBackupPhotos } from '@/lib/backupFiles';
import { configureNumberFormat } from '@/lib/formatting';
import { getLocales } from 'expo-localization';

const emptyData = (): AppData => ({ habits: [], logs: [], settings: { ...DEFAULT_SETTINGS }, quit: emptyQuitData(), journal: emptyJournalData() });
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
interface HabitContextValue extends AppData {
  vacations: NonNullable<AppData['vacations']>;
  saveVacation: (input: VacationInput) => Promise<void>;
  deleteVacation: (id: string) => Promise<void>;
  getSnapshot: () => Promise<AppData>;
  restoreBackup: (backup: BackupEnvelope, mode: 'merge' | 'replace') => Promise<void>;
  completeOnboarding: (inputs: HabitInput[]) => Promise<void>;
  journal: JournalData;
  saveMood: (input: MoodInput, id?: string) => Promise<void>;
  deleteMood: (id: string) => Promise<void>;
  toggleJournalBookmark: (key: string) => Promise<void>;
  setJournalPrompts: (enabled: boolean) => Promise<void>;
  updateQuit: (change: (before: QuitData) => QuitData) => Promise<void>;
  reminders: Reminder[];
  timer: TimerSession | null;
  saveReminder: (habitId: string, input: ReminderInput, id?: string) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  startTimer: (habitId: string, date: string, mode: 'stopwatch' | 'countdown', minutes?: number) => Promise<void>;
  changeTimer: (action: 'pause' | 'resume' | 'finish' | 'discard') => Promise<void>;
  commitTimer: (amount: number, note?: string) => Promise<void>;
  ready: boolean;
  error: string | null;
  today: string;
  refresh: () => Promise<void>;
  saveHabit: (input: HabitInput, id?: string) => Promise<Habit>;
  logAmount: (habitId: string, date: string, amount: number, note?: string, useAsTapAmount?: boolean) => Promise<void>;
  addNote: (habitId: string, date: string, note: string) => Promise<void>;
  setSkipped: (habitId: string, date: string, skipped: boolean) => Promise<void>;
  archiveHabit: (id: string, archived: boolean) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  reorderHabits: (ids: string[]) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearSampleData: () => Promise<void>;
}
const HabitContext = createContext<HabitContextValue | null>(null);
export function HabitProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(effectiveDate());
  const dataRef = useRef<AppData>(data);
  const readyRef = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function enqueue<T>(action: () => Promise<T>): Promise<T> {
    const result = queue.current.then(action);
    queue.current = result.catch(() => undefined);
    return result;
  }
  function publish(next: AppData) {
    configureNumberFormat(next.settings.numberLocale ?? 'system', getLocales()[0]?.languageTag);
    dataRef.current = next;
    setData(next);
    setToday(effectiveDate(new Date(), next.settings.dayEndsAt));
  }
  async function refresh(): Promise<void> {
    await enqueue(async () => {
      try {
        const next = await readData();
        publish(next); setError(null); readyRef.current = true; setReady(true);
      } catch (err) {
        readyRef.current = false;
        setReady(false); setError(err instanceof Error ? err.message : 'Unable to open your local data.');
      }
    });
  }
  useEffect(() => {
    void refresh();
    const updateDate = () => setToday(effectiveDate(new Date(), dataRef.current.settings.dayEndsAt));
    const timer = setInterval(updateDate, 30000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') updateDate(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  function mutate<T>(transform: (before: AppData) => { next: AppData; result: T }): Promise<T> {
    return enqueue(async () => {
      if (!readyRef.current) throw new Error('Your local data is not ready yet.');
      const before = dataRef.current;
      const { next, result } = transform(before);
      await persistData(before, next);
      publish(next);
      return result;
    });
  }
  function getHabit(before: AppData, id: string): Habit {
    const habit = before.habits.find(h => h.id === id);
    if (!habit) throw new Error('This habit no longer exists.');
    return habit;
  }
  function validateLog(before: AppData, id: string, date: string): Habit {
    parseDate(date);
    if (date > effectiveDate(new Date(), before.settings.dayEndsAt)) throw new Error('You can only log today or a past day.');
    const habit = getHabit(before, id);
    if (date < habit.startDate) throw new Error('Choose a date on or after this habit’s start date.');
    if (!isScheduled(habit, date)) throw new Error('This habit is inactive or not scheduled on that date.');
    return habit;
  }
  const saveHabit = (input: HabitInput, id?: string): Promise<Habit> => mutate(before => {
    validateHabit(input);
    if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new Error('Choose a valid habit colour.');
    const existing = id ? getHabit(before, id) : undefined;
    if (existing && before.timer?.habitId === id) throw new Error('Finish or discard this habit’s timer before editing it.');
    if (existing && input.startDate > existing.startDate && before.logs.some(l => l.habitId === id && l.date < input.startDate))
      throw new Error('That start date would hide existing history. Choose an earlier date.');
    const habit: Habit = { ...input, name: input.name.trim(), unit: input.unit.trim(), icon: input.icon.trim() || '🌱',
      id: existing?.id ?? newId(), archived: existing?.archived ?? false, order: existing?.order ?? Math.max(-1, ...before.habits.map(h => h.order)) + 1,
      sample: existing?.sample ?? false, inactivePeriods: existing?.inactivePeriods ?? [] };
    return { next: { ...before, habits: existing ? before.habits.map(h => h.id === id ? habit : h) : [...before.habits, habit] }, result: habit };
  });
  const logAmount = (habitId: string, date: string, amount: number, note = '', useAsTapAmount = false): Promise<void> => mutate(before => {
    const habit = validateLog(before, habitId, date);
    const prepared = prepareAmount(habit, before.logs, date, amount, useAsTapAmount);
    const adjusted = prepared.amount;
    if (habit.type !== 'measure' && adjusted === 0 && !note.trim()) throw new Error(amount < 0 ? 'There is nothing to subtract on this day.' : 'Enter an amount or a note.');
    const { start, end } = periodBounds(date, habit.period, before.settings.weekStartsOn);
    const existing = before.logs.map(l => l.habitId === habitId && l.date >= start && l.date <= end ? { ...l, skipped: false } : l);
    const log: HabitLog = { id: newId(), habitId, date, amount: adjusted, note: note.trim(), skipped: false, createdAt: Date.now(), ...(habit.type === 'measure' ? { reading: true } : {}) };
    return { next: { ...before, habits: before.habits.map(h => h.id === habitId ? prepared.habit : h), logs: [...existing, log] }, result: undefined };
  }).then(() => { void playFeedback(dataRef.current.settings.sounds); });
  const addNote = (habitId: string, date: string, note: string): Promise<void> => mutate(before => {
    validateLog(before, habitId, date);
    if (!note.trim()) throw new Error('Write a note before saving.');
    const log: HabitLog = { id: newId(), habitId, date, amount: 0, note: note.trim(), skipped: false, createdAt: Date.now(), reading: false };
    return { next: { ...before, logs: [...before.logs, log] }, result: undefined };
  });
  const setSkipped = (habitId: string, date: string, skipped: boolean): Promise<void> => mutate(before => {
    const habit = validateLog(before, habitId, date);
    if (habit.type === 'measure') throw new Error('Measure habits do not have completion or skip states.');
    const { start, end } = periodBounds(date, habit.period, before.settings.weekStartsOn);
    const logs = before.logs.map(l => l.habitId === habitId && l.date >= start && l.date <= end ? { ...l, skipped: false } : l);
    if (skipped) logs.push({ id: newId(), habitId, date, amount: 0, note: '', skipped: true, createdAt: Date.now() });
    return { next: { ...before, logs }, result: undefined };
  });
  const archiveHabit = (id: string, archived: boolean): Promise<void> => mutate(before => {
    const habit = getHabit(before, id);
    if (archived && before.timer?.habitId === id) throw new Error('Finish or discard this habit’s timer before archiving it.');
    const nextHabit = setArchiveState(habit, archived, effectiveDate(new Date(), before.settings.dayEndsAt));
    return { next: { ...before, habits: before.habits.map(h => h.id === id ? nextHabit : h) }, result: undefined };
  });
  const deleteHabit = (id: string): Promise<void> => mutate(before => {
    getHabit(before, id);
    return { next: { ...before, habits: before.habits.filter(h => h.id !== id), logs: before.logs.filter(l => l.habitId !== id),
      vacations: (before.vacations ?? []).map(v => ({ ...v, habitIds: v.habitIds.filter(key => key !== id) })).filter(v => v.habitIds.length),
      reminders: (before.reminders ?? []).filter(r => r.habitId !== id), timer: before.timer?.habitId === id ? null : before.timer }, result: undefined };
  });
  const reorderHabits = (ids: string[]): Promise<void> => mutate(before => {
    if (new Set(ids).size !== ids.length) throw new Error('Each habit can appear only once.');
    ids.forEach(id => getHabit(before, id));
    // Reorder a group without changing other groups' positions.
    const slots = before.habits.filter(h => ids.includes(h.id)).map(h => h.order).sort((a,b) => a-b);
    return { next: { ...before, habits: before.habits.map(h => {
      const index = ids.indexOf(h.id);
      return index < 0 ? h : { ...h, order: slots[index] };
    }).sort((a,b) => a.order-b.order) }, result: undefined };
  });
  const updateSettings = (patch: Partial<Settings>): Promise<void> => mutate(before => {
    const settings = { ...before.settings, ...patch };
    if (!Number.isInteger(settings.dayEndsAt) || settings.dayEndsAt < 0 || settings.dayEndsAt >= 1440) throw new Error('Choose a day boundary from 00:00 to 23:59.');
    if (!Number.isInteger(settings.weekStartsOn) || settings.weekStartsOn < 0 || settings.weekStartsOn > 6) throw new Error('Choose a valid week start day.');
    if (!['system', 'light', 'dark'].includes(settings.appearance) || !/^#[0-9a-f]{6}$/i.test(settings.accentColor)) throw new Error('Choose a valid appearance and accent colour.');
    if (!/^[A-Z]{3}$/.test(settings.currency)) throw new Error('Enter a three-letter currency code, such as AUD.');
    if (!['calendar','days','hours','weeks'].includes(settings.quitDefaultFormat) || typeof settings.quotesEnabled !== 'boolean') throw new Error('Choose valid Quit settings.');
    if (!['system','en-AU','en-US','de-DE','fr-FR'].includes(settings.numberLocale ?? 'system')) throw new Error('Choose a valid number format.');
    if ((settings.language ?? 'en') !== 'en') throw new Error('Only English is available in this version.');
    if (typeof settings.backupReminder !== 'boolean' || typeof settings.appLockEnabled !== 'boolean') throw new Error('Choose valid data-safety settings.');
    return { next: { ...before, settings }, result: undefined };
  });
  const loadSampleData = (): Promise<void> => mutate(before => {
    const today = effectiveDate(new Date(), before.settings.dayEndsAt);
    const sample = createSampleData(today, before.settings);
    const personalHabits = before.habits.filter(h => !h.sample);
    const sampleIds = new Set(before.habits.filter(h => h.sample).map(h => h.id));
    const offset = Math.max(-1, ...personalHabits.map(h => h.order)) + 1;
    return { next: { ...before, habits: [...personalHabits, ...sample.habits.map(h => ({ ...h, order: h.order + offset }))],
      vacations: (before.vacations ?? []).map(v => ({ ...v, habitIds: v.habitIds.filter(key => !sampleIds.has(key)) })).filter(v => v.habitIds.length),
      logs: [...before.logs.filter(l => !sampleIds.has(l.habitId)), ...sample.logs],
      reminders: (before.reminders ?? []).filter(r => !sampleIds.has(r.habitId)),
      timer: before.timer && sampleIds.has(before.timer.habitId) ? null : before.timer }, result: undefined };
  });
  const clearSampleData = (): Promise<void> => mutate(before => {
    const ids = new Set(before.habits.filter(h => h.sample).map(h => h.id));
    return { next: { ...before, habits: before.habits.filter(h => !h.sample), logs: before.logs.filter(l => !ids.has(l.habitId)),
      vacations: (before.vacations ?? []).map(v => ({ ...v, habitIds: v.habitIds.filter(key => !ids.has(key)) })).filter(v => v.habitIds.length),
      reminders: (before.reminders ?? []).filter(r => !ids.has(r.habitId)), timer: before.timer && ids.has(before.timer.habitId) ? null : before.timer }, result: undefined };
  });
  const saveReminder = (habitId: string, input: ReminderInput, id?: string): Promise<void> => mutate(before => {
    getHabit(before, habitId); validateReminder(input);
    if (id && !(before.reminders ?? []).some(r => r.id === id && r.habitId === habitId)) throw new Error('That reminder no longer exists.');
    const reminder: Reminder = { ...input, id: id ?? newId(), habitId };
    const reminders = id ? (before.reminders ?? []).map(r => r.id === id ? reminder : r) : [...(before.reminders ?? []), reminder];
    return { next: { ...before, reminders }, result: undefined };
  });
  const deleteReminder = (id: string): Promise<void> => mutate(before => ({
    next: { ...before, reminders: (before.reminders ?? []).filter(r => r.id !== id) }, result: undefined,
  }));
  const startTimer = (habitId: string, date: string, mode: 'stopwatch' | 'countdown', minutes = 20): Promise<void> => mutate(before => {
    const habit = validateLog(before, habitId, date);
    if (!timeUnit(habit.unit)) throw new Error('Timers are available for habits measured in minutes or hours.');
    if (before.timer) throw new Error('Resume, finish or discard your current timer first.');
    if (!['stopwatch', 'countdown'].includes(mode)) throw new Error('Choose a timer type.');
    if (mode === 'countdown' && (!Number.isFinite(minutes * 60000) || minutes <= 0)) throw new Error('Choose a positive countdown duration.');
    const timer: TimerSession = { id: newId(), habitId, date, unit: habit.unit, mode,
      durationMs: mode === 'countdown' ? minutes * 60000 : 0, accumulatedMs: 0, resumedAt: Date.now(), state: 'running' };
    return { next: { ...before, timer }, result: undefined };
  });
  const changeTimer = (action: 'pause' | 'resume' | 'finish' | 'discard'): Promise<void> => mutate(before => {
    if (!before.timer) throw new Error('There is no active timer.');
    const timer = action === 'discard' ? null : action === 'resume' ? resumeTimer(before.timer, Date.now())
      : pauseTimer(before.timer, Date.now(), action === 'finish' || before.timer.state === 'review');
    return { next: { ...before, timer }, result: undefined };
  });
  const commitTimer = (amount: number, note = ''): Promise<void> => mutate(before => {
    return { next: finishTimerData(before, amount, note, Date.now()), result: undefined };
  }).then(() => { void playFeedback(dataRef.current.settings.sounds); });
  const updateQuit = (change: (before: QuitData) => QuitData): Promise<void> => mutate(before => ({
    next: { ...before, quit: change(before.quit ?? emptyQuitData()) }, result: undefined,
  }));
  const saveMood = (input: MoodInput, id?: string): Promise<void> => mutate(before => {
    if (id && !before.journal?.entries.some(e => e.id === id)) throw new Error('This mood entry no longer exists.');
    const journal = journalMutation(before.journal ?? emptyJournalData(), { kind: 'save', input, id: id ?? newId() },
      effectiveDate(new Date(), before.settings.dayEndsAt), Date.now());
    return { next: { ...before, journal }, result: undefined };
  });
  const deleteMood = (id: string): Promise<void> => mutate(before => ({
    next: { ...before, journal: journalMutation(before.journal ?? emptyJournalData(), { kind: 'delete', id }, before.settings ? effectiveDate(new Date(), before.settings.dayEndsAt) : today, Date.now()) }, result: undefined,
  }));
  const toggleJournalBookmark = (key: string): Promise<void> => mutate(before => {
    if (!journalTimeline(before).some(e => e.key === key)) throw new Error('This journal item no longer exists.');
    return { next: { ...before, journal: journalMutation(before.journal ?? emptyJournalData(), { kind: 'bookmark', key }, today, Date.now()) }, result: undefined };
  });
  const setJournalPrompts = (enabled: boolean): Promise<void> => mutate(before => ({
    next: { ...before, journal: journalMutation(before.journal ?? emptyJournalData(), { kind: 'prompts', enabled }, today, Date.now()) }, result: undefined,
  }));
  const saveVacation = (input: VacationInput): Promise<void> => mutate(before => ({
    next: addVacation(before, input, newId(), Date.now()), result: undefined,
  }));
  const deleteVacation = (id: string): Promise<void> => mutate(before => ({
    next: removeVacation(before, id), result: undefined,
  }));
  const getSnapshot = (): Promise<AppData> => enqueue(async () => {
    if (!readyRef.current) throw new Error('Your local data is not ready yet.');
    return JSON.parse(JSON.stringify(dataRef.current)) as AppData;
  });
  const restoreBackup = (backup: BackupEnvelope, mode: 'merge' | 'replace'): Promise<void> => enqueue(async () => {
    if (!readyRef.current) throw new Error('Your local data is not ready yet.');
    const valid = parseBackup(JSON.stringify(backup));
    const candidate = restoreData(dataRef.current, valid.data, mode);
    validateReferences(candidate);
    const needed = new Set(photoUris(candidate).filter(uri => uri.startsWith('backup-photo:')));
    const prepared = await prepareBackupPhotos(valid, needed);
    let next = candidate;
    try {
      const before = dataRef.current;
      next = restoreData(before, prepared.data, mode);
      validateReferences(next);
      await persistData(before, next);
    } catch (error) { prepared.discard(); throw error; }
    // Once committed, never discard photo files if a UI publication fails.
    publish(next);
  });
  const completeOnboarding = (inputs: HabitInput[]): Promise<void> => mutate(before => {
    inputs.forEach(validateHabit);
    const names = new Set(before.habits.map(h => h.name.toLowerCase()));
    const offset = Math.max(-1, ...before.habits.map(h => h.order)) + 1;
    const starters: Habit[] = [];
    for (const input of inputs) {
      if (names.has(input.name.trim().toLowerCase())) continue;
      names.add(input.name.trim().toLowerCase());
      starters.push({ ...input, id: newId(), archived: false, inactivePeriods: [], order: offset + starters.length, sample: false });
    }
    return { next: { ...before, habits: [...before.habits, ...starters], settings: { ...before.settings, onboardingCompleted: true } }, result: undefined };
  });
  return <HabitContext.Provider value={{ ...data, reminders: data.reminders ?? [], timer: data.timer ?? null, updateQuit,
    vacations: data.vacations ?? [], saveVacation, deleteVacation, getSnapshot, restoreBackup, completeOnboarding,
    journal: data.journal ?? emptyJournalData(), saveMood, deleteMood, toggleJournalBookmark, setJournalPrompts,
    ready, error, today, refresh, saveHabit, logAmount, addNote,
    setSkipped, archiveHabit, deleteHabit, reorderHabits, updateSettings, loadSampleData, clearSampleData,
    saveReminder, deleteReminder, startTimer, changeTimer, commitTimer }}>{children}</HabitContext.Provider>;
}
export function useHabits(): HabitContextValue {
  const value = useContext(HabitContext);
  if (!value) throw new Error('useHabits must be used inside HabitProvider.');
  return value;
}
export function useHabitSettings(): Settings {
  return useContext(HabitContext)?.settings ?? DEFAULT_SETTINGS;
}
