import { cacheGet, cacheSet } from '../utils/cache';

const API_KEY = import.meta.env.VITE_OPENWEATHER_KEY;
const CELL = 0.05; // ~5 km grid
const TTL = 30 * 60 * 1000; // air data changes slowly, 30 min is plenty
const memory = new Map();

const snap = (v) => Math.round(v / CELL) * CELL;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchCell(la, lo, attempt = 0) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${la}&lon=${lo}&appid=${API_KEY}`,
      { signal: ctrl.signal }
    );
    if (!res.ok) throw new Error(`AQ API ${res.status}`);
    const data = await res.json();
    return data.list[0].components.pm2_5;
  } catch (e) {
    if (attempt < 2) {
      await sleep(400 * (attempt + 1));
      return fetchCell(la, lo, attempt + 1);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function getPM25(lat, lon) {
  const la = snap(lat);
  const lo = snap(lon);
  const key = `pm:${la.toFixed(2)},${lo.toFixed(2)}`;

  if (memory.has(key)) return memory.get(key);

  const cached = cacheGet(key, TTL);
  if (cached != null) {
    const p = Promise.resolve(cached);
    memory.set(key, p);
    return p;
  }

  const p = fetchCell(la, lo)
    .then((v) => {
      cacheSet(key, v);
      return v;
    })
    .catch((e) => {
      memory.delete(key); // allow retry later
      throw e;
    });
  memory.set(key, p);
  return p;
}