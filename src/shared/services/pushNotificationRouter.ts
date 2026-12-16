import { PermissionsAndroid, Platform } from 'react-native';

export interface PushNotificationPayload {
  type?: string;
  notificationId?: string;
  orderId?: string;
  targetRole?: string;
}

export interface RouteTarget {
  name: string;
  params?: Record<string, unknown>;
}

/** Requests Android 13+ runtime notification permission when needed. */
export async function requestNotificationPermissionIfNeeded(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 33) {
    return true;
  }
  try {
    const result = await PermissionsAndroid.request(
      'android.permission.POST_NOTIFICATIONS' as any,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

/** Maps a Tokri FCM/notification data payload (`data.type`, `data.notificationId`) to a Vendor navigation target. */
export function resolveVendorPushRouteTarget(
  data?: PushNotificationPayload | null,
  activeRole?: string | null,
): RouteTarget | null {
  const type = String(data?.type || '').toLowerCase();
  if (!type) return null;

  if (type === 'staff_summon') {
    return { name: activeRole === 'staff' ? 'DeliveryNavigation' : 'MainNavigation' };
  }
  if (type === 'team_message') {
    return { name: 'TeamChatList' };
  }
  if (type.startsWith('notice')) {
    return { name: 'EmployeeNoticeBoard' };
  }
  if (type.startsWith('leave') || type.startsWith('access_request')) {
    return { name: activeRole === 'staff' ? 'EmployeeShiftAttendance' : 'TeamManagement' };
  }
  if (type.startsWith('order_')) {
    if (data?.orderId) {
      return { name: 'OrderDetail', params: { orderId: data.orderId } };
    }
    return { name: 'VendorOrders' };
  }

  return { name: 'Notifications' };
}
