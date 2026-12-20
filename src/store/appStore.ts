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
const initialOrientation: Orientation =
  typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches ? 'landscape' : 'portrait';

export const useAppStore = create<AppState>((set, get) => {
  // Log/statistics work runs in a Web Worker. `currentLogId` points at the
  // worker's cached copy; `computeSeq` discards out-of-order responses.
  let logSeq = 0;
  let currentLogId = 0;
  let computeSeq = 0;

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
      set({ booted: true, bootError: null });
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
    },

    removeAward: (id) => {
      set((state) => ({
        awards: state.awards.filter((a) => a.id !== id),
        awardsVersion: state.awardsVersion + 1,
      }));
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
