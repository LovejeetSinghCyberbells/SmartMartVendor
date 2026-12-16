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
});
