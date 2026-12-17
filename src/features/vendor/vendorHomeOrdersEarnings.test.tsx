import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({
    connected: false,
    connect: jest.fn(),
    disconnect: jest.fn(),
    on: jest.fn(),
    off: jest.fn(),
  })),
}));

jest.mock('@react-native-vector-icons/feather', () => 'Icon');
jest.mock('@react-native-vector-icons/ionicons', () => 'Ionicons');

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 16, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
  addListener: jest.fn(() => jest.fn()),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: jest.fn(),
}));

import { LocalizationProvider } from '../../shared/i18n/LocalizationProvider';
import { FeedbackProvider } from '../../shared/components/feedback/FeedbackProvider';
import { AuthProvider, useAuth } from '../auth/context/AuthContext';
import { authApi } from '../auth/services/authApi';
import { StaffRoleProvider, FloorPagerProvider, StaffChatProvider } from '../team';
import { vendorHomeApi } from '../home/services/vendorHomeApi';
import { vendorFloorApi } from '../team/services/vendorFloorApi';
import { vendorApi } from './services/vendorApi';
import { notificationsApi } from '../account/services/notificationsApi';
import VendorHomeSkeleton from '../home/components/animations/VendorHomeSkeleton';
import EmployeeHomeSkeleton from '../home/components/animations/EmployeeHomeSkeleton';
import HomeSkeleton from '../home/components/animations/HomeSkeleton';
import VendorHomeScreen from '../home/screens/VendorHomeScreen';
import EmployeeHomeScreen from '../home/screens/EmployeeHomeScreen';
import EmptyOrders from '../orders/components/EmptyOrders';
import OrderCard from '../orders/components/OrderCard';
import OrderFilterTabs from '../orders/components/OrderFilterTabs';
import VendorOrdersScreen from '../orders/screens/VendorOrdersScreen';
import OrderDetailScreen from '../orders/screens/OrderDetailScreen';
import EarningsCard from '../earnings/components/EarningsCard';
import EmptyEarnings from '../earnings/components/EmptyEarnings';
import SettlementCard from '../earnings/components/SettlementCard';
import EarningsScreen from '../earnings/screens/EarningsScreen';
import SettlementDetailScreen from '../earnings/screens/SettlementDetailScreen';

describe('Vendor Home, Orders & Earnings Modules (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'at-1',
      user: { id: 'v1', name: 'Ashu', role: 'vendor', vendorId: 'store-1' },
    });
    jest.spyOn(notificationsApi, 'listNotifications').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
    jest.spyOn(notificationsApi, 'getUnreadCount').mockResolvedValue({ count: 2 } as any);
    jest.spyOn(vendorHomeApi, 'getDashboard').mockResolvedValue({
      vendorId: 'store-12345678',
      storeName: 'Green Basket',
      isOpen: true,
      status: 'approved',
      rating: 4.8,
      today: '2026-12-17',
      ordersToday: { total: 4, byStatus: { placed: 2, ready_for_pickup: 1 } },
      revenueToday: { gross: 50000, itemsSubtotal: 45000, commission: 5000, net: 40000, orderCount: 4 },
      pendingCount: 2,
      inFlightCount: 1,
      lowStockCount: 3,
      outOfStockCount: 0,
    } as any);
    jest.spyOn(vendorHomeApi, 'getRecentOrders').mockResolvedValue({
      data: [{ id: 'o1', orderNo: 'TK-101', grandTotal: 42000, status: 'placed' }],
      meta: { total: 1, page: 1, limit: 5, pages: 1 },
    } as any);
    jest.spyOn(vendorHomeApi, 'getLowStockInventory').mockResolvedValue({
      data: [{ productId: 'i1', name: 'Milk', stock: 2 }],
      meta: { total: 1, page: 1, limit: 5, pages: 1 },
    } as any);
    jest.spyOn(vendorApi, 'getStoreProfile').mockResolvedValue({
      id: 'store-1',
      storeName: 'Green Basket',
      isOpen: true,
      dispatchMode: 'mixed',
      requirePickupOtp: true,
      freeDeliveryThresholdPaise: 29900,
    } as any);
    jest.spyOn(vendorApi, 'listOrders').mockResolvedValue({
      data: [
        {
          id: 'o1',
          orderNo: 'TK-101',
          status: 'assigned',
          grandTotal: 42000,
          placedAt: '2026-12-16T10:00:00Z',
          customer: { name: 'Aman', phone: '9876543210' },
          items: [],
          payment: { method: 'cod', status: 'pending' },
        },
      ],
      meta: { total: 1, page: 1, limit: 20, pages: 1 },
    } as any);
    jest.spyOn(vendorApi, 'getOrderDetail').mockResolvedValue({
      id: 'o1',
      orderNo: 'TK-101',
      status: 'assigned',
      grandTotal: 42000,
      placedAt: '2026-12-16T10:00:00Z',
      customer: { name: 'Aman', phone: '9876543210' },
      items: [{ productId: 'p1', name: 'Apple', qty: 1, price: 42000, fulfilled: true }],
      payment: { method: 'cod', status: 'pending' },
      pickupHandover: { required: true, verifiedAt: null },
    } as any);
    jest.spyOn(vendorApi, 'getEarnings').mockResolvedValue({
      gross: 900000,
      commission: 90000,
      net: 810000,
      orderCount: 80,
      series: [],
    } as any);
    jest.spyOn(vendorApi, 'listLedger').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
    jest.spyOn(vendorApi, 'listSettlements').mockResolvedValue({
      data: [
        {
          id: 'set-1',
          periodStart: '2026-12-01',
          periodEnd: '2026-12-07',
          netPayable: 75000,
          status: 'paid',
          paidAt: '2026-12-08T10:00:00Z',
        },
      ],
      meta: { total: 1, page: 1, limit: 20, pages: 1 },
    } as any);
    jest.spyOn(vendorApi, 'getSettlementDetail').mockResolvedValue({
      id: 'set-1',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-07',
      gross: 85000,
      commission: 10000,
      adjustmentsTotal: -500,
      netPayable: 74500,
      status: 'paid',
      paidAt: '2026-12-08T10:00:00Z',
      orders: [
        {
          orderId: 'o1',
          orderNo: 'TK-101',
          paymentMethod: 'cod',
          salePaise: 42000,
          commissionPaise: 4200,
          refundPaise: 0,
          netPaise: 37800,
          deliveredAt: '2026-12-05T10:00:00Z',
        },
      ],
      adjustments: [
        {
          id: 'adj-1',
          type: 'credit',
          amount: -500,
          note: 'Damaged item credit',
          at: '2026-12-06T10:00:00Z',
        },
      ],
    } as any);
    jest.spyOn(vendorApi, 'listStaff').mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, pages: 0 } } as any);
    jest.spyOn(vendorFloorApi, 'listLeaves').mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, pages: 0 } } as any);
    jest.spyOn(vendorFloorApi, 'listChatThreads').mockResolvedValue([]);
    jest.spyOn(vendorFloorApi, 'getActiveAlerts').mockResolvedValue([]);
    jest.spyOn(vendorFloorApi, 'getTeamDirectory').mockResolvedValue([]);
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('renders Home, Orders, and Earnings components and screens cleanly', async () => {
    let authCtx: ReturnType<typeof useAuth> | null = null;
    const AuthTrigger = () => {
      authCtx = useAuth();
      return null;
    };

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <AuthProvider>
              <StaffRoleProvider>
                <FloorPagerProvider>
                  <StaffChatProvider>
                    <AuthTrigger />
                    <VendorHomeSkeleton />
                    <EmployeeHomeSkeleton />
                    <HomeSkeleton />
                    <VendorHomeScreen navigation={mockNavigation} />
                    <EmployeeHomeScreen navigation={mockNavigation} />
                    <EmptyOrders />
                    <OrderFilterTabs active="ALL" onChange={jest.fn()} />
                    <OrderCard
                      order={{
                        id: 'o1',
                        orderId: 'TK-101',
                        customerName: 'Aman',
                        itemsCount: 2,
                        amount: '₹420',
                        time: 'Now',
                        status: 'NEW',
                      }}
                      onPress={jest.fn()}
                    />
                    <VendorOrdersScreen navigation={mockNavigation} />
                    <OrderDetailScreen navigation={mockNavigation} route={{ params: { orderId: 'o1' } }} />
                    <EarningsCard title="Today" amount="₹500" icon="trending-up" color="#258B3E" bgColor="#eef8f0" />
                    <EmptyEarnings />
                    <SettlementCard
                      settlement={{ id: 'set-1', period: 'Dec 1 - Dec 7', amount: '₹745', status: 'Paid', date: 'Dec 8' }}
                      onPress={jest.fn()}
                    />
                    <EarningsScreen navigation={mockNavigation} />
                    <SettlementDetailScreen navigation={mockNavigation} route={{ params: { settlementId: 'set-1' } }} />
                  </StaffChatProvider>
                </FloorPagerProvider>
              </StaffRoleProvider>
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    await act(async () => {
      await authCtx!.login('ashu@yopmail.com', 'Ashu@2026');
      jest.advanceTimersByTime(500);
    });

    expect(tree.root).toBeTruthy();
    expect(vendorApi.getOrderDetail).toHaveBeenCalledWith('o1');
    expect(vendorApi.getSettlementDetail).toHaveBeenCalledWith('set-1');

    await act(async () => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
  });
});
