import type { NormalizedQSO, ParsedLog, ParseNotice } from '../types';
import { parseCsvText, type CsvTable } from './csv';
import { LogParseError, detectFormat, parseAdi, parseAdx, parseCabrillo } from './parsers';

const ALLOWED_EXT = new Set(['adi', 'adif', 'adx', 'cbr', 'log', 'cab', 'csv', 'tsv', 'txt']);

export type IngestResult =
  | { kind: 'log'; parsed: ParsedLog; fileName: string }
  | { kind: 'csv'; table: CsvTable; fileName: string };

/** Reads and routes an uploaded log. CSV with ambiguous columns is handed to the mapper. */
export async function ingestFile(file: File): Promise<IngestResult> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext && !ALLOWED_EXT.has(ext)) {
    // Unknown extensions may still be sniffed, but reject obvious binaries.
    if (/^(png|jpe?g|webp|gif|pdf|zip|rar|7z|exe|xlsx?|docx?|mp4|mp3)$/i.test(ext)) {
      throw new LogParseError('errors.unsupportedExt', { ext: `.${ext}` });
    }
  }
  let text: string;
  try {
    text = await file.text();
  } catch (err) {
    throw new LogParseError('errors.readFailed', { detail: err instanceof Error ? err.message : String(err) });
  }
  if (!text.trim()) throw new LogParseError('errors.emptyFile');

  const format = detectFormat(file.name, text);
  switch (format) {
    case 'adi':
      return { kind: 'log', parsed: parseAdi(text), fileName: file.name };
    case 'adx':
      return { kind: 'log', parsed: parseAdx(text), fileName: file.name };
    case 'cabrillo':
      return { kind: 'log', parsed: parseCabrillo(text, { filename: file.name }), fileName: file.name };
    case 'csv': {
      // If the header already looks unambiguous (call + date columns), still show
      // the mapper: the product contract requires a user-confirmable column map.
      const table = parseCsvText(text);
      return { kind: 'csv', table, fileName: file.name };
    }
    default:
      throw new LogParseError('errors.unrecognised');
  }
}

export interface MergedLogResult {
  kind: 'log';
  qsos: NormalizedQSO[];
  notices: ParseNotice[];
  fileName: string;
  fileNames: string[];
  fileCount: number;
  duplicateCount: number;
}

export interface CsvIngestResult {
  kind: 'csv';
  table: CsvTable;
  fileName: string;
}

function dedupeKey(q: NormalizedQSO): string {
  return [
    q.call.trim().toUpperCase(),
    q.qsoDate,
    q.timeOn || '',
    q.band || '',
    q.mode || '',
    (q.stationCallsign || q.operator || '').toUpperCase(),
    (q.myGridsquare || '').toUpperCase(),
  ].join('|');
}

/**
 * Reads one or more uploaded logs and merges them into a single QSO list.
 * Identical contacts across files (same call, date, time, band and mode) are
 * counted once; a CSV file still goes through the mapper on its own.
 */
export async function ingestLogFiles(files: File[] | FileList): Promise<MergedLogResult | CsvIngestResult> {
  const list = Array.from(files);
  if (!list.length) throw new LogParseError('errors.emptyFile');
  if (list.length === 1) {
    const single = await ingestFile(list[0]);
    if (single.kind === 'csv') return single;
    return {
      kind: 'log',
      qsos: single.parsed.qsos,
      notices: single.parsed.notices ?? [],
      fileName: single.fileName,
      fileNames: [single.fileName],
      fileCount: 1,
      duplicateCount: 0,
    };
  }

  const qsos: NormalizedQSO[] = [];
  const notices: ParseNotice[] = [];
  const fileNames: string[] = [];
  const seen = new Set<string>();
  let duplicateCount = 0;

  for (let fi = 0; fi < list.length; fi++) {
    const file = list[fi];
    const result = await ingestFile(file);
    if (result.kind === 'csv') throw new LogParseError('errors.csvSingleOnly');
    const { parsed, fileName } = result;
    fileNames.push(fileName);
    notices.push(...(parsed.notices ?? []));
    for (const q of parsed.qsos) {
      const key = dedupeKey(q);
      if (seen.has(key)) {
        duplicateCount += 1;
        continue;
      }
      seen.add(key);
      qsos.push({ ...q, id: `f${fi}-${q.id}` });
    }
  }

  const preview = fileNames.length <= 2 ? fileNames.join(' + ') : `${fileNames.slice(0, 2).join(' + ')} +${fileNames.length - 2}`;
  return {
    kind: 'log',
    qsos,
    notices,
    fileName: preview,
    fileNames,
    fileCount: fileNames.length,
    duplicateCount,
  };
}
