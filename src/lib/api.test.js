import { describe, expect, it, vi } from 'vitest';
import api from './api.js';
import { saveSession } from './session.js';

function captureRequest() {
  const adapter = vi.fn((config) => Promise.resolve({
    config,
    data: {},
    headers: {},
    request: {},
    status: 200,
    statusText: 'OK',
  }));
  return { adapter, send: (method, path) => api.request({ method, url: path, adapter }) };
}

describe('API session headers', () => {
  it('includes the CSRF header on writes but not safe read requests', async () => {
    saveSession({
      csrfToken: 'csrf-test-value',
      user: { id: 'candidate-1', role: 'candidate' },
    });
    const { adapter, send } = captureRequest();

    const readResponse = await send('get', '/jobs');
    expect(readResponse.config.headers.get('X-CSRF-Token')).toBeUndefined();

    const writeResponse = await send('patch', '/profile');
    expect(writeResponse.config.headers.get('X-CSRF-Token')).toBe('csrf-test-value');
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(writeResponse.config.withCredentials).toBe(true);
  });
});
