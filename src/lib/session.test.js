import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getSession, saveSession } from './session.js';

describe('session utilities', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('stores the display user and CSRF value without retaining a legacy token', () => {
    sessionStorage.setItem('hiresphere_token', 'legacy-value');
    const user = { id: 'candidate-1', name: 'Test Candidate', role: 'candidate' };

    saveSession({ csrfToken: 'csrf-test-value', user });

    expect(sessionStorage.getItem('hiresphere_token')).toBeNull();
    expect(getSession()).toEqual({ csrfToken: 'csrf-test-value', user });
  });

  it('clears incomplete or malformed session data', () => {
    sessionStorage.setItem('hiresphere_csrf', 'csrf-test-value');
    expect(getSession()).toBeNull();
    expect(sessionStorage.getItem('hiresphere_csrf')).toBeNull();

    sessionStorage.setItem('hiresphere_csrf', 'csrf-test-value');
    sessionStorage.setItem('hiresphere_user', '{malformed');
    expect(getSession()).toBeNull();
    expect(sessionStorage.getItem('hiresphere_user')).toBeNull();
  });

  it('clears all session data when requested', () => {
    saveSession({
      csrfToken: 'csrf-test-value',
      user: { id: 'admin-1', role: 'admin' },
    });

    clearSession();

    expect(getSession()).toBeNull();
  });
});
