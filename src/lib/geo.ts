import Maidenhead from 'maidenhead';
import type { GeoPoint } from '../types';

const EARTH_RADIUS_KM = 6371.0088;
const DEG = Math.PI / 180;

/** Validates and upper-cases a Maidenhead locator (2, 4, 6 or 8 characters). */
export function normalizeGrid(grid?: string | null): string | undefined {
  if (!grid) return undefined;
  const cleaned = String(grid).trim().toUpperCase().replace(/\s+/g, '');
  if (!/^[A-R]{2}([0-9]{2}([A-X]{2}([0-9]{2})?)?)?$/.test(cleaned)) return undefined;
  return cleaned;
}

/**
 * Converts a Maidenhead locator to the centre of its square.
 * Uses the `maidenhead` package first; an explicit implementation is kept as
 * a fallback because locators in real logs appear at 2, 4, 6 and 8 characters.
 */
export function gridToLatLon(grid?: string | null): GeoPoint | undefined {
  const clean = normalizeGrid(grid);
  if (!clean) return undefined;

  try {
    const result = Maidenhead.toLatLon(clean);
    if (Array.isArray(result) && Number.isFinite(result[0]) && Number.isFinite(result[1])) {
      // The library returns [latitude, longitude].
      return { lat: result[0], lon: result[1] };
    }
  } catch {
    // fall through to the deterministic implementation below
  }

  const A = 'A'.charCodeAt(0);
  let lon = (clean.charCodeAt(0) - A) * 20 - 180;
  let lat = (clean.charCodeAt(1) - A) * 10 - 90;
  let lonSize = 20;
  let latSize = 10;
  if (clean.length >= 4) {
    lon += Number(clean[2]) * (lonSize / 10);
    lat += Number(clean[3]) * (latSize / 10);
    lonSize /= 10;
    latSize /= 10;
  }
  if (clean.length >= 6) {
    lon += (clean.charCodeAt(4) - A) * (lonSize / 24);
    lat += (clean.charCodeAt(5) - A) * (latSize / 24);
    lonSize /= 24;
    latSize /= 24;
  }
  if (clean.length >= 8) {
    lon += Number(clean[6]) * (lonSize / 10);
    lat += Number(clean[7]) * (latSize / 10);
    lonSize /= 10;
    latSize /= 10;
  }
  return { lat: lat + latSize / 2, lon: lon + lonSize / 2 };
}

/** Initial great-circle bearing from `a` to `b`, degrees clockwise from north (0–360). */
export function bearingDeg(a: GeoPoint, b: GeoPoint): number {
  const lat1 = a.lat * DEG;
  const lat2 = b.lat * DEG;
  const dLon = (b.lon - a.lon) * DEG;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) / DEG) + 360) % 360;
}

const COMPASS_KEYS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/** 8-point compass key for a bearing (each sector spans 45°, centred on the cardinal). */
export function compassKey(deg: number): (typeof COMPASS_KEYS)[number] {
  return COMPASS_KEYS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Great-circle distance in kilometres. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = (b.lat - a.lat) * DEG;
  const dLon = (b.lon - a.lon) * DEG;
  const lat1 = a.lat * DEG;
  const lat2 = b.lat * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

/** Geographic midpoint, used to rotate the orthographic globe toward both endpoints. */
export function geoMidpoint(a: GeoPoint, b: GeoPoint): GeoPoint {
  const lat1 = a.lat * DEG;
  const lon1 = a.lon * DEG;
  const lat2 = b.lat * DEG;
  const lon2 = b.lon * DEG;
  const bx = Math.cos(lat2) * Math.cos(lon2 - lon1);
  const by = Math.cos(lat2) * Math.sin(lon2 - lon1);
  const lat3 = Math.atan2(
    Math.sin(lat1) + Math.sin(lat2),
    Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2),
  );
  const lon3 = lon1 + Math.atan2(by, Math.cos(lat1) + bx);
  return { lat: lat3 / DEG, lon: ((lon3 / DEG + 540) % 360) - 180 };
}
