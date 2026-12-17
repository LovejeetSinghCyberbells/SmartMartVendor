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

jest.mock('react-native-camera-kit', () => ({
  Camera: 'Camera',
  CameraType: { Back: 'back', Front: 'front' },
}));

const mockNav = {
  navigate: jest.fn(),
  replace: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  canGoBack: jest.fn(() => true),
  addListener: jest.fn(() => jest.fn()),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useFocusEffect: jest.fn(),
}));

jest.mock('@react-navigation/bottom-tabs', () => {
  const mockReact = require('react');
  return {
    createBottomTabNavigator: () => ({
      Navigator: ({ children }: any) => {
        const childArr = mockReact.Children.toArray(children) as any[];
        return mockReact.createElement(
          mockReact.Fragment,
          null,
          ...childArr.map((c: any, idx: number) => {
            const Comp = c.props.component;
            return Comp ? mockReact.createElement(Comp, { key: idx, navigation: mockNav, route: { params: {} } }) : null;
          }),
        );
      },
      Screen: () => null,
    }),
  };
});

jest.mock('@react-navigation/native-stack', () => {
  const mockReact = require('react');
  return {
    createNativeStackNavigator: () => ({
      Navigator: ({ children }: any) => {
        const first = (mockReact.Children.toArray(children) as any[])[0];
        const Comp = first?.props?.component;
        return Comp ? mockReact.createElement(Comp, { navigation: mockNav, route: { params: {} } }) : null;
      },
      Screen: () => null,
    }),
  };
});

import { LocalizationProvider } from '../../shared/i18n/LocalizationProvider';
import { FeedbackProvider } from '../../shared/components/feedback/FeedbackProvider';
import { AuthProvider } from '../../features/auth/context/AuthContext';
import { StaffRoleProvider, FloorPagerProvider, StaffChatProvider } from '../../features/team';
import { vendorApi } from '../../features/vendor/services/vendorApi';
import { vendorHomeApi } from '../../features/home/services/vendorHomeApi';
import { vendorFloorApi } from '../../features/team/services/vendorFloorApi';
import MainNavigation from './MainNavigation';
import DeliveryNavigation from './DeliveryNavigation';
import RootNavigation from './RootNavigation';

describe('Smart-Mart-Vendor Navigation Stacks & Tabs (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(vendorApi, 'getStoreProfile').mockResolvedValue({
      id: 'store-1',
      storeName: 'Green Basket',
      isOpen: true,
    } as any);
    jest.spyOn(vendorApi, 'listOrders').mockResolvedValue({
      data: [{ id: 'o1', orderNo: 'TK-1', status: 'placed', items: [] }],
      meta: { total: 1, page: 1, limit: 20, pages: 1 },
    } as any);
    jest.spyOn(vendorApi, 'listProducts').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
    jest.spyOn(vendorApi, 'listCategories').mockResolvedValue([]);
    jest.spyOn(vendorApi, 'listStaff').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
    jest.spyOn(vendorHomeApi, 'getDashboard').mockResolvedValue({
      vendorId: 'store-12345678',
      storeName: 'Green Basket',
      isOpen: true,
      status: 'approved',
      rating: 4.5,
      today: '2026-12-17',
      ordersToday: { total: 2, byStatus: {} },
      revenueToday: { gross: 10000, itemsSubtotal: 9000, commission: 1000, net: 8000, orderCount: 2 },
      pendingCount: 1,
      inFlightCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    } as any);
    jest.spyOn(vendorHomeApi, 'getRecentOrders').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 5, pages: 0 },
    } as any);
    jest.spyOn(vendorHomeApi, 'getLowStockInventory').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 5, pages: 0 },
    } as any);
    jest.spyOn(vendorFloorApi, 'listLeaves').mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, pages: 0 } } as any);
    jest.spyOn(vendorFloorApi, 'listChatThreads').mockResolvedValue([]);
    jest.spyOn(vendorFloorApi, 'getActiveAlerts').mockResolvedValue([]);
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('renders RootNavigation, MainNavigation, and DeliveryNavigation (Staff Hub) cleanly', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <AuthProvider>
              <StaffRoleProvider>
                <FloorPagerProvider>
                  <StaffChatProvider>
                    <RootNavigation />
                    <MainNavigation />
                    <DeliveryNavigation />
                  </StaffChatProvider>
                </FloorPagerProvider>
              </StaffRoleProvider>
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    await act(async () => {
      jest.advanceTimersByTime(400);
      tree.unmount();
    });
    expect(tree).toBeTruthy();
  });
});
