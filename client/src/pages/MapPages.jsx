import React, { useState } from 'react';
import TopBar from '../components/TopBar';
import MapView from '../components/MapView';
import AQICard from '../components/AQICard';
import { geocode, getCleanRoutes } from '../services/routing';

export default function MapPage() {
  const [mapCenter, setMapCenter] = useState({ lat: 13.7563, lon: 100.5018 });
  const [routes, setRoutes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [endpoints, setEndpoints] = useState(null);

  const handleSearch = async (start, end) => {
    setLoading(true);
    setError(null);
    try {
      const { fastest, cleanest, all } = await getCleanRoutes(start, end, 0.3);
      const same = fastest === cleanest;

      const others = all
        .filter((r) => r !== fastest && r !== cleanest)
        .map((r) => ({ ...r, color: 'rgba(160,160,160,0.7)', bold: false }));

      setRoutes([
        ...others,                                                        // other candidates, faint
        ...(same ? [] : [{ ...fastest, color: 'rgba(25,118,210,1)', bold: false }]), // fastest, blue
        { ...cleanest, color: 'rgba(46,125,50,1)', bold: true },          // chosen route, thick green
      ]);
      setEndpoints({ start, end });
      setSummary({ fastest, cleanest, same });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="map-wrapper">
        <MapView onCenterChange={setMapCenter} routes={routes} endpoints={endpoints} />
      </div>
      <div className="top-bar-wrapper">
        <TopBar onSearch={handleSearch} loading={loading} />
      </div>
      <div className="aqi-wrapper">
        <AQICard lat={mapCenter.lat} lon={mapCenter.lon} />
        {error && <p style={{ color: 'red' }}>{error}</p>}
        {summary && (
          <div className="route-summary">
            <p>เร็วที่สุด: {Math.round(summary.fastest.duration / 60)} นาที · PM2.5 เฉลี่ย {summary.fastest.avgPM.toFixed(1)}</p>
            {summary.same ? (
              <p>เส้นทางที่เร็วที่สุดก็คืออากาศดีที่สุดแล้ว</p>
            ) : (
              <p>อากาศสะอาดสุด: {Math.round(summary.cleanest.duration / 60)} นาที · PM2.5 เฉลี่ย {summary.cleanest.avgPM.toFixed(1)}</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}