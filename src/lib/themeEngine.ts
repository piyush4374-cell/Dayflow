import {
  DEFAULT_THEME_PREFERENCES,
  getAmbientTheme,
  normalizeThemePreferences,
} from '../../shared/themes';
import type { ThemePreferences } from '../../shared/types';

export const THEME_CACHE_KEY = 'dayflow_theme_prefs_v1';

export function loadCachedThemePreferences(): ThemePreferences {
  if (typeof window === 'undefined') return DEFAULT_THEME_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(THEME_CACHE_KEY);
    if (!raw) return DEFAULT_THEME_PREFERENCES;
    return normalizeThemePreferences(JSON.parse(raw) as Partial<ThemePreferences>);
  } catch {
    return DEFAULT_THEME_PREFERENCES;
  }
}

export function saveCachedThemePreferences(prefs: ThemePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyThemePreferences(prefs: ThemePreferences): void {
  if (typeof document === 'undefined') return;
  const normalized = normalizeThemePreferences(prefs);
  const theme = getAmbientTheme(normalized.themeId);
  const root = document.documentElement;

  root.dataset.theme = theme.id;
  root.dataset.themeMode = theme.mode;
  root.dataset.glow = normalized.glowIntensity;
  root.dataset.animation = normalized.animationEnabled ? 'on' : 'off';
  root.dataset.effects = normalized.effectsEnabled ? 'on' : 'off';
  root.classList.toggle('dark', theme.mode === 'dark');
  root.style.colorScheme = theme.mode;

  for (const [varName, value] of Object.entries(theme.vars)) {
    root.style.setProperty(varName, value);
  }
}
