import * as SQLite from 'expo-sqlite';
import { AppData, DEFAULT_SETTINGS, Habit, HabitLog, Settings } from './types';
import { effectiveDate } from './calculations';
import { upgradeData } from './mutations';
import { emptyQuitData } from './quitTypes';
import { emptyJournalData } from './journalTypes';
let database: Promise<SQLite.SQLiteDatabase> | undefined;
const MIGRATIONS: ((db: SQLite.SQLiteDatabase) => Promise<void>)[] = [
  async db => { await db.execAsync(`CREATE TABLE habits (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
   CREATE TABLE logs (id TEXT PRIMARY KEY NOT NULL, habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
     date TEXT NOT NULL, amount REAL NOT NULL, note TEXT NOT NULL DEFAULT '', skipped INTEGER NOT NULL DEFAULT 0, created_at REAL NOT NULL);
   CREATE INDEX logs_habit_date ON logs(habit_id, date);
   CREATE TABLE preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`); },
  async db => {
    const preference = await db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'settings'");
    const settings = { ...DEFAULT_SETTINGS, ...(preference ? JSON.parse(preference.value) as Settings : {}) };
    const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM habits');
    const next = upgradeData({ habits: rows.map(row => JSON.parse(row.data) as Habit), logs: [], settings },
      effectiveDate(new Date(), settings.dayEndsAt));
    for (const habit of next.habits) await db.runAsync('UPDATE habits SET data = ? WHERE id = ?', JSON.stringify(habit), habit.id);
  },
  async db => {
    await db.runAsync("INSERT OR IGNORE INTO preferences(key,value) VALUES ('phase2',?)", JSON.stringify({ reminders: [], timer: null }));
  },
  async db => {
    await db.runAsync("INSERT OR IGNORE INTO preferences(key,value) VALUES ('phase3',?)", JSON.stringify(emptyQuitData()));
  },
  async db => {
    // Nullable marker leaves every pre-Phase-4 log exactly as it was.
    await db.execAsync('ALTER TABLE logs ADD COLUMN reading INTEGER');
    await db.runAsync("INSERT OR IGNORE INTO preferences(key,value) VALUES ('phase4',?)", JSON.stringify(emptyJournalData()));
  },
];
async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('tally.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version > MIGRATIONS.length) throw new Error('This data was saved by a newer Tally version. Update the app before opening it.');
  for (let i = version; i < MIGRATIONS.length; i++) {
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[i](db);
      await db.execAsync(`PRAGMA user_version = ${i + 1}`);
    });
  }
  return db;
}
function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!database) database = openDatabase().catch(error => { database = undefined; throw error; });
  return database;
}
export async function readData(): Promise<AppData> {
  const db = await getDatabase();
  const [habitRows, logRows, preference, phase2, phase3, phase4, phase5] = await Promise.all([
    db.getAllAsync<{ data: string }>('SELECT data FROM habits'),
    db.getAllAsync<{ id: string; habit_id: string; date: string; amount: number; note: string; skipped: number; created_at: number; reading: number | null }>('SELECT * FROM logs ORDER BY created_at'),
    db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'settings'"),
    db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'phase2'"),
    db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'phase3'"),
    db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'phase4'"),
    db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'phase5'"),
  ]);
  const savedSettings = preference ? JSON.parse(preference.value) as Settings : null;
  return {
    habits: habitRows.map(row => JSON.parse(row.data) as Habit).sort((a,b) => a.order - b.order),
    logs: logRows.map(row => ({ id: row.id, habitId: row.habit_id, date: row.date, amount: row.amount,
      note: row.note, skipped: !!row.skipped, createdAt: row.created_at, ...(row.reading === null ? {} : { reading: !!row.reading }) })),
    settings: { ...DEFAULT_SETTINGS, ...savedSettings,
      onboardingCompleted: savedSettings?.onboardingCompleted ?? !!(preference || habitRows.length || logRows.length
        || (phase3 && JSON.parse(phase3.value).trackers?.length) || (phase4 && JSON.parse(phase4.value).entries?.length)) },
    reminders: phase2 ? JSON.parse(phase2.value).reminders ?? [] : [],
    timer: phase2 ? JSON.parse(phase2.value).timer ?? null : null,
    quit: { ...emptyQuitData(), ...(phase3 ? JSON.parse(phase3.value) : {}) },
    journal: { ...emptyJournalData(), ...(phase4 ? JSON.parse(phase4.value) : {}) },
    vacations: phase5 ? JSON.parse(phase5.value).vacations ?? [] : [],
  };
}
export async function persistData(before: AppData, after: AppData): Promise<void> {
  const db = await getDatabase();
  const oldHabits = new Map(before.habits.map(h => [h.id, JSON.stringify(h)]));
  const oldLogs = new Map(before.logs.map(l => [l.id, JSON.stringify(l)]));
  const habitIds = new Set(after.habits.map(h => h.id));
  const logIds = new Set(after.logs.map(l => l.id));
  await db.withTransactionAsync(async () => {
    for (const log of before.logs) if (!logIds.has(log.id)) await db.runAsync('DELETE FROM logs WHERE id = ?', log.id);
    for (const habit of before.habits) if (!habitIds.has(habit.id)) await db.runAsync('DELETE FROM habits WHERE id = ?', habit.id);
    for (const habit of after.habits) {
      const json = JSON.stringify(habit);
      if (oldHabits.get(habit.id) !== json) await db.runAsync(
        'INSERT INTO habits(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', habit.id, json);
    }
    for (const log of after.logs) if (oldLogs.get(log.id) !== JSON.stringify(log)) await db.runAsync(
      `INSERT INTO logs(id,habit_id,date,amount,note,skipped,created_at,reading) VALUES (?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET habit_id = excluded.habit_id, amount = excluded.amount, note = excluded.note, skipped = excluded.skipped, date = excluded.date, created_at = excluded.created_at, reading = excluded.reading`,
      log.id, log.habitId, log.date, log.amount, log.note, log.skipped ? 1 : 0, log.createdAt, log.reading === undefined ? null : log.reading ? 1 : 0);
    if (JSON.stringify(before.settings) !== JSON.stringify(after.settings)) await db.runAsync(
      "INSERT INTO preferences(key,value) VALUES ('settings',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      JSON.stringify(after.settings));
    const state = (data: AppData) => JSON.stringify({ reminders: data.reminders ?? [], timer: data.timer ?? null });
    if (state(before) !== state(after)) await db.runAsync(
      "INSERT INTO preferences(key,value) VALUES ('phase2',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", state(after));
    if (JSON.stringify(before.quit ?? emptyQuitData()) !== JSON.stringify(after.quit ?? emptyQuitData())) await db.runAsync(
      "INSERT INTO preferences(key,value) VALUES ('phase3',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(after.quit ?? emptyQuitData()));
    if (JSON.stringify(before.journal ?? emptyJournalData()) !== JSON.stringify(after.journal ?? emptyJournalData())) await db.runAsync(
      "INSERT INTO preferences(key,value) VALUES ('phase4',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(after.journal ?? emptyJournalData()));
    if (JSON.stringify(before.vacations ?? []) !== JSON.stringify(after.vacations ?? [])) await db.runAsync(
      "INSERT INTO preferences(key,value) VALUES ('phase5',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify({ vacations: after.vacations ?? [] }));
  });
}
