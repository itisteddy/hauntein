import type Dexie from 'dexie';
import type { EntityTable } from 'dexie';
import { z } from 'zod';
import type { Checkin } from '../domain/cycle';
import type { LoggedMeal, Settings } from '../domain/model';

/** Table-level storage. Two implementations: IndexedDB (Dexie) and an in-memory fallback. */
export interface Storage {
  readonly kind: 'indexeddb' | 'memory';
  getSettings(): Promise<Settings | null>;
  putSettings(s: Settings): Promise<void>;
  listMeals(): Promise<LoggedMeal[]>;
  putMeal(m: LoggedMeal): Promise<void>;
  deleteMeal(id: string): Promise<void>;
  listCheckins(): Promise<Checkin[]>;
  putCheckin(c: Checkin): Promise<void>;
  /** Remove every row of every table. */
  clearAll(): Promise<void>;
}

export const EXPORT_VERSION = 1;

const interval = z.object({ lo: z.number().finite().min(0), hi: z.number().finite().min(0) });
const weekday = z.number().int().min(0).max(6);
const tag = z.enum(['dairy', 'meat', 'fish', 'egg', 'soy', 'nuts', 'gluten', 'plant']);
const target = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('preset'),
    grams: z.union([z.literal(80), z.literal(100), z.literal(120)]),
  }),
  z.object({ kind: z.literal('custom'), grams: z.number(), weightKg: z.number().optional() }),
  z.object({ kind: z.literal('perKg'), gPerKg: z.number(), weightKg: z.number() }),
  z.object({ kind: z.literal('clinician'), grams: z.number() }),
]);
const settingsSchema = z.object({
  id: z.literal('singleton'),
  acknowledgedDisclaimerAt: z.string(),
  cadence: z.enum(['weekly', 'daily', 'undisclosed']),
  doseWeekday: weekday.optional(),
  target: target.optional(),
  targetGrams: z.number().finite().optional(),
  kidneyFlag: z.boolean(),
  weightKg: z.number().finite().optional(),
  excluded: z.array(tag),
  pauseTracking: z.boolean(),
  demo: z.boolean(),
});
const foodItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  fdcId: z.number().int().positive().nullable(),
  fdcDescription: z.string(),
  proteinPer100g: z.number().finite().min(0),
  portionG: interval,
  confidence: z.number().finite().optional(),
  source: z.enum(['vision', 'manual', 'suggestion']),
});
const mealSchema = z.object({
  id: z.string(),
  at: z.string(),
  localDate: z.string(),
  items: z.array(foodItemSchema),
});
const checkinSchema = z.object({
  localDate: z.string(),
  hunger: z.enum(['less', 'usual', 'more']),
});

export const exportSchema = z.object({
  app: z.literal('hauntein'),
  version: z.literal(EXPORT_VERSION),
  settings: settingsSchema.nullable(),
  meals: z.array(mealSchema),
  checkins: z.array(checkinSchema),
});
export type ExportData = z.infer<typeof exportSchema>;

/** All stored data as a plain object (meals ordered by time, then id; check-ins by date). */
export async function exportAll(store: Storage): Promise<ExportData> {
  const [settings, meals, checkins] = await Promise.all([
    store.getSettings(),
    store.listMeals(),
    store.listCheckins(),
  ]);
  return { app: 'hauntein', version: EXPORT_VERSION, settings, meals, checkins };
}

/** Replace everything in `store` with `data`. Throws a ZodError when `data` is not an export. */
export async function importAll(store: Storage, data: unknown): Promise<void> {
  const parsed = exportSchema.parse(data) as ExportData;
  await store.clearAll();
  if (parsed.settings) await store.putSettings(parsed.settings as Settings);
  for (const m of parsed.meals) await store.putMeal(m as LoggedMeal);
  for (const c of parsed.checkins) await store.putCheckin(c as Checkin);
}

/** Erase every table. */
export async function deleteAll(store: Storage): Promise<void> {
  await store.clearAll();
}

const byTime = (a: LoggedMeal, b: LoggedMeal) =>
  a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const byDate = (a: Checkin, b: Checkin) =>
  a.localDate < b.localDate ? -1 : a.localDate > b.localDate ? 1 : 0;

export function createMemoryStorage(): Storage {
  let settings: Settings | null = null;
  const meals = new Map<string, LoggedMeal>();
  const checkins = new Map<string, Checkin>();
  return {
    kind: 'memory',
    getSettings: async () => (settings ? structuredClone(settings) : null),
    putSettings: async (s) => void (settings = structuredClone(s)),
    listMeals: async () => structuredClone([...meals.values()]).sort(byTime),
    putMeal: async (m) => void meals.set(m.id, structuredClone(m)),
    deleteMeal: async (id) => void meals.delete(id),
    listCheckins: async () => structuredClone([...checkins.values()]).sort(byDate),
    putCheckin: async (c) => void checkins.set(c.localDate, structuredClone(c)),
    clearAll: async () => {
      settings = null;
      meals.clear();
      checkins.clear();
    },
  };
}

interface HauntDb extends Dexie {
  settings: EntityTable<Settings, 'id'>;
  meals: EntityTable<LoggedMeal, 'id'>;
  checkins: EntityTable<Checkin, 'localDate'>;
}

/** IndexedDB storage. Opens the database; rejects when IndexedDB is unavailable. */
export async function createDexieStorage(name = 'hauntein'): Promise<Storage> {
  // Loaded on demand: Demo Mode and the first paint do not need IndexedDB.
  const { default: DexieCtor } = await import('dexie');
  const db = new DexieCtor(name) as HauntDb;
  db.version(1).stores({ settings: 'id', meals: 'id, localDate, at', checkins: 'localDate' });
  await db.open();
  return {
    kind: 'indexeddb',
    getSettings: async () => (await db.settings.get('singleton')) ?? null,
    putSettings: async (s) => void (await db.settings.put(s)),
    listMeals: async () => (await db.meals.toArray()).sort(byTime),
    putMeal: async (m) => void (await db.meals.put(m)),
    deleteMeal: async (id) => db.meals.delete(id),
    listCheckins: async () => (await db.checkins.toArray()).sort(byDate),
    putCheckin: async (c) => void (await db.checkins.put(c)),
    clearAll: () =>
      db.transaction('rw', db.settings, db.meals, db.checkins, async () => {
        await Promise.all([db.settings.clear(), db.meals.clear(), db.checkins.clear()]);
      }),
  };
}

export interface OpenedStorage {
  store: Storage;
  /** True when IndexedDB failed and logs live in memory only. The UI shows a banner. */
  fellBack: boolean;
}

export const PRIVATE_MODE_BANNER =
  "This browser isn't letting Hauntein save on this device, which often happens in private browsing, so logs are lost when you close the page. Reloading won't help. Open Hauntein in a normal window to keep your logs.";

/** Open IndexedDB, or fall back to memory with `fellBack: true`. */
export async function openStorage(): Promise<OpenedStorage> {
  try {
    return { store: await createDexieStorage(), fellBack: false };
  } catch {
    return { store: createMemoryStorage(), fellBack: true };
  }
}
