import { ROUTES } from '@/shared/constants/routes';
import type { NotificationCategory, SystemNotification } from '../api/notifications.api';

export interface CategoryDisplayMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const NOTIFICATION_CATEGORY_META: Record<NotificationCategory, CategoryDisplayMeta> = {
  ORGANIZATION: {
    label: 'Organization',
    shortLabel: 'Org',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  TEAM_MANAGEMENT: {
    label: 'Team Management',
    shortLabel: 'Team',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  PROJECT: {
    label: 'Project',
    shortLabel: 'Project',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  MODERNIZATION: {
    label: 'Modernization',
    shortLabel: 'Modernization',
    badgeClass: 'bg-blue-50 text-[#244A70] border-blue-200',
  },
  DOWNLOAD: {
    label: 'Download',
    shortLabel: 'Downloads',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  CONTRACT_BILLING: {
    label: 'Contract & Billing',
    shortLabel: 'Billing',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  SYSTEM: {
    label: 'System',
    shortLabel: 'System',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function formatRelativeTime(dateInput: string): string {
  const timeMs = new Date(dateInput).getTime();
  if (Number.isNaN(timeMs)) return dateInput;

  const diffSec = Math.max(0, Math.floor((Date.now() - timeMs) / 1000));
  if (diffSec < 45) return 'Just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin === 1) return '1 minute ago';
  if (diffMin < 60) return `${diffMin} minutes ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours === 1) return '1 hour ago';
  if (diffHours < 24) return `${diffHours} hours ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return new Date(timeMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function resolveFe1NotificationTarget(
  item: SystemNotification,
  ctx: { currentOrganizationId?: string; isPlatformAdmin?: boolean },
): { allowed: boolean; targetPath: string | null; reason?: string } {
  if (
    item.organizationId &&
    ctx.currentOrganizationId &&
    item.organizationId !== ctx.currentOrganizationId &&
    !ctx.isPlatformAdmin
  ) {
    return {
      allowed: false,
      targetPath: null,
      reason: 'This notification belongs to a different organization workspace.',
    };
  }

  const rawUrl = (item.actionUrl || item.link || '').trim();
  const resType = (item.resourceType || '').toUpperCase();
  const meta = item.metadata || {};
  const projectId =
    typeof meta.projectId === 'string' && meta.projectId ? meta.projectId : undefined;
  const screenId =
    typeof meta.screenId === 'string' && meta.screenId ? meta.screenId : undefined;

  if (resType === 'CONTRACT' || rawUrl.startsWith('/billing/contracts') || rawUrl.startsWith('/contracts') || rawUrl.startsWith('/sales/contracts')) {
    return {
      allowed: true,
      targetPath: item.resourceId ? `/contracts/${item.resourceId}` : ROUTES.CONTRACTS,
    };
  }

  if (resType === 'INVOICE' || rawUrl.startsWith('/billing/invoices')) {
    return { allowed: true, targetPath: ROUTES.BILLING.INVOICES };
  }

  if (resType === 'ORGANIZATION') {
    return {
      allowed: true,
      targetPath: rawUrl === '/settings/team' ? '/settings/team' : '/organization/profile',
    };
  }

  if (resType === 'TEAM' || resType === 'USER') {
    return {
      allowed: true,
      targetPath: rawUrl.includes('role') ? '/settings/roles' : '/settings/team',
    };
  }

  if (resType === 'PROJECT') {
    return {
      allowed: true,
      targetPath: item.resourceId ? `/projects/${item.resourceId}` : ROUTES.PROJECTS.LIST,
    };
  }

  if (resType === 'CONVERSION_JOB' || resType === 'VALIDATION_RUN') {
    if (projectId && screenId) {
      return {
        allowed: true,
        targetPath:
          resType === 'VALIDATION_RUN'
            ? `/projects/${projectId}/screens/${screenId}/review`
            : `/projects/${projectId}/screens/${screenId}/result`,
      };
    }
    return { allowed: true, targetPath: ROUTES.PROJECTS.LIST };
  }

  // Filter out routes unavailable in FE1 Self-Service portal
  if (
    !rawUrl ||
    rawUrl === '/downloads' ||
    rawUrl.startsWith('/managed-projects') ||
    rawUrl.startsWith('/conversion-requests') ||
    rawUrl.startsWith('/partners/') ||
    rawUrl.startsWith('/admin/') ||
    rawUrl.startsWith('/team-lead/') ||
    rawUrl.startsWith('/queue')
  ) {
    return { allowed: true, targetPath: null };
  }

  return { allowed: true, targetPath: rawUrl };
}
