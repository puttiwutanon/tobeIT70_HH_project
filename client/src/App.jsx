// src/App.jsx
import {React, useEffect} from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MapPage from './pages/MapPages'; 
import Suggestions from './pages/Suggestions'; 
import Settings from './pages/Settings'; 
import BottomNav from './components/BottomNav';
import './styles/App.scss';
import './styles/theme.scss';
import { ThemeProvider } from './context/ThemeContext';
import { prefetchParks } from './services/parks';

export default function App() {
  useEffect(() => { prefetchParks(); }, []);
  return (
    <ThemeProvider>
      <Router>
          <div className="app-container">
          <div className="main-container">
            
            {/* Page Content */}
            <div className="page-content">
              <Routes>
                <Route path="/" element={<MapPage />} />
                <Route path="/suggestions" element={<Suggestions />} />
                <Route path="/settings" element={<Settings />} />
              </Routes>
            </div>

            {/* Navbar (Always visible) */}
            <div className="bottom">
              <BottomNav />
            </div>
            
          </div>
        </div>
      </Router>
    </ThemeProvider>
  );
}