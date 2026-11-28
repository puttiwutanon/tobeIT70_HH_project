const openWeatherApiKey = import.meta.env.VITE_openWeatherApiKey;
const CELL = 0.05; // ~5 km grid
const cache = new Map();

const snap = (v) => Math.round(v / CELL) * CELL;

export function getPM25(lat, lon) {
  const la = snap(lat), lo = snap(lon);
  const key = `${la.toFixed(2)},${lo.toFixed(2)}`;
  if (!cache.has(key)) {
    const p = fetch(
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${la}&lon=${lo}&appid=${openWeatherApiKey}`
    )
      .then((r) => {
        if (!r.ok) throw new Error(`AQ API ${r.status}`);
        return r.json();
      })
      .then((d) => d.list[0].components.pm2_5)
      .catch((e) => {
        cache.delete(key); // allow retry
        throw e;
      });
    cache.set(key, p); // cache the promise so parallel calls are deduped
  }
  return cache.get(key);
}