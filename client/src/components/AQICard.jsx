import React, { useState, useEffect } from 'react';
import { MapPin, Wind, Leaf } from 'lucide-react'; 
import './../styles/AQICard.scss';

const getAQILevel = (pm25) => {
  if (pm25 < 10) return { level: 1, label: 'Good', color: '#4caf50' };
  if (pm25 < 25) return { level: 2, label: 'Fair', color: '#8bc34a' };
  if (pm25 < 50) return { level: 3, label: 'Moderate', color: '#ffeb3b' };
  if (pm25 < 75) return { level: 4, label: 'Poor', color: '#ff9800' };
  return { level: 5, label: 'Very Poor', color: '#f44336' };
};

const AQICard = ({ lat, lon }) => {
  const [airData, setAirData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

    const openWeatherApiKey = import.meta.env.VITE_openWeatherApiKey;

  useEffect(() => {
    if (lat == null || lon == null) return;

    const fetchAirQuality = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${openWeatherApiKey}`
        );
        
        if (!response.ok) throw new Error(`API error: ${response.status}`);
        
        const data = await response.json();
        
        // Safely check if data exists before setting state
        if (data.list && data.list.length > 0) {
          setAirData(data.list[0]); 
        } else {
          setError('No air quality data available for this location.');
        }
      } catch (err) {
        console.error('Failed to fetch air quality:', err);
        setError('Could not load air quality data.');
      } finally {
        setLoading(false);
      }
    };

    const timeoutId = setTimeout(() => {
      fetchAirQuality();
    }, 500); 

    return () => clearTimeout(timeoutId);
  }, [lat, lon, openWeatherApiKey]);

  // 1. Handle Loading State
  if (loading) {
    return (
      <div className="aqi-card">
        <div className="aqi-card__header"><h3>Air Quality</h3></div>
        <p>Loading air quality data...</p>
      </div>
    );
  }

  // 2. Handle Error State
  if (error) {
    return (
      <div className="aqi-card">
        <div className="aqi-card__header"><h3>Air Quality</h3></div>
        <p style={{ color: 'red' }}>{error}</p>
      </div>
    );
  }

  // 3. Handle Empty State (Initial render before any fetch)
  if (!airData) {
    return (
      <div className="aqi-card">
        <div className="aqi-card__header"><h3>Air Quality</h3></div>
        <p>Select a location to view air quality.</p>
      </div>
    );
  }

  // 4. NOW it is safe to access the data
  const pm25 = airData.components.pm2_5;
  const aqiInfo = getAQILevel(pm25);

  return (
    <div className="aqi-card">
      <div className="aqi-card__header">
        <h3>Air Quality</h3>
      </div>
      <div className="aqi-card__main">
        <div className="aqi-card__value">
          <span className="aqi-card__pm25">{pm25.toFixed(1)}</span>
          <span className="aqi-card__unit">μg/m³ PM2.5</span>
        </div>
        <div 
          className="aqi-card__status" 
          style={{ backgroundColor: aqiInfo.color, color: '#fff', padding: '4px 12px', borderRadius: '20px' }}
        >
          {aqiInfo.label}
        </div>
      </div>
    </div>
  );
};

export default AQICard;