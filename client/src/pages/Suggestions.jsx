import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getNearbyParks } from '../services/parks';
import { getPM25 } from '../services/airQuality';
import { getAQILevel } from '../utils/aqi';
import { cacheGet, cacheSet } from '../utils/cache';
import './../styles/Suggestions.scss';

const RADIUS_KM = 10;
const FALLBACK = { lat: 13.7563, lon: 100.5018 }; // central Bangkok
const PM_BUCKET = 2; // µg/m³: differences smaller than this count as "equal"
const LOC_KEY = 'lastLocation';

const round3 = (v) => Math.round(v * 1000) / 1000; // ~100 m, plenty for a 10 km search

function getUserLocation() {
  return new Promise((resolve) => {
    // reuse a recent location instantly instead of waiting for GPS again
    const saved = cacheGet(LOC_KEY, 60 * 60 * 1000);
    if (saved) return resolve({ ...saved, fallback: false });

    if (!navigator.geolocation) return resolve({ ...FALLBACK, fallback: true });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: round3(pos.coords.latitude), lon: round3(pos.coords.longitude) };
        cacheSet(LOC_KEY, loc);
        resolve({ ...loc, fallback: false });
      },
      () => resolve({ ...FALLBACK, fallback: true }),
      // low accuracy = Wi-Fi/cell location, which answers in well under a second
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

// parks without PM2.5 data sort last
const bucket = (p) => (p.pm == null ? Infinity : Math.round(p.pm / PM_BUCKET));
const rawPM = (p) => (p.pm == null ? Infinity : p.pm);
const cmp = (a, b) => (a === b ? 0 : a < b ? -1 : 1);

const SORTS = {
  best: (a, b) => cmp(bucket(a), bucket(b)) || a.distanceKm - b.distanceKm,
  nearest: (a, b) => a.distanceKm - b.distanceKm,
  cleanest: (a, b) => cmp(rawPM(a), rawPM(b)) || a.distanceKm - b.distanceKm,
};

function Suggestions() {
  const [parks, setParks] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | done | error
  const [pmLoading, setPmLoading] = useState(false);
  const [error, setError] = useState(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [sortMode, setSortMode] = useState('best');
  const runRef = useRef(0); // ignore results from outdated runs

  const load = useCallback(async () => {
    const run = ++runRef.current;
    setStatus('loading');
    setError(null);

    try {
      const user = await getUserLocation();
      if (run !== runRef.current) return;
      setUsedFallback(user.fallback);

      const nearby = await getNearbyParks(user.lat, user.lon, RADIUS_KM);
      if (run !== runRef.current) return;

      // 1) show the list right away (distance only)
      setParks(nearby.map((p) => ({ ...p, pm: null })));
      setStatus('done');

      // 2) fill in PM2.5 (one real call per ~5 km cell, the rest is cached)
      setPmLoading(true);
      const settled = await Promise.allSettled(nearby.map((p) => getPM25(p.lat, p.lon)));
      if (run !== runRef.current) return;

      setParks(
        nearby.map((p, i) => ({
          ...p,
          pm: settled[i].status === 'fulfilled' ? settled[i].value : null,
        }))
      );
      setPmLoading(false);
    } catch (e) {
      if (run !== runRef.current) return;
      console.error(e);
      setError(e.message);
      setStatus('error');
      setPmLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      runRef.current++; // cancel on unmount
    };
  }, [load]);

  const sorted = useMemo(() => [...parks].sort(SORTS[sortMode]), [parks, sortMode]);

  if (status === 'loading') {
    return (
      <div className="suggest">
        <h2>สวนสาธารณะแนะนำ</h2>
        <p className="suggest__sub">กำลังค้นหาสวนสาธารณะใกล้คุณ...</p>
        <div className="suggest__list">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="suggest__skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="suggest">
        <h2>สวนสาธารณะแนะนำ</h2>
        <p style={{ color: '#f04747' }}>โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง</p>
        <p className="suggest__sub">{error}</p>
        <button className="suggest__retry" onClick={load}>ลองอีกครั้ง</button>
      </div>
    );
  }

  return (
    <div className="suggest">
      <h2>สวนสาธารณะแนะนำ</h2>
      <p className="suggest__sub">
        ภายในรัศมี {RADIUS_KM} กม. · พบ {sorted.length} แห่ง
        {pmLoading && ' · กำลังโหลดค่า PM2.5...'}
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
          const aqi = p.pm != null ? getAQILevel(p.pm) : null;
          const isTop = i === 0 && !pmLoading && p.pm != null;
          return (
            <li key={p.id} className={`suggest__item ${isTop ? 'is-top' : ''}`}>
              {isTop && <span className="suggest__badge">แนะนำ</span>}
              <div className="suggest__info">
                <strong>{p.name}</strong>
                {p.nameEn && <small>{p.nameEn}</small>}
                <span>{p.distanceKm.toFixed(1)} กม.</span>
              </div>
              {aqi ? (
                <div className="suggest__pm" style={{ backgroundColor: aqi.color }}>
                  {p.pm.toFixed(1)} · {aqi.label}
                </div>
              ) : (
                <div className="suggest__pm suggest__pm--empty">
                  {pmLoading ? 'กำลังโหลด...' : 'ไม่มีข้อมูล'}
                </div>
              )}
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