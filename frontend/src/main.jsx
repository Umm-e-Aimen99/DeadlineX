import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './styles.css';

// Apply the saved theme (light/dark) before the page is shown
try {
  document.documentElement.setAttribute('data-theme', localStorage.getItem('deadlinex_theme') || 'light');
} catch (e) {}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
