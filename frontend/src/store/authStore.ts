import { create } from 'zustand';
import type { AuthResponse, UserDto, UserRole } from '../types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserDto | null;
  setAuth: (auth: AuthResponse) => void;
  clearAuth: () => void;
  hasRole: (role: UserRole) => boolean;
  canControl: () => boolean;
}

const STORAGE_KEY = 'smartfarm_auth_v1';

function loadInitial(): { accessToken: string | null; refreshToken: string | null; user: UserDto | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { accessToken: null, refreshToken: null, user: null };
    return JSON.parse(raw);
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

const initial = loadInitial();

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initial.accessToken,
  refreshToken: initial.refreshToken,
  user: initial.user,

  setAuth: (auth) => {
    const next = {
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
      user: auth.user,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    set(next);
  },

  clearAuth: () => {
    localStorage.removeItem(STORAGE_KEY);
    set({ accessToken: null, refreshToken: null, user: null });
  },

  hasRole: (role) => {
    const user = get().user;
    return !!user?.roles?.includes(role);
  },

  canControl: () => {
    const roles = get().user?.roles ?? [];
    return roles.includes('ROLE_ADMIN') || roles.includes('ROLE_OPERATOR');
  },
}));
