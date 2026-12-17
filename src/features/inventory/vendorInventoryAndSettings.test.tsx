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

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
  launchCamera: jest.fn(),
}));

jest.mock('react-native-biometrics', () =>
  jest.fn().mockImplementation(() => ({
    isSensorAvailable: jest.fn().mockResolvedValue({ available: true }),
    simplePrompt: jest.fn().mockResolvedValue({ success: true }),
  })),
);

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
import { BiometricLockProvider } from '../auth/biometrics/BiometricLockProvider';
import { authApi } from '../auth/services/authApi';
import { StaffRoleProvider } from '../team';
import { vendorFloorApi } from '../team/services/vendorFloorApi';
import { vendorApi } from '../vendor/services/vendorApi';
import { notificationsApi } from '../account/services/notificationsApi';
import EmptyInventory from '../inventory/components/EmptyInventory';
import InventoryFilterTabs from '../inventory/components/InventoryFilterTabs';
import ProductCard from '../inventory/components/ProductCard';
import StockBadge from '../inventory/components/StockBadge';
import InventoryScreen from '../inventory/screens/InventoryScreen';
import LowStockScreen from '../inventory/screens/LowStockScreen';
import StoreProductsScreen from '../inventory/screens/StoreProductsScreen';
import ProductFormScreen from '../inventory/screens/ProductFormScreen';
import CommissionRateScreen from '../settings/screens/CommissionRateScreen';
import NotificationPreferencesScreen from '../settings/screens/NotificationPreferencesScreen';
import StoreAddressScreen from '../settings/screens/StoreAddressScreen';
import StoreProfileScreen from '../settings/screens/StoreProfileScreen';
import VendorSettingsScreen from '../settings/screens/VendorSettingsScreen';

describe('Vendor Inventory & Settings Modules (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'at-1',
      user: { id: 'v1', name: 'Ashu', role: 'vendor', vendorId: 'store-1' },
    });
    jest.spyOn(vendorApi, 'getStoreProfile').mockResolvedValue({
      id: 'store-1',
      storeName: 'Green Basket',
      description: 'Fresh grocery store',
      isOpen: true,
      dispatchMode: 'mixed',
      requirePickupOtp: true,
      freeDeliveryThresholdPaise: 29900,
      commissionRatePct: 10,
      address: { line1: '12 Mandi Rd', city: 'Pune', pincode: '411001', lat: 18.52, lng: 73.85 },
    } as any);
    jest.spyOn(vendorApi, 'listCategories').mockResolvedValue([
      { id: 'c1', name: 'Fruits', aisleKey: 'fruits', sortOrder: 1 },
    ] as any);
    jest.spyOn(vendorApi, 'listProducts').mockResolvedValue({
      data: [
        {
          id: 'p1',
          name: 'Apple',
          categoryId: 'c1',
          category: { id: 'c1', name: 'Fruits' },
          price: 12000,
          mrp: 15000,
          floorPrice: 10000,
          stock: 15,
          lowStockThreshold: 5,
          unit: 'kg',
          unitValue: 1,
          isActive: true,
        },
      ],
      meta: { total: 1, page: 1, limit: 20, pages: 1 },
    } as any);
    jest.spyOn(vendorApi, 'getProduct').mockResolvedValue({
      id: 'p1',
      name: 'Apple',
      categoryId: 'c1',
      price: 12000,
      mrp: 15000,
      floorPrice: 10000,
      stock: 15,
      lowStockThreshold: 5,
      unit: 'kg',
      unitValue: 1,
      isActive: true,
    } as any);
    jest.spyOn(vendorApi, 'listInventory').mockResolvedValue({
      data: [{ productId: 'p1', name: 'Apple', stock: 3, lowStockThreshold: 5 }],
      meta: { total: 1, page: 1, limit: 20, pages: 1 },
    } as any);
    jest.spyOn(notificationsApi, 'getPreferences').mockResolvedValue({
      push: true,
      email: true,
      sms: false,
      orderUpdates: true,
      offers: true,
    });
    jest.spyOn(vendorApi, 'listStaff').mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, pages: 0 } } as any);
    jest.spyOn(vendorFloorApi, 'listLeaves').mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, pages: 0 } } as any);
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('renders Inventory and Settings components and screens cleanly', async () => {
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
              <BiometricLockProvider>
                <StaffRoleProvider>
                  <AuthTrigger />
                  <EmptyInventory onAdd={jest.fn()} />
                  <InventoryFilterTabs active="ALL" onChange={jest.fn()} />
                  <StockBadge stock={3} />
                  <ProductCard
                    product={{ id: 'p1', name: 'Apple', category: 'Fruits', price: '₹120', stock: 15, unit: '1 kg' }}
                    onPress={jest.fn()}
                  />
                  <InventoryScreen navigation={mockNavigation} />
                  <LowStockScreen navigation={mockNavigation} />
                  <StoreProductsScreen navigation={mockNavigation} />
                  <ProductFormScreen navigation={mockNavigation} route={{ params: { productId: 'p1' } }} />
                  <CommissionRateScreen navigation={mockNavigation} />
                  <NotificationPreferencesScreen navigation={mockNavigation} />
                  <StoreAddressScreen navigation={mockNavigation} />
                  <StoreProfileScreen navigation={mockNavigation} />
                  <VendorSettingsScreen navigation={mockNavigation} />
                </StaffRoleProvider>
              </BiometricLockProvider>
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
    expect(vendorApi.getStoreProfile).toHaveBeenCalled();

    await act(async () => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
  });
});
