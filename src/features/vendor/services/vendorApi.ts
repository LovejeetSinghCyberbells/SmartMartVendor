import { apiClient } from '../../../shared/api/apiClient';
import type {
  PaginatedResponse,
  VendorInventoryRow,
  VendorOrderRow,
  VendorStoreStatusResponse,
} from '../../home/services/vendorHomeApi';

export type VendorProductUnit = 'g' | 'kg' | 'ml' | 'l' | 'piece' | 'pack' | 'dozen';
export type VendorInventoryReason = 'restock' | 'manual';
export type VendorDispatchMode = 'mixed' | 'own_riders_only' | 'platform_only';

export interface VendorStoreAddress {
  line1: string;
  line2?: string | null;
  city: string;
  state?: string;
  pincode: string;
  unit?: string | null;
  building?: string | null;
  landmark?: string | null;
}

export interface VendorStoreProfile {
  id: string;
  storeName: string;
  slug: string;
  description: string | null;
  tagline?: string | null;
  primaryCategory?: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  phone: string | null;
  email: string | null;
  contact?: {
    ownerName?: string | null;
    phone?: string | null;
    email?: string | null;
    whatsapp?: string | null;
  };
  address: VendorStoreAddress | null;
  location?: { lat: number; lng: number } | null;
  isOpen: boolean;
  serviceRadiusKm: number;
  codEnabled?: boolean;
  autoAcceptOrders?: boolean;
  codMaxAmount?: number;
  freeDeliveryThresholdPaise?: number | null;
  dispatchMode?: VendorDispatchMode;
  requirePickupOtp?: boolean;
  commissionRate: number;
  commissionPct?: number;
  openingHours: { day: number; open: string; close: string }[];
  closingBufferMins?: number;
  vacation?: {
    active: boolean;
    until: string | null;
    note: string | null;
  };
  vacationMode?: {
    active: boolean;
    until?: string | null;
    note?: string | null;
  };
  status: string;
  rating: number;
}

export interface UpdateStoreProfilePayload {
  storeName?: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  address?: VendorStoreAddress;
  location?: { lat: number; lng: number };
  serviceRadiusKm?: number;
  codEnabled?: boolean;
  autoAcceptOrders?: boolean;
  tagline?: string | null;
  primaryCategory?: string | null;
  contact?: {
    ownerName?: string | null;
    phone?: string | null;
    email?: string | null;
    whatsapp?: string | null;
  };
  gstin?: string | null;
  fssaiLicense?: string | null;
  codMaxAmount?: number;
  freeDeliveryThresholdPaise?: number | null;
  dispatchMode?: VendorDispatchMode;
  requirePickupOtp?: boolean;
  // Convenience aliases mapped cleanly into `contact` before sending:
  phone?: string;
  email?: string;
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

export interface VendorSettlementOrderLine {
  orderId: string;
  orderNo: string | null;
  deliveredAt: string | null;
  paymentMethod: string | null;
  salePaise: number;
  commissionPaise: number;
  refundPaise: number;
  netPaise: number;
}

export interface VendorSettlementAdjustmentLine {
  id: string;
  type: string;
  amount: number;
  note: string | null;
  at: string | null;
}

export interface VendorSettlementDetail extends VendorSettlementRow {
  orders?: VendorSettlementOrderLine[];
  adjustments?: VendorSettlementAdjustmentLine[];
}

export interface VendorLedgerEntry {
  id: string;
  type: string;
  amount: number;
  balanceAfter?: number;
  orderId?: string | null;
  note?: string | null;
  createdAt?: string;
  at?: string;
}

export interface VendorSalesReportPoint {
  period: string;
  orders: number;
  gross: number;
  commission: number;
  net: number;
}

export interface VendorTopProductRow {
  productId: string;
  name: string;
  sku?: string;
  qtySold: number;
  unitsSold?: number;
  orders?: number;
  revenue: number;
}

export interface VendorCategoryRow {
  id: string;
  name: string;
  slug: string;
  aisleKey?: string | null;
  parentId?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface VendorProductRow {
  id: string;
  name: string;
  slug?: string;
  sku?: string;
  barcode?: string | null;
  description?: string | null;
  brand?: string | null;
  price: number;
  mrp?: number;
  floorPrice?: number | null;
  unit?: string;
  unitValue?: number;
  images?: string[];
  isActive?: boolean;
  categoryId?: string | null;
  aisleKey?: string | null;
  stock?: number;
  lowStockThreshold?: number;
}

export interface VendorInventoryLogRow {
  id: string;
  productId: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  note?: string | null;
  actorName?: string | null;
  createdAt: string;
}

export interface VendorDeliveryPartnerRow {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  vehicleType: string;
  status: string;
  isOnline?: boolean;
  isAvailable?: boolean;
  activeOrderCount?: number;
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

export interface VendorStaffRolePreset {
  role: string;
  permissions: string[];
}

export interface VendorIdentity {
  id?: string;
  userId: string;
  role: string;
  vendorId: string;
  staffRole?: string | null;
  permissions: string[];
  permissionMatrix?: Record<string, boolean>;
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
  // ── Store Profile, Status, Vacation & Hours ──────────────────────────────
  getStoreProfile(): Promise<VendorStoreProfile> {
    return withApiLog('GET /vendor/profile', apiClient.get<VendorStoreProfile>('/vendor/profile'));
  },

  updateStoreProfile(payload: UpdateStoreProfilePayload): Promise<VendorStoreProfile> {
    const { phone, email, contact, ...rest } = payload;
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (v !== undefined) body[k] = v;
    }
    const mergedContact: Record<string, unknown> = {
      ...(contact || {}),
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
    };
    if (Object.keys(mergedContact).length > 0) {
      body.contact = mergedContact;
    }
    return withApiLog(
      'PUT /vendor/profile',
      apiClient.put<VendorStoreProfile>('/vendor/profile', body),
    );
  },

  setStoreStatus(isOpen: boolean): Promise<VendorStoreStatusResponse> {
    return withApiLog(
      'PATCH /vendor/store/status',
      apiClient.patch<VendorStoreStatusResponse>('/vendor/store/status', { isOpen }),
    );
  },

  updateStoreVacation(payload: {
    active: boolean;
    until?: string | null;
    note?: string | null;
  }): Promise<VendorStoreProfile> {
    return withApiLog(
      'PUT /vendor/store/vacation',
      apiClient.put<VendorStoreProfile>('/vendor/store/vacation', payload),
    );
  },

  updateWorkingHours(
    hours: { day: number; open: string; close: string }[],
    closingBufferMins?: number,
  ): Promise<VendorStoreProfile> {
    const body: {
      hours: { day: number; open: string; close: string }[];
      closingBufferMins?: number;
    } = { hours };
    if (closingBufferMins !== undefined) {
      body.closingBufferMins = closingBufferMins;
    }
    return withApiLog(
      'PUT /vendor/store/hours',
      apiClient.put<VendorStoreProfile>('/vendor/store/hours', body),
    );
  },

  // ── Orders ───────────────────────────────────────────────────────────────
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

  acceptOrder(orderId: string, etaMinutes?: number): Promise<VendorOrderRow> {
    const body = etaMinutes !== undefined ? { etaMinutes } : {};
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/accept`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/accept`, body),
    );
  },

  rejectOrder(orderId: string, reason: string): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/reject`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/reject`, {
        reason: reason.trim(),
      }),
    );
  },

  updateOrderStatus(orderId: string, status: string, reason?: string): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/status`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/status`, {
        status,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      }),
    );
  },

  updateOrderItems(
    orderId: string,
    items: { productId: string; fulfilled: number }[],
    reason?: string,
  ): Promise<VendorOrderRow> {
    return withApiLog(
      `PATCH /vendor/orders/${orderId}/items`,
      apiClient.patch<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/items`, {
        items,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      }),
    );
  },

  assignOrderPartner(orderId: string, partnerId: string): Promise<VendorOrderRow> {
    return withApiLog(
      `POST /vendor/orders/${orderId}/assign`,
      apiClient.post<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/assign`, {
        partnerId,
      }),
    );
  },

  confirmOrderHandover(orderId: string, code: string): Promise<VendorOrderRow> {
    return withApiLog(
      `POST /vendor/orders/${orderId}/handover`,
      apiClient.post<VendorOrderRow>(`/vendor/orders/${encodeURIComponent(orderId)}/handover`, {
        code: code.trim(),
      }),
    );
  },

  // ── Delivery Partners ────────────────────────────────────────────────────
  listDeliveryPartners(params?: {
    status?: string;
    isOnline?: boolean;
    isAvailable?: boolean;
    q?: string;
  }): Promise<PaginatedResponse<VendorDeliveryPartnerRow>> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.isOnline !== undefined) query.set('isOnline', String(params.isOnline));
    if (params?.isAvailable !== undefined) query.set('isAvailable', String(params.isAvailable));
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/delivery-partners${qs ? `?${qs}` : ''}`;
    return withApiLog(
      `GET ${path}`,
      apiClient.get<PaginatedResponse<VendorDeliveryPartnerRow>>(path),
    );
  },

  createDeliveryPartner(payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
    vehicleType: string;
  }): Promise<VendorDeliveryPartnerRow> {
    return withApiLog(
      'POST /vendor/delivery-partners',
      apiClient.post<VendorDeliveryPartnerRow>('/vendor/delivery-partners', payload),
    );
  },

  updateDeliveryPartnerStatus(
    partnerId: string,
    status: string,
  ): Promise<VendorDeliveryPartnerRow> {
    return withApiLog(
      `PATCH /vendor/delivery-partners/${partnerId}/status`,
      apiClient.patch<VendorDeliveryPartnerRow>(
        `/vendor/delivery-partners/${encodeURIComponent(partnerId)}/status`,
        { status },
      ),
    );
  },

  // ── Catalog: Categories & Products ───────────────────────────────────────
  listCategories(): Promise<VendorCategoryRow[]> {
    return withApiLog(
      'GET /vendor/categories',
      apiClient.get<VendorCategoryRow[]>('/vendor/categories'),
    );
  },

  createCategory(payload: {
    name: string;
    aisleKey: string;
    parentId?: string;
    imageUrl?: string;
    sortOrder?: number;
    isActive?: boolean;
  }): Promise<VendorCategoryRow> {
    return withApiLog(
      'POST /vendor/categories',
      apiClient.post<VendorCategoryRow>('/vendor/categories', payload),
    );
  },

  updateCategory(
    categoryId: string,
    payload: Partial<{
      name: string;
      aisleKey: string;
      parentId: string;
      imageUrl: string;
      sortOrder: number;
      isActive: boolean;
    }>,
  ): Promise<VendorCategoryRow> {
    return withApiLog(
      `PATCH /vendor/categories/${categoryId}`,
      apiClient.patch<VendorCategoryRow>(
        `/vendor/categories/${encodeURIComponent(categoryId)}`,
        payload,
      ),
    );
  },

  deleteCategory(categoryId: string): Promise<{ deleted: true }> {
    return withApiLog(
      `DELETE /vendor/categories/${categoryId}`,
      apiClient.delete<{ deleted: true }>(`/vendor/categories/${encodeURIComponent(categoryId)}`),
    );
  },

  listProducts(
    pageOrParams:
      | number
      | {
          page?: number;
          limit?: number;
          categoryId?: string;
          isActive?: boolean;
          lowStock?: boolean;
          q?: string;
        } = 1,
    limitArg = 20,
  ): Promise<PaginatedResponse<VendorProductRow>> {
    const params =
      typeof pageOrParams === 'number'
        ? { page: pageOrParams, limit: limitArg }
        : pageOrParams;
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.categoryId) query.set('categoryId', params.categoryId);
    if (params.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params.lowStock !== undefined) query.set('lowStock', String(params.lowStock));
    if (params.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/products${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<VendorProductRow>>(path));
  },

  getProduct(productId: string): Promise<VendorProductRow> {
    return withApiLog(
      `GET /vendor/products/${productId}`,
      apiClient.get<VendorProductRow>(`/vendor/products/${encodeURIComponent(productId)}`),
    );
  },

  createProduct(payload: {
    name: string;
    categoryId: string;
    description?: string;
    images?: string[];
    brand?: string;
    unit: VendorProductUnit;
    unitValue: number;
    sku: string;
    barcode?: string;
    mrp: number;
    price: number;
    floorPrice?: number | null;
    openingStock?: number;
    lowStockThreshold?: number;
    isActive?: boolean;
  }): Promise<VendorProductRow> {
    return withApiLog(
      'POST /vendor/products',
      apiClient.post<VendorProductRow>('/vendor/products', payload),
    );
  },

  updateProduct(
    productId: string,
    payload: Partial<{
      name: string;
      categoryId: string;
      description: string;
      images: string[];
      brand: string;
      barcode: string | null;
      unit: VendorProductUnit;
      unitValue: number;
      mrp: number;
      price: number;
      floorPrice: number | null;
      isActive: boolean;
    }>,
  ): Promise<VendorProductRow> {
    return withApiLog(
      `PATCH /vendor/products/${productId}`,
      apiClient.patch<VendorProductRow>(
        `/vendor/products/${encodeURIComponent(productId)}`,
        payload,
      ),
    );
  },

  deleteProduct(productId: string): Promise<{ deleted: true }> {
    return withApiLog(
      `DELETE /vendor/products/${productId}`,
      apiClient.delete<{ deleted: true }>(`/vendor/products/${encodeURIComponent(productId)}`),
    );
  },

  presignProductImage(
    productId: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<{
    uploadUrl: string;
    publicUrl: string;
    expiresInSeconds: number;
    expiresAt?: string;
    method?: string;
    headers?: Record<string, string>;
    key?: string;
    maxBytes?: number;
  }> {
    return withApiLog(
      `POST /vendor/products/${productId}/images`,
      apiClient.post(`/vendor/products/${encodeURIComponent(productId)}/images`, {
        contentType,
        sizeBytes,
      }),
    );
  },

  // ── Inventory ────────────────────────────────────────────────────────────
  listInventory(params?: {
    page?: number;
    limit?: number;
    lowStockOnly?: boolean;
    outOfStock?: boolean;
    categoryId?: string;
    q?: string;
  }): Promise<PaginatedResponse<VendorInventoryRow>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.lowStockOnly) query.set('lowStock', 'true');
    if (params?.outOfStock) query.set('outOfStock', 'true');
    if (params?.categoryId) query.set('categoryId', params.categoryId);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    const qs = query.toString();
    const path = `/vendor/inventory${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<VendorInventoryRow>>(path));
  },

  getInventoryItem(productId: string): Promise<VendorInventoryRow> {
    return withApiLog(
      `GET /vendor/inventory/${productId}`,
      apiClient.get<VendorInventoryRow>(`/vendor/inventory/${encodeURIComponent(productId)}`),
    );
  },

  getInventoryLogs(
    productId: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedResponse<VendorInventoryLogRow>> {
    return withApiLog(
      `GET /vendor/inventory/${productId}/logs`,
      apiClient.get<PaginatedResponse<VendorInventoryLogRow>>(
        `/vendor/inventory/${encodeURIComponent(productId)}/logs?page=${page}&limit=${limit}`,
      ),
    );
  },

  adjustStock(
    productId: string,
    payload: {
      delta: number;
      reason: VendorInventoryReason;
      note?: string;
      lowStockThreshold?: number;
    },
  ): Promise<VendorInventoryRow> {
    return withApiLog(
      `PATCH /vendor/inventory/${productId}`,
      apiClient.patch<VendorInventoryRow>(
        `/vendor/inventory/${encodeURIComponent(productId)}`,
        payload,
      ),
    );
  },

  bulkAdjustStock(payload: {
    adjustments: { productId: string; delta: number; reason?: VendorInventoryReason }[];
    reason?: VendorInventoryReason;
    note?: string;
  }): Promise<{ adjusted?: number; updated: number; items?: unknown[] }> {
    return withApiLog(
      'POST /vendor/inventory/bulk',
      apiClient.post<{ adjusted?: number; updated: number; items?: unknown[] }>('/vendor/inventory/bulk', payload),
    );
  },

  // ── Earnings, Settlements & Reports ──────────────────────────────────────
  getEarnings(from?: string, to?: string): Promise<VendorEarningsSummary> {
    const query = new URLSearchParams();
    if (from) query.set('from', from);
    if (to) query.set('to', to);
    const qs = query.toString();
    const path = `/vendor/earnings${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<VendorEarningsSummary>(path));
  },

  listLedger(params?: {
    page?: number;
    limit?: number;
    type?: string;
  }): Promise<PaginatedResponse<VendorLedgerEntry>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.type) query.set('type', params.type);
    const qs = query.toString();
    const path = `/vendor/earnings/ledger${qs ? `?${qs}` : ''}`;
    return withApiLog(`GET ${path}`, apiClient.get<PaginatedResponse<VendorLedgerEntry>>(path));
  },

  listSettlements(page = 1, limit = 20): Promise<PaginatedResponse<VendorSettlementRow>> {
    return withApiLog(
      `GET /vendor/settlements?page=${page}&limit=${limit}`,
      apiClient.get<PaginatedResponse<VendorSettlementRow>>(
        `/vendor/settlements?page=${page}&limit=${limit}`,
      ),
    );
  },

  getSettlementDetail(settlementId: string): Promise<VendorSettlementDetail> {
    return withApiLog(
      `GET /vendor/settlements/${settlementId}`,
      apiClient.get<VendorSettlementDetail>(`/vendor/settlements/${encodeURIComponent(settlementId)}`),
    );
  },

  async getSalesReport(params?: {
    from?: string;
    to?: string;
    groupBy?: 'day' | 'week' | 'month';
  }): Promise<VendorSalesReportPoint[]> {
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    if (params?.groupBy) query.set('groupBy', params.groupBy);
    const qs = query.toString();
    const path = `/vendor/reports/sales${qs ? `?${qs}` : ''}`;
    const res = await withApiLog(
      `GET ${path}`,
      apiClient.get<VendorSalesReportPoint[] | { buckets?: VendorSalesReportPoint[] }>(path),
    );
    return Array.isArray(res) ? res : (res?.buckets ?? []);
  },

  async getTopProducts(params?: {
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<VendorTopProductRow[]> {
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const path = `/vendor/reports/top-products${qs ? `?${qs}` : ''}`;
    const res = await withApiLog(
      `GET ${path}`,
      apiClient.get<VendorTopProductRow[] | { products?: VendorTopProductRow[] }>(path),
    );
    const list = Array.isArray(res) ? res : (res?.products ?? []);
    return list.map((item) => ({
      ...item,
      qtySold: item.qtySold ?? item.unitsSold ?? 0,
    }));
  },

  // ── Staff ────────────────────────────────────────────────────────────────
  async getMyVendorIdentity(): Promise<VendorIdentity> {
    const res = await withApiLog('GET /vendor/me', apiClient.get<VendorIdentity>('/vendor/me'));
    return {
      ...res,
      userId: res.userId || res.id || '',
    };
  },

  async listStaff(): Promise<VendorStaffMember[]> {
    const res = await withApiLog(
      'GET /vendor/staff',
      apiClient.get<VendorStaffMember[] | PaginatedResponse<VendorStaffMember>>('/vendor/staff'),
    );
    return Array.isArray(res) ? res : (res?.data ?? []);
  },

  async getStaffRoles(): Promise<VendorStaffRolePreset[]> {
    const res = await withApiLog(
      'GET /vendor/staff/roles',
      apiClient.get<
        VendorStaffRolePreset[] | { presets?: Record<string, string[]> }
      >('/vendor/staff/roles'),
    );
    if (Array.isArray(res)) return res;
    if (res?.presets && typeof res.presets === 'object') {
      return Object.entries(res.presets).map(([role, permissions]) => ({ role, permissions }));
    }
    return [];
  },

  getStaffMember(staffId: string): Promise<VendorStaffMember> {
    return withApiLog(
      `GET /vendor/staff/${staffId}`,
      apiClient.get<VendorStaffMember>(`/vendor/staff/${encodeURIComponent(staffId)}`),
    );
  },

  createStaff(payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
    staffRole: string;
    permissions?: string[];
    shiftLabel?: string;
  }): Promise<VendorStaffMember> {
    return withApiLog(
      'POST /vendor/staff',
      apiClient.post<VendorStaffMember>('/vendor/staff', payload),
    );
  },

  updateStaff(
    staffId: string,
    payload: Partial<{
      name: string;
      email: string | null;
      staffRole: string;
      permissions: string[];
      shiftLabel: string | null;
    }>,
  ): Promise<VendorStaffMember> {
    const cleanBody: Record<string, unknown> = {};
    if (payload.name !== undefined) cleanBody.name = payload.name;
    if (payload.email !== undefined) cleanBody.email = payload.email;
    if (payload.staffRole !== undefined) cleanBody.staffRole = payload.staffRole;
    if (payload.permissions !== undefined) cleanBody.permissions = payload.permissions;
    if (payload.shiftLabel !== undefined) cleanBody.shiftLabel = payload.shiftLabel;
    return withApiLog(
      `PATCH /vendor/staff/${staffId}`,
      apiClient.patch<VendorStaffMember>(
        `/vendor/staff/${encodeURIComponent(staffId)}`,
        cleanBody,
      ),
    );
  },

  updateStaffStatus(staffId: string, status: string): Promise<VendorStaffMember> {
    return withApiLog(
      `PATCH /vendor/staff/${staffId}/status`,
      apiClient.patch<VendorStaffMember>(
        `/vendor/staff/${encodeURIComponent(staffId)}/status`,
        { status },
      ),
    );
  },

  deleteStaff(staffId: string): Promise<{ deleted: true }> {
    return withApiLog(
      `DELETE /vendor/staff/${staffId}`,
      apiClient.delete<{ deleted: true }>(`/vendor/staff/${encodeURIComponent(staffId)}`),
    );
  },
};
