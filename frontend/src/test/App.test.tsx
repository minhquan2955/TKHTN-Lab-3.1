import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { useAuthStore } from '../store/authStore';
import { validateHysteresisThresholds } from '../utils/validation';

describe('Smart Farm Frontend Verification', () => {
  it('validates hysteresis bounds correctly', () => {
    const ok = validateHysteresisThresholds({
      soilOn: 30,
      soilOff: 60,
      tempOn: 35,
      tempOff: 32,
      lightOn: 30,
      lightOff: 40,
    });
    expect(ok.valid).toBe(true);

    const invalid = validateHysteresisThresholds({
      soilOn: 65,
      soilOff: 60,
      tempOn: 30,
      tempOff: 32,
      lightOn: 50,
      lightOff: 40,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.soilOn).toBeDefined();
    expect(invalid.errors.tempOn).toBeDefined();
    expect(invalid.errors.lightOn).toBeDefined();
  });

  it('redirects unauthenticated users to /login', () => {
    useAuthStore.getState().clearAuth();
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
  });
});
