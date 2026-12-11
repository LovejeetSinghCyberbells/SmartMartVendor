import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { mapNotificationRow, notificationsApi } from './notificationsApi';

function mockJsonResponse(status: number, body?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: () => 'application/json',
    },
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe('notificationsApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('user-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('maps NotificationRow into UI notification item', () => {
    const mapped = mapNotificationRow({
      id: 'n1',
      type: 'order_dispatched',
      title: 'Order out for delivery',
      body: 'Your order is on the way.',
      data: { orderId: 'ord-1' },
      readAt: null,
      createdAt: new Date().toISOString(),
    });

    expect(mapped).toMatchObject({
      id: 'n1',
      type: 'order',
      title: 'Order out for delivery',
      message: 'Your order is on the way.',
      group: 'Today',
      read: false,
      orderId: 'ord-1',
    });
  });

  it('lists notifications, gets unread count, marks one read, and marks all read', async () => {
    const sample = {
      id: 'n1',
      type: 'order_placed',
      title: 'Order placed',
      body: 'Received your order.',
      data: null,
      readAt: null,
      createdAt: '2026-12-08T10:00:00.000Z',
    };

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          data: [sample],
          meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, { count: 1 }))
      .mockResolvedValueOnce(
        mockJsonResponse(200, { ...sample, readAt: '2026-12-08T10:05:00.000Z' }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, { updated: 1 }));

    globalThis.fetch = fetchMock;

    const list = await notificationsApi.listNotifications({ limit: 20 });
    expect(list.data).toHaveLength(1);

    const unread = await notificationsApi.getUnreadCount();
    expect(unread.count).toBe(1);

    const readOne = await notificationsApi.markRead('n1');
    expect(readOne.readAt).toBeTruthy();

    const readAll = await notificationsApi.markAllRead();
    expect(readAll.updated).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
