import { afterEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/features/auth/types/auth';
import { tokenStore } from '@/services/api/tokenStore';
import { approvedCallback, consumeHandoff } from './handoffUrl';
import { getTargetHandoffUrl, redirectUserToPortal } from './providers';

const staff = { role: 'INTERNAL_SUPPORT' } as User;
const partner = { hasWeb3Access: true } as User;
const customer = { role: 'CUSTOMER' } as User;
const staffCallback = 'https://staff.alsmplatform.id.vn/auth/callback';
function returnTo(value: string) {
  window.history.replaceState(null, '', `/login?${new URLSearchParams({ returnTo: value })}`);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('cross-portal handoff', () => {
  it.each([
    'https://external.example.invalid/auth/callback',
    'https://staff.alsmplatform.id.vn.example.invalid/auth/callback',
    'http://staff.alsmplatform.id.vn/auth/callback',
    'https://fixture@staff.alsmplatform.id.vn/auth/callback',
    'https://staff.alsmplatform.id.vn/account',
    'https://staff.alsmplatform.id.vn/auth/callback?next=https://external.example.invalid/',
  ])('rejects invalid returnTo %s', (url) => {
    expect(approvedCallback(url)).toBeNull();
    returnTo(url);
    expect(getTargetHandoffUrl(staff)).not.toBe(url);
  });

  it('preserves the approved staff callback only for staff', () => {
    const callback = `${staffCallback}?next=%2Fcrm%2Fleads%2Ffixture`;
    returnTo(callback);
    expect(getTargetHandoffUrl(staff)).toBe(callback);
    expect(getTargetHandoffUrl(customer)).not.toBe(callback);
    expect(getTargetHandoffUrl(partner)).not.toBe(callback);
  });

  it('accepts a legacy staff alias and an explicitly configured loopback port', () => {
    vi.stubEnv('VITE_STAFF_PORTAL_URL', 'http://127.0.0.1:4312');
    expect(approvedCallback('http://127.0.0.1:4312/auth/callback')?.portal).toBe('staff');
    expect(approvedCallback('http://127.0.0.1:4313/auth/callback')).toBeNull();
    expect(approvedCallback('https://staff.54-253-74-65.sslip.io/auth/callback')?.portal).toBe('staff');
  });

  it('scrubs query credentials without using them to establish a session', () => {
    window.history.replaceState(null, '', '/auth/callback?access_token=old-access&refresh_token=old-refresh');
    expect(consumeHandoff('/auth/callback')).toMatchObject({ accessToken: null, refreshToken: null });
    expect(window.location.search).toBe('');
  });

  it('hands off an authorized FE1 partner to the official Workspace with fragment credentials', async () => {
    const callback = 'https://workspace.alsmplatform.id.vn/auth/callback';
    returnTo(callback);
    expect(getTargetHandoffUrl(partner)).toBe(callback);
    expect(getTargetHandoffUrl(customer)).toBeNull();
    expect(getTargetHandoffUrl(staff)).toBeNull();
    expect(getTargetHandoffUrl({ ...staff, hasWeb3Access: true })).toBe(callback);

    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });
    const handoff = vi.spyOn(tokenStore, 'handoff').mockImplementation(async (send) => {
      send({ accessToken: 'fixture-access', refreshToken: 'fixture-refresh' });
    });
    await redirectUserToPortal('https://external.example.invalid/auth/callback');
    expect(handoff).not.toHaveBeenCalled();
    await redirectUserToPortal(callback);
    const target = new URL(assign.mock.calls[0][0]);
    expect(target.origin).toBe('https://workspace.alsmplatform.id.vn');
    expect(target.search).toBe('');
    expect(new URLSearchParams(target.hash.slice(1)).get('access_token')).toBe('fixture-access');
    expect(new URLSearchParams(target.hash.slice(1)).get('refresh_token')).toBe('fixture-refresh');
  });
});
