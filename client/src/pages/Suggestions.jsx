import React, { useEffect, useMemo, useState } from 'react';
import { fetchNearbyParks } from '../services/parks';
import { getPM25 } from '../services/airQuality';
import { getAQILevel } from '../utils/aqi';
import { haversineKm } from '../utils/geo';
import './../styles/Suggestions.scss';

const RADIUS_KM = 10;
const FALLBACK = { lat: 13.7563, lon: 100.5018 }; // central Bangkok
const PM_BUCKET = 2; // µg/m³: differences smaller than this count as "equal"

function getUserLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ ...FALLBACK, fallback: true });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, fallback: false }),
      () => resolve({ ...FALLBACK, fallback: true }),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

const SORTS = {
  best: (a, b) =>
    Math.round(a.pm / PM_BUCKET) - Math.round(b.pm / PM_BUCKET) || a.distanceKm - b.distanceKm,
  nearest: (a, b) => a.distanceKm - b.distanceKm,
  cleanest: (a, b) => a.pm - b.pm || a.distanceKm - b.distanceKm,
};

function Suggestions() {
  const [parks, setParks] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | done | error
  const [error, setError] = useState(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [sortMode, setSortMode] = useState('best');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const user = await getUserLocation();
        if (cancelled) return;
        setUsedFallback(user.fallback);

        const raw = await fetchNearbyParks(user.lat, user.lon, RADIUS_KM * 1000);

        // distance + keep only parks inside the radius
        const withDist = raw
          .map((p) => ({ ...p, distanceKm: haversineKm(user.lat, user.lon, p.lat, p.lon) }))
          .filter((p) => p.distanceKm <= RADIUS_KM);

        // same park is often mapped several times: keep the nearest per name
        const byName = new Map();
        withDist.forEach((p) => {
          const prev = byName.get(p.name);
          if (!prev || p.distanceKm < prev.distanceKm) byName.set(p.name, p);
        });
        const unique = [...byName.values()];

        // PM2.5 per park (cached per ~5 km cell, so only a few real API calls)
        const settled = await Promise.allSettled(unique.map((p) => getPM25(p.lat, p.lon)));
        const withPM = unique
          .map((p, i) => ({
            ...p,
            pm: settled[i].status === 'fulfilled' ? settled[i].value : null,
          }))
          .filter((p) => p.pm != null); // can't rank a park without air data

        if (cancelled) return;
        setParks(withPM);
        setStatus('done');
      } catch (e) {
        if (cancelled) return;
        console.error(e);
        setError(e.message);
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const sorted = useMemo(() => [...parks].sort(SORTS[sortMode]), [parks, sortMode]);

  if (status === 'loading') return <div className="suggest"><p>กำลังค้นหาสวนสาธารณะใกล้คุณ...</p></div>;
  if (status === 'error') return <div className="suggest"><p style={{ color: 'red' }}>{error}</p></div>;

  return (
    <div className="suggest">
      <h2>สวนสาธารณะแนะนำ</h2>
      <p className="suggest__sub">
        ภายในรัศมี {RADIUS_KM} กม. · พบ {sorted.length} แห่ง
        {usedFallback && ' · ไม่ได้รับตำแหน่งของคุณ ใช้ใจกลางกรุงเทพฯ แทน'}
      </p>

      <div className="suggest__sort">
        {[
          ['best', 'ดีที่สุด'],
          ['nearest', 'ใกล้ที่สุด'],
          ['cleanest', 'PM2.5 ต่ำสุด'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={sortMode === key ? 'is-active' : ''}
            onClick={() => setSortMode(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="suggest__list">
        {sorted.slice(0, 20).map((p, i) => {
          const aqi = getAQILevel(p.pm);
          return (
            <li key={p.id} className={`suggest__item ${i === 0 ? 'is-top' : ''}`}>
              {i === 0 && <span className="suggest__badge">แนะนำ</span>}
              <div className="suggest__info">
                <strong>{p.name}</strong>
                {p.nameEn && <small>{p.nameEn}</small>}
                <span>{p.distanceKm.toFixed(1)} กม.</span>
              </div>
              <div className="suggest__pm" style={{ backgroundColor: aqi.color }}>
                {p.pm.toFixed(1)} · {aqi.label}
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                นำทาง
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default Suggestions;