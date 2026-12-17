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

  it('fetches and updates store profile with nested contact, hours, and vacation mode', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', storeName: 'Green Basket', isOpen: true }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', storeName: 'Green Basket Updated', isOpen: true }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', openingHours: [{ day: 1, open: '08:00', close: '21:00' }] }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'v1', vacation: { active: true, until: '2026-12-31', note: 'Holiday' } }),
      );

    globalThis.fetch = fetchMock;

    const profile = await vendorApi.getStoreProfile();
    expect(profile.storeName).toBe('Green Basket');

    await vendorApi.updateStoreProfile({
      storeName: 'Green Basket Updated',
      phone: '9876543210',
      email: 'shop@example.com',
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'PUT',
      body: JSON.stringify({
        storeName: 'Green Basket Updated',
        contact: { phone: '9876543210', email: 'shop@example.com' },
      }),
    });

    await vendorApi.updateWorkingHours([{ day: 1, open: '08:00', close: '21:00' }], 15);
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      method: 'PUT',
      body: JSON.stringify({
        hours: [{ day: 1, open: '08:00', close: '21:00' }],
        closingBufferMins: 15,
      }),
    });

    const vac = await vendorApi.updateStoreVacation({
      active: true,
      until: '2026-12-31',
      note: 'Holiday',
    });
    expect(vac.vacation?.active).toBe(true);
  });

  it('manages order lifecycle, items, partner assignment, catalog, inventory, settlements, and staff', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'o1', orderNo: 'TK-200', status: 'placed' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'o1', orderNo: 'TK-200', status: 'accepted' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'o1', orderNo: 'TK-200', status: 'assigned' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'p1', name: 'Apples', price: 15000 }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { productId: 'p1', stock: 35 }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 's1', netPayable: 70000, status: 'paid' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, { id: 'st1', name: 'Ramesh', staffRole: 'BILLER', status: 'active' }),
      );

    globalThis.fetch = fetchMock;

    const order = await vendorApi.getOrderDetail('o1');
    expect(order.orderNo).toBe('TK-200');

    const accepted = await vendorApi.acceptOrder('o1', 20);
    expect(accepted.status).toBe('accepted');

    const assigned = await vendorApi.assignOrderPartner('o1', 'dp-1');
    expect(assigned.status).toBe('assigned');

    const product = await vendorApi.createProduct({
      name: 'Apples',
      categoryId: 'cat-1',
      unit: 'kg',
      unitValue: 1,
      sku: 'APL-1',
      mrp: 18000,
      price: 15000,
      openingStock: 10,
    });
    expect(product.id).toBe('p1');

    const adjusted = await vendorApi.adjustStock('p1', {
      delta: 25,
      reason: 'restock',
      note: 'Morning crate',
    });
    expect(adjusted.stock).toBe(35);

    const settlement = await vendorApi.getSettlementDetail('s1');
    expect(settlement.netPayable).toBe(70000);

    const staff = await vendorApi.createStaff({
      name: 'Ramesh',
      phone: '9876543210',
      password: 'Password@1234',
      staffRole: 'BILLER',
    });
    expect(staff.staffRole).toBe('BILLER');
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  it('unwraps paginated staff, presets roles, reports, and strips phone on updateStaff', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          data: [{ id: 'st1', name: 'Priya', phone: '9876543210', staffRole: 'BILLER', permissions: [], status: 'active' }],
          meta: { page: 1, limit: 20, total: 1, pages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          permissions: ['products.view', 'billing.view'],
          presets: { BILLER: ['billing.view', 'billing.create'] },
          grantable: ['billing.view'],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          range: { from: '2026-12-01', to: '2026-12-16' },
          groupBy: 'day',
          buckets: [{ period: '2026-12-16', orders: 4, gross: 50000, commission: 5000, net: 45000 }],
          totals: { orders: 4 },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          range: { from: '2026-12-01', to: '2026-12-16' },
          products: [{ productId: 'p1', name: 'Milk', unitsSold: 12, revenue: 64800 }],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'st1', name: 'Priya Updated', staffRole: 'MANAGER', permissions: [], status: 'active' }),
      );
    globalThis.fetch = fetchMock;

    const staffList = await vendorApi.listStaff();
    expect(staffList).toHaveLength(1);
    expect(staffList[0].id).toBe('st1');

    const roles = await vendorApi.getStaffRoles();
    expect(roles[0]).toEqual({ role: 'BILLER', permissions: ['billing.view', 'billing.create'] });

    const sales = await vendorApi.getSalesReport({ groupBy: 'day' });
    expect(sales[0].net).toBe(45000);

    const topProducts = await vendorApi.getTopProducts({ limit: 5 });
    expect(topProducts[0].qtySold).toBe(12);

    await vendorApi.updateStaff('st1', {
      name: 'Priya Updated',
      staffRole: 'MANAGER',
      ...({ phone: '9999999999' } as any),
    });
    const sentBody = JSON.parse(fetchMock.mock.calls[4][1].body as string);
    expect(sentBody).not.toHaveProperty('phone');
    expect(sentBody).toEqual({ name: 'Priya Updated', staffRole: 'MANAGER' });
  });

  it('supports order handover code verification, store dispatch/threshold settings, and settlement order lines', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, { id: 'o1', orderNo: 'TK-500', status: 'picked_up' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          id: 'v1',
          storeName: 'Fresh Basket',
          dispatchMode: 'own_riders_only',
          requirePickupOtp: true,
          freeDeliveryThresholdPaise: 39900,
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          id: 'set-1',
          netPayable: 85000,
          orders: [
            {
              orderId: 'o1',
              orderNo: 'TK-500',
              deliveredAt: '2026-12-16T12:00:00Z',
              paymentMethod: 'cod',
              salePaise: 90000,
              commissionPaise: 5000,
              refundPaise: 0,
              netPaise: 85000,
            },
          ],
          adjustments: [],
        }),
      );
    globalThis.fetch = fetchMock;

    const handedOver = await vendorApi.confirmOrderHandover('o1', '4821');
    expect(handedOver.status).toBe('picked_up');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://49.13.70.253:9988/api/v1/vendor/orders/o1/handover',
    );

    const updatedProfile = await vendorApi.updateStoreProfile({
      dispatchMode: 'own_riders_only',
      requirePickupOtp: true,
      freeDeliveryThresholdPaise: 39900,
    });
    expect(updatedProfile.requirePickupOtp).toBe(true);

    const settlement = await vendorApi.getSettlementDetail('set-1');
    expect(settlement.orders?.[0].orderNo).toBe('TK-500');
    expect(settlement.orders?.[0].netPaise).toBe(85000);
  });
});
