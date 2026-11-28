import React, { useState, useEffect, useRef } from 'react';
import { searchPlaces } from '../services/places';

export default function PlaceInput({ placeholder, onSelect }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const selectedRef = useRef(false); // true right after the user picks a suggestion

  useEffect(() => {
    // Don't search again when the text was just filled in by a selection
    if (selectedRef.current) {
      selectedRef.current = false;
      return;
    }
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const places = await searchPlaces(text.trim(), controller.signal);
        setResults(places);
        setOpen(true);
      } catch (e) {
        if (e.name !== 'AbortError') console.error(e);
      } finally {
        setLoading(false);
      }
    }, 300); // debounce: wait until the user pauses typing

    return () => {
      clearTimeout(timer);
      controller.abort(); // cancel the previous request
    };
  }, [text]);

  const handleChange = (e) => {
    setText(e.target.value);
    onSelect(null); // text changed, so the old selection is no longer valid
  };

  const pick = (place) => {
    selectedRef.current = true;
    setText(place.name);
    setOpen(false);
    onSelect(place); // { name, lat, lon, ... }
  };

  return (
    <div className="place-input">
      <input
        className="top-bar__input"
        value={text}
        placeholder={placeholder}
        onChange={handleChange}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} // let the click register first
      />
      {open && (
        <ul className="place-input__list">
          {loading && <li className="place-input__hint">กำลังค้นหา...</li>}
          {!loading && results.length === 0 && (
            <li className="place-input__hint">ไม่พบสถานที่</li>
          )}
          {results.map((p) => (
            <li key={p.id} className="place-input__item" onMouseDown={() => pick(p)}>
              <strong>{p.name}</strong>
              {p.address && <small>{p.address}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}