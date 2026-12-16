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
  stock?: number;
}

export interface PosSaleItem {
  productId: string;
  name: string;
  sku: string;
  barcode?: string | null;
  unitLabel: string;
  qty: number;
  unitPricePaise?: number;
  lineTotalPaise?: number;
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
  taxPaise?: number;
  totalPaise: number;
  cashTenderedPaise?: number | null;
  changePaise?: number | null;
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
  searchProducts(q: string): Promise<PosProduct[]> {
    const trimmed = q.trim();
    const path = `/vendor/pos/products?q=${encodeURIComponent(trimmed)}`;
    return withApiLog(`GET ${path}`, apiClient.get<PosProduct[]>(path));
  },

  createSale(payload: CreatePosSalePayload): Promise<PosSaleRecord> {
    const body: CreatePosSalePayload = {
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
    return withApiLog('POST /vendor/pos/sales', apiClient.post<PosSaleRecord>('/vendor/pos/sales', body));
  },

  listSales(params?: {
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
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<PosSaleRecord>>(path));
  },

  getSale(saleId: string): Promise<PosSaleRecord> {
    return withApiLog(
      `GET /vendor/pos/sales/${saleId}`,
      apiClient.get<PosSaleRecord>(`/vendor/pos/sales/${encodeURIComponent(saleId)}`),
    );
  },

  voidSale(saleId: string, reason: string): Promise<PosSaleRecord> {
    return withApiLog(
      `POST /vendor/pos/sales/${saleId}/void`,
      apiClient.post<PosSaleRecord>(`/vendor/pos/sales/${encodeURIComponent(saleId)}/void`, {
        reason: reason.trim(),
      }),
    );
  },
};
