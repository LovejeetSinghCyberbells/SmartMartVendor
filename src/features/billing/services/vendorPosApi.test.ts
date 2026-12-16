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

  it('unwraps Tokri { items } POS search, sends Idempotency-Key header, and normalizes PosSaleDetail fields', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockJsonResponse(200, {
          query: 'milk',
          barcodeMatch: null,
          items: [
            {
              id: 'p1',
              name: 'Milk 1L',
              sku: 'MLK-1',
              barcode: '890123',
              unit: 'l',
              unitValue: 1,
              unitLabel: '1 l',
              price: 5400,
              mrp: 5800,
              gstRate: 5,
              available: 18,
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse(201, {
          id: 'sale-2',
          invoiceNo: 'INV-2026-0002',
          status: 'completed',
          paymentMode: 'upi',
          items: [
            {
              productId: 'p1',
              name: 'Milk 1L',
              sku: 'MLK-1',
              unitLabel: '1 l',
              qty: 2,
              unitPrice: 5400,
              gstRate: 5,
              gst: 540,
              lineTotal: 10800,
            },
          ],
          subtotal: 10800,
          discount: 800,
          taxes: 540,
          grandTotal: 10540,
          cashTendered: null,
          change: null,
          customer: { phone: '9876543210', name: 'Walk-in' },
          createdAt: '2026-12-16T10:00:00Z',
        }),
      );
    globalThis.fetch = fetchMock;

    const products = await vendorPosApi.searchProducts('milk');
    expect(products).toHaveLength(1);
    expect(products[0].stock).toBe(18);
    expect(products[0].gstPct).toBe(5);

    const created = await vendorPosApi.createSale({
      items: [{ productId: 'p1', qty: 2 }],
      paymentMode: 'upi',
      idempotencyKey: 'pos-key-123',
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST',
      headers: expect.objectContaining({
        'Idempotency-Key': 'pos-key-123',
      }),
    });
    expect(created.subtotalPaise).toBe(10800);
    expect(created.discountPaise).toBe(800);
    expect(created.taxPaise).toBe(540);
    expect(created.totalPaise).toBe(10540);
    expect(created.customerPhone).toBe('9876543210');
    expect(created.items[0].unitPricePaise).toBe(5400);
    expect(created.items[0].lineTotalPaise).toBe(10800);
  });
});
