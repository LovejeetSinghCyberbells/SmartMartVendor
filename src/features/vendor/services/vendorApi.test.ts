import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { vendorApi } from './vendorApi';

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

describe('vendorApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('vendor-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fetches and updates store profile, lists orders, inventory, earnings, settlements, and staff', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', storeName: 'Green Basket', isOpen: true }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', storeName: 'Green Basket Updated', isOpen: true }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { data: [{ id: 'o1', orderNo: 'TK-200', grandTotal: 50000, status: 'placed' }], meta: { total: 1, page: 1, limit: 50, pages: 1 } }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { data: [{ productId: 'p1', name: 'Atta', stock: 12 }], meta: { total: 1, page: 1, limit: 50, pages: 1 } }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { grossSales: 100000, totalCommission: 10000, netEarnings: 90000, pendingPayout: 20000, settledTotal: 70000, orderCount: 5, lastSettlement: null }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { data: [{ id: 's1', netPayable: 70000, status: 'paid' }], meta: { total: 1, page: 1, limit: 20, pages: 1 } }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, []));

    globalThis.fetch = fetchMock;

    const profile = await vendorApi.getStoreProfile();
    expect(profile.storeName).toBe('Green Basket');

    const updated = await vendorApi.updateStoreProfile({ storeName: 'Green Basket Updated' });
    expect(updated.storeName).toBe('Green Basket Updated');

    const orders = await vendorApi.listOrders({ limit: 50 });
    expect(orders.data[0].orderNo).toBe('TK-200');

    const inv = await vendorApi.listInventory({ limit: 50 });
    expect(inv.data[0].productId).toBe('p1');

    const earnings = await vendorApi.getEarnings();
    expect(earnings.netEarnings).toBe(90000);

    const settlements = await vendorApi.listSettlements();
    expect(settlements.data[0].id).toBe('s1');

    const staff = await vendorApi.listStaff();
    expect(staff).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });
});
