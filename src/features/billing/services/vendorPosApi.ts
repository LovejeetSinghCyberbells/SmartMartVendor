import { apiClient } from '../../../shared/api/apiClient';
import type { PaginatedResponse } from '../../home/services/vendorHomeApi';

export type PosPaymentMode = 'cash' | 'upi' | 'card';
export type PosSaleStatus = 'completed' | 'voided';

export interface PosProduct {
  id: string;
  name: string;
  brand: string | null;
  sku: string;
  barcode: string | null;
  unit: string;
  unitValue: number;
  unitLabel: string;
  price: number;
  mrp: number;
  gstPct?: number;
  gstRate?: number;
  stock?: number;
  available?: number;
}

export interface PosSaleItem {
  productId: string;
  name: string;
  sku: string;
  barcode?: string | null;
  unitLabel: string;
  qty: number;
  unitPricePaise?: number;
  unitPrice?: number;
  gstRate?: number;
  gst?: number;
  lineTotalPaise?: number;
  lineTotal?: number;
  price?: number;
  total?: number;
}

export interface PosSaleRecord {
  id: string;
  invoiceNo: string;
  status: PosSaleStatus;
  paymentMode: PosPaymentMode;
  items: PosSaleItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxableValue?: number;
  taxPaise?: number;
  totalPaise: number;
  cashTenderedPaise?: number | null;
  changePaise?: number | null;
  cashierName?: string | null;
  customerPhone?: string | null;
  customerName?: string | null;
  voidReason?: string | null;
  createdAt: string;
}

export interface CreatePosSalePayload {
  items: { productId: string; qty: number }[];
  paymentMode: PosPaymentMode;
  cashTenderedPaise?: number;
  customerPhone?: string;
  customerName?: string;
  discountPaise?: number;
  idempotencyKey?: string;
}

type RawPosProductResponse =
  | PosProduct[]
  | {
      query?: string;
      barcodeMatch?: PosProduct | null;
      items?: PosProduct[];
    };

type RawPosSaleResponse = PosSaleRecord & {
  subtotal?: number;
  discount?: number;
  taxes?: number;
  grandTotal?: number;
  cashTendered?: number | null;
  change?: number | null;
  customer?: { phone?: string | null; name?: string | null } | null;
  void?: { reason?: string | null; at?: string | null } | null;
};

function generatePosIdempotencyKey(): string {
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizePosProduct(row: PosProduct): PosProduct {
  const gst = row.gstPct ?? row.gstRate;
  const avail = row.stock ?? row.available;
  return {
    ...row,
    ...(gst !== undefined ? { gstPct: gst, gstRate: gst } : {}),
    ...(avail !== undefined ? { stock: avail, available: avail } : {}),
  };
}

function normalizePosSale(raw: RawPosSaleResponse): PosSaleRecord {
  const items: PosSaleItem[] = Array.isArray(raw.items)
    ? raw.items.map((item) => ({
        ...item,
        unitPricePaise: item.unitPricePaise ?? item.unitPrice ?? item.price ?? 0,
        lineTotalPaise: item.lineTotalPaise ?? item.lineTotal ?? item.total ?? 0,
      }))
    : [];
  return {
    ...raw,
    items,
    subtotalPaise: raw.subtotalPaise ?? raw.subtotal ?? 0,
    discountPaise: raw.discountPaise ?? raw.discount ?? 0,
    taxPaise: raw.taxPaise ?? raw.taxes ?? 0,
    totalPaise: raw.totalPaise ?? raw.grandTotal ?? 0,
    cashTenderedPaise: raw.cashTenderedPaise ?? raw.cashTendered ?? null,
    changePaise: raw.changePaise ?? raw.change ?? null,
    customerPhone: raw.customerPhone ?? raw.customer?.phone ?? null,
    customerName: raw.customerName ?? raw.customer?.name ?? null,
    voidReason: raw.voidReason ?? raw.void?.reason ?? null,
  };
}

async function withApiLog<T>(label: string, request: Promise<T>): Promise<T> {
  try {
    const res = await request;
    console.log(`[vendorPosApi] ${label} ->`, res);
    return res;
  } catch (err) {
    console.warn(`[vendorPosApi] ${label} FAILED ->`, err);
    throw err;
  }
}

export const vendorPosApi = {
  async searchProducts(q: string): Promise<PosProduct[]> {
    const trimmed = q.trim();
    const path = `/vendor/pos/products?q=${encodeURIComponent(trimmed)}`;
    const res = await withApiLog(`GET ${path}`, apiClient.get<RawPosProductResponse>(path));
    if (Array.isArray(res)) {
      return res.map(normalizePosProduct);
    }
    const items = Array.isArray(res?.items) ? res.items : [];
    return items.map(normalizePosProduct);
  },

  async createSale(payload: CreatePosSalePayload): Promise<PosSaleRecord> {
    const body: Omit<CreatePosSalePayload, 'idempotencyKey'> = {
      items: payload.items,
      paymentMode: payload.paymentMode,
    };
    if (payload.cashTenderedPaise !== undefined) {
      body.cashTenderedPaise = Math.round(payload.cashTenderedPaise);
    }
    if (payload.customerPhone?.trim()) {
      body.customerPhone = payload.customerPhone.trim();
    }
    if (payload.customerName?.trim()) {
      body.customerName = payload.customerName.trim();
    }
    if (payload.discountPaise !== undefined && payload.discountPaise > 0) {
      body.discountPaise = Math.round(payload.discountPaise);
    }
    const idempotencyKey = payload.idempotencyKey?.trim() || generatePosIdempotencyKey();
    const raw = await withApiLog(
      'POST /vendor/pos/sales',
      apiClient.post<RawPosSaleResponse>('/vendor/pos/sales', body, {
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    );
    return normalizePosSale(raw);
  },

  async listSales(params?: {
    page?: number;
    limit?: number;
    status?: PosSaleStatus;
    q?: string;
  }): Promise<PaginatedResponse<PosSaleRecord>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/pos/sales${qs ? `?${qs}` : ''}`;
    const res = await withApiLog(
      `GET ${path}`,
      apiClient.get<PaginatedResponse<RawPosSaleResponse>>(path),
    );
    return {
      ...res,
      data: (res.data || []).map(normalizePosSale),
    };
  },

  async getSale(saleId: string): Promise<PosSaleRecord> {
    const raw = await withApiLog(
      `GET /vendor/pos/sales/${saleId}`,
      apiClient.get<RawPosSaleResponse>(`/vendor/pos/sales/${encodeURIComponent(saleId)}`),
    );
    return normalizePosSale(raw);
  },

  async voidSale(saleId: string, reason: string): Promise<PosSaleRecord> {
    const raw = await withApiLog(
      `POST /vendor/pos/sales/${saleId}/void`,
      apiClient.post<RawPosSaleResponse>(`/vendor/pos/sales/${encodeURIComponent(saleId)}/void`, {
        reason: reason.trim(),
      }),
    );
    return normalizePosSale(raw);
  },
};
