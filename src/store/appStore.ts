import { create } from 'zustand';
import i18n, { detectLang } from '../lib/i18n';
import type {
  AwardImage,
  Lang,
  LogSource,
  NormalizedQSO,
  Orientation,
  ParseNotice,
  TzMode,
  WrappedData,
  WrappedWindow,
} from '../types';
import { makeCustomWindow, makeYearWindow } from '../lib/stats';
import { acceptLogAsync, computeWindowAsync } from '../lib/workerClient';
import { clearWavelogSession } from '../lib/wavelog';
import { clearLotwSession } from '../lib/lotw';
import { restoreAward } from '../lib/awards';
import {
  forgetAward,
  loadPersistedAwards,
  loadSession,
  persistAward,
  saveSession,
} from '../lib/persistence';

export type Route = 'home' | 'wrapped' | 'insights';
export type NoticeType = 'info' | 'success' | 'error';

export interface Notice {
  id: number;
  type: NoticeType;
  key: string;
  params?: Record<string, unknown>;
}

export interface AwardPatch {
  year?: number | null;
  captionZh?: string;
  captionEn?: string;
}

interface AcceptLogOptions {
  source: LogSource;
  name: string;
  notices?: ParseNotice[];
  preferredYear?: number;
}

interface AppState {
  booted: boolean;
  bootError: string | null;
  route: Route;
  lang: Lang;
  displayTz: TzMode;
  localYearBucket: boolean;
  orientation: Orientation;

  allQsos: NormalizedQSO[];
  source: LogSource;
  logName: string;
  years: number[];
  selectedYear: number | null;
  wrappedWindow: WrappedWindow | null;
  data: WrappedData | null;
  logNotices: ParseNotice[];

  awards: AwardImage[];
  awardsDialogOpen: boolean;
  awardsDialogMode: 'landing' | 'player';
  pendingSceneId: string | null;
  awardsVersion: number;

  notice: Notice | null;

  bootstrap: () => Promise<void>;
  setRoute: (route: Route) => void;
  navigate: (route: Route) => void;
  setLang: (lang: Lang) => void;
  setDisplayTz: (mode: TzMode) => Promise<void>;
  setLocalYearBucket: (value: boolean) => Promise<void>;
  setOrientation: (value: Orientation) => void;

  acceptLog: (qsos: NormalizedQSO[], opts: AcceptLogOptions) => Promise<number | null>;
  selectYear: (year: number) => Promise<boolean>;
  applyCustomWindow: (startDate: string, endDate: string) => Promise<boolean>;
  backToYear: () => Promise<void>;

  addAwards: (items: AwardImage[]) => void;
  removeAward: (id: string) => void;
  updateAward: (id: string, patch: AwardPatch) => void;
  openAwardsDialog: (mode: 'landing' | 'player') => void;
  closeAwardsDialog: (jumpToAwards?: boolean) => void;
  consumePendingScene: () => void;

  notify: (type: NoticeType, key: string, params?: Record<string, unknown>) => void;
  clearNotice: () => void;
}

function routeFromHash(hash = window.location.hash): Route {
  if (hash.startsWith('#/wrapped')) return 'wrapped';
  if (hash.startsWith('#/insights')) return 'insights';
  return 'home';
}

function hashForRoute(route: Route): string {
  if (route === 'wrapped') return '#/wrapped';
  if (route === 'insights') return '#/insights';
  return '#/';
}

const initialTz: TzMode = 'utc';

/** Follow the screen's aspect ratio, not a fixed width threshold. */
function readViewportOrientation(): Orientation {
  if (typeof window === 'undefined') return 'portrait';
  try {
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait';
    }
  } catch {
    // fall through to dimensions
  }
  return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
}

const initialOrientation: Orientation = readViewportOrientation();

/** Snapshot everything needed to rebuild the current wrapped view locally. */
function persistCurrentSession(state: AppState): void {
  if (!state.allQsos.length || !state.wrappedWindow || !state.data) return;
  void saveSession({
    allQsos: state.allQsos,
    source: state.source,
    logName: state.logName,
    selectedYear: state.selectedYear,
    wrappedWindow: state.wrappedWindow,
    displayTz: state.displayTz,
    localYearBucket: state.localYearBucket,
    logNotices: state.logNotices,
  });
}

export const useAppStore = create<AppState>((set, get) => {
  // Log/statistics work runs in a Web Worker. `currentLogId` points at the
  // worker's cached copy; `computeSeq` discards out-of-order responses.
  let logSeq = 0;
  let currentLogId = 0;
  let computeSeq = 0;
  let bootPromise: Promise<void> | null = null;

  return {
    booted: false,
    bootError: null,
    route: typeof window !== 'undefined' ? routeFromHash() : 'home',
    lang: detectLang(),
    displayTz: initialTz,
    localYearBucket: false,
    orientation: initialOrientation,

    allQsos: [],
    source: 'file',
    logName: '',
    years: [],
    selectedYear: null,
    wrappedWindow: null,
    data: null,
    logNotices: [],

    awards: [],
    awardsDialogOpen: false,
    awardsDialogMode: 'landing',
    pendingSceneId: null,
    awardsVersion: 0,

    notice: null,

    bootstrap: async () => {
      if (get().booted) return;
      if (bootPromise) return bootPromise;
      bootPromise = (async () => {
        try {
          const [saved, persistedAwards] = await Promise.all([loadSession(), loadPersistedAwards()]);
          if (persistedAwards.length) {
            const restoredAwards: AwardImage[] = [];
            for (const record of persistedAwards) {
              try {
                restoredAwards.push(await restoreAward(record));
              } catch {
                // Skip a single unreadable image; the rest still restore.
              }
            }
            if (restoredAwards.length) {
              set((state) => ({ awards: restoredAwards, awardsVersion: state.awardsVersion + 1 }));
            }
          }
          if (saved?.wrappedWindow && saved.allQsos.length) {
            const opts = {
              tzMode: saved.displayTz === 'local' ? ('local' as const) : ('utc' as const),
              localYearBucket: Boolean(saved.localYearBucket),
            };
            const logId = ++logSeq;
            const accepted = await acceptLogAsync(logId, saved.allQsos, saved.selectedYear ?? undefined, opts);
            if (accepted) {
              currentLogId = logId;
              let data = accepted.data;
              let restoredWindow = accepted.window;
              let restoredYear = accepted.selectedYear;
              const target = saved.wrappedWindow;
              const sameWindow =
                target.kind === accepted.window.kind &&
                target.startDate === accepted.window.startDate &&
                target.endDate === accepted.window.endDate;
              if (!sameWindow) {
                const recomputed = await computeWindowAsync(logId, target, opts);
                if (recomputed) {
                  data = recomputed;
                  restoredWindow = target;
                  restoredYear = saved.selectedYear ?? accepted.selectedYear;
                }
              }
              set({
                allQsos: saved.allQsos,
                source: saved.source || 'file',
                logName: saved.logName || '',
                years: accepted.years,
                selectedYear: restoredYear,
                wrappedWindow: restoredWindow,
                data,
                logNotices: Array.isArray(saved.logNotices) ? saved.logNotices : [],
                displayTz: opts.tzMode,
                localYearBucket: opts.localYearBucket,
                pendingSceneId: null,
              });
            }
          }
        } catch {
          // Corrupt or unavailable snapshot: start clean instead of failing boot.
        }
        set({ booted: true, bootError: null });
      })();
      return bootPromise;
    },

    setRoute: (route) => set({ route }),

    navigate: (route) => {
      const hash = hashForRoute(route);
      if (window.location.hash !== hash) window.location.hash = hash;
      set({ route });
    },

    setLang: (lang) => {
      i18n.changeLanguage(lang);
      try {
        localStorage.setItem('hw:lang', lang);
      } catch {
        // non-essential preference
      }
      set({ lang });
    },

    setDisplayTz: async (mode) => {
      const s = get();
      if (mode === s.displayTz) return;
      set({ displayTz: mode });
      if (!s.wrappedWindow) return;
      const token = ++computeSeq;
      const data = await computeWindowAsync(currentLogId, s.wrappedWindow, {
        tzMode: mode,
        localYearBucket: s.localYearBucket,
      });
      if (token !== computeSeq) return;
      if (!data) {
        set({ displayTz: s.displayTz });
        s.notify('error', 'inputs.windowEmpty');
        return;
      }
      set({ data });
      persistCurrentSession(get());
    },

    setLocalYearBucket: async (value) => {
      const s = get();
      if (value === s.localYearBucket) return;
      set({ localYearBucket: value });
      if (!s.wrappedWindow) return;
      const token = ++computeSeq;
      const data = await computeWindowAsync(currentLogId, s.wrappedWindow, {
        tzMode: s.displayTz,
        localYearBucket: value,
      });
      if (token !== computeSeq) return;
      if (!data) {
        set({ localYearBucket: s.localYearBucket });
        s.notify('error', 'inputs.windowEmpty');
        return;
      }
      set({ data });
      persistCurrentSession(get());
    },

    setOrientation: (value) => set({ orientation: value }),

    acceptLog: async (qsos, opts) => {
      const s = get();
      const tzOpts = { tzMode: s.displayTz, localYearBucket: s.localYearBucket };
      const logId = ++logSeq;
      const result = await acceptLogAsync(logId, qsos, opts.preferredYear, tzOpts);
      if (!result) return null;
      currentLogId = logId;
      computeSeq += 1;
      set({
        allQsos: qsos,
        source: opts.source,
        logName: opts.name,
        years: result.years,
        selectedYear: result.selectedYear,
        wrappedWindow: result.window,
        data: result.data,
        logNotices: opts.notices || [],
        pendingSceneId: null,
      });
      persistCurrentSession(get());
      return result.selectedYear;
    },

    selectYear: async (year) => {
      const s = get();
      if (!s.years.includes(year)) return false;
      const wrappedWindow = makeYearWindow(year);
      const token = ++computeSeq;
      const data = await computeWindowAsync(currentLogId, wrappedWindow, {
        tzMode: s.displayTz,
        localYearBucket: s.localYearBucket,
      });
      if (token !== computeSeq) return false;
      if (!data) {
        s.notify('error', 'inputs.yearEmpty');
        return false;
      }
      set({ selectedYear: year, wrappedWindow, data, pendingSceneId: null });
      persistCurrentSession(get());
      return true;
    },

    applyCustomWindow: async (startDate, endDate) => {
      const s = get();
      const startMs = Date.parse(`${startDate}T00:00:00Z`);
      const endMs = Date.parse(`${endDate}T00:00:00Z`);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
        s.notify('error', 'inputs.invalidDate');
        return false;
      }
      if (startMs >= endMs) {
        s.notify('error', 'inputs.invalidRange');
        return false;
      }
      const wrappedWindow = makeCustomWindow(startDate, endDate);
      const token = ++computeSeq;
      const data = await computeWindowAsync(currentLogId, wrappedWindow, {
        tzMode: s.displayTz,
        localYearBucket: s.localYearBucket,
      });
      if (token !== computeSeq) return false;
      if (!data) {
        s.notify('error', 'inputs.windowEmpty');
        return false;
      }
      set({ wrappedWindow, data, pendingSceneId: null });
      persistCurrentSession(get());
      s.notify('success', 'inputs.windowApplied');
      return true;
    },

    backToYear: async () => {
      const s = get();
      if (s.selectedYear !== null) await s.selectYear(s.selectedYear);
    },

    addAwards: (items) => {
      if (!items.length) return;
      set((state) => ({
        awards: [...state.awards, ...items],
        awardsVersion: state.awardsVersion + 1,
      }));
      items.forEach((item) => persistAward(item));
    },

    removeAward: (id) => {
      set((state) => ({
        awards: state.awards.filter((a) => a.id !== id),
        awardsVersion: state.awardsVersion + 1,
      }));
      forgetAward(id);
    },

    updateAward: (id, patch) => {
      set((state) => ({
        awards: state.awards.map((a) => {
          if (a.id !== id) return a;
          return {
            ...a,
            year:
              patch.year === undefined
                ? a.year
                : patch.year === null || (patch.year as unknown) === 0
                  ? undefined
                  : patch.year,
            captionZh: patch.captionZh !== undefined ? patch.captionZh : a.captionZh,
            captionEn: patch.captionEn !== undefined ? patch.captionEn : a.captionEn,
          };
        }),
        awardsVersion: state.awardsVersion + 1,
      }));
      const updated = get().awards.find((a) => a.id === id);
      if (updated) persistAward(updated);
    },

    openAwardsDialog: (mode) => set({ awardsDialogOpen: true, awardsDialogMode: mode }),

    closeAwardsDialog: (jumpToAwards = false) => {
      const s = get();
      set({
        awardsDialogOpen: false,
        pendingSceneId: jumpToAwards && s.awardsDialogMode === 'player' ? 'awards' : s.pendingSceneId,
      });
    },

    consumePendingScene: () => set({ pendingSceneId: null }),

    notify: (type, key, params) =>
      set({ notice: { id: Date.now() + Math.random(), type, key, params } }),

    clearNotice: () => set({ notice: null }),
  };
});

/** Follow screen rotation / window aspect changes automatically. */
if (typeof window !== 'undefined') {
  if (typeof window.matchMedia === 'function') {
    try {
      const landscapeQuery = window.matchMedia('(orientation: landscape)');
      const syncOrientation = () => useAppStore.setState({ orientation: readViewportOrientation() });
      if (typeof landscapeQuery.addEventListener === 'function') {
        landscapeQuery.addEventListener('change', syncOrientation);
      } else if (typeof landscapeQuery.addListener === 'function') {
        // Safari < 14 fallback.
        landscapeQuery.addListener(syncOrientation);
      }
    } catch {
      // matchMedia unsupported: the manual toggle still works.
    }
  }
  window.addEventListener('orientationchange', () => {
    window.setTimeout(() => useAppStore.setState({ orientation: readViewportOrientation() }), 80);
  });
}

/** Clears in-session credentials when the tab is closed. */
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    clearWavelogSession();
    clearLotwSession();
  });
}

export function formatNotice(notice: Notice, lang: Lang): string {
  return i18n.t(notice.key, { lng: lang, ...(notice.params || {}) }) as string;
}
