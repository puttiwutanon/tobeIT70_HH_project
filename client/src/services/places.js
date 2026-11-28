export async function searchPlaces(text, signal) {
  const key = import.meta.env.VITE_LONGDO_KEY;
  const res = await fetch(
    `https://search.longdo.com/mapsearch/json/search?keyword=${encodeURIComponent(text)}&limit=10&key=${key}`,
    { signal }
  );
  const raw = await res.text();

  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`Longdo search error: ${raw.slice(0, 120)}`);
  }

  return (json.data || []).map((p) => ({
    id: p.id,
    name: p.name,
    address: p.address || '',
    lat: p.lat,
    lon: p.lon,
  }));
}