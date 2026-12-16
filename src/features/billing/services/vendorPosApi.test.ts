import { setAccessToken, setApiBaseUrl } from '../../../shared/api/apiClient';
import { vendorPosApi } from './vendorPosApi';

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

describe('vendorPosApi', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setApiBaseUrl('http://49.13.70.253:9988/api/v1');
    setAccessToken('vendor-token');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('searches POS products, creates counter sale, lists sales, and voids a sale', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, [{ id: 'p1', name: 'Sugar 1kg', sku: 'SUG-1', price: 4500 }]),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, {
          id: 'sale-1',
          invoiceNo: 'INV-2026-0001',
          status: 'completed',
          paymentMode: 'cash',
          totalPaise: 9000,
          items: [],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          data: [{ id: 'sale-1', invoiceNo: 'INV-2026-0001', status: 'completed' }],
          meta: { total: 1, page: 1, limit: 20, pages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          id: 'sale-1',
          invoiceNo: 'INV-2026-0001',
          status: 'voided',
          voidReason: 'Wrong item scanned',
        }),
      );

    globalThis.fetch = fetchMock;

    const products = await vendorPosApi.searchProducts('Sugar');
    expect(products[0].sku).toBe('SUG-1');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://49.13.70.253:9988/api/v1/vendor/pos/products?q=Sugar',
    );

    const created = await vendorPosApi.createSale({
      items: [{ productId: 'p1', qty: 2 }],
      paymentMode: 'cash',
      cashTenderedPaise: 10000,
    });
    expect(created.invoiceNo).toBe('INV-2026-0001');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({
        items: [{ productId: 'p1', qty: 2 }],
        paymentMode: 'cash',
        cashTenderedPaise: 10000,
      }),
    });

    const list = await vendorPosApi.listSales({ page: 1, limit: 20 });
    expect(list.data).toHaveLength(1);

    const voided = await vendorPosApi.voidSale('sale-1', 'Wrong item scanned');
    expect(voided.status).toBe('voided');
  });
});
