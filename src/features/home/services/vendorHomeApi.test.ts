import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { formatPaiseToRupees, vendorHomeApi } from './vendorHomeApi';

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

describe('vendorHomeApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('vendor-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('formats paise into compact rupee strings', () => {
    expect(formatPaiseToRupees(42000)).toBe('₹420');
    expect(formatPaiseToRupees(1240000)).toBe('₹12.4k');
  });

  it('fetches vendor dashboard, orders, low-stock inventory, and toggles store status', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          vendorId: 'v1',
          storeName: 'Green Basket Kirana',
          isOpen: true,
          status: 'approved',
          rating: 4.8,
          today: '2026-12-08',
          ordersToday: { total: 15, byStatus: { ready_for_pickup: 2 } },
          revenueToday: { gross: 1240000, itemsSubtotal: 1200000, commission: 144000, net: 1056000, orderCount: 15 },
          pendingCount: 3,
          inFlightCount: 4,
          lowStockCount: 2,
          outOfStockCount: 0,
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', isOpen: false, status: 'approved', updatedAt: null }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { data: [{ id: 'o1', orderNo: 'TK-100', grandTotal: 42000, status: 'placed' }], meta: { total: 1, page: 1, limit: 5, pages: 1 } }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { data: [{ productId: 'i1', name: 'Milk', stock: 2 }], meta: { total: 1, page: 1, limit: 5, pages: 1 } }),
      );
    globalThis.fetch = fetchMock;

    const dash = await vendorHomeApi.getDashboard();
    expect(dash.storeName).toBe('Green Basket Kirana');

    const statusRes = await vendorHomeApi.setStoreStatus(false);
    expect(statusRes.isOpen).toBe(false);

    const orders = await vendorHomeApi.getRecentOrders(5);
    expect(orders.data[0].orderNo).toBe('TK-100');

    const lowStock = await vendorHomeApi.getLowStockInventory(5);
    expect(lowStock.data[0].stock).toBe(2);
  });
});
