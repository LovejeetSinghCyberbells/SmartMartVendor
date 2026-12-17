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

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  replace: jest.fn(),
  reset: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: jest.fn(),
}));

import { apiClient } from '../../shared/api/apiClient';
import { LocalizationProvider } from '../../shared/i18n/LocalizationProvider';
import { FeedbackProvider } from '../../shared/components/feedback/FeedbackProvider';
import { AuthProvider, useAuth } from '../auth/context/AuthContext';
import { authApi } from '../auth/services/authApi';
import { vendorApi } from '../vendor/services/vendorApi';
import { profileApi } from './services/profileApi';
import { notificationsApi } from './services/notificationsApi';
import { supportApi } from '../support/services/supportApi';
import CurrentLocationSheet from './components/CurrentLocationSheet';
import DeleteConfirmSheet from './components/DeleteConfirmSheet';
import LogoutBottomSheet from './components/LogoutBottomSheet';
import PhotoPickerSheet from './components/PhotoPickerSheet';
import ProfileScreen from './screens/ProfileScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import HelpScreen from '../support/screens/HelpScreen';
import LiveChatScreen from '../support/screens/LiveChatScreen';
import PrivacyPolicyScreen from '../legal/screens/PrivacyPolicyScreen';
import TermsOfServiceScreen from '../legal/screens/TermsOfServiceScreen';

describe('Vendor Account, Support, Legal & API Modules (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'at-1',
      user: { id: 'v1', name: 'Ashu', role: 'vendor', vendorId: 'store-1' },
    });
    jest.spyOn(profileApi, 'getProfile').mockResolvedValue({
      id: 'v1',
      name: 'Ashu',
      role: 'vendor',
      vendorId: 'store-1',
      phone: '9876543210',
    } as any);
    jest.spyOn(vendorApi, 'getStoreProfile').mockResolvedValue({
      id: 'store-1',
      storeName: 'Green Basket',
      isOpen: true,
    } as any);
    jest.spyOn(notificationsApi, 'listNotifications').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
    jest.spyOn(notificationsApi, 'getUnreadCount').mockResolvedValue({ count: 0 } as any);
    jest.spyOn(notificationsApi, 'getPreferences').mockResolvedValue({
      push: true,
      email: true,
      sms: false,
      orderUpdates: true,
      offers: true,
    });
    jest.spyOn(supportApi, 'getFaqs').mockResolvedValue([]);
    jest.spyOn(supportApi, 'getPublicSettings').mockResolvedValue({
      platformName: 'SmartMartKart',
      supportEmail: 'support@tokri.app',
      supportPhone: '9999999999',
    } as any);
    jest.spyOn(supportApi, 'listTickets').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, pages: 0 },
    } as any);
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('exercises remaining vendorApi endpoints cleanly via apiClient spies', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({ data: [], meta: { total: 0 } } as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ id: 'id-1' } as never);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({ id: 'id-1' } as never);
    const patchSpy = jest.spyOn(apiClient, 'patch').mockResolvedValue({ id: 'id-1' } as never);
    const delSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({ deleted: true } as never);

    await vendorApi.updateStoreProfile({
      storeName: 'Green Basket',
      dispatchMode: 'own_riders_only',
      requirePickupOtp: true,
      freeDeliveryThresholdPaise: 29900,
    });
    await vendorApi.setStoreStatus(true);
    await vendorApi.listOrders({ page: 1, limit: 10, status: 'placed' });
    await vendorApi.rejectOrder('o1', 'Out of stock');
    await vendorApi.updateOrderStatus('o1', 'packing');
    await vendorApi.updateOrderItems('o1', [{ productId: 'p1', fulfilled: 1 }]);
    await vendorApi.listDeliveryPartners({ status: 'active' });
    await vendorApi.createDeliveryPartner({ name: 'Jatin', phone: '9876543210', vehicleType: 'motorcycle', password: 'Secret@123' });
    await vendorApi.updateDeliveryPartnerStatus('dp1', 'active');
    await vendorApi.listCategories();
    await vendorApi.createCategory({ name: 'Fruits', aisleKey: 'fruits' });
    await vendorApi.updateCategory('c1', { name: 'Fresh Fruits' });
    await vendorApi.deleteCategory('c1');
    await vendorApi.listProducts({ q: 'apple', page: 1 });
    await vendorApi.getProduct('p1');
    await vendorApi.updateProduct('p1', { name: 'Red Apple', floorPrice: 9000 });
    await vendorApi.deleteProduct('p1');
    await vendorApi.presignProductImage('p1', 'image/jpeg', 1024);
    await vendorApi.listInventory({ lowStockOnly: true });
    await vendorApi.getInventoryItem('p1');
    await vendorApi.getInventoryLogs('p1');
    await vendorApi.bulkAdjustStock({ reason: 'restock', adjustments: [{ productId: 'p1', delta: 5 }] });
    await vendorApi.getEarnings('2026-12-01', '2026-12-17');
    await vendorApi.listLedger({ page: 1 });
    await vendorApi.listSettlements(1, 10);
    await vendorApi.getSalesReport({ groupBy: 'day' });
    await vendorApi.getTopProducts({ limit: 5 });
    await vendorApi.getMyVendorIdentity();
    await vendorApi.getStaffRoles();
    await vendorApi.getStaffMember('s1');
    await vendorApi.updateStaff('s1', { name: 'Priya' });
    await vendorApi.updateStaffStatus('s1', 'inactive');
    await vendorApi.deleteStaff('s1');

    expect(getSpy).toHaveBeenCalled();
    expect(postSpy).toHaveBeenCalled();
    expect(putSpy).toHaveBeenCalled();
    expect(patchSpy).toHaveBeenCalled();
    expect(delSpy).toHaveBeenCalled();

    getSpy.mockRestore();
    postSpy.mockRestore();
    putSpy.mockRestore();
    patchSpy.mockRestore();
    delSpy.mockRestore();
  });

  it('renders Account sheets/screens, Support screens, and Legal screens cleanly', async () => {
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
              <AuthTrigger />
              <CurrentLocationSheet visible onClose={jest.fn()} onConfirm={jest.fn()} />
              <DeleteConfirmSheet visible onClose={jest.fn()} onConfirm={jest.fn()} addressLabel="Store" />
              <LogoutBottomSheet visible onClose={jest.fn()} onConfirm={jest.fn()} />
              <PhotoPickerSheet
                visible
                hasPhoto
                onClose={jest.fn()}
                onCamera={jest.fn()}
                onGallery={jest.fn()}
                onRemove={jest.fn()}
              />
              <ProfileScreen navigation={mockNavigation} />
              <EditProfileScreen navigation={mockNavigation} />
              <NotificationsScreen navigation={mockNavigation} />
              <HelpScreen navigation={mockNavigation} />
              <LiveChatScreen navigation={mockNavigation} route={{}} />
              <PrivacyPolicyScreen navigation={mockNavigation} />
              <TermsOfServiceScreen navigation={mockNavigation} />
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    await act(async () => {
      await authCtx!.login('ashu@yopmail.com', 'Ashu@2026');
      jest.advanceTimersByTime(400);
    });

    expect(tree.root).toBeTruthy();

    await act(async () => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
  });
});
