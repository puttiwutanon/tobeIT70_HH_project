import React, { useRef, useEffect, useState } from 'react';
import './../styles/MapView.scss';

const KEY = import.meta.env.VITE_LONGDO_KEY;

function loadLongdo() {
  if (window.longdo) return Promise.resolve(window.longdo);
  if (window.__longdoPromise) return window.__longdoPromise;
  window.__longdoPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://api.longdo.com/map/?key=${KEY}`;
    s.async = true;
    s.onload = () => resolve(window.longdo);
    s.onerror = () => reject(new Error('Failed to load Longdo Map script'));
    document.head.appendChild(s);
  });
  return window.__longdoPromise;
}

const MapView = ({ onCenterChange, routes = [], endpoints = null }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef([]);
  const [mapReady, setMapReady] = useState(false);

  // 1. Create the map once
  useEffect(() => {
    let cancelled = false;

    loadLongdo()
      .then((longdo) => {
        if (cancelled || mapRef.current || !containerRef.current) return;

        const map = new longdo.Map({
          placeholder: containerRef.current,
          zoom: 10,
          location: { lon: 100.5018, lat: 13.7563 },
        });
        mapRef.current = map;

        const reportCenter = () => {
          const c = map.location();
          onCenterChange?.({ lat: c.lat, lon: c.lon });
        };
        reportCenter();
        map.Event.bind('drop', reportCenter); // after the user finishes dragging
        map.Event.bind('zoom', reportCenter);

        setMapReady(true);
      })
      .catch((e) => console.error(e));

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Draw routes whenever they change
  useEffect(() => {
    const map = mapRef.current;
    const longdo = window.longdo;
    if (!mapReady || !map || !longdo) return;

    overlaysRef.current.forEach((o) => map.Overlays.remove(o));
    overlaysRef.current = [];
    if (!routes.length) return;

    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;

    routes.forEach((r) => {
      const pts = r.coords.map(([lon, lat]) => {
        minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
        minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
        return { lon, lat };
      });
      const line = new longdo.Polyline(pts, {
        lineWidth: r.bold ? 6 : 3,
        lineColor: r.color,
      });
      map.Overlays.add(line);
      overlaysRef.current.push(line);
    });

    if (endpoints) {
      [endpoints.start, endpoints.end].forEach((p) => {
        const m = new longdo.Marker({ lon: p.lon, lat: p.lat }, { title: p.name });
        map.Overlays.add(m);
        overlaysRef.current.push(m);
      });
    }

    map.bound({ minLon, minLat, maxLon, maxLat });
  }, [routes, endpoints, mapReady]);

  return (
    <div
      ref={containerRef}
      className="map-canvas"
      style={{ height: '100%', width: '100%', position: 'absolute', inset: 0 }}
    />
  );
};

export default MapView;