import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/feather';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import CustomInput from '../../../shared/components/CustomInput';
import CustomButton from '../../../shared/components/CustomButton';
import { ApiError } from '../../../shared/api/apiClient';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { authApi } from '../services/authApi';
import { isValidEmail, isValidPassword, isValidPhoneNumber } from '../utils/authValidation';

const ForgotPasswordScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { showDialog, showToast } = useFeedback();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [requestId, setRequestId] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleRequestOtp = async () => {
    const trimmed = identifier.trim();
    const cleanPhone = trimmed.replace(/\D/g, '').slice(-10);
    if (!isValidEmail(trimmed) && !isValidPhoneNumber(cleanPhone)) {
      showDialog('Check identifier', 'Enter your registered email or 10-digit phone number.');
      return;
    }
    const payloadIdentifier = isValidEmail(trimmed) ? trimmed.toLowerCase() : cleanPhone;
    setBusy(true);
    try {
      const res = await authApi.requestPasswordResetOtp(payloadIdentifier);
      setRequestId(res.requestId);
      setDevOtpHint(res.devOtp ?? null);
      setStep('reset');
      showToast('OTP sent.', 'success');
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to send reset OTP right now.';
      showDialog('Request failed', message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (!otp.trim() || otp.trim().length < 4) {
      showDialog('Enter OTP', 'Enter the verification code sent to you.');
      return;
    }
    if (!isValidPassword(newPassword)) {
      showDialog('Check password', 'New password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await authApi.resetPassword({
        requestId,
        otp: otp.trim(),
        newPassword,
      });
      showToast('Password updated! Please sign in.', 'success');
      navigation.replace('LoginScreen');
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Could not reset password. Please check your OTP and try again.';
      showDialog('Reset failed', message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              Keyboard.dismiss();
              navigation.goBack();
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to login"
          >
            <Icon name="arrow-left" size={20} color="#1a1a1a" />
          </TouchableOpacity>

          <View style={styles.heroIcon}>
            <Icon name="key" size={30} color="#258B3E" />
          </View>

          <LocalizedText style={styles.title}>Reset Password</LocalizedText>
          <LocalizedText style={styles.subtitle}>
            {step === 'request'
              ? 'Enter the email or 10-digit phone number linked to your vendor or staff account.'
              : 'Enter the verification code and choose a strong new password (8+ characters).'}
          </LocalizedText>

          {step === 'request' ? (
            <>
              <CustomInput
                label="Email or 10-digit Phone"
                value={identifier}
                onChangeText={setIdentifier}
                keyboardType="email-address"
                autoCapitalize="none"
                leftComponent={<Icon name="user" size={18} color="#7a7a7a" style={styles.icon} />}
                labelLeftOffset={44}
              />
              <CustomButton
                title="Send Reset OTP"
                onPress={handleRequestOtp}
                isLoading={busy}
                gradientColors={['#258B3E', '#1A632C']}
                style={styles.primaryBtn}
              />
            </>
          ) : null}

          {step === 'reset' ? (
            <>
              {devOtpHint ? (
                <View style={styles.devBanner}>
                  <LocalizedText style={styles.devBannerText}>
                    {`Dev OTP: ${devOtpHint}`}
                  </LocalizedText>
                </View>
              ) : null}
              <CustomInput
                label="OTP Code"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                leftComponent={<Icon name="shield" size={18} color="#7a7a7a" style={styles.icon} />}
                labelLeftOffset={44}
              />
              <CustomInput
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                leftComponent={<Icon name="lock" size={18} color="#7a7a7a" style={styles.icon} />}
                iconName={showPassword ? 'eye-off' : 'eye'}
                onIconPress={() => setShowPassword((prev) => !prev)}
                labelLeftOffset={44}
              />
              <CustomButton
                title="Update Password"
                onPress={handleResetPassword}
                isLoading={busy}
                gradientColors={['#258B3E', '#1A632C']}
                style={styles.primaryBtn}
              />
              <TouchableOpacity
                onPress={handleRequestOtp}
                disabled={busy}
                style={styles.linkBtn}
              >
                <LocalizedText style={styles.linkText}>Resend OTP</LocalizedText>
              </TouchableOpacity>
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f6faf7',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e5ece7',
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#e7f5ea',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 22,
  },
  icon: {
    marginRight: 10,
  },
  primaryBtn: {
    marginTop: 10,
  },
  linkBtn: {
    alignItems: 'center',
    marginTop: 14,
  },
  linkText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#258B3E',
  },
  devBanner: {
    backgroundColor: '#eef8f0',
    borderColor: '#cfe8d5',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  devBannerText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#1b6d30',
  },
});

export default ForgotPasswordScreen;
