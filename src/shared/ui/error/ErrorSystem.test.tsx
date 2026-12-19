import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  ErrorBoundary,
  ErrorState,
  NetworkErrorState,
} from './index';
import {
  AccessDeniedPage,
  NotFoundPage,
  ServerErrorPage,
  ServiceUnavailablePage,
  SessionExpiredPage,
} from '@/shared/pages';

const authState = vi.hoisted(() => ({
  isAuthenticated: true,
  isLoading: false,
  user: { id: 'u1', email: 'user@alsm.test', role: 'VIEWER' },
}));

vi.mock('@/app/providers', () => ({
  useAuth: () => authState,
}));

const ThrowingChild: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('INTERNAL_STACK_TRACE_LEAK');
  }
  return <div>Recovered View</div>;
};

describe('ALSM Enterprise Error State Design System (FE1)', () => {
  it('renders 403 AccessDeniedPage with enterprise shield illustration and safe navigation', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/restricted']}>
        <Routes>
          <Route path="/restricted" element={<AccessDeniedPage />} />
          <Route path="/dashboard" element={<h1>User Dashboard</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('ERROR 403 · RESTRICTED ACCESS')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Access Restricted' })).toBeInTheDocument();
    expect(container.textContent).not.toContain('🔒');

    fireEvent.click(screen.getByRole('button', { name: /Back to Dashboard/i }));
    expect(screen.getByRole('heading', { name: 'User Dashboard' })).toBeInTheDocument();
  });

  it('renders 404 NotFoundPage with Back to Home when unauthenticated and Back to Dashboard when authenticated', () => {
    authState.isAuthenticated = false;
    const { unmount } = render(
      <MemoryRouter initialEntries={['/unknown']}>
        <Routes>
          <Route path="*" element={<NotFoundPage fullPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Back to Home/i })).toBeInTheDocument();
    unmount();

    authState.isAuthenticated = true;
    render(
      <MemoryRouter initialEntries={['/unknown']}>
        <Routes>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /Back to Dashboard/i })).toBeInTheDocument();
  });

  it('renders 500 ServerErrorPage, 503 ServiceUnavailablePage, and SessionExpiredPage', () => {
    const { unmount: u1 } = render(
      <MemoryRouter>
        <ServerErrorPage referenceId="ERR-FE1-100" />
      </MemoryRouter>,
    );
    expect(screen.getByText('ERROR 500 · SYSTEM ERROR')).toBeInTheDocument();
    expect(screen.getByText('ERR-FE1-100')).toBeInTheDocument();
    u1();

    const { unmount: u2 } = render(
      <MemoryRouter>
        <ServiceUnavailablePage />
      </MemoryRouter>,
    );
    expect(screen.getByText('ERROR 503 · SERVICE UNAVAILABLE')).toBeInTheDocument();
    u2();

    render(
      <MemoryRouter>
        <SessionExpiredPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Your Session Has Expired' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In Again/i })).toBeInTheDocument();
  });

  it('ErrorBoundary catches render errors without exposing raw exception text', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByText('APPLICATION ERROR · VIEW INTERRUPTED')).toBeInTheDocument();
    expect(screen.queryByText(/INTERNAL_STACK_TRACE_LEAK/)).not.toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('renders NetworkErrorState and embedded ErrorState with accessible alert role', () => {
    const onRetry = vi.fn();
    render(
      <>
        <NetworkErrorState reason="offline" onRetry={onRetry} />
        <ErrorState title="Unable to load projects" message="Retry shortly." onRetry={onRetry} />
      </>,
    );

    expect(screen.getByText('Connection Lost')).toBeInTheDocument();
    expect(screen.getByText('Unable to load projects')).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });
});
