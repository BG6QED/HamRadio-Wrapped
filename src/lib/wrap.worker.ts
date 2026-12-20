/// <reference lib="webworker" />
import type { NormalizedQSO, TzMode, WrappedData, WrappedWindow } from '../types';
import { ingestLogFiles } from './ingest';
import { LogParseError } from './parsers';
import { chooseDefaultYear, computeWrapped, filterQsosInWindow, getLogYears, makeYearWindow } from './stats';

interface ParseReq {
  id: number;
  kind: 'parse';
  files: File[];
}

interface AcceptReq {
  id: number;
  kind: 'accept';
  logId: number;
  qsos: NormalizedQSO[];
  preferredYear?: number;
  tzMode: TzMode;
  localYearBucket: boolean;
}

interface ComputeReq {
  id: number;
  kind: 'compute';
  logId: number;
  window: WrappedWindow;
  tzMode: TzMode;
  localYearBucket: boolean;
}

type WorkerRequest = ParseReq | AcceptReq | ComputeReq;

interface AcceptValue {
  years: number[];
  selectedYear: number;
  window: WrappedWindow;
  data: WrappedData;
}

let current: { id: number; qsos: NormalizedQSO[] } | null = null;

function serializeError(err: unknown): { code?: string; params?: Record<string, unknown>; message: string } {
  if (err instanceof LogParseError) {
    return { code: err.code, params: err.params, message: err.message };
  }
  return { message: err instanceof Error ? err.message : String(err) };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    if (req.kind === 'parse') {
      const value = await ingestLogFiles(req.files);
      (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id: req.id, ok: true, value });
      return;
    }

    if (req.kind === 'accept') {
      const opts = { tzMode: req.tzMode, localYearBucket: req.localYearBucket };
      const years = getLogYears(req.qsos, opts);
      let value: AcceptValue | null = null;
      if (years.length) {
        let preferred = req.preferredYear;
        if (preferred !== undefined && !years.includes(preferred)) preferred = undefined;
        const selectedYear = preferred ?? chooseDefaultYear(years);
        if (selectedYear !== null) {
          const window = makeYearWindow(selectedYear);
          if (filterQsosInWindow(req.qsos, window, opts).length) {
            const data = computeWrapped(req.qsos, window, opts);
            value = { years, selectedYear, window, data };
          }
        }
      }
      // Cache the latest log so later window switches don't re-clone it.
      current = { id: req.logId, qsos: req.qsos };
      (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id: req.id, ok: true, value });
      return;
    }

    if (req.kind === 'compute') {
      let value: WrappedData | null = null;
      if (current && current.id === req.logId) {
        const opts = { tzMode: req.tzMode, localYearBucket: req.localYearBucket };
        if (filterQsosInWindow(current.qsos, req.window, opts).length) {
          value = computeWrapped(current.qsos, req.window, opts);
        }
      }
      (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id: req.id, ok: true, value });
    }
  } catch (err) {
    (self as unknown as DedicatedWorkerGlobalScope).postMessage({ id: req.id, ok: false, error: serializeError(err) });
  }
};
