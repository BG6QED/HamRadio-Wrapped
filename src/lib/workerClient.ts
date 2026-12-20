import type { NormalizedQSO, TzMode, WrappedData, WrappedWindow } from '../types';
import { ingestLogFiles as ingestDirect, type CsvIngestResult, type MergedLogResult } from './ingest';
import { LogParseError } from './parsers';
import {
  chooseDefaultYear,
  computeWrapped,
  filterQsosInWindow,
  getLogYears,
  makeYearWindow,
} from './stats';

interface TzOptions {
  tzMode: TzMode;
  localYearBucket: boolean;
}

export interface AcceptResult {
  years: number[];
  selectedYear: number;
  window: WrappedWindow;
  data: WrappedData;
}

interface SerializedError {
  code?: string;
  params?: Record<string, unknown>;
  message: string;
}

interface Pending {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

let worker: Worker | null | undefined;
let seq = 0;
let lastLog: { id: number; qsos: NormalizedQSO[] } | null = null;
const pending = new Map<number, Pending>();

function reviveError(error: SerializedError): Error {
  if (error.code) return new LogParseError(error.code, error.params, error.message);
  return new Error(error.message || 'Worker request failed');
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === 'undefined') {
    worker = null;
    return null;
  }
  try {
    const w = new Worker(new URL('./wrap.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (event: MessageEvent<{ id: number; ok: boolean; value?: unknown; error?: SerializedError }>) => {
      const msg = event.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.value);
      else entry.reject(reviveError(msg.error || { message: 'Worker error' }));
    };
    w.onerror = () => {
      // Drop the broken worker; callers fall back to the main thread.
      worker = null;
      for (const [, entry] of pending) entry.reject(new Error('worker-failed'));
      pending.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

function request<T>(payload: Record<string, unknown>): Promise<T> | null {
  const w = getWorker();
  if (!w) return null;
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
    try {
      w.postMessage({ ...payload, id });
    } catch (err) {
      pending.delete(id);
      reject(err);
    }
  });
}

/**
 * Parses uploaded log files off the main thread. Threats like a huge ADIF no
 * longer block scrolling or input while the text is parsed and de-duplicated.
 */
export async function ingestLogFilesAsync(files: File[] | FileList): Promise<MergedLogResult | CsvIngestResult> {
  const list = Array.from(files);
  try {
    const job = request<MergedLogResult | CsvIngestResult>({ kind: 'parse', files: list });
    if (job) return await job;
  } catch (err) {
    // Re-throw user-facing parse errors; fall back only for infrastructure failures.
    if (err instanceof LogParseError) throw err;
  }
  return ingestDirect(list);
}

function acceptOnMainThread(qsos: NormalizedQSO[], preferredYear: number | undefined, opts: TzOptions): AcceptResult | null {
  const years = getLogYears(qsos, opts);
  if (!years.length) return null;
  let preferred = preferredYear;
  if (preferred !== undefined && !years.includes(preferred)) preferred = undefined;
  const selectedYear = preferred ?? chooseDefaultYear(years);
  if (selectedYear === null) return null;
  const window = makeYearWindow(selectedYear);
  if (!filterQsosInWindow(qsos, window, opts).length) return null;
  return { years, selectedYear, window, data: computeWrapped(qsos, window, opts) };
}

export async function acceptLogAsync(
  logId: number,
  qsos: NormalizedQSO[],
  preferredYear: number | undefined,
  opts: TzOptions,
): Promise<AcceptResult | null> {
  lastLog = { id: logId, qsos };
  try {
    const job = request<AcceptResult | null>({
      kind: 'accept',
      logId,
      qsos,
      preferredYear,
      ...opts,
    });
    if (job) return await job;
  } catch {
    // Worker unavailable or crashed: compute synchronously instead.
  }
  return acceptOnMainThread(qsos, preferredYear, opts);
}

export async function computeWindowAsync(
  logId: number,
  window: WrappedWindow,
  opts: TzOptions,
): Promise<WrappedData | null> {
  try {
    const job = request<WrappedData | null>({ kind: 'compute', logId, window, ...opts });
    if (job) return await job;
  } catch {
    // Fall through to the main-thread implementation.
  }
  if (lastLog && lastLog.id === logId) return computeWindowOnMainThread(lastLog.qsos, window, opts);
  return null;
}

export function computeWindowOnMainThread(qsos: NormalizedQSO[], window: WrappedWindow, opts: TzOptions): WrappedData | null {
  if (!filterQsosInWindow(qsos, window, opts).length) return null;
  return computeWrapped(qsos, window, opts);
}

/** Diagnostic: true once the module worker has been created successfully. */
export function isWorkerRunning(): boolean {
  return Boolean(worker);
}
