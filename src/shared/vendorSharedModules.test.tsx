import React from 'react';
import { Text, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

const mockSocketInstance = {
  connected: false,
  auth: {},
  connect: jest.fn(),
  disconnect: jest.fn(),
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
};

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => mockSocketInstance),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@react-native-vector-icons/feather', () => 'Icon');

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 16, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));

import { PermissionsAndroid, Platform } from 'react-native';
import { io } from 'socket.io-client';
import { apiClient } from './api/apiClient';
import {
  getCurrentDeviceLocation,
  requestLocationPermission,
} from './services/deviceLocation';
import {
  requestNotificationPermissionIfNeeded,
  resolveVendorPushRouteTarget,
} from './services/pushNotificationRouter';
import { vendorRealtimeSocket } from './services/realtimeSocket';
import { devicesApi } from '../features/account/services/devicesApi';
import { LocalizationProvider } from './i18n/LocalizationProvider';
import { FeedbackProvider, useFeedback } from './components/feedback/FeedbackProvider';
import CustomButton from './components/CustomButton';
import CustomInput from './components/CustomInput';
import {
  BottomSheet,
  CalendarPicker,
  Card,
  Chip,
  ConfirmBottomSheet,
  DatePickerField,
  Dialog,
  Divider,
  EmptyState,
  FilterTabs,
  InfoBanner,
  ListItem,
  LivePulseBeacon,
  RadioOption,
  ScreenHeader,
  SearchBar,
  SectionHeader,
  ShimmerLoadingCard,
  StatCard,
  StatusBadge,
  SummaryRow,
  Toggle,
} from './components/common';

describe('Smart-Mart-Vendor Shared Modules (A-Z)', () => {
  const originalPlatform = Platform.OS;
  const originalVersion = Platform.Version;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockSocketInstance.connected = false;
    mockSocketInstance.on.mockReset();
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 33, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatform, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: originalVersion, configurable: true });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
    vendorRealtimeSocket.disconnect();
  });

  it('exercises deviceLocation, pushNotificationRouter, vendorRealtimeSocket, and devicesApi', async () => {
    expect(await requestLocationPermission()).toBe(true);
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const reqLocSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    expect(await requestLocationPermission()).toBe(true);

    const origNav = (globalThis as any).navigator;
    (globalThis as any).navigator = {
      geolocation: {
        getCurrentPosition: (ok: any) =>
          ok({ coords: { latitude: 19.07, longitude: 72.87 } }),
      },
    };
    expect(await getCurrentDeviceLocation(100)).toEqual({ lat: 19.07, lng: 72.87 });
    (globalThis as any).navigator = origNav;
    reqLocSpy.mockRestore();

    const reqSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValueOnce(PermissionsAndroid.RESULTS.GRANTED);
    expect(await requestNotificationPermissionIfNeeded()).toBe(true);
    reqSpy.mockRestore();

    expect(resolveVendorPushRouteTarget(null)).toBeNull();
    expect(resolveVendorPushRouteTarget({ type: 'staff_summon' }, 'staff')).toEqual({
      name: 'DeliveryNavigation',
    });
    expect(resolveVendorPushRouteTarget({ type: 'staff_summon' }, 'vendor')).toEqual({
      name: 'MainNavigation',
    });
    expect(resolveVendorPushRouteTarget({ type: 'team_message' })).toEqual({
      name: 'TeamChatList',
    });
    expect(resolveVendorPushRouteTarget({ type: 'notice_posted' })).toEqual({
      name: 'EmployeeNoticeBoard',
    });
    expect(resolveVendorPushRouteTarget({ type: 'leave_approved' }, 'vendor')).toEqual({
      name: 'TeamManagement',
    });
    expect(resolveVendorPushRouteTarget({ type: 'order_placed', orderId: 'o1' })).toEqual({
      name: 'OrderDetail',
      params: { orderId: 'o1' },
    });
    expect(resolveVendorPushRouteTarget({ type: 'order_placed' })).toEqual({
      name: 'VendorOrders',
    });
    expect(resolveVendorPushRouteTarget({ type: 'other' })).toEqual({ name: 'Notifications' });

    const handler = jest.fn();
    const off = vendorRealtimeSocket.on('order.created', handler);
    vendorRealtimeSocket.connect('tok-1');
    expect(io).toHaveBeenCalled();
    off();
    vendorRealtimeSocket.disconnect();

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue(undefined as never);
    await devicesApi.registerDevice('long-fcm-device-token-1234567890', 'android');
    await devicesApi.unregisterDevice('long-fcm-device-token-1234567890');
    expect(postSpy).toHaveBeenCalledTimes(2);
    postSpy.mockRestore();
  });

  it('renders FeedbackProvider, CustomButton, CustomInput, and all common UI components', async () => {
    let feedbackApi: ReturnType<typeof useFeedback> | null = null;
    const Probe = () => {
      feedbackApi = useFeedback();
      return (
        <View>
          <CustomButton title="Save" iconName="check" onPress={jest.fn()} isLoading={false} />
          <CustomInput label="Store" value="Fresh" iconName="home" onChangeText={jest.fn()} />
          <Card>
            <Text>Card Body</Text>
          </Card>
          <Chip label="Pending" selected onPress={jest.fn()} />
          <Divider />
          <EmptyState icon="inbox" title="No data" subtitle="Check back later" />
          <FilterTabs
            filters={[{ key: 'all', label: 'All' }]}
            counts={{ all: 1 }}
            active="all"
            onChange={jest.fn()}
          />
          <InfoBanner variant="info" message="Store open" />
          <ListItem title="Hours" subtitle="9 AM - 9 PM" icon="clock" onPress={jest.fn()} />
          <LivePulseBeacon />
          <RadioOption title="Mixed" selected onSelect={jest.fn()} />
          <ScreenHeader title="Settings" onBack={jest.fn()} />
          <SearchBar value="" onChangeText={jest.fn()} placeholder="Search items" />
          <SectionHeader title="Inventory" />
          <ShimmerLoadingCard />
          <StatCard label="Revenue" value="₹1,200" icon="trending-up" />
          <StatusBadge label="Active" variant="success" />
          <SummaryRow label="Subtotal" value="₹100" />
          <Toggle value onChange={jest.fn()} />
          <DatePickerField label="Date" selectedDate={new Date('2026-12-17')} onSelectDate={jest.fn()} />
          <CalendarPicker selectedDate={new Date('2026-12-17')} onSelectDate={jest.fn()} />
          <Dialog visible type="info" title="Notice" message="Saved" onClose={jest.fn()} />
          <BottomSheet visible onClose={jest.fn()} title="Options">
            <Text>Sheet</Text>
          </BottomSheet>
          <ConfirmBottomSheet
            visible
            title="Delete?"
            message="Sure?"
            onConfirm={jest.fn()}
            onClose={jest.fn()}
          />
        </View>
      );
    };

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <Probe />
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    act(() => {
      feedbackApi!.showToast('Done', 'success');
      feedbackApi!.showDialog('Alert', 'Updated');
    });

    expect(tree.root).toBeTruthy();

    await act(async () => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
  });
});
