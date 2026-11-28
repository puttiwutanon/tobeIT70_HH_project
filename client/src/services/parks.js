import { haversineKm } from '../utils/geo';
import { cacheGet, cacheSet } from '../utils/cache';

const DATASET_URL = '/parks-bangkok.json';
const BKK = { south: 13.49, west: 100.32, north: 13.96, east: 100.95 };
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const LIVE_TTL = 24 * 60 * 60 * 1000;

const inBangkok = (lat, lon) =>
  lat >= BKK.south && lat <= BKK.north && lon >= BKK.west && lon <= BKK.east;

// ---------- 1. static dataset (fast path, no network dependency) ----------
let datasetPromise = null;
function loadDataset() {
  if (!datasetPromise) {
    datasetPromise = fetch(DATASET_URL)
      .then((r) => {
        if (!r.ok) throw new Error('dataset missing');
        return r.json(); // a missing file returns index.html and fails here
      })
      .then((data) => {
        if (!Array.isArray(data) || !data.length) throw new Error('bad dataset');
        return data;
      })
      .catch((e) => {
        datasetPromise = null; // allow a later retry
        throw e;
      });
  }
  return datasetPromise;
}

// call once at app start so the file is already in memory when the user opens the tab
export const prefetchParks = () => loadDataset().catch(() => {});

// ---------- 2. live Overpass fallback (outside Bangkok, or file missing) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpassOnce(url, query, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      body: new URLSearchParams({ data: query }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLive(lat, lon, radiusKm) {
  const key = `parks:${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = cacheGet(key, LIVE_TTL);
  if (cached) return cached;

  const query = `
    [out:json][timeout:12];
    nwr["leisure"="park"]["name"]["access"!~"private|no|customers"](around:${radiusKm * 1000},${lat},${lon});
    out tags center qt;
  `;

  // "Hedged" requests: start mirror 1 now, mirror 2 after 2.5 s, mirror 3 after 5 s.
  // The first one to succeed wins, so one slow or dead mirror doesn't block anything.
  const json = await Promise.any(
    MIRRORS.map((url, i) => sleep(i * 2500).then(() => overpassOnce(url, query, 12000)))
  ).catch(() => {
    throw new Error('ดึงข้อมูลสวนไม่สำเร็จ (เซิร์ฟเวอร์แผนที่ไม่ตอบสนอง)');
  });

  const parks = json.elements
    .map((el) => {
      const c = el.center || { lat: el.lat, lon: el.lon };
      return {
        id: `${el.type}/${el.id}`,
        name: el.tags['name:th'] || el.tags.name,
        nameEn: el.tags['name:en'] || null,
        lat: c.lat,
        lon: c.lon,
      };
    })
    .filter((p) => p.lat != null && p.lon != null);

  cacheSet(key, parks);
  return parks;
}

// ---------- 3. public API ----------
export async function getNearbyParks(lat, lon, radiusKm = 10) {
  let all = null;

  if (inBangkok(lat, lon)) {
    try {
      all = await loadDataset();
    } catch {
      /* fall through to live */
    }
  }
  if (!all) all = await fetchLive(lat, lon, radiusKm);

  // distance, radius filter, and keep the nearest entry per name
  const byName = new Map();
  for (const p of all) {
    const distanceKm = haversineKm(lat, lon, p.lat, p.lon);
    if (distanceKm > radiusKm) continue;
    const prev = byName.get(p.name);
    if (!prev || distanceKm < prev.distanceKm) byName.set(p.name, { ...p, distanceKm });
  }
  return [...byName.values()];
}