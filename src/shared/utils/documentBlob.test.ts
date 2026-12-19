import { AxiosError, type AxiosInstance } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '@/services/api/apiClient';
import { tokenStore } from '@/services/api/tokenStore';
import { documentError } from './documentBlob';
import { billingService } from '@/features/billing/services/billing.service';


const client = (apiClient as unknown as { axios: AxiosInstance }).axios;
const originalBase = client.defaults.baseURL;
const originalAdapter = client.defaults.adapter;
const origin = 'https://user.alsmplatform.id.vn';
const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
const createObjectURL = vi.fn(() => 'blob:fixture-pdf');
const revokeObjectURL = vi.fn();
const BrowserURL = URL;
class TestURL extends BrowserURL {
  static createObjectURL = createObjectURL;
  static revokeObjectURL = revokeObjectURL;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('URL', TestURL);
  vi.spyOn(tokenStore, 'getAccessToken').mockReturnValue('fixture-access');
  client.defaults.baseURL = `${origin}/api/v1`;
});

afterEach(() => {
  client.defaults.baseURL = originalBase;
  client.defaults.adapter = originalAdapter;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('downloads the protected PDF with a JWT and releases its temporary download URL', async () => {
  vi.useFakeTimers();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toBe('ALSM-Contract-FIXTURE.pdf');
    expect(this.href).toBe('blob:fixture-pdf');
  });
  client.defaults.adapter = async (config) => {
    expect(client.getUri(config)).toBe(`${origin}/api/v1/enterprise-contracts/fixture/pdf?download=true`);
    expect(config.headers.get('Authorization')).toBe('Bearer fixture-access');
    expect(config.responseType).toBe('blob');
    return { config, data: pdf, status: 200, statusText: 'OK', headers: {} };
  };

  await billingService.downloadContractPdf('fixture', 'FIXTURE');
  expect(createObjectURL).toHaveBeenCalledWith(pdf);
  expect(click).toHaveBeenCalledOnce();
  expect(document.querySelector('a[download="ALSM-Contract-FIXTURE.pdf"]')).toBeNull();
  await vi.runAllTimersAsync();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:fixture-pdf');
});

it('does not start a browser download when the authorized API denies access', async () => {
  client.defaults.adapter = async (config) => {
    throw new AxiosError('Forbidden', undefined, config, undefined, {
      config, data: new Blob(), status: 403, statusText: 'Forbidden', headers: {},
    });
  };
  const error: unknown = await billingService.downloadContractPdf('fixture', 'FIXTURE').catch((error: unknown) => error);
  expect(documentError(error)).toMatch(/do not have permission/i);
  expect(createObjectURL).not.toHaveBeenCalled();
});
