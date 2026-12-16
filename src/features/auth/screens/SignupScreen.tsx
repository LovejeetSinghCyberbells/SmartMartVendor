import React, { useState, useRef, useEffect } from 'react';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import LocalizedTextInput from '../../../shared/i18n/LocalizedTextInput';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ScrollView,
  Animated,
  Easing,
} from 'react-native';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import { useNavigation } from '@react-navigation/native';
import Icon from '@react-native-vector-icons/feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomButton from '../../../shared/components/CustomButton';
import FloatingItems from './FloatingItems';
import {
  isValidEmail,
  isValidName,
  isValidPassword,
  isValidPhoneNumber,
  isValidPincode,
} from '../utils/authValidation';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { Chip } from '../../../shared/components/common';
import { authApi } from '../services/authApi';
import { apiClient, ApiError } from '../../../shared/api/apiClient';
import { getCurrentDeviceLocation } from '../../../shared/services/deviceLocation';

type FeatherIconName = React.ComponentProps<typeof Icon>['name'];

const CHIPS: { icon: FeatherIconName; label: string }[] = [
  { icon: 'package', label: 'Inventory' },
  { icon: 'clipboard', label: 'Orders' },
  { icon: 'users', label: 'Team' },
];

const SignupScreen = () => {
  const navigation = useNavigation<any>();
  const { showDialog } = useFeedback();
  const insets = useSafeAreaInsets();

  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Store address fields required by ApplyVendorDto
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const headerEntrance = useRef(new Animated.Value(0)).current;
  const formEntrance = useRef(new Animated.Value(0)).current;
  const iconEntrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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

    const entranceAnimation = Animated.stagger(120, [
      Animated.timing(headerEntrance, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(formEntrance, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    entranceAnimation.start();
    const iconAnimation = Animated.spring(iconEntrance, {
      toValue: 1,
      friction: 6,
      tension: 55,
      useNativeDriver: true,
    });
    iconAnimation.start();

    return () => {
      pulseAnimation.stop();
      entranceAnimation.stop();
      iconAnimation.stop();
    };
  }, [pulseAnim, headerEntrance, formEntrance, iconEntrance]);

  useEffect(() => {
    const trimmed = pincode.trim();
    if (trimmed.length !== 6) return;
    let active = true;
    apiClient
      .get<{ city?: string; state?: string; lat?: number; lng?: number }>(
        `/pincodes/${encodeURIComponent(trimmed)}`,
        { anonymous: true },
      )
      .then((res) => {
        if (!active) return;
        if (res.city) setCity((prev) => (prev.trim() ? prev : res.city!));
        if (res.state) setStateName((prev) => (prev.trim() ? prev : res.state!));
        if (typeof res.lat === 'number' && typeof res.lng === 'number') {
          setCoords({ lat: res.lat, lng: res.lng });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pincode]);

  const handlePinGps = async () => {
    setDetectingGps(true);
    try {
      const gps = await getCurrentDeviceLocation();
      if (gps) {
        setCoords(gps);
      } else {
        showDialog('Location unavailable', 'Enable GPS permissions or enter a serviceable pincode.');
      }
    } finally {
      setDetectingGps(false);
    }
  };

  const handleApplyVendor = async () => {
    if (!isValidName(fullName)) {
      showDialog('Check owner name', 'Owner name must be between 2 and 80 characters.');
      return;
    }
    if (storeName.trim().length < 2 || storeName.trim().length > 120) {
      showDialog('Check store name', 'Store name must be between 2 and 120 characters.');
      return;
    }
    if (!isValidEmail(email)) {
      showDialog('Check email', 'Enter a valid business email address.');
      return;
    }
    if (!isValidPhoneNumber(phoneNumber)) {
      showDialog('Check phone number', 'Enter a valid 10-digit phone number.');
      return;
    }
    if (!isValidPassword(password)) {
      showDialog('Check password', 'Password must be between 8 and 128 characters.');
      return;
    }
    if (line1.trim().length < 3) {
      showDialog('Check address', 'Enter your store street address (at least 3 characters).');
      return;
    }
    if (city.trim().length < 2 || stateName.trim().length < 2) {
      showDialog('Check city & state', 'Enter valid city and state names.');
      return;
    }
    if (!isValidPincode(pincode)) {
      showDialog('Check pincode', 'Enter a valid 6-digit pincode.');
      return;
    }

    setIsLoading(true);
    try {
      let resolvedCoords = coords;
      if (!resolvedCoords) {
        resolvedCoords = await getCurrentDeviceLocation();
      }
      if (!resolvedCoords) {
        setIsLoading(false);
        showDialog(
          'Store location required',
          'Please enter a serviceable 6-digit pincode or tap "Pin Store GPS Location".',
        );
        return;
      }

      await authApi.applyVendor({
        name: fullName,
        email,
        phone: phoneNumber,
        password,
        storeName,
        address: {
          line1,
          city,
          state: stateName,
          pincode,
        },
        lat: resolvedCoords.lat,
        lng: resolvedCoords.lng,
      });

      showDialog(
        'Application submitted',
        'Your store registration is pending admin approval. You can sign in once approved.',
      );
      navigation.replace('LoginScreen');
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to submit store application. Please try again.';
      showDialog('Registration failed', message);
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
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* Top Illustration/Background Section */}
          <Animated.View
            style={[
              styles.headerSection,
              {
                opacity: headerEntrance,
                transform: [
                  {
                    translateY: headerEntrance.interpolate({
                      inputRange: [0, 1],
                      outputRange: [20, 0],
                    }),
                  },
                ],
              },
            ]}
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
            <View style={styles.headerContent}>
              <Animated.View
                style={[
                  styles.iconWrapper,
                  {
                    transform: [
                      {
                        scale: iconEntrance.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.65, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Icon name="shopping-bag" size={38} color="#ffffff" />
              </Animated.View>

              <LocalizedText style={styles.welcomeTitle}>Register Your Store</LocalizedText>

              {!keyboardVisible && (
                <>
                  <LocalizedText style={styles.welcomeSubtitle}>
                    Apply for a SmartMartKart vendor account and start selling.
                  </LocalizedText>
                  <View style={styles.chipRow}>
                    {CHIPS.map((chip) => (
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
                </>
              )}
            </View>
            {headerHeight > 0 && <FloatingItems layer="front" travelHeight={headerHeight} />}
          </Animated.View>

          {/* Bottom Form Section */}
          <Animated.View
            style={[
              styles.bottomCard,
              { paddingBottom: Math.max(insets.bottom, 12) + 16 },
              {
                opacity: formEntrance,
                transform: [
                  {
                    translateY: formEntrance.interpolate({
                      inputRange: [0, 1],
                      outputRange: [32, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <LocalizedText style={styles.formTitle}>Vendor Application</LocalizedText>

            <LocalizedText style={styles.inputLabel}>Owner Name</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="user" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="Enter owner's full name"
                placeholderTextColor="#9e9e9e"
                value={fullName}
                onChangeText={setFullName}
              />
            </View>

            <LocalizedText style={styles.inputLabel}>Store Name</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="shopping-bag" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="e.g. Green Basket Kirana"
                placeholderTextColor="#9e9e9e"
                value={storeName}
                onChangeText={setStoreName}
              />
            </View>

            <LocalizedText style={styles.inputLabel}>Business Email</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="mail" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="store@example.com"
                placeholderTextColor="#9e9e9e"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <LocalizedText style={styles.inputLabel}>10-Digit Phone Number</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="phone" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="9876543210"
                placeholderTextColor="#9e9e9e"
                keyboardType="phone-pad"
                maxLength={10}
                value={phoneNumber}
                onChangeText={(value) => setPhoneNumber(value.replace(/\D/g, '').slice(0, 10))}
              />
            </View>

            <LocalizedText style={styles.inputLabel}>Password (8+ characters)</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="lock" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="Create a strong password"
                placeholderTextColor="#9e9e9e"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeButton}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} color="#7a7a7a" />
              </TouchableOpacity>
            </View>

            <LocalizedText style={styles.inputLabel}>Store Address</LocalizedText>
            <View style={styles.inputContainer}>
              <Icon name="map-pin" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="Street / Shop No. (e.g. 12 Mandi Road)"
                placeholderTextColor="#9e9e9e"
                value={line1}
                onChangeText={setLine1}
              />
            </View>

            <View style={styles.rowInputs}>
              <View style={[styles.inputContainer, styles.halfInput]}>
                <LocalizedTextInput
                  style={styles.textInput}
                  placeholder="City"
                  placeholderTextColor="#9e9e9e"
                  value={city}
                  onChangeText={setCity}
                />
              </View>
              <View style={[styles.inputContainer, styles.halfInput]}>
                <LocalizedTextInput
                  style={styles.textInput}
                  placeholder="State"
                  placeholderTextColor="#9e9e9e"
                  value={stateName}
                  onChangeText={setStateName}
                />
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Icon name="hash" size={18} color="#7a7a7a" style={styles.inputIcon} />
              <LocalizedTextInput
                style={styles.textInput}
                placeholder="6-digit Pincode"
                placeholderTextColor="#9e9e9e"
                keyboardType="number-pad"
                maxLength={6}
                value={pincode}
                onChangeText={(value) => setPincode(value.replace(/\D/g, '').slice(0, 6))}
              />
            </View>

            <TouchableOpacity
              style={styles.gpsBtn}
              activeOpacity={0.8}
              onPress={handlePinGps}
              disabled={detectingGps}
            >
              <Icon name="navigation" size={15} color="#258B3E" />
              <LocalizedText style={styles.gpsBtnText}>
                {detectingGps
                  ? 'Detecting store GPS...'
                  : coords
                    ? `Store GPS pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
                    : 'Pin Store GPS Location'}
              </LocalizedText>
            </TouchableOpacity>

            <CustomButton
              title="Submit Store Application"
              onPress={handleApplyVendor}
              isLoading={isLoading}
              gradientColors={['#258B3E', '#1A632C']}
              style={styles.signupButton}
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

            <LocalizedText style={styles.loginPrompt}>
              Already registered?{' '}
              <LocalizedText style={styles.termsLink} onPress={() => navigation.goBack()}>
                Log in
              </LocalizedText>
            </LocalizedText>
          </Animated.View>
        </ScrollView>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  headerSection: {
    minHeight: 220,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  decorativeCircle1: {
    position: 'absolute',
    top: -110,
    right: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(85, 204, 112, 0.15)',
  },
  decorativeCircle2: {
    position: 'absolute',
    bottom: 10,
    left: -70,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(85, 204, 112, 0.1)',
  },
  headerContent: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  iconWrapper: {
    width: 74,
    height: 74,
    backgroundColor: '#258B3E',
    borderRadius: 37,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#258B3E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  welcomeTitle: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
    textAlign: 'center',
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: '#7a7a7a',
    textAlign: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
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
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
    color: '#1a1a1a',
    marginBottom: 5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8faf9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    paddingHorizontal: 12,
    marginBottom: 10,
    height: 46,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: '#1a1a1a',
  },
  eyeButton: {
    paddingLeft: 8,
    paddingVertical: 4,
  },
  signupButton: {
    marginTop: 6,
    marginBottom: 12,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#eef8f0',
    borderWidth: 1,
    borderColor: '#cfe8d5',
    marginBottom: 10,
  },
  gpsBtnText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#1b6d30',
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
  loginPrompt: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#7a7a7a',
    textAlign: 'center',
    marginTop: 8,
  },
});

export default SignupScreen;
