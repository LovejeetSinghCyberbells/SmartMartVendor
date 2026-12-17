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

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 16, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: any) => children,
}));

jest.mock('react-native-biometrics', () =>
  jest.fn().mockImplementation(() => ({
    isSensorAvailable: jest.fn().mockResolvedValue({ available: true }),
    simplePrompt: jest.fn().mockResolvedValue({ success: true }),
  })),
);

const mockNav = {
  navigate: jest.fn(),
  replace: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
}));

import { LocalizationProvider } from '../../shared/i18n/LocalizationProvider';
import { FeedbackProvider } from '../../shared/components/feedback/FeedbackProvider';
import CustomButton from '../../shared/components/CustomButton';
import CustomInput from '../../shared/components/CustomInput';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BiometricLockProvider } from './biometrics/BiometricLockProvider';
import { authApi } from './services/authApi';
import RoleSelector from './components/RoleSelector';
import FloatingItems from './screens/FloatingItems';
import SplashScreen from './screens/SplashScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import LoginScreen from './screens/LoginScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import SignupScreen from './screens/SignupScreen';
import AnimatedTabIcon from '../../app/navigation/AnimatedTabIcon';

describe('Smart-Mart-Vendor Auth & Navigation Modules (A-Z)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('exercises Vendor AuthContext and renders auth + navigation components', async () => {
    let authCtx: ReturnType<typeof useAuth> | null = null;
    const vendorUser = { id: 'v1', name: 'Ashu', role: 'vendor' as const, vendorId: 'store-1' };

    jest.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'at-1', user: vendorUser });
    jest.spyOn(authApi, 'refresh').mockResolvedValue('at-2');
    jest.spyOn(authApi, 'me').mockResolvedValue(vendorUser);
    jest.spyOn(authApi, 'logout').mockResolvedValue(undefined);

    const Harness = () => {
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
                <Harness />
                <AnimatedTabIcon name="home" color="#258B3E" size={20} focused />
                <RoleSelector selectedRole="customer" onRoleChange={jest.fn()} />
                <FloatingItems layer="front" travelHeight={300} />
                <SplashScreen navigation={mockNav} />
                <OnboardingScreen navigation={mockNav} />
                <LoginScreen />
                <ForgotPasswordScreen navigation={mockNav} />
                <SignupScreen />
              </BiometricLockProvider>
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    await act(async () => {
      await authCtx!.login('ashu@yopmail.com', 'Ashu@2026');
      await authCtx!.restore();
      await authCtx!.refreshProfile();
      await authCtx!.logout();
    });
    expect(authApi.login).toHaveBeenCalledWith('ashu@yopmail.com', 'Ashu@2026');

    await act(async () => {
      jest.advanceTimersByTime(3000);
      tree.unmount();
    });
  });

  it('submits Vendor LoginScreen and ForgotPasswordScreen OTP request cleanly', async () => {
    const loginSpy = jest
      .spyOn(authApi, 'login')
      .mockResolvedValue({ accessToken: 'tok', user: { id: 'v1', name: 'Ashu', role: 'vendor' } });
    const reqOtpSpy = jest
      .spyOn(authApi, 'requestPasswordResetOtp')
      .mockResolvedValue({ requestId: 'fp-1', expiresInSec: 300, devOtp: '654321' });

    let loginTree!: ReactTestRenderer.ReactTestRenderer;
    let forgotTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      loginTree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <AuthProvider>
              <LoginScreen />
            </AuthProvider>
          </FeedbackProvider>
        </LocalizationProvider>,
      );
      forgotTree = ReactTestRenderer.create(
        <LocalizationProvider>
          <FeedbackProvider>
            <ForgotPasswordScreen navigation={mockNav} />
          </FeedbackProvider>
        </LocalizationProvider>,
      );
    });

    const loginInputs = loginTree.root.findAllByType(CustomInput);
    act(() => {
      loginInputs[0].props.onChangeText('ashu@yopmail.com');
      loginInputs[1].props.onChangeText('Ashu@2026');
    });
    const loginBtn = loginTree.root.findByType(CustomButton);
    await act(async () => {
      await loginBtn.props.onPress();
    });
    expect(loginSpy).toHaveBeenCalled();

    const forgotInputs = forgotTree.root.findAllByType(CustomInput);
    act(() => {
      forgotInputs[0].props.onChangeText('ashu@yopmail.com');
    });
    const sendOtpBtn = forgotTree.root.findByType(CustomButton);
    await act(async () => {
      await sendOtpBtn.props.onPress();
    });
    expect(reqOtpSpy).toHaveBeenCalledWith('ashu@yopmail.com');

    await act(async () => {
      jest.runOnlyPendingTimers();
      loginTree.unmount();
      forgotTree.unmount();
    });
  });
});
