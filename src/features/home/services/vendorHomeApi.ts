import { apiClient } from '../../../shared/api/apiClient';

export interface VendorDashboardResponse {
  vendorId: string;
  storeName: string;
  isOpen: boolean;
  status: string;
  rating: number;
  today: string;
  ordersToday: {
    total: number;
    byStatus: Record<string, number>;
  };
  revenueToday: {
    gross: number;
    itemsSubtotal: number;
    commission: number;
    net: number;
    orderCount: number;
  };
  pendingCount: number;
  inFlightCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  sparkline?: Array<{ date: string; orders: number; gross: number; net: number } | number>;
}

export interface VendorStoreStatusResponse {
  id: string;
  isOpen: boolean;
  status: string;
  updatedAt: string | null;
}

export interface VendorOrderRow {
  id: string;
  orderNo: string;
  orderNumber?: string;
  status: string;
  itemCount?: number;
  itemsSubtotal?: number;
  grandTotal?: number;
  items?: { qty: number }[];
  pricing?: {
    grandTotal: number;
  };
  payment?: { method?: string; status?: string };
  paymentMethod?: string;
  customer?: { id: string | null; name: string | null; phone: string | null };
  placedAt?: string | null;
  createdAt?: string | null;
}

export interface VendorInventoryRow {
  id?: string;
  productId: string;
  name?: string;
  productName?: string;
  stock: number;
  reserved?: number;
  lowStockThreshold?: number;
  isLowStock?: boolean;
  price?: number;
  unit?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    totalPages?: number;
  };
}

export function formatPaiseToRupees(paise: number): string {
  const rupees = paise / 100;
  if (rupees >= 1000) {
    return `₹${(rupees / 1000).toFixed(1)}k`;
  }
  return Number.isInteger(rupees) ? `₹${rupees}` : `₹${rupees.toFixed(0)}`;
}

async function withApiLog<T>(label: string, request: Promise<T>): Promise<T> {
  try {
    const res = await request;
    console.log(`[vendorHomeApi] ${label} ->`, res);
    return res;
  } catch (err) {
    console.warn(`[vendorHomeApi] ${label} FAILED ->`, err);
    throw err;
  }
}

export const vendorHomeApi = {
  getDashboard(): Promise<VendorDashboardResponse> {
    return withApiLog('GET /vendor/dashboard', apiClient.get<VendorDashboardResponse>('/vendor/dashboard'));
  },

  setStoreStatus(isOpen: boolean): Promise<VendorStoreStatusResponse> {
    return withApiLog(
      'PATCH /vendor/store/status',
      apiClient.patch<VendorStoreStatusResponse>('/vendor/store/status', { isOpen }),
    );
  },

  getRecentOrders(limit = 5): Promise<PaginatedResponse<VendorOrderRow>> {
    return withApiLog(
      `GET /vendor/orders?limit=${limit}`,
      apiClient.get<PaginatedResponse<VendorOrderRow>>(`/vendor/orders?limit=${limit}`),
    );
  },

  getLowStockInventory(limit = 5): Promise<PaginatedResponse<VendorInventoryRow>> {
    return withApiLog(
      `GET /vendor/inventory?lowStock=true&limit=${limit}`,
      apiClient.get<PaginatedResponse<VendorInventoryRow>>(
        `/vendor/inventory?lowStock=true&limit=${limit}`,
      ),
    );
  },
};
