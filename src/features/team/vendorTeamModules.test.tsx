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
  addListener: jest.fn(() => jest.fn()),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: jest.fn(),
}));

import { apiClient } from '../../shared/api/apiClient';
import { LocalizationProvider } from '../../shared/i18n/LocalizationProvider';
import { FeedbackProvider } from '../../shared/components/feedback/FeedbackProvider';
import { AuthProvider } from '../auth/context/AuthContext';
import { vendorApi } from '../vendor/services/vendorApi';
import {
  crudToPermissionsArray,
  permissionsArrayToCrud,
  StaffRoleProvider,
} from './context/StaffRoleContext';
import { FloorPagerProvider } from './context/FloorPagerContext';
import { StaffChatProvider } from './context/StaffChatContext';
import { vendorFloorApi } from './services/vendorFloorApi';
import EmployeeCard from './components/EmployeeCard';
import EmptyTeam from './components/EmptyTeam';
import ManagerSummonOverlay from './components/ManagerSummonOverlay';
import TeamFilterTabs from './components/TeamFilterTabs';
import TeamManagementScreen from './screens/TeamManagementScreen';
import AddEmployeeScreen from './screens/AddEmployeeScreen';
import EmployeeDetailScreen from './screens/EmployeeDetailScreen';
import TeamChatListScreen from './screens/TeamChatListScreen';
import TeamChatConversationScreen from './screens/TeamChatConversationScreen';

describe('Vendor Team Modules (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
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

  it('converts permissions arrays <-> CRUD objects accurately', () => {
    const crud = permissionsArrayToCrud([
      'products.view',
      'products.manage',
      'inventory.adjust',
      'billing.view',
      'billing.create',
      'billing.void',
      'orders.view',
      'orders.update',
      'staff.manage',
      'earnings.view',
      'riders.manage',
      'store.manage',
    ]);
    expect(crud.products.create).toBe(true);
    expect(crud.storeManage).toBe(true);
    expect(crud.earningsView).toBe(true);

    const arr = crudToPermissionsArray(crud);
    expect(arr).toContain('store.manage');
    expect(arr).toContain('earnings.view');
    expect(arr).toContain('staff.manage');
  });

  it('exercises vendorFloorApi methods cleanly via apiClient spies', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue([] as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ id: 'res-1' } as never);
    const patchSpy = jest.spyOn(apiClient, 'patch').mockResolvedValue({ id: 'res-1' } as never);
    const delSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({ deleted: true } as never);

    await vendorFloorApi.getTeamDirectory();
    await vendorFloorApi.punchIn();
    await vendorFloorApi.punchOut('Done shift');
    await vendorFloorApi.getMyAttendance('2026-12');
    await vendorFloorApi.getTeamAttendance('2026-12-17');
    await vendorFloorApi.applyLeave({ category: 'casual', from: '2026-12-20', to: '2026-12-21', reason: 'Trip' });
    await vendorFloorApi.listLeaves({ status: 'pending' });
    await vendorFloorApi.approveLeave('l1', 'OK');
    await vendorFloorApi.rejectLeave('l1', 'Peak day');
    await vendorFloorApi.cancelLeave('l1');
    await vendorFloorApi.getMyActivity('2026-12-17');
    await vendorFloorApi.getTeamAnalytics('2026-12-17');
    await vendorFloorApi.summonStaff('e1', { location: 'Counter 1', message: 'Help' });
    await vendorFloorApi.notifyTeam({ message: 'Check stock' });
    await vendorFloorApi.getActiveAlerts();
    await vendorFloorApi.respondAlert('a1', 'on_my_way');
    await vendorFloorApi.getAlertLog();
    await vendorFloorApi.listNotices('notice');
    await vendorFloorApi.createNotice({ kind: 'notice', title: 'Update', body: 'Clean floor' });
    await vendorFloorApi.updateNotice('n1', { title: 'Updated' });
    await vendorFloorApi.toggleNoticeLike('n1');
    await vendorFloorApi.deleteNotice('n1');
    await vendorFloorApi.listChatThreads();
    await vendorFloorApi.getStoreChatMessages();
    await vendorFloorApi.sendStoreChatMessage('Hi team');
    await vendorFloorApi.getDmMessages('u2');
    await vendorFloorApi.sendDmMessage('u2', 'Hello');
    await vendorFloorApi.createAccessRequest({ permissions: ['store.manage'], reason: 'Setup' });
    await vendorFloorApi.listAccessRequests({ status: 'pending' });
    await vendorFloorApi.approveAccessRequest('ar1');
    await vendorFloorApi.rejectAccessRequest('ar1', 'No');

    expect(getSpy).toHaveBeenCalled();
    expect(postSpy).toHaveBeenCalled();
    expect(patchSpy).toHaveBeenCalled();
    expect(delSpy).toHaveBeenCalled();

    getSpy.mockRestore();
    postSpy.mockRestore();
    patchSpy.mockRestore();
    delSpy.mockRestore();
  });

  it('renders Team components and screens cleanly', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <AuthProvider>
              <StaffRoleProvider>
                <FloorPagerProvider>
                  <StaffChatProvider>
                    <EmptyTeam onAdd={jest.fn()} />
                    <TeamFilterTabs active="ALL" onChange={jest.fn()} />
                    <EmployeeCard
                      employee={{
                        id: 'emp-1',
                        name: 'Rahul Sharma',
                        phone: '9876543210',
                        role: 'Manager',
                        status: 'Active',
                      } as any}
                      onPress={jest.fn()}
                    />
                    <ManagerSummonOverlay />
                    <TeamManagementScreen navigation={mockNavigation} />
                    <AddEmployeeScreen navigation={mockNavigation} />
                    <EmployeeDetailScreen navigation={mockNavigation} route={{ params: { employeeId: 'emp-1' } }} />
                    <TeamChatListScreen navigation={mockNavigation} />
                    <TeamChatConversationScreen navigation={mockNavigation} />
                  </StaffChatProvider>
                </FloorPagerProvider>
              </StaffRoleProvider>
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    await act(async () => {
      jest.runOnlyPendingTimers();
      tree.unmount();
    });
  });
});
