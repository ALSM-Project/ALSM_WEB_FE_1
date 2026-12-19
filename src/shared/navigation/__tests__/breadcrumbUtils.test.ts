import { describe, it, expect } from 'vitest';
import { generateBreadcrumbs } from '../breadcrumbUtils';

describe('breadcrumbUtils', () => {
  it('returns home breadcrumb at root', () => {
    expect(generateBreadcrumbs('/')).toEqual([{ label: 'Dashboard' }]);
  });

  it('returns Contract & Billing > Service Usage & Quotas for /billing/usage', () => {
    expect(generateBreadcrumbs('/billing/usage')).toEqual([
      { label: 'Contract & Billing' },
      { label: 'Service Usage & Quotas' },
    ]);
  });

  it('returns Contract & Billing > Invoices & Payments for /billing/invoices', () => {
    expect(generateBreadcrumbs('/billing/invoices')).toEqual([
      { label: 'Contract & Billing' },
      { label: 'Invoices & Payments' },
    ]);
  });

  it('returns Contract & Billing > Enterprise Contracts for /contracts', () => {
    expect(generateBreadcrumbs('/contracts')).toEqual([
      { label: 'Contract & Billing' },
      { label: 'Enterprise Contracts' },
    ]);
  });

  it('returns Organization > Organization Profile for /organization/profile', () => {
    expect(generateBreadcrumbs('/organization/profile')).toEqual([
      { label: 'Organization' },
      { label: 'Organization Profile' },
    ]);
  });

  it('includes clickable path on screen/program ObjectId in conversion breadcrumbs', () => {
    const nodes = generateBreadcrumbs('/projects/proj-1/screens/680659bfb32096f04133cbb7/review');
    expect(nodes[2]).toEqual({
      label: '680659BFB32096F04133CBB7',
      path: '/projects/proj-1/screens/680659bfb32096f04133cbb7/convert',
    });
    expect(nodes[3]).toEqual({ label: 'Review Findings' });
  });
});
