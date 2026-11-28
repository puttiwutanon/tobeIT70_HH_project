import React, { useState } from 'react';
import { MapPin, Flag } from 'lucide-react';
import PlaceInput from './PlaceInput';
import './../styles/TopBar.scss';

const TopBar = ({ onSearch, loading }) => {
  const [start, setStart] = useState(null); // selected place object, or null
  const [end, setEnd] = useState(null);

  return (
    <div className="top-bar">
      <div className="top-bar__row">
        <div className="top-bar__icon-box"><MapPin size={18} className="top-bar__icon" /></div>
        <div>
          <label className="top-bar__label">เริ่มต้น :</label>
          <PlaceInput placeholder="กรอกสถานที่เริ่มต้น" onSelect={setStart} />
        </div>
      </div>
      <div className="top-bar__row">
        <div className="top-bar__icon-box"><Flag size={18} className="top-bar__icon" /></div>
        <div>
          <label className="top-bar__label">เป้าหมาย :</label>
          <PlaceInput placeholder="กรอกสถานที่เป้าหมาย" onSelect={setEnd} />
        </div>
      </div>
      <button disabled={loading || !start || !end} onClick={() => onSearch(start, end)}>
        {loading ? 'กำลังคำนวณ...' : 'หาเส้นทางอากาศสะอาด'}
      </button>
    </div>
  );
};

export default TopBar;