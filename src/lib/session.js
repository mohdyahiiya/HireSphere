const LEGACY_TOKEN_KEY = 'hiresphere_token';
const CSRF_KEY = 'hiresphere_csrf';
const USER_KEY = 'hiresphere_user';

export function getSession() {
  sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  const csrfToken = sessionStorage.getItem(CSRF_KEY);
  const rawUser = sessionStorage.getItem(USER_KEY);

  if (!csrfToken || !rawUser) {
    if (csrfToken || rawUser) {
      clearSession();
    }
    return null;
  }

  try {
    const user = JSON.parse(rawUser);
    if (!user || typeof user.role !== 'string') {
      clearSession();
      return null;
    }

    return { csrfToken, user };
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession({ csrfToken, user }) {
  if (typeof csrfToken !== 'string' || typeof user?.role !== 'string') {
    throw new Error('The authentication response did not contain valid session data.');
  }
  sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  sessionStorage.setItem(CSRF_KEY, csrfToken);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  sessionStorage.removeItem(LEGACY_TOKEN_KEY);
  sessionStorage.removeItem(CSRF_KEY);
  sessionStorage.removeItem(USER_KEY);
}
