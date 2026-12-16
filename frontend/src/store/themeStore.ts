import { create } from 'zustand';

interface ThemeState {
  dark: boolean;
  toggle: () => void;
  setDark: (dark: boolean) => void;
}

const THEME_KEY = 'smartfarm_theme';

function applyThemeClass(dark: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', dark);
  }
}

const initialDark = (() => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    const val = saved === 'dark';
    applyThemeClass(val);
    return val;
  } catch {
    return false;
  }
})();

export const useThemeStore = create<ThemeState>((set) => ({
  dark: initialDark,
  toggle: () =>
    set((s) => {
      const next = !s.dark;
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      applyThemeClass(next);
      return { dark: next };
    }),
  setDark: (dark) => {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    applyThemeClass(dark);
    set({ dark });
  },
}));
