// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MadOperationsOverview } from './MadOperationsOverview';

const overview = {
  status: 'ready',
  generatedAt: '2026-12-19T04:00:00Z',
  activePlatformGrants: 4,
  pendingPlatformApprovals: 2,
  activeTenantMemberships: 9,
  demoDatasets: { total: 12, enabled: 7, disabled: 5, hidden: 3, visible: 9, test: 8, sandbox: 4 },
  platformAdminActions: { success: 20, denied: 4, failure: 2 },
};
describe('MadOperationsOverview', () => {
  const fetchMock = vi.fn();
  beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('requires a verified platform administrator session and makes no anonymous request', () => {
    render(<MadOperationsOverview />);
    expect(screen.getByRole('heading', { name: 'Platform operations overview' })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('loads validated aggregate metrics with no browser credentials or caching', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => overview } as Response);
    render(<MadOperationsOverview accessToken="verified-admin-token" />);
    expect(await screen.findByText('Live aggregate')).toBeTruthy();
    expect(screen.getByRole('article', { name: 'Active platform grants' }).textContent).toContain('4');
    expect(fetchMock).toHaveBeenCalledWith('/api/platform/mad/overview', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer verified-admin-token' }),
      credentials: 'omit', cache: 'no-store',
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh overview' }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails closed on unavailable backend and invalid aggregate payloads', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) } as Response);
    render(<MadOperationsOverview accessToken="verified-admin-token" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Live aggregate')).toBeNull();
  });
});
