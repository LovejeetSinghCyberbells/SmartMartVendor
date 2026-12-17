import React from 'react';
import { Platform } from 'react-native';
import {
  createNativeStackNavigator,
  NativeStackNavigationOptions,
} from '@react-navigation/native-stack';

// Auth
import {
  SplashScreen,
  OnboardingScreen as OnBoardingScreen,
  LoginScreen,
  SignupScreen,
  ForgotPasswordScreen,
} from '../../features/auth';

// Account
import {
  EditProfileScreen,
  NotificationsScreen,
} from '../../features/account';

// Support & Legal
import { HelpScreen, LiveChatScreen } from '../../features/support';
import { PrivacyPolicyScreen, TermsOfServiceScreen } from '../../features/legal';

// Orders
import { VendorOrdersScreen, OrderDetailScreen } from '../../features/orders';

// Inventory
import {
  InventoryScreen,
  StoreProductsScreen,
  BarcodeScannerScreen,
  ProductFormScreen,
  LowStockScreen,
} from '../../features/inventory';

// Billing
import { StoreBillingScreen } from '../../features/billing';

// Team & Staff
import {
  TeamManagementScreen,
  TeamAnalyticsScreen,
  AddEmployeeScreen,
  EmployeeDetailScreen,
  EmployeeShiftAttendanceScreen,
  EmployeeTasksActivityScreen,
  EmployeePermissionsGuideScreen,
  EmployeeGuidelinesSOPScreen,
  StoreVendorContactScreen,
  EmployeeAppPreferencesScreen,
  EmployeeNoticeBoardScreen,
  TeamChatListScreen,
  TeamChatConversationScreen,
} from '../../features/team';

// Earnings
import {
  EarningsScreen,
  SettlementDetailScreen,
} from '../../features/earnings';

// Settings
import {
  VendorSettingsScreen,
  StoreProfileScreen,
  StoreAddressScreen,
  WorkingHoursScreen,
  CommissionRateScreen,
  NotificationPreferencesScreen,
} from '../../features/settings';

// Navigation
import MainNavigation from './MainNavigation';
import DeliveryNavigation from './DeliveryNavigation';

const Stack = createNativeStackNavigator();

/** Smooth cross-fade for top-level app shells and auth entry screens. */
const SHELL_SCREEN_OPTIONS: NativeStackNavigationOptions = {
  animation: 'fade',
  animationDuration: 360,
  gestureEnabled: false,
};

/** Bottom-up sheet feel for quick forms, POS billing, scanners, and live chat. */
const SHEET_SCREEN_OPTIONS: NativeStackNavigationOptions = {
  animation: 'fade_from_bottom',
  animationDuration: 440,
  gestureDirection: 'vertical',
  animationMatchesGesture: true,
};

const RootNavigation = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: Platform.OS === 'ios' ? 'default' : 'ios_from_right',
        animationDuration: 460,
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
        animationMatchesGesture: true,
        contentStyle: { backgroundColor: '#f8f9fa' },
        freezeOnBlur: true,
      }}
    >
      {/* Auth Flow */}
      <Stack.Screen name="SplashScreen" component={SplashScreen} options={SHELL_SCREEN_OPTIONS} />
      <Stack.Screen
        name="OnBoardingScreen"
        component={OnBoardingScreen}
        options={SHELL_SCREEN_OPTIONS}
      />
      <Stack.Screen name="LoginScreen" component={LoginScreen} options={SHELL_SCREEN_OPTIONS} />
      <Stack.Screen name="SignupScreen" component={SignupScreen} />
      <Stack.Screen name="ForgotPasswordScreen" component={ForgotPasswordScreen} />

      {/* Main Vendor App */}
      <Stack.Screen name="MainNavigation" component={MainNavigation} options={SHELL_SCREEN_OPTIONS} />

      {/* Delivery / Rider App */}
      <Stack.Screen
        name="DeliveryNavigation"
        component={DeliveryNavigation}
        options={SHELL_SCREEN_OPTIONS}
      />

      {/* Orders */}
      <Stack.Screen name="VendorOrders" component={VendorOrdersScreen} />
      <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />

      {/* Account */}
      <Stack.Screen name="EditProfileScreen" component={EditProfileScreen} />
      <Stack.Screen name="NotificationsScreen" component={NotificationsScreen} />
      <Stack.Screen name="SettingsScreen" component={VendorSettingsScreen} />

      {/* Support & Legal */}
      <Stack.Screen name="HelpScreen" component={HelpScreen} />
      <Stack.Screen name="LiveChatScreen" component={LiveChatScreen} options={SHEET_SCREEN_OPTIONS} />
      <Stack.Screen name="PrivacyPolicyScreen" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsOfServiceScreen" component={TermsOfServiceScreen} />

      {/* inventary */}
      <Stack.Screen name="Inventory" component={InventoryScreen} />
      <Stack.Screen name="StoreProducts" component={StoreProductsScreen} />
      <Stack.Screen name="ProductForm" component={ProductFormScreen} options={SHEET_SCREEN_OPTIONS} />
      <Stack.Screen name="LowStock" component={LowStockScreen} />

      {/* Billing */}
      <Stack.Screen name="Billing" component={StoreBillingScreen} options={SHEET_SCREEN_OPTIONS} />

      {/* Barcode Scanner & Price Checker */}
      <Stack.Screen name="ScanBarcode" component={BarcodeScannerScreen} options={SHEET_SCREEN_OPTIONS} />
      <Stack.Screen
        name="BarcodeScanner"
        component={BarcodeScannerScreen}
        options={SHEET_SCREEN_OPTIONS}
      />

      {/* Team */}
      <Stack.Screen name="TeamManagement" component={TeamManagementScreen} />
      <Stack.Screen name="TeamAnalytics" component={TeamAnalyticsScreen} />
      <Stack.Screen name="AddEmployee" component={AddEmployeeScreen} options={SHEET_SCREEN_OPTIONS} />
      <Stack.Screen name="EmployeeDetail" component={EmployeeDetailScreen} />
      <Stack.Screen name="EmployeeShiftAttendance" component={EmployeeShiftAttendanceScreen} />
      <Stack.Screen name="EmployeeTasksActivity" component={EmployeeTasksActivityScreen} />
      <Stack.Screen name="EmployeePermissionsGuide" component={EmployeePermissionsGuideScreen} />
      <Stack.Screen name="EmployeeGuidelinesSOP" component={EmployeeGuidelinesSOPScreen} />
      <Stack.Screen name="StoreVendorContact" component={StoreVendorContactScreen} />
      <Stack.Screen name="EmployeeAppPreferences" component={EmployeeAppPreferencesScreen} />
      <Stack.Screen name="EmployeeNoticeBoard" component={EmployeeNoticeBoardScreen} />
      <Stack.Screen name="TeamChatList" component={TeamChatListScreen} />
      <Stack.Screen name="TeamChatConversation" component={TeamChatConversationScreen} />

      {/* Earnings */}
      <Stack.Screen name="Earnings" component={EarningsScreen} />
      <Stack.Screen name="SettlementDetail" component={SettlementDetailScreen} />

      {/* Settings */}
      <Stack.Screen name="VendorSettings" component={VendorSettingsScreen} />
      <Stack.Screen name="StoreProfile" component={StoreProfileScreen} />
      <Stack.Screen name="StoreAddress" component={StoreAddressScreen} />
      <Stack.Screen name="WorkingHours" component={WorkingHoursScreen} />
      <Stack.Screen name="CommissionRate" component={CommissionRateScreen} />
      <Stack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
    </Stack.Navigator>
  );
};

export default RootNavigation;