import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotificationsBell } from '../components/NotificationsBell';
import { notificationsApi } from '../api/notifications.api';
import { notify } from '@/shared/ui/Toast';

const mockNavigate = vi.fn();
let mockAuthState = {
  user: {
    id: 'user-fe1',
    email: 'cust@acme.io',
    fullName: 'Customer One',
    organizationId: 'org-1',
    isPlatformAdmin: false,
  },
  isAuthenticated: true,
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/app/providers', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../api/notifications.api', () => ({
  notificationsApi: {
    list: vi.fn(),
    getUnreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    deleteNotification: vi.fn(),
  },
}));

describe('FE1 NotificationsBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationsApi.getUnreadCount).mockResolvedValue({ unreadCount: 2 });
    vi.mocked(notificationsApi.list).mockResolvedValue({
      items: [
        {
          id: 'fe1-n1',
          type: 'INVOICE_ISSUED',
          category: 'CONTRACT_BILLING',
          title: 'Invoice Issued',
          message: 'Invoice INV-101 is awaiting payment.',
          resourceType: 'INVOICE',
          resourceId: 'inv-101',
          organizationId: 'org-1',
          actionUrl: '/billing/invoices',
          isRead: false,
          createdAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
        },
      ],
      unreadCount: 2,
      nextCursor: null,
      hasMore: false,
    });
    vi.mocked(notificationsApi.markRead).mockResolvedValue({ id: 'fe1-n1', isRead: true, unreadCount: 1 });
    vi.mocked(notificationsApi.markAllRead).mockResolvedValue({ updatedCount: 2, unreadCount: 0 });
    vi.mocked(notificationsApi.deleteNotification).mockResolvedValue({ deleted: true, id: 'fe1-n1', unreadCount: 0 });
  });

  it('loads unread count badge, displays list, marks read, and navigates safely', async () => {
    render(
      <MemoryRouter>
        <NotificationsBell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent('2');
    });

    fireEvent.click(screen.getByRole('button', { name: /Notifications/i }));
    const item = await screen.findByText('Invoice Issued');
    fireEvent.click(item);

    await waitFor(() => {
      expect(notificationsApi.markRead).toHaveBeenCalledWith('fe1-n1');
      expect(mockNavigate).toHaveBeenCalledWith('/billing/invoices');
    });
  });

  it('prevents cross-organization navigation and renders error retry state', async () => {
    const warnSpy = vi.spyOn(notify, 'warning').mockImplementation(() => '');
    vi.mocked(notificationsApi.list)
      .mockRejectedValueOnce(new Error('Server timeout'))
      .mockResolvedValueOnce({
        items: [
          {
            id: 'fe1-cross',
            type: 'PROJECT_CREATED',
            category: 'PROJECT',
            title: 'Other Org Project',
            message: 'Created in Org 2',
            organizationId: 'org-2',
            resourceType: 'PROJECT',
            resourceId: 'p-2',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
        nextCursor: null,
        hasMore: false,
      });

    render(
      <MemoryRouter>
        <NotificationsBell />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Notifications/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server timeout');

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    const crossItem = await screen.findByText('Other Org Project');
    fireEvent.click(crossItem);

    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/different organization/i));
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
