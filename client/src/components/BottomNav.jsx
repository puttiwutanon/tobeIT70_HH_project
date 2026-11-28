import React from 'react';
import { NavLink } from 'react-router-dom';
import { Map, Lightbulb, Settings } from 'lucide-react';
import './../styles/BottomNav.scss';

const BottomNav = () => {
  const navItems = [
    { path: '/', label: 'Maps', icon: <Map size={24} /> },
    { path: '/suggestions', label: 'Suggest Park', icon: <Lightbulb size={24} /> },
    { path: '/settings', label: 'Setting', icon: <Settings size={24} /> },
  ];

  return (
    <div className="floating-nav">
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          // NavLink automatically passes isActive true/false
          className={({ isActive }) => 
            `floating-nav__item ${isActive ? 'active' : ''}`
          }
        >
          <div className="floating-nav__icon">{item.icon}</div>
          <span className="floating-nav__label">{item.label}</span>
        </NavLink>
      ))}
    </div>
  );
};

export default BottomNav;