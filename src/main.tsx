import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { applyThemePreferences, loadCachedThemePreferences } from './lib/themeEngine';

applyThemePreferences(loadCachedThemePreferences());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
