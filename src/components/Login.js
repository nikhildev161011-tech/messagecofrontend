import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  useWindowDimensions,
  useColorScheme,
} from 'react-native';
import { MotiView } from 'moti';
import { Feather } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';

const OTP_LENGTH = 6;
const MAX_NAME_LENGTH = 75;

export default function Login({ onBack, onLoginSuccess }) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const { width } = useWindowDimensions();
  const pillButtonWidth = Math.min(width - 48, 360);

  // Flow steps: 'phone' -> 'otp' -> 'profile'
  const [step, setStep] = useState('phone');
  const [isLoading, setIsLoading] = useState(false);

  // Step 1: Phone state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);

  // Step 2: OTP state
  const [otpCode, setOtpCode] = useState('');
  const [isOtpFocused, setIsOtpFocused] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const hiddenOtpInputRef = useRef(null);

  // Step 3: Profile Info state
  const [name, setName] = useState('');
  const [avatarUri, setAvatarUri] = useState(null);
  const [isNameFocused, setIsNameFocused] = useState(false);

  const isValidNumber = phoneNumber.length === 10;
  const canVerifyOtp = otpCode.length === OTP_LENGTH;
  const isNameValid = name.trim().length > 0;

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';

  const showAlert = (title, message) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [step, resendTimer]);

  const handlePhoneChange = (text) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 10);
    setPhoneNumber(cleaned);
  };

  // Call backend /api/auth/send-otp
  const handleSendOtp = async () => {
    if (!isValidNumber || isLoading) return;
    Keyboard.dismiss();
    setIsLoading(true);

    try {
      const fullPhone = `+91${phoneNumber}`;
      const response = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone }),
      });

      const data = await response.json();

      if (!response.ok) {
        showAlert('Error', data.message || 'Failed to send OTP');
        return;
      }

      setOtpCode('');
      setResendTimer(30);
      setStep('otp');
      setTimeout(() => {
        hiddenOtpInputRef.current?.focus();
      }, 180);
    } catch (error) {
      showAlert(
        'Connection Error',
        'Cannot reach backend server. Make sure laptop and phone are on the same Wi-Fi.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpCodeChange = (text) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtpCode(cleaned);
  };

  const handleVerifyOtp = () => {
    if (!canVerifyOtp) return;
    Keyboard.dismiss();
    setStep('profile');
  };

  const handlePickPhoto = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) {
          const objectUrl = URL.createObjectURL(file);
          setAvatarUri(objectUrl);
        }
      };
      input.click();
    }
  };

  // Verify OTP + Save Name & Public Key on backend /api/auth/verify-otp
  const handleCompleteProfile = async () => {
    if (!isNameValid || isLoading) return;
    Keyboard.dismiss();
    setIsLoading(true);

    try {
      const fullPhone = `+91${phoneNumber}`;
      const devicePublicKey = `PUB_KEY_${phoneNumber}_${Date.now()}`;

      const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          otp: otpCode,
          name: name.trim(),
          publicKey: devicePublicKey,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        showAlert('Verification Failed', data.message || 'Invalid or expired OTP');
        if (data.message && data.message.toLowerCase().includes('otp')) {
          setStep('otp');
        }
        return;
      }

      const userPayload = {
        _id: data._id,
        token: data.token,
        countryCode: '+91',
        phoneNumber,
        fullNumber: data.phone || fullPhone,
        name: data.name || name.trim(),
        about: data.about,
        publicKey: data.publicKey,
        avatarUri: avatarUri || data.avatar || null,
      };

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(userPayload);
      }
    } catch (error) {
      showAlert('Connection Error', 'Failed to verify OTP with server.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTopBack = () => {
    Keyboard.dismiss();
    if (step === 'profile') {
      setStep('otp');
    } else if (step === 'otp') {
      setStep('phone');
    } else if (typeof onBack === 'function') {
      onBack();
    }
  };

  // Symmetrical Cross-Platform Pure Liquid Glass OTP Box
  const getOtpBoxStyle = (index, hasValue) => {
    const activeIndex = Math.min(otpCode.length, OTP_LENGTH - 1);
    const isCurrentSlot = isOtpFocused && index === activeIndex;

    if (isDarkMode) {
      return {
        backgroundColor: hasValue
          ? 'rgba(255, 255, 255, 0.11)'
          : 'rgba(255, 255, 255, 0.05)',
        borderWidth: 1.4,
        borderColor: isCurrentSlot
          ? '#F97316'
          : hasValue
          ? 'rgba(255, 255, 255, 0.28)'
          : 'rgba(255, 255, 255, 0.15)',
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 4,
        ...(Platform.OS === 'web' && {
          backdropFilter: 'blur(16px) saturate(180%)',
          WebkitBackdropFilter: 'blur(16px) saturate(180%)',
          boxShadow:
            'inset 0 1.5px 2px rgba(255,255,255,0.36), inset 0 -1.5px 2px rgba(255,255,255,0.06), 0 8px 18px rgba(0,0,0,0.45)',
        }),
      };
    }

    return {
      backgroundColor: '#FFFFFF',
      borderWidth: 1.4,
      borderColor: isCurrentSlot
        ? '#F97316'
        : hasValue
        ? 'rgba(15, 23, 42, 0.20)'
        : 'rgba(15, 23, 42, 0.12)',
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
      elevation: 3,
      ...(Platform.OS === 'web' && {
        backgroundColor: hasValue
          ? 'rgba(255, 255, 255, 0.85)'
          : 'rgba(255, 255, 255, 0.60)',
        backdropFilter: 'blur(16px) saturate(150%)',
        WebkitBackdropFilter: 'blur(16px) saturate(150%)',
        boxShadow:
          'inset 0 1.5px 2px #FFFFFF, inset 0 -1px 2px rgba(15,23,42,0.05), 0 6px 14px rgba(15,23,42,0.07)',
      }),
    };
  };

  const isBottomButtonEnabled =
    !isLoading &&
    (step === 'phone'
      ? isValidNumber
      : step === 'otp'
      ? canVerifyOtp
      : isNameValid);

  const bottomButtonLabel = step === 'profile' ? 'Next' : 'Continue';

  const handleBottomButtonPress = () => {
    if (step === 'phone') {
      handleSendOtp();
    } else if (step === 'otp') {
      handleVerifyOtp();
    } else {
      handleCompleteProfile();
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{
        flex: 1,
        backgroundColor: bgColor,
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: bgColor,
          paddingHorizontal: 24,
          paddingTop: Platform.OS === 'web' ? 28 : 52,
          paddingBottom: 36,
          justifyContent: 'space-between',
        }}
      >
        {/* Top & Center Content */}
        <View style={{ width: '100%', maxWidth: 400, alignSelf: 'center' }}>
          {/* Top-Left Back Arrow */}
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={handleTopBack}
            hitSlop={12}
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: -8,
            }}
          >
            <Feather name="arrow-left" size={24} color={textPrimary} />
          </TouchableOpacity>

          {/* STEP 1: MOBILE NUMBER ENTRY */}
          {step === 'phone' && (
            <>
              <MotiView
                key="phone-header"
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400 }}
                style={{
                  alignItems: 'center',
                  marginTop: 28,
                  marginBottom: 40,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 25,
                    fontWeight: '700',
                    color: textPrimary,
                    textAlign: 'center',
                    lineHeight: 33,
                    letterSpacing: -0.3,
                    marginBottom: 12,
                  }}
                >
                  {'Enter your mobile\nnumber'}
                </Text>

                <Text
                  style={{
                    fontSize: 14,
                    lineHeight: 21,
                    color: textSecondary,
                    textAlign: 'center',
                  }}
                >
                  {"We'll send a verification code to your\nmobile number"}
                </Text>
              </MotiView>

              <MotiView
                key="phone-input"
                from={{ opacity: 0, translateY: 14 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 80 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  width: '100%',
                }}
              >
                {/* Fixed +91 Box */}
                <View
                  style={{
                    height: 54,
                    paddingHorizontal: 18,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.08)'
                      : '#FFFFFF',
                    borderWidth: 1.4,
                    borderColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.14)'
                      : 'rgba(15, 23, 42, 0.14)',
                    shadowColor: isDarkMode ? '#000000' : '#0F172A',
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: isDarkMode ? 0.35 : 0.06,
                    shadowRadius: 6,
                    elevation: 2,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '700',
                      color: textPrimary,
                      letterSpacing: 0.3,
                    }}
                  >
                    +91
                  </Text>
                </View>

                {/* Mobile Number Input */}
                <View
                  style={{
                    flex: 1,
                    height: 54,
                    borderRadius: 14,
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.04)'
                      : '#FFFFFF',
                    borderWidth: 1.5,
                    borderColor: isPhoneFocused
                      ? '#F97316'
                      : isDarkMode
                      ? 'rgba(255, 255, 255, 0.22)'
                      : 'rgba(15, 23, 42, 0.16)',
                  }}
                >
                  <TextInput
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    onFocus={() => setIsPhoneFocused(true)}
                    onBlur={() => setIsPhoneFocused(false)}
                    placeholder="Enter mobile number"
                    placeholderTextColor={
                      isDarkMode ? 'rgba(255, 255, 255, 0.42)' : '#94A3B8'
                    }
                    keyboardType="number-pad"
                    maxLength={10}
                    returnKeyType="done"
                    onSubmitEditing={handleSendOtp}
                    style={{
                      fontSize: 16,
                      fontWeight: '500',
                      color: textPrimary,
                      letterSpacing: phoneNumber.length > 0 ? 1 : 0,
                      ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                    }}
                  />
                </View>
              </MotiView>
            </>
          )}

          {/* STEP 2: 6-DIGIT PURE LIQUID GLASS OTP ENTRY */}
          {step === 'otp' && (
            <>
              <MotiView
                key="otp-header"
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400 }}
                style={{
                  alignItems: 'center',
                  marginTop: 28,
                  marginBottom: 38,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 25,
                    fontWeight: '700',
                    color: textPrimary,
                    textAlign: 'center',
                    letterSpacing: -0.3,
                    marginBottom: 10,
                  }}
                >
                  Enter Code
                </Text>

                <Text
                  style={{
                    fontSize: 14,
                    lineHeight: 21,
                    color: textSecondary,
                    textAlign: 'center',
                  }}
                >
                  Sent to{' '}
                  <Text style={{ color: textPrimary, fontWeight: '600' }}>
                    +91 {phoneNumber}
                  </Text>
                </Text>
              </MotiView>

              {/* 6 Symmetrical Liquid Glass Boxes + Hidden Input */}
              <View
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 58,
                  justifyContent: 'center',
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    width: '100%',
                  }}
                >
                  {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                    const digit = otpCode[idx] || '';
                    return (
                      <View
                        key={idx}
                        style={[
                          getOtpBoxStyle(idx, digit !== ''),
                          {
                            flex: 1,
                            height: 56,
                            borderRadius: 15,
                            overflow: 'hidden',
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                        ]}
                      >
                        <View
                          pointerEvents="none"
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 8,
                            right: 8,
                            height: 1.5,
                            backgroundColor: isDarkMode
                              ? 'rgba(255, 255, 255, 0.30)'
                              : 'rgba(255, 255, 255, 0.95)',
                          }}
                        />
                        <Text
                          style={{
                            fontSize: 22,
                            fontWeight: '700',
                            fontVariant: ['tabular-nums'],
                            color: isDarkMode
                              ? 'rgba(255, 255, 255, 0.95)'
                              : '#0F172A',
                            ...(Platform.OS === 'web' && {
                              userSelect: 'none',
                              textShadow: isDarkMode
                                ? '0 1px 8px rgba(255, 255, 255, 0.25)'
                                : '0 1px 4px rgba(255, 255, 255, 0.9)',
                            }),
                          }}
                        >
                          {digit}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <TextInput
                  ref={hiddenOtpInputRef}
                  value={otpCode}
                  onChangeText={handleOtpCodeChange}
                  onFocus={() => setIsOtpFocused(true)}
                  onBlur={() => setIsOtpFocused(false)}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  caretHidden={true}
                  contextMenuHidden={true}
                  onSubmitEditing={handleVerifyOtp}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    opacity: 0.01,
                    color: 'transparent',
                    backgroundColor: 'transparent',
                    ...(Platform.OS === 'web' && {
                      outlineStyle: 'none',
                      caretColor: 'transparent',
                    }),
                  }}
                />
              </View>

              {/* Resend Code Row */}
              <View
                style={{
                  alignItems: 'center',
                  marginTop: 24,
                }}
              >
                {resendTimer > 0 ? (
                  <Text style={{ fontSize: 13, color: textSecondary }}>
                    Resend code in{' '}
                    <Text style={{ color: '#F97316', fontWeight: '600' }}>
                      00:{resendTimer < 10 ? `0${resendTimer}` : resendTimer}
                    </Text>
                  </Text>
                ) : (
                  <Pressable onPress={handleSendOtp}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '600',
                        color: '#F97316',
                      }}
                    >
                      Resend verification code
                    </Text>
                  </Pressable>
                )}
              </View>
            </>
          )}

          {/* STEP 3: PROFILE INFO (PHOTO + NAME 0/75) */}
          {step === 'profile' && (
            <>
              <MotiView
                key="profile-header"
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400 }}
                style={{
                  alignItems: 'center',
                  marginTop: 18,
                  marginBottom: 32,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 25,
                    fontWeight: '700',
                    color: textPrimary,
                    textAlign: 'center',
                    letterSpacing: -0.3,
                    marginBottom: 12,
                  }}
                >
                  Profile info
                </Text>

                <Text
                  style={{
                    fontSize: 14,
                    lineHeight: 21,
                    color: textSecondary,
                    textAlign: 'center',
                  }}
                >
                  {'Please provide your name and an optional\nprofile photo.'}
                </Text>
              </MotiView>

              {/* Circular Optional Profile Photo Picker */}
              <MotiView
                key="profile-avatar"
                from={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 70 }}
                style={{ alignItems: 'center', marginBottom: 40 }}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handlePickPhoto}
                  style={{
                    width: 104,
                    height: 104,
                    borderRadius: 52,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.05)'
                      : '#FFFFFF',
                    borderWidth: 1.5,
                    borderColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.18)'
                      : 'rgba(15, 23, 42, 0.14)',
                  }}
                >
                  {avatarUri ? (
                    <Image
                      source={{ uri: avatarUri }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Feather
                      name="camera"
                      size={34}
                      color={isDarkMode ? '#94A3B8' : '#64748B'}
                    />
                  )}
                </TouchableOpacity>
              </MotiView>

              {/* Name Label + Underline Input + 0/75 Counter */}
              <MotiView
                key="profile-name"
                from={{ opacity: 0, translateY: 14 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 130 }}
                style={{ width: '100%' }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: textSecondary,
                    marginBottom: 8,
                  }}
                >
                  Name
                </Text>

                <View
                  style={{
                    borderBottomWidth: 1.5,
                    borderBottomColor: isNameFocused
                      ? '#F97316'
                      : isDarkMode
                      ? 'rgba(255, 255, 255, 0.25)'
                      : 'rgba(15, 23, 42, 0.22)',
                    paddingBottom: 8,
                  }}
                >
                  <TextInput
                    value={name}
                    onChangeText={(text) => setName(text.slice(0, MAX_NAME_LENGTH))}
                    onFocus={() => setIsNameFocused(true)}
                    onBlur={() => setIsNameFocused(false)}
                    placeholder="Enter your name"
                    placeholderTextColor={
                      isDarkMode ? 'rgba(255, 255, 255, 0.45)' : '#94A3B8'
                    }
                    maxLength={MAX_NAME_LENGTH}
                    returnKeyType="done"
                    onSubmitEditing={handleCompleteProfile}
                    style={{
                      fontSize: 16.5,
                      fontWeight: '500',
                      color: textPrimary,
                      ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                    }}
                  />
                </View>

                <View style={{ alignItems: 'flex-end', marginTop: 8 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '500',
                      color: textSecondary,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {name.length}/{MAX_NAME_LENGTH}
                  </Text>
                </View>
              </MotiView>
            </>
          )}
        </View>

        {/* Bottom Full-Width Pure Liquid Glass Pill Button */}
        <View style={{ width: '100%', alignItems: 'center', zIndex: 50 }}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={handleBottomButtonPress}
            disabled={!isBottomButtonEnabled}
            style={{
              width: pillButtonWidth,
              height: 54,
              borderRadius: 27,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isBottomButtonEnabled ? 1 : 0.55,
              backgroundColor: isDarkMode
                ? isBottomButtonEnabled
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.06)'
                : '#FFFFFF',
              borderWidth: 1.4,
              borderColor: isDarkMode
                ? isBottomButtonEnabled
                  ? 'rgba(255, 255, 255, 0.26)'
                  : 'rgba(255, 255, 255, 0.12)'
                : isBottomButtonEnabled
                ? 'rgba(15, 23, 42, 0.16)'
                : 'rgba(15, 23, 42, 0.09)',
              shadowColor: isDarkMode ? '#000000' : '#0F172A',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDarkMode
                ? 0.45
                : isBottomButtonEnabled
                ? 0.08
                : 0.03,
              shadowRadius: 10,
              elevation: isBottomButtonEnabled ? 3 : 1,
              ...(Platform.OS === 'web' && {
                cursor: isBottomButtonEnabled ? 'pointer' : 'not-allowed',
                backgroundColor: isDarkMode
                  ? isBottomButtonEnabled
                    ? 'rgba(255, 255, 255, 0.12)'
                    : 'rgba(255, 255, 255, 0.06)'
                  : isBottomButtonEnabled
                  ? 'rgba(255, 255, 255, 0.85)'
                  : 'rgba(255, 255, 255, 0.55)',
                backdropFilter: 'blur(14px) saturate(160%)',
                WebkitBackdropFilter: 'blur(14px) saturate(160%)',
                boxShadow: isDarkMode
                  ? 'inset 0 1.5px 2px rgba(255,255,255,0.40), 0 8px 20px rgba(0,0,0,0.45)'
                  : 'inset 0 1.5px 2px #FFFFFF, 0 6px 16px rgba(15,23,42,0.08)',
              }),
            }}
          >
            {/* Top Specular Glass Rim */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 24,
                right: 24,
                height: 1.5,
                borderRadius: 1,
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.35)'
                  : '#FFFFFF',
              }}
            />

            {isLoading ? (
              <ActivityIndicator color={isDarkMode ? '#FFFFFF' : '#0F172A'} />
            ) : (
              <Text
                style={{
                  color: isDarkMode ? '#FFFFFF' : '#0F172A',
                  fontSize: 15.5,
                  fontWeight: '700',
                  letterSpacing: 0.2,
                }}
              >
                {bottomButtonLabel}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
