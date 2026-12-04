import { describe, it, expect, vi, afterEach } from 'vitest';

describe('STG-02 env configuration (Web 1)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses configured staging portal and API URLs instead of localhost', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api-staging.alsm.local');
    vi.stubEnv('VITE_STAFF_PORTAL_URL', 'https://staff-staging.alsm.local');
    vi.stubEnv('VITE_WEB3_PORTAL_URL', 'https://partner-staging.alsm.local');

    const { env } = await import('./env');
    expect(env.apiBaseUrl).toBe('https://api-staging.alsm.local');
    expect(env.staffPortalUrl).toBe('https://staff-staging.alsm.local');
    expect(env.web3PortalUrl).toBe('https://partner-staging.alsm.local');
  });
});
