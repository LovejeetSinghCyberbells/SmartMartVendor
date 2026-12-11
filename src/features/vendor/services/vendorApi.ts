import { apiClient } from '../../../shared/api/apiClient';
import type {
  PaginatedResponse,
  VendorInventoryRow,
  VendorOrderRow,
} from '../../home/services/vendorHomeApi';

export interface VendorStoreProfile {
  id: string;
  storeName: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  phone: string | null;
  email: string | null;
  address: {
    line1: string;
    line2?: string | null;
    city: string;
    state?: string;
    pincode: string;
  } | null;
  isOpen: boolean;
  serviceRadiusKm: number;
  commissionRate: number;
  openingHours: { day: number; open: string; close: string }[];
  status: string;
  rating: number;
}

export interface VendorEarningsSummary {
  range?: { from: string; to: string };
  gross?: number;
  commission?: number;
  refunds?: number;
  net?: number;
  payoutPending?: number;
  grossSales?: number;
  totalCommission?: number;
  netEarnings?: number;
  pendingPayout?: number;
  settledTotal?: number;
  orderCount: number;
  lastSettlement: {
    id: string;
    periodStart: string | null;
    periodEnd: string | null;
    netPayable: number;
    status: string;
    paidAt: string | null;
  } | null;
}

export interface VendorSettlementRow {
  id: string;
  periodStart: string | null;
  periodEnd: string | null;
  grossSales: number;
  totalCommission: number;
  refunds: number;
  netPayable: number;
  orderCount: number;
  status: string;
  paidAt: string | null;
  reference: string | null;
  failureReason: string | null;
}

export interface VendorCategoryRow {
  id: string;
  name: string;
  slug: string;
  aisleKey?: string | null;
}

export interface VendorProductRow {
  id: string;
  name: string;
  sku?: string;
  price: number;
  mrp?: number;
  unit?: string;
  images?: string[];
  isActive?: boolean;
  categoryId?: string | null;
}

export interface VendorStaffMember {
  id: string;
  name: string;
  email?: string | null;
  phone: string;
  staffRole: string;
  permissions: string[];
  shiftLabel?: string | null;
  status: string;
}

async function withApiLog<T>(label: string, request: Promise<T>): Promise<T> {
  try {
    const res = await request;
    console.log(`[vendorApi] ${label} ->`, res);
    return res;
  } catch (err) {
    console.warn(`[vendorApi] ${label} FAILED ->`, err);
    throw err;
  }
}

export const vendorApi = {
  // Store Profile & Hours
  getStoreProfile(): Promise<VendorStoreProfile> {
    return withApiLog('GET /vendor/profile', apiClient.get<VendorStoreProfile>('/vendor/profile'));
  },

  updateStoreProfile(payload: {
    storeName?: string;
    description?: string;
    phone?: string;
    email?: string;
  }): Promise<VendorStoreProfile> {
    return withApiLog(
      'PUT /vendor/profile',
      apiClient.put<VendorStoreProfile>('/vendor/profile', payload),
    );
  },

  updateWorkingHours(
    openingHours: { day: number; open: string; close: string }[],
  ): Promise<VendorStoreProfile> {
    return withApiLog(
      'PUT /vendor/store/hours',
      apiClient.put<VendorStoreProfile>('/vendor/store/hours', { openingHours }),
    );
  },

  // Orders
  listOrders(params?: {
    page?: number;
    limit?: number;
    status?: string;
    q?: string;
  }): Promise<PaginatedResponse<VendorOrderRow>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/orders${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<VendorOrderRow>>(path));
  },

  getOrderDetail(orderId: string): Promise<VendorOrderRow & Record<string, unknown>> {
    return withApiLog(
      `GET /vendor/orders/${orderId}`,
      apiClient.get(`/vendor/orders/${encodeURIComponent(orderId)}`),
    );
  },

  acceptOrder(orderId: string): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/accept`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/accept`),
    );
  },

  rejectOrder(orderId: string, reason: string): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/reject`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/reject`, {
        reason,
      }),
    );
  },

  updateOrderStatus(orderId: string, status: string): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/status`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/status`, {
        status,
      }),
    );
  },

  // Inventory & Catalog
  listInventory(params?: {
    page?: number;
    limit?: number;
    lowStockOnly?: boolean;
    q?: string;
  }): Promise<PaginatedResponse<VendorInventoryRow>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.lowStockOnly) query.set('lowStock', 'true');
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/inventory${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<VendorInventoryRow>>(path));
  },

  adjustStock(
    productId: string,
    payload: { delta?: number; setStock?: number; reason?: string },
  ): Promise<VendorInventoryRow> {
    return withApiLog(
      `PATCH /vendor/inventory/${productId}`,
      apiClient.patch<VendorInventoryRow>(
        `/vendor/inventory/${encodeURIComponent(productId)}`,
        payload,
      ),
    );
  },

  listCategories(): Promise<VendorCategoryRow[]> {
    return withApiLog('GET /vendor/categories', apiClient.get<VendorCategoryRow[]>('/vendor/categories'));
  },

  listProducts(page = 1, limit = 20): Promise<PaginatedResponse<VendorProductRow>> {
    return withApiLog(
      `GET /vendor/products?page=${page}&limit=${limit}`,
      apiClient.get<PaginatedResponse<VendorProductRow>>(
        `/vendor/products?page=${page}&limit=${limit}`,
      ),
    );
  },

  // Earnings & Settlements
  getEarnings(from?: string, to?: string): Promise<VendorEarningsSummary> {
    const query = new URLSearchParams();
    if (from) query.set('from', from);
    if (to) query.set('to', to);
    const qs = query.toString();
    const path = `/vendor/earnings${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<VendorEarningsSummary>(path));
  },

  listSettlements(page = 1, limit = 20): Promise<PaginatedResponse<VendorSettlementRow>> {
    return withApiLog(
      `GET /vendor/settlements?page=${page}&limit=${limit}`,
      apiClient.get<PaginatedResponse<VendorSettlementRow>>(
        `/vendor/settlements?page=${page}&limit=${limit}`,
      ),
    );
  },

  // Staff
  getMyVendorIdentity(): Promise<{
    userId: string;
    role: string;
    vendorId: string;
    permissions: string[];
  }> {
    return withApiLog('GET /vendor/me', apiClient.get('/vendor/me'));
  },

  listStaff(): Promise<VendorStaffMember[]> {
    return withApiLog('GET /vendor/staff', apiClient.get<VendorStaffMember[]>('/vendor/staff'));
  },
};
