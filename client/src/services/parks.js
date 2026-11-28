const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter', // fallback mirror
];

export async function fetchNearbyParks(lat, lon, radiusM = 10000) {
  const query = `
    [out:json][timeout:25];
    nwr["leisure"="park"]["name"](around:${radiusM},${lat},${lon});
    out tags center;
  `;

  let lastErr;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: new URLSearchParams({ data: query }),
      });
      if (!res.ok) throw new Error(`Overpass error ${res.status}`);
      const json = await res.json();

      return json.elements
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
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}