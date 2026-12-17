import type { NormalizedQSO, ParsedLog, ParseNotice } from '../types';
import { LogParseError, normalizeQsoRecord } from './parsers';

export interface CsvTable {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export type CsvFieldKey =
  | 'call'
  | 'date'
  | 'time'
  | 'mode'
  | 'band'
  | 'freq'
  | 'gridsquare'
  | 'country'
  | 'dxcc'
  | 'myGridsquare'
  | 'myCountry'
  | 'operator'
  | 'stationCallsign'
  | 'propMode'
  | 'satName'
  | 'contestId'
  | 'lat'
  | 'lon'
  | 'myLat'
  | 'myLon'
  | 'distance'
  | 'state'
  | 'iota'
  | 'potaRef'
  | 'myPotaRef'
  | 'lotwRcvd'
  | 'qslRcvd'
  | 'eqslRcvd'
  | 'cqZone'
  | 'ituZone';

export interface CsvFieldDef {
  key: CsvFieldKey;
  labelKey: string;
  required?: boolean;
  aliases: string[];
}

export const CSV_FIELDS: CsvFieldDef[] = [
  { key: 'call', labelKey: 'csv.fieldCall', required: true, aliases: ['call', 'callsign', 'workedcall', 'dxcall', 'dx', 'worked', '对方呼号', '呼号', '呼叫'] },
  { key: 'date', labelKey: 'csv.fieldDate', required: true, aliases: ['qsodate', 'date', 'qsodatestart', '日期', '通联日期'] },
  { key: 'time', labelKey: 'csv.fieldTime', aliases: ['timeon', 'time', 'utc', 'timeutc', 'utctime', '时间', 'utc时间'] },
  { key: 'mode', labelKey: 'csv.fieldMode', aliases: ['mode', 'modetype', '模式'] },
  { key: 'band', labelKey: 'csv.fieldBand', aliases: ['band', '波段'] },
  { key: 'freq', labelKey: 'csv.fieldFreq', aliases: ['freq', 'frequency', 'frequencymhz', 'freqmhz', 'mhz', '频率'] },
  { key: 'gridsquare', labelKey: 'csv.fieldGrid', aliases: ['gridsquare', 'grid', 'locator', 'maidenhead', 'dxgrid', 'gridlocator', '对方网格', '网格', '定位'] },
  { key: 'country', labelKey: 'csv.fieldCountry', aliases: ['country', 'countryname', 'entity', 'dxccname', '国家', '地区', '国家地区'] },
  { key: 'dxcc', labelKey: 'csv.fieldDxcc', aliases: ['dxcc', 'dxccid', 'dxccnum', 'dxccnumber', 'dxcc代码'] },
  { key: 'myGridsquare', labelKey: 'csv.fieldMyGrid', aliases: ['mygridsquare', 'mygrid', 'mygridsquare', 'mygridlocator', '我方网格', '自己网格'] },
  { key: 'myCountry', labelKey: 'csv.fieldMyCountry', aliases: ['mycountry', 'mycountryname', '我方国家'] },
  { key: 'operator', labelKey: 'csv.fieldOperator', aliases: ['operator', 'op', '操作员'] },
  { key: 'stationCallsign', labelKey: 'csv.fieldStationCall', aliases: ['stationcallsign', 'stationcall', 'mycall', 'stationcall', '电台呼号', '本站呼号'] },
  { key: 'propMode', labelKey: 'csv.fieldPropMode', aliases: ['propmode', 'propagation', 'propagationmode', '传播模式', '传播'] },
  { key: 'satName', labelKey: 'csv.fieldSatName', aliases: ['satname', 'satellite', 'sat', 'satellitename', '卫星名称', '卫星'] },
  { key: 'contestId', labelKey: 'csv.fieldContest', aliases: ['contestid', 'contest', 'contestname', '比赛', '竞赛', '竞赛名称'] },
  { key: 'lat', labelKey: 'csv.fieldLat', aliases: ['lat', 'latitude', 'dxlat', '纬度', '对方纬度'] },
  { key: 'lon', labelKey: 'csv.fieldLon', aliases: ['lon', 'lng', 'longitude', 'dxlon', '经度', '对方经度'] },
  { key: 'myLat', labelKey: 'csv.fieldMyLat', aliases: ['mylat', 'mylatitude', '我方纬度'] },
  { key: 'myLon', labelKey: 'csv.fieldMyLon', aliases: ['mylon', 'mylng', 'mylongitude', '我方经度'] },
  { key: 'distance', labelKey: 'csv.fieldDistance', aliases: ['distance', 'distancekm', 'distanceinkm', 'km', '距离'] },
  { key: 'state', labelKey: 'csv.fieldState', aliases: ['state', 'usstate', 'stateprovince', '州', '州省'] },
  { key: 'iota', labelKey: 'csv.fieldIota', aliases: ['iota', 'iotaref', '岛屿编号', 'iota编号'] },
  { key: 'potaRef', labelKey: 'csv.fieldPotaRef', aliases: ['potaref', 'pota', 'parkref', 'park', 'pota公园', '公园编号'] },
  { key: 'myPotaRef', labelKey: 'csv.fieldMyPotaRef', aliases: ['mypotaref', 'mypota', 'my_pota_ref', '我方pota', '激活公园'] },
  { key: 'lotwRcvd', labelKey: 'csv.fieldLotwRcvd', aliases: ['lotw', 'lotwqslrcvd', 'lotwrcvd', 'lotw确认'] },
  { key: 'qslRcvd', labelKey: 'csv.fieldQslRcvd', aliases: ['qslrcvd', 'qsl', 'cardrcvd', '卡片确认'] },
  { key: 'eqslRcvd', labelKey: 'csv.fieldEqslRcvd', aliases: ['eqsl', 'eqslqslrcvd', 'eqslrcvd', 'eqsl确认'] },
  { key: 'cqZone', labelKey: 'csv.fieldCqZone', aliases: ['cqz', 'cqzone', 'cq', 'cq分区', 'cq区'] },
  { key: 'ituZone', labelKey: 'csv.fieldItuZone', aliases: ['ituz', 'ituzone', 'itu', 'itu分区', 'itu区'] },
];

export type CsvMapping = Partial<Record<CsvFieldKey, number>>;

function normHeader(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let bestCount = 0;
  for (const delim of candidates) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === delim && !inQuotes) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

/** RFC 4180-style CSV/TSV parser supporting quotes, escaped quotes and embedded newlines. */
export function parseCsvText(input: string): CsvTable {
  const text = input.replace(/^\uFEFF/, '');
  if (!text.trim()) throw new LogParseError('csvEmpty');
  const delimiter = detectDelimiter(text);
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) matrix.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  // final cell / row
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) matrix.push(row);
  }
  if (!matrix.length) throw new LogParseError('csvEmpty');

  const rawHeaders = matrix[0].map((h) => h.trim());
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h, i) => {
    const base = h || `column_${i + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
  const rows = matrix.slice(1).map((r) => {
    const out = headers.map((_, i) => (r[i] ?? '').trim());
    return out;
  });
  return { headers, rows, delimiter };
}

/** Auto-guesses the mapping between CSV headers and wrapped fields. */
export function guessCsvMapping(headers: string[]): CsvMapping {
  const normalized = headers.map(normHeader);
  const mapping: CsvMapping = {};
  const used = new Set<number>();

  // Exact alias pass first.
  for (const field of CSV_FIELDS) {
    const aliases = field.aliases.map(normHeader);
    const idx = normalized.findIndex((h, i) => !used.has(i) && aliases.includes(h));
    if (idx !== -1) {
      mapping[field.key] = idx;
      used.add(idx);
    }
  }
  // Fuzzy pass only for high-value fields that are still unmapped.
  const fuzzy: Array<[CsvFieldKey, string[]]> = [
    ['myGridsquare', ['mygrid', '我方网格']],
    ['stationCallsign', ['stationcall', 'mycall', '本站']],
    ['gridsquare', ['grid', 'locator', '网格']],
    ['myCountry', ['mycountry', '我方国家']],
    ['country', ['country', '国家', 'dxccname', 'entity']],
  ];
  for (const [key, needles] of fuzzy) {
    if (mapping[key] !== undefined || !needles.length) continue;
    const idx = normalized.findIndex((h, i) => !used.has(i) && needles.some((n) => h.includes(normHeader(n))));
    if (idx !== -1) {
      mapping[key] = idx;
      used.add(idx);
    }
  }
  return mapping;
}

/** Maps a CSV table to NormalizedQSOs using a user-confirmed column mapping. */
export function csvToQsos(table: CsvTable, mapping: CsvMapping): ParsedLog {
  if (mapping.call === undefined || mapping.date === undefined) throw new LogParseError('csvMappingRequired');
  const qsos: NormalizedQSO[] = [];
  let skipped = 0;
  table.rows.forEach((row, idx) => {
    const get = (key: CsvFieldKey) => {
      const col = mapping[key];
      return col === undefined || col < 0 ? undefined : row[col];
    };
    const rec: Record<string, unknown> = {
      call: get('call'),
      qso_date: get('date'),
      time_on: get('time'),
      mode: get('mode'),
      band: get('band'),
      freq: get('freq'),
      gridsquare: get('gridsquare'),
      country: get('country'),
      dxcc: get('dxcc'),
      my_gridsquare: get('myGridsquare'),
      my_country: get('myCountry'),
      operator: get('operator'),
      station_callsign: get('stationCallsign'),
      prop_mode: get('propMode'),
      sat_name: get('satName'),
      contest_id: get('contestId'),
      lat: get('lat'),
      lon: get('lon'),
      my_lat: get('myLat'),
      my_lon: get('myLon'),
      distance: get('distance'),
      distance_unit: 'km',
      cqz: get('cqZone'),
      ituz: get('ituZone'),
      state: get('state'),
      iota: get('iota'),
      pota_ref: get('potaRef'),
      my_pota_ref: get('myPotaRef'),
      lotw_qsl_rcvd: get('lotwRcvd'),
      qsl_rcvd: get('qslRcvd'),
      eqsl_qsl_rcvd: get('eqslRcvd'),
    };
    Object.keys(rec).forEach((k) => {
      if (rec[k] === undefined || rec[k] === '') delete rec[k];
    });
    const qso = normalizeQsoRecord(rec, idx, { freqUnit: 'auto' });
    if (qso) qsos.push(qso);
    else skipped++;
  });
  if (!qsos.length) throw new LogParseError('noQso');
  const notices: ParseNotice[] = [];
  if (skipped > 0) notices.push({ key: 'csv.skippedRows', params: { count: skipped } });
  return { qsos, format: 'csv', headers: table.headers, warnings: skipped ? [`${skipped} row(s) skipped`] : [], notices };
}

/** Raw header/row parse used by the mapping modal. */
export function previewTable(table: CsvTable, limit = 5): string[][] {
  return table.rows.slice(0, limit);
}
