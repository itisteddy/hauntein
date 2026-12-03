import { create } from 'zustand';
import type { Checkin, Hunger } from '../domain/cycle';
import { eatenForDay } from '../domain/ghost';
import { add } from '../domain/interval';
import {
  mealProtein,
  toDayLogs,
  type FoodItem,
  type LoggedMeal,
  type Settings,
} from '../domain/model';
import { mealEffect, type MealEffect } from '../domain/reaction';
import type { CuratedFood } from '../domain/suggest';
import type { PortionChoice } from '../domain/tighten';
import { localDateOf } from '../services/clock';
import {
  createMemoryStorage,
  deleteAll,
  exportAll,
  openStorage,
  type Storage,
} from '../services/db';
import type { ErrorCode } from '../services/contracts';
import { ServiceError, type Fallback } from '../services/errors';
import { prepareImage } from '../services/image';
import { findMatches, type Match } from '../services/match';
import { demoWeekVariant, isDemoMode } from '../services/mode';
import { analyzeMeal } from '../services/vision';
import type { FoodCandidate } from '../services/contracts';
import {
  draftFromCandidate,
  draftFromMatch,
  mealFrom,
  newId,
  toFoodItem,
  type DraftItem,
} from './draft';

export type Screen = 'today' | 'week' | 'settings' | 'about' | 'review';

/** Transient, never saved or exported. `seq` changes on every log so the animation replays. */
export interface Reaction {
  seq: number;
  effect: MealEffect;
  target: number;
  /** LOW end of today's eaten protein after the meal. */
  lowAfter: number;
}

export interface DraftError {
  message: string;
  fallbacks: Fallback[];
  code?: ErrorCode;
  retryAfter?: number;
  canRetry: boolean;
}

export interface Draft {
  status: 'loading' | 'ready' | 'error';
  /** True when the photo went to the live vision service (shows the free-tier notice). */
  live: boolean;
  items: DraftItem[];
  error?: DraftError;
  /** Set when saving the meal failed. The draft stays open so nothing typed is lost. */
  saveError?: string;
}

interface AppState {
  ready: boolean;
  demo: boolean;
  memoryFallback: boolean;
  today: string;
  settings: Settings | null;
  meals: LoggedMeal[];
  checkins: Checkin[];
  screen: Screen;
  draft: Draft | null;
  lastReaction: Reaction | null;

  init(): Promise<void>;
  go(screen: Screen): void;
  dismissReaction(): void;
  completeOnboarding(settings: Settings): Promise<void>;
  saveSettings(patch: Partial<Settings>): Promise<void>;
  addMeal(items: FoodItem[]): Promise<void>;
  removeMeal(id: string): Promise<void>;
  setCheckin(hunger: Hunger): Promise<void>;
  acceptSuggestion(foods: readonly CuratedFood[]): Promise<void>;
  exportJson(): Promise<string>;
  deleteEverything(): Promise<void>;

  startPhoto(file: File): Promise<void>;
  retryPhoto(): Promise<void>;
  startSample(id: string): Promise<void>;
  startManual(): void;
  cancelDraft(): void;
  patchDraftItem(id: string, patch: Partial<DraftItem>): void;
  setChoice(id: string, choice: PortionChoice | null): void;
  removeDraftItem(id: string): void;
  addDraftFood(match: Match, grams: number): void;
  chooseMatch(id: string, match: Match): void;
  searchMatch(id: string, query: string): Promise<void>;
  confirmDraft(): Promise<void>;
}

let storage: Storage = createMemoryStorage();
let initPromise: Promise<void> | null = null;
let lastFile: File | null = null;
let reactionSeq = 0;

const GENERIC_ERROR: DraftError = {
  message:
    "Boo couldn't read that file. Try again with a different photo, or add the meal by hand.",
  fallbacks: ['manual'],
  canRetry: false,
};

const SAVE_ERROR =
  "Boo couldn't save this meal on your device. Try again in a moment. If it keeps failing, your browser may be blocking storage, so try a normal window.";

function toDraftError(e: unknown): DraftError {
  if (e instanceof ServiceError) {
    const retryable = ![
      'NOT_CONFIGURED',
      'TOO_LARGE',
      'BAD_REQUEST',
      'METHOD_NOT_ALLOWED',
      'DAILY_LIMIT',
      'UNAVAILABLE',
    ].includes(e.code);
    return {
      message: e.message,
      fallbacks: e.fallbacks,
      code: e.code,
      retryAfter: e.retryAfter,
      canRetry: retryable,
    };
  }
  return GENERIC_ERROR;
}

export const useApp = create<AppState>((set, get) => {
  const patchDraft = (fn: (d: Draft) => Draft) =>
    set((s) => (s.draft ? { draft: fn(s.draft) } : {}));
  const patchItem = (id: string, fn: (i: DraftItem) => DraftItem) =>
    patchDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? fn(i) : i)) }));

  async function resolveMatches(items: DraftItem[]) {
    const demo = get().demo;
    await Promise.all(
      items.map(async (item) => {
        try {
          const matches = await findMatches(item.label, demo);
          patchItem(item.id, (i) =>
            matches.length === 0
              ? { ...i, matchState: 'none' }
              : { ...i, match: matches[0], alternatives: matches, matchState: 'ok' },
          );
        } catch {
          patchItem(item.id, (i) => ({ ...i, matchState: 'error' }));
        }
      }),
    );
  }

  async function openCandidates(candidates: FoodCandidate[], live: boolean) {
    const items = candidates.map(draftFromCandidate);
    set({ draft: { status: 'ready', live, items }, screen: 'review' });
    await resolveMatches(items);
  }

  async function logMeal(items: FoodItem[]) {
    const now = new Date();
    const meal = mealFrom(items, now, localDateOf(now));
    await storage.putMeal(meal);
    reactionSeq += 1;
    set((s) => {
      const day = meal.localDate;
      const target = s.settings?.targetGrams;
      let lastReaction: Reaction | null = null;
      if (target !== undefined && !s.settings?.pauseTracking) {
        const before = eatenForDay(toDayLogs(s.meals), day);
        const after = add(before, mealProtein(meal));
        lastReaction = {
          seq: reactionSeq,
          effect: mealEffect(before, after, target),
          target,
          lowAfter: after.lo,
        };
      }
      return { meals: [...s.meals, meal], today: day, lastReaction };
    });
  }

  return {
    ready: false,
    demo: false,
    memoryFallback: false,
    today: localDateOf(),
    settings: null,
    meals: [],
    checkins: [],
    screen: 'today',
    draft: null,
    lastReaction: null,

    init() {
      initPromise ??= (async () => {
        const today = localDateOf();
        if (isDemoMode()) {
          storage = createMemoryStorage();
          const { buildDemoData } = await import('../demo/seed');
          const seed = buildDemoData(today, demoWeekVariant());
          await storage.putSettings(seed.settings);
          for (const m of seed.meals) await storage.putMeal(m);
          for (const c of seed.checkins) await storage.putCheckin(c);
          set({ ready: true, demo: true, today, ...seed });
          return;
        }
        const opened = await openStorage();
        storage = opened.store;
        const [settings, meals, checkins] = await Promise.all([
          storage.getSettings(),
          storage.listMeals(),
          storage.listCheckins(),
        ]);
        set({
          ready: true,
          demo: false,
          memoryFallback: opened.fellBack,
          today,
          settings,
          meals,
          checkins,
        });
      })();
      return initPromise;
    },

    go(screen) {
      set({ screen, draft: null, today: localDateOf(), lastReaction: null });
    },

    dismissReaction() {
      set({ lastReaction: null });
    },

    async completeOnboarding(settings) {
      await storage.putSettings(settings);
      set({ settings, screen: 'today' });
    },

    async saveSettings(patch) {
      const cur = get().settings;
      if (!cur) return;
      const next = { ...cur, ...patch };
      set({ settings: next }); // update the screen first so controls respond at once
      await storage.putSettings(next);
    },

    addMeal: logMeal,

    async removeMeal(id) {
      await storage.deleteMeal(id);
      set((s) => ({ meals: s.meals.filter((m) => m.id !== id), lastReaction: null }));
    },

    async setCheckin(hunger) {
      const c: Checkin = { localDate: localDateOf(), hunger };
      set((s) => ({
        today: c.localDate,
        checkins: [...s.checkins.filter((x) => x.localDate !== c.localDate), c],
      }));
      await storage.putCheckin(c);
    },

    async acceptSuggestion(foods) {
      const items: FoodItem[] = foods.map((f) => ({
        id: newId(),
        label: f.name,
        fdcId: f.fdcId,
        fdcDescription: f.name,
        proteinPer100g: f.proteinPer100g,
        portionG: f.portionG,
        source: 'suggestion',
      }));
      await logMeal(items);
    },

    async exportJson() {
      return JSON.stringify(await exportAll(storage), null, 2);
    },

    async deleteEverything() {
      await deleteAll(storage);
      if (get().demo) {
        globalThis.location.assign(globalThis.location.pathname);
        return;
      }
      set({
        settings: null,
        meals: [],
        checkins: [],
        screen: 'today',
        draft: null,
        lastReaction: null,
      });
    },

    async startPhoto(file) {
      lastFile = file;
      const demo = get().demo;
      set({ draft: { status: 'loading', live: !demo, items: [] }, screen: 'review' });
      try {
        const image = demo ? file : await prepareImage(file);
        const candidates = await analyzeMeal(image, { demo });
        await openCandidates(candidates, !demo);
      } catch (e) {
        set({ draft: { status: 'error', live: !demo, items: [], error: toDraftError(e) } });
      }
    },

    async retryPhoto() {
      if (lastFile) await get().startPhoto(lastFile);
    },

    async startSample(id) {
      const { SAMPLE_MEALS } = await import('../demo/samples');
      const sample = SAMPLE_MEALS.find((m) => m.id === id);
      if (sample) await openCandidates(sample.items, false);
    },

    startManual() {
      set({ draft: { status: 'ready', live: false, items: [] }, screen: 'review' });
    },

    cancelDraft() {
      set({ draft: null, screen: 'today' });
    },

    patchDraftItem(id, patch) {
      patchItem(id, (i) => ({ ...i, ...patch }));
    },

    setChoice(id, choice) {
      patchItem(id, (i) => ({ ...i, choice }));
    },

    removeDraftItem(id) {
      patchDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    },

    addDraftFood(match, grams) {
      patchDraft((d) => ({ ...d, items: [...d.items, draftFromMatch(match, grams)] }));
    },

    chooseMatch(id, match) {
      patchItem(id, (i) => ({ ...i, match, matchState: 'ok' }));
    },

    async searchMatch(id, query) {
      patchItem(id, (i) => ({ ...i, matchState: 'pending' }));
      try {
        const matches = await findMatches(query, get().demo);
        patchItem(id, (i) =>
          matches.length === 0
            ? {
                ...i,
                matchState: i.match ? 'ok' : 'none',
                note: `No USDA records matched "${query}". Try a simpler name, or pick a food from the list.`,
              }
            : { ...i, alternatives: matches, match: matches[0], matchState: 'ok', note: undefined },
        );
      } catch {
        patchItem(id, (i) => ({
          ...i,
          matchState: i.match ? 'ok' : 'error',
          note: "The search didn't work just now. Try again in a moment, or pick a food from the list.",
        }));
      }
    },

    async confirmDraft() {
      const d = get().draft;
      if (!d) return;
      const items = d.items.map(toFoodItem).filter((i): i is FoodItem => i !== null);
      if (items.length === 0 || items.length !== d.items.length) return;
      try {
        await logMeal(items);
      } catch {
        patchDraft((x) => ({ ...x, saveError: SAVE_ERROR }));
        return;
      }
      set({ draft: null, screen: 'today' });
    },
  };
});
