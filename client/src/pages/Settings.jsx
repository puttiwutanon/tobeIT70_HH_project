import React, { useState } from 'react';
import { User, Palette, Sun, Moon, Mail, Phone, MapPin } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import './../styles/Settings.scss';

const MOCK_USER = {
  name: 'สมชาย ใจดี',
  username: '@somchai',
  email: 'somchai@example.com',
  phone: '081-234-5678',
  location: 'ลาดกระบัง, กรุงเทพฯ',
  stats: [
    { label: 'เส้นทางที่ค้นหา', value: 24 },
    { label: 'สวนที่บันทึก', value: 8 },
    { label: 'วันที่ใช้งาน', value: 15 },
  ],
};

const TABS = [
  { id: 'profile', label: 'โปรไฟล์', Icon: User },
  { id: 'appearance', label: 'ธีม', Icon: Palette },
];

const THEMES = [
  { id: 'light', label: 'สว่าง', Icon: Sun },
  { id: 'dark', label: 'มืด', Icon: Moon },
];

function Settings() {
  const [tab, setTab] = useState('profile');
  const { theme, setTheme } = useTheme();

  return (
    <div className="settings">
      <h2 className="settings__title">ตั้งค่า</h2>

      <div className="settings__tabs" role="tablist">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`settings__tab ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <section className="card profile">
          <div className="profile__header">
            <div className="profile__avatar">{MOCK_USER.name.charAt(0)}</div>
            <div>
              <h3 className="profile__name">{MOCK_USER.name}</h3>
              <p className="profile__username">{MOCK_USER.username}</p>
            </div>
            <button className="btn profile__edit">แก้ไขโปรไฟล์</button>
          </div>

          <div className="profile__stats">
            {MOCK_USER.stats.map((s) => (
              <div key={s.label} className="profile__stat">
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          <ul className="profile__info">
            <li><Mail size={18} /> {MOCK_USER.email}</li>
            <li><Phone size={18} /> {MOCK_USER.phone}</li>
            <li><MapPin size={18} /> {MOCK_USER.location}</li>
          </ul>

          <button className="btn btn--outline profile__logout">ออกจากระบบ</button>
        </section>
      )}

      {tab === 'appearance' && (
        <section className="card appearance">
          <h3>เลือกธีม</h3>
          <p className="appearance__hint">ระบบจะจำค่าที่เลือกไว้ในเครื่องของคุณ</p>

          <div className="appearance__options">
            {THEMES.map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-pressed={theme === id}
                className={`theme-option theme-option--${id} ${theme === id ? 'is-selected' : ''}`}
                onClick={() => setTheme(id)}
              >
                <span className="theme-option__preview">
                  <span className="theme-option__bar" />
                  <span className="theme-option__bar theme-option__bar--short" />
                </span>
                <span className="theme-option__label">
                  <Icon size={16} /> {label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default Settings;