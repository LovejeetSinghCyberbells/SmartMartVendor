import React, { useState, useRef, useEffect } from 'react';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  TouchableWithoutFeedback,
  Animated,
} from 'react-native';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import { useNavigation } from '@react-navigation/native';
import CustomInput from '../../../shared/components/CustomInput';
import CustomButton from '../../../shared/components/CustomButton';
import Icon from '@react-native-vector-icons/feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FloatingItems from './FloatingItems';
import { isValidIdentifier, isValidPassword } from '../utils/authValidation';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { Chip } from '../../../shared/components/common';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../../../shared/api/apiClient';

type LoginRole = 'vendor' | 'employee';

type FeatherIconName = React.ComponentProps<typeof Icon>['name'];

const ROLE_CONTENT: Record<
  LoginRole,
  {
    icon: FeatherIconName;
    title: string;
    subtitle: string;
    formTitle: string;
    chips: { icon: FeatherIconName; label: string }[];
  }
> = {
  vendor: {
    icon: 'shopping-bag',
    title: 'SmartMartKart Vendor',
    subtitle: 'Run your store, track orders and grow your sales, all in one app.',
    formTitle: 'Vendor Login',
    chips: [
      { icon: 'package', label: 'Inventory' },
      { icon: 'clipboard', label: 'Orders' },
      { icon: 'bar-chart-2', label: 'Reports' },
    ],
  },
  employee: {
    icon: 'users',
    title: 'SmartMartKart Staff',
    subtitle: 'Pick, pack and serve orders with your team, right from your phone.',
    formTitle: 'Employee Login',
    chips: [
      { icon: 'clipboard', label: 'Orders' },
      { icon: 'check-square', label: 'Tasks' },
      { icon: 'clock', label: 'Shifts' },
    ],
  },
};

const LoginScreen = () => {
  const navigation = useNavigation<any>();
  const { showDialog } = useFeedback();
  const { login, logout } = useAuth();
  const insets = useSafeAreaInsets();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<LoginRole>('vendor');
  const [isLoading, setIsLoading] = useState(false);

  const [headerHeight, setHeaderHeight] = useState(0);
  const [toggleWidth, setToggleWidth] = useState(0);
  const toggleAnim = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const content = ROLE_CONTENT[selectedRole];
  const segmentWidth = Math.max(0, (toggleWidth - 8) / 2);

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnimation.start();

    return () => {
      pulseAnimation.stop();
    };
  }, [pulseAnim]);

  const handleRoleChange = (role: LoginRole) => {
    if (role === selectedRole) {
      return;
    }
    setSelectedRole(role);
    Animated.spring(toggleAnim, {
      toValue: role === 'vendor' ? 0 : 1,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();
    contentFade.setValue(0);
    Animated.timing(contentFade, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  };

  const handleLogin = async () => {
    const trimmedIdentifier = identifier.trim();
    if (!isValidIdentifier(trimmedIdentifier)) {
      showDialog(
        'Check email or phone',
        'Enter a valid email address or a 10-digit phone number.',
      );
      return;
    }
    if (!isValidPassword(password)) {
      showDialog('Check password', 'Password must be at least 8 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const signedInUser = await login(trimmedIdentifier, password);
      if (signedInUser.role === 'vendor') {
        navigation.replace('MainNavigation');
      } else if (signedInUser.role === 'staff') {
        navigation.replace('DeliveryNavigation');
      } else {
        await logout();
        showDialog(
          'Unsupported account',
          'Please sign in with a Vendor or Store Staff account.',
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'ACCOUNT_PENDING' || error.code === 'STORE_NOT_ACTIVE') {
          showDialog(
            'Approval pending',
            'Your store account is still under admin review. You can sign in once approved.',
          );
          return;
        }
        if (error.code === 'ACCOUNT_SUSPENDED') {
          showDialog(
            'Account suspended',
            'Your account has been suspended. Please contact SmartMartKart support.',
          );
          return;
        }
      }
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to connect to the server. Please try again.';
      showDialog('Sign in failed', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.screenContainer, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.container}>
            {/* Top Illustration/Background Section */}
            <View
              style={styles.headerSection}
              onLayout={(e) => {
                const h = Math.round(e.nativeEvent.layout.height);
                setHeaderHeight((prev) => (h > prev ? h : prev));
              }}
            >
              <Animated.View
                style={[styles.decorativeCircle1, { transform: [{ scale: pulseAnim }] }]}
              />
              <Animated.View
                style={[styles.decorativeCircle2, { transform: [{ scale: pulseAnim }] }]}
              />

              {headerHeight > 0 && <FloatingItems layer="back" travelHeight={headerHeight} />}
              <Animated.View style={[styles.headerContent, { opacity: contentFade }]}>
                <View style={styles.iconWrapper}>
                  <Icon name={content.icon} size={44} color="#ffffff" />
                </View>

                <LocalizedText style={styles.welcomeTitle}>{content.title}</LocalizedText>
                <LocalizedText style={styles.welcomeSubtitle}>{content.subtitle}</LocalizedText>

                <View style={styles.chipRow}>
                  {content.chips.map((chip) => (
                    <Chip
                      key={chip.label}
                      label={chip.label}
                      icon={chip.icon}
                      size="sm"
                      activeColor="#1A632C"
                      inactiveColor="#1A632C"
                      inactiveBackgroundColor="rgba(255, 255, 255, 0.85)"
                      style={styles.chip}
                    />
                  ))}
                </View>
              </Animated.View>
              {headerHeight > 0 && <FloatingItems layer="front" travelHeight={headerHeight} />}
            </View>

            {/* Bottom Form Section */}
            <View
              style={[styles.bottomCard, { paddingBottom: Math.max(insets.bottom, 12) + 10 }]}
            >
              <Animated.View style={{ opacity: contentFade }}>
                <LocalizedText style={styles.formTitle}>{content.formTitle}</LocalizedText>
              </Animated.View>

              {/* Vendor / Employee toggle */}
              <View
                style={styles.toggleContainer}
                onLayout={(e) => setToggleWidth(e.nativeEvent.layout.width)}
              >
                {toggleWidth > 0 && (
                  <Animated.View
                    style={[
                      styles.toggleIndicator,
                      {
                        width: segmentWidth,
                        transform: [
                          {
                            translateX: toggleAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, segmentWidth],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                )}
                {(['vendor', 'employee'] as LoginRole[]).map((role) => {
                  const active = selectedRole === role;
                  return (
                    <TouchableOpacity
                      key={role}
                      style={styles.toggleOption}
                      onPress={() => handleRoleChange(role)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Icon
                        name={role === 'vendor' ? 'shopping-bag' : 'users'}
                        size={16}
                        color={active ? '#ffffff' : '#7a7a7a'}
                      />
                      <LocalizedText
                        style={[styles.toggleText, active && styles.toggleTextActive]}
                      >
                        {role === 'vendor' ? 'Vendor' : 'Employee'}
                      </LocalizedText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <CustomInput
                label="Email or 10-digit Phone"
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                keyboardType="email-address"
                leftComponent={<Icon name="user" size={18} color="#7a7a7a" style={styles.fieldIcon} />}
                labelLeftOffset={44}
              />

              <CustomInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                leftComponent={<Icon name="lock" size={18} color="#7a7a7a" style={styles.fieldIcon} />}
                iconName={showPassword ? 'eye-off' : 'eye'}
                onIconPress={() => setShowPassword((prev) => !prev)}
                labelLeftOffset={44}
              />

              <TouchableOpacity
                onPress={() => navigation.navigate('ForgotPasswordScreen')}
                style={styles.forgotPasswordWrap}
              >
                <LocalizedText style={styles.forgotPasswordText}>Forgot password?</LocalizedText>
              </TouchableOpacity>

              <CustomButton
                title="Sign In"
                onPress={handleLogin}
                isLoading={isLoading}
                gradientColors={['#258B3E', '#1A632C']}
                style={styles.loginButton}
              />

              <LocalizedText style={styles.termsText}>
                By continuing, you agree to our{' '}
                <LocalizedText
                  style={styles.termsLink}
                  onPress={() => navigation.navigate('TermsOfServiceScreen')}
                >
                  Terms of Service
                </LocalizedText>
                {' '}and{' '}
                <LocalizedText
                  style={styles.termsLink}
                  onPress={() => navigation.navigate('PrivacyPolicyScreen')}
                >
                  Privacy Policy
                </LocalizedText>
              </LocalizedText>

              {selectedRole === 'vendor' ? (
                <LocalizedText style={styles.signupPrompt}>
                  New vendor?{' '}
                  <LocalizedText
                    style={styles.termsLink}
                    onPress={() => navigation.navigate('SignupScreen')}
                  >
                    Register your store
                  </LocalizedText>
                </LocalizedText>
              ) : (
                <LocalizedText style={styles.signupPrompt}>
                  No access yet? Ask your store owner to add you.
                </LocalizedText>
              )}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#ebf7ed',
  },
  container: {
    flex: 1,
  },
  headerSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  decorativeCircle1: {
    position: 'absolute',
    top: -120,
    right: -60,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(85, 204, 112, 0.15)',
  },
  decorativeCircle2: {
    position: 'absolute',
    bottom: 20,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(85, 204, 112, 0.1)',
  },
  headerContent: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  iconWrapper: {
    width: 84,
    height: 84,
    backgroundColor: '#258B3E',
    borderRadius: 42,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#258B3E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  welcomeTitle: {
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
    textAlign: 'center',
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: '#7a7a7a',
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    marginHorizontal: 2,
  },
  bottomCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 24,
    paddingTop: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.06,
    shadowRadius: 15,
    elevation: 10,
  },
  formTitle: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#f3f6f4',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    position: 'relative',
  },
  toggleIndicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    bottom: 4,
    backgroundColor: '#258B3E',
    borderRadius: 10,
  },
  toggleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
    zIndex: 1,
  },
  toggleText: {
    fontSize: 13,
    fontFamily: 'Poppins-Medium',
    color: '#7a7a7a',
  },
  toggleTextActive: {
    color: '#ffffff',
    fontFamily: 'Poppins-SemiBold',
  },
  fieldIcon: {
    marginRight: 10,
  },
  forgotPasswordWrap: {
    alignSelf: 'flex-end',
    marginTop: 2,
    marginBottom: 8,
  },
  forgotPasswordText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#258B3E',
  },
  loginButton: {
    marginTop: 8,
    marginBottom: 12,
  },
  termsText: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: '#7a7a7a',
    textAlign: 'center',
    lineHeight: 16,
  },
  termsLink: {
    color: '#258B3E',
    fontFamily: 'Poppins-SemiBold',
  },
  signupPrompt: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#7a7a7a',
    textAlign: 'center',
    marginTop: 8,
  },
});

export default LoginScreen;
