import type { MenuItem } from '@/features/menus/types/menu';
import { getProjectName } from '@/shared/utils/projectCache';

export const generateBreadcrumbs = (pathname: string): any => getBreadcrumbsFromRoute(pathname);

export interface BreadcrumbNode {
  label: string;
  path?: string;
  href?: string;
}

/**
 * Derives a clean list of breadcrumb nodes for any URL pathname
 */
export function getBreadcrumbsFromRoute(
  pathname: string,
  _menuItems: MenuItem[] = []
): BreadcrumbNode[] {
  const cleanPath = pathname.split('?')[0].replace(/\/+$/, '') || '/';

  if (cleanPath === '/' || cleanPath === '/dashboard') {
    return [{ label: 'Dashboard' }];
  }

  if (cleanPath === '/projects') {
    return [{ label: 'Projects' }];
  }

  // Handle /projects/:projectId/... pattern
  const projectMatch = cleanPath.match(/^\/projects\/([^/]+)(?:\/(.*))?$/);
  if (projectMatch) {
    const [, projectId, rest] = projectMatch;
    const projectLabel = projectId === 'create'
      ? 'Create Project'
      : getProjectName(projectId);

    if (projectId === 'create') {
      return [{ label: 'Projects', path: '/projects' }, { label: 'Create Project' }];
    }

    const baseBreadcrumb: BreadcrumbNode[] = [
      { label: 'Projects', path: '/projects' },
      { label: projectLabel, path: `/projects/${projectId}/screens` },
    ];

    if (!rest || rest === 'overview' || rest === 'screens') {
      return [{ label: 'Projects', path: '/projects' }, { label: projectLabel }];
    }

    if (rest === 'delete') {
      return [{ label: 'Projects', path: '/projects' }, { label: projectLabel }];
    }

    if (rest === 'upload') {
      return [...baseBreadcrumb, { label: 'Upload Source File' }];
    }

    if (rest === 'bulk-convert') {
      return [...baseBreadcrumb, { label: 'Bulk Convert' }];
    }

    if (rest === 'data-migration') {
      const stage = new URLSearchParams(pathname.split('?')[1]).get('stage')?.toLowerCase();
      const workspacePath = stage === 'analyze' || stage === 'convert' || stage === 'validate'
        ? `/projects/${projectId}/screens?stage=${stage}`
        : `/projects/${projectId}/screens`;
      return [baseBreadcrumb[0], { label: projectLabel, path: workspacePath }, { label: 'Data migration' }];
    }

    if (rest === 'export') {
      return [...baseBreadcrumb, { label: 'Export' }];
    }

    if (rest === 'diagnostics') {
      return [...baseBreadcrumb, { label: 'Diagnostics & Error Logs' }];
    }

    // Handle /projects/:projectId/screens/:screenId/... pattern
    const screenMatch = rest.match(/^screens\/([^/]+)(?:\/(.*))?$/);
    if (screenMatch) {
      const [, screenId, screenAction] = screenMatch;
      const screenLabel = screenId.includes('.') ? screenId : screenId.toUpperCase();
      const screenBase: BreadcrumbNode[] = [
        ...baseBreadcrumb,
        { label: screenLabel, path: `/projects/${projectId}/screens/${screenId}/convert` },
      ];

      if (!screenAction || screenAction === 'convert') {
        return [...screenBase, { label: 'Convert' }];
      }
      if (screenAction === 'mapping') {
        return [...screenBase, { label: 'Field Mapping' }];
      }
      if (screenAction === 'review') {
        return [...screenBase, { label: 'Review Findings' }];
      }
      if (screenAction === 'result') {
        return [...screenBase, { label: 'Result Inspection' }];
      }
      if (screenAction === 'preview') {
        return [...screenBase, { label: 'Preview Studio' }];
      }
    }

    return baseBreadcrumb;
  }

  // Handle standalone routes
  if (cleanPath === '/diagnostics') {
    return [{ label: 'Diagnostics & System Logs' }];
  }

  if (cleanPath === '/documentation' || cleanPath === '/docs') {
    return [{ label: 'Resources' }, { label: 'Documentation' }];
  }

  if (cleanPath === '/user-guide') {
    return [{ label: 'Resources' }, { label: 'User Guide' }];
  }

  if (cleanPath === '/modernization-guide') {
    return [{ label: 'Resources' }, { label: 'Modernization Guide' }];
  }

  if (cleanPath.includes('/collaboration/feedback')) {
    return [{ label: 'Collaboration' }, { label: 'Feedback & Reviews' }];
  }
  if (cleanPath.includes('/contact')) {
    return [{ label: 'Collaboration' }, { label: 'Meeting Scheduler' }];
  }

  // Handle Enterprise Contracts routes & detail view (CONTRACT & BILLING)
  if (cleanPath === '/account/contracts' || cleanPath === '/contracts') {
    return [{ label: 'Contract & Billing' }, { label: 'Enterprise Contracts' }];
  }

  const contractDetailMatch = cleanPath.match(/^(?:\/account)?\/contracts\/([^/]+)/);
  if (contractDetailMatch) {
    const rawId = contractDetailMatch[1];
    const contractDisplayLabel = rawId.length > 15 ? 'Contract Details' : rawId;
    return [
      { label: 'Contract & Billing', path: '/contracts' },
      { label: 'Enterprise Contracts', path: '/contracts' },
      { label: contractDisplayLabel },
    ];
  }

  if (
    cleanPath === '/organization/profile' ||
    cleanPath.startsWith('/organization') ||
    cleanPath === '/account/company' ||
    cleanPath === '/account/company-profile'
  ) {
    return [{ label: 'Organization' }, { label: 'Organization Profile' }];
  }

  if (cleanPath.startsWith('/account')) {
    const base: BreadcrumbNode[] = [{ label: 'Account' }];
    if (cleanPath.includes('password')) return [...base, { label: 'Password & Security' }];
    if (cleanPath.includes('profile')) return [...base, { label: 'Profile Settings' }];
    return [...base, { label: 'Account Settings' }];
  }

  if (cleanPath.startsWith('/billing/invoices/') && cleanPath.endsWith('/pay')) {
    return [
      { label: 'Contract & Billing', path: '/billing/invoices' },
      { label: 'Invoices & Payments', path: '/billing/invoices' },
      { label: 'Invoice Payment' },
    ];
  }
  if (cleanPath.startsWith('/billing/contracts/') && cleanPath.endsWith('/pay')) {
    return [
      { label: 'Contract & Billing', path: '/contracts' },
      { label: 'Enterprise Contracts', path: '/contracts' },
      { label: 'Contract Payment' },
    ];
  }

  if (cleanPath === '/billing/usage') {
    return [{ label: 'Contract & Billing' }, { label: 'Service Usage & Quotas' }];
  }

  if (cleanPath === '/billing/invoices') {
    return [{ label: 'Contract & Billing' }, { label: 'Invoices & Payments' }];
  }

  if (cleanPath === '/billing/upgrade') {
    return [{ label: 'Contract & Billing' }, { label: 'Upgrade to Enterprise' }];
  }

  if (cleanPath === '/billing/pricing') {
    return [{ label: 'Contract & Billing' }, { label: 'Pricing Plans' }];
  }

  if (cleanPath.startsWith('/billing')) {
    return [{ label: 'Contract & Billing' }, { label: 'Subscription & Billing' }];
  }

  // Fallback segment parser
  const segments = cleanPath.split('/').filter(Boolean);
  const result: BreadcrumbNode[] = [];
  let accumulatedPath = '';

  segments.forEach((seg, index) => {
    accumulatedPath += `/${seg}`;
    const isLast = index === segments.length - 1;
    const label = seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ');

    result.push({
      label,
      path: isLast ? undefined : accumulatedPath,
    });
  });

  return result;
}
