import { getPM25 } from './airQuality';

const OSRM = 'https://router.project-osrm.org/route/v1/driving';
const toRad = (d) => (d * Math.PI) / 180;

function haversine(a, b) { // a,b = [lon, lat], returns meters
  const R = 6371000;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

async function osrm(points, alternatives = false) {
  const path = points.map((p) => `${p.lon},${p.lat}`).join(';');
  const url = `${OSRM}/${path}?alternatives=${alternatives}&overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Routing API ${res.status}`);
  const data = await res.json();
  return (data.routes || []).map((r) => ({
    coords: r.geometry.coordinates, // [[lon, lat], ...]
    distance: r.distance,           // m
    duration: r.duration,           // s
  }));
}

async function getCandidates(start, end) {
  const base = await osrm([start, end], true);

  // Detour candidates: via-points offset perpendicular to the straight line
  const mid = { lat: (start.lat + end.lat) / 2, lon: (start.lon + end.lon) / 2 };
  const dLat = end.lat - start.lat;
  const dLon = end.lon - start.lon;
  const detours = await Promise.allSettled(
    [0.2, -0.2].map((k) =>
      osrm([start, { lat: mid.lat + k * dLon, lon: mid.lon - k * dLat }, end])
    )
  );
  const extra = detours.flatMap((d) => (d.status === 'fulfilled' ? d.value : []));

  // Drop near-duplicates
  const all = [...base, ...extra];
  return all.filter(
    (r, i) =>
      !all.slice(0, i).some(
        (o) =>
          Math.abs(o.distance - r.distance) / r.distance < 0.02 &&
          Math.abs(o.duration - r.duration) / r.duration < 0.02
      )
  );
}

// Sample a point roughly every `stepM` meters; weight = meters it represents
function sampleRoute(coords, stepM = 1000) {
  const samples = [];
  let acc = 0;
  let segStart = coords[0];
  samples.push({ lon: coords[0][0], lat: coords[0][1], weight: 0 });
  for (let i = 1; i < coords.length; i++) {
    acc += haversine(coords[i - 1], coords[i]);
    if (acc >= stepM || i === coords.length - 1) {
      samples.push({ lon: coords[i][0], lat: coords[i][1], weight: acc });
      acc = 0;
    }
  }
  samples[0].weight = samples[1]?.weight ?? 1;
  return samples;
}

async function scoreRoute(route) {
  const samples = sampleRoute(route.coords);
  const pms = await Promise.all(samples.map((s) => getPM25(s.lat, s.lon)));
  const totalW = samples.reduce((a, s) => a + s.weight, 0);
  const avgPM = samples.reduce((a, s, i) => a + pms[i] * s.weight, 0) / totalW;
  return { ...route, avgPM, exposure: avgPM * (route.duration / 60) }; // µg/m³·min
}

/**
 * maxDetour = 0.3 means: accept routes up to 30% slower than the fastest.
 */
export async function getCleanRoutes(start, end, maxDetour = 0.3) {
  const candidates = await getCandidates(start, end);
  const scored = await Promise.all(candidates.map(scoreRoute));

  const fastest = scored.reduce((a, b) => (b.duration < a.duration ? b : a));
  const allowed = scored.filter((r) => r.duration <= fastest.duration * (1 + maxDetour));
  const cleanest = allowed.reduce((a, b) => (b.exposure < a.exposure ? b : a));

  return { fastest, cleanest, all: scored };
}

export async function geocode(text) {
  const key = import.meta.env.VITE_LONGDO_KEY;
  const res = await fetch(
    `https://search.longdo.com/mapsearch/json/search?keyword=${encodeURIComponent(text)}&limit=1&key=${key}`
  );
  const json = await res.json();
  const hit = json.data?.[0];
  if (!hit) throw new Error(`ไม่พบสถานที่: ${text}`);
  return { lat: hit.lat, lon: hit.lon };
}