import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Modal,
  Alert,
  Appearance,
  useColorScheme,
  Platform,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';

export const APP_LOCK_STORAGE_KEY = '@messageco_app_lock_enabled';
export const APP_LOCK_TIMEOUT_KEY = '@messageco_app_lock_timeout';
export const THEME_MODE_STORAGE_KEY = '@messageco_theme_mode';

const LOCK_TIMEOUT_OPTIONS = [
  { id: 'immediate', label: 'Immediately' },
  { id: '1min', label: 'After 1 minute' },
  { id: '5min', label: 'After 5 minutes' },
];

const THEME_OPTIONS = [
  {
    id: 'system',
    label: 'System',
    subtitle: 'Match your device appearance',
    icon: 'phone-portrait-outline',
  },
  {
    id: 'light',
    label: 'Light',
    subtitle: 'Clean off-white Liquid Glass',
    icon: 'sunny-outline',
  },
  {
    id: 'dark',
    label: 'Dark',
    subtitle: 'Pure AMOLED black Liquid Glass',
    icon: 'moon-outline',
  },
];

function GlassToggle({ value, onToggle, isDarkMode }) {
  return (
    <Pressable
      onPress={onToggle}
      style={{
        width: 50,
        height: 30,
        borderRadius: 15,
        padding: 3,
        justifyContent: 'center',
        backgroundColor: value
          ? isDarkMode
            ? 'rgba(255, 255, 255, 0.30)'
            : '#0F172A'
          : isDarkMode
          ? 'rgba(255, 255, 255, 0.10)'
          : 'rgba(15, 23, 42, 0.14)',
        borderWidth: 1.2,
        borderColor: value
          ? isDarkMode
            ? 'rgba(255, 255, 255, 0.55)'
            : '#0F172A'
          : isDarkMode
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(15, 23, 42, 0.22)',
        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
      }}
    >
      <MotiView
        animate={{ translateX: value ? 20 : 0 }}
        transition={{ type: 'spring', damping: 18, stiffness: 260 }}
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: '#FFFFFF',
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 4,
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

export default function SettingsScreen({
  currentUser,
  isAppLockEnabled,
  lockTimeout,
  themeMode = 'system',
  onChangeThemeMode,
  onToggleAppLock,
  onChangeLockTimeout,
  onBack,
  onLogout,
  onDeleteAccount,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  // Navigation sub-page: 'main' | 'account' | 'privacy' | 'display'
  const [section, setSection] = useState('main');
  // Confirmation modal: null | 'logout' | 'delete'
  const [confirmAction, setConfirmAction] = useState(null);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#8E8E93' : '#64748B';
  const dividerColor = isDarkMode
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(15, 23, 42, 0.08)';
  const iconBadgeBg = isDarkMode
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(15, 23, 42, 0.06)';

  // iMessage / iOS Grouped Inset Bubble Style
  const glassBubbleCardStyle = {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: isDarkMode
      ? 'rgba(28, 28, 30, 0.85)'
      : 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1.2,
    borderColor: isDarkMode
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(15, 23, 42, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: isDarkMode ? 0.35 : 0.06,
    shadowRadius: 14,
    elevation: 3,
    ...(Platform.OS === 'web' && {
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      boxShadow: isDarkMode
        ? 'inset 0 1px 1.5px rgba(255,255,255,0.22), 0 8px 22px rgba(0,0,0,0.45)'
        : 'inset 0 1.5px 2px #FFFFFF, 0 6px 18px rgba(15,23,42,0.06)',
    }),
  };

  const resolvedMobile =
    currentUser?.fullNumber ||
    currentUser?.phone ||
    currentUser?.phoneNumber ||
    currentUser?.mobile ||
    '+91';

    const handleSelectTheme = async (modeId) => {
    if (modeId === themeMode) return;
    try {
      await AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, modeId);
      if (
        Platform.OS !== 'web' &&
        Appearance.setColorScheme &&
        modeId !== 'system'
      ) {
        Appearance.setColorScheme(modeId === 'dark' ? 'dark' : 'light');
      }
      if (typeof onChangeThemeMode === 'function') {
        onChangeThemeMode(modeId);
      }
    } catch (err) {
      console.error('Failed to update theme mode:', err);
    }
  };


  const handleAppLockSwitch = async () => {
    const nextState = !isAppLockEnabled;

    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(APP_LOCK_STORAGE_KEY, JSON.stringify(nextState));
      onToggleAppLock(nextState);
      return;
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        Alert.alert(
          'Device Lock Not Set Up',
          'Please set up a fingerprint, face lock, or screen PIN in your phone settings first.'
        );
        return;
      }

      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: nextState
          ? 'Verify identity to enable App Lock'
          : 'Verify identity to turn off App Lock',
        fallbackLabel: 'Use Passcode',
        cancelLabel: 'Cancel',
      });

      if (authResult.success) {
        await AsyncStorage.setItem(
          APP_LOCK_STORAGE_KEY,
          JSON.stringify(nextState)
        );
        onToggleAppLock(nextState);
      }
    } catch (error) {
      console.error('Biometric authentication error:', error);
    }
  };

  const handleSelectTimeout = async (timeoutId) => {
    await AsyncStorage.setItem(APP_LOCK_TIMEOUT_KEY, timeoutId);
    onChangeLockTimeout(timeoutId);
  };

  const handleConfirmSubmit = () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'logout' && typeof onLogout === 'function') {
      onLogout();
    } else if (action === 'delete') {
      if (typeof onDeleteAccount === 'function') {
        onDeleteAccount();
      } else if (typeof onLogout === 'function') {
        onLogout();
      }
    }
  };

  const themeLabelMap = {
    system: 'System default',
    light: 'Light',
    dark: 'Dark',
  };

  // =========================================================================
  // SUB-SCREEN 1: ACCOUNT (LOG OUT & DELETE ACCOUNT)
  // =========================================================================
  if (section === 'account') {
    return (
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: Platform.OS === 'web' ? 24 : 52,
            paddingBottom: 40,
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              marginBottom: 24,
              gap: 14,
            }}
          >
            <Pressable
              onPress={() => setSection('main')}
              hitSlop={10}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="arrow-left" size={23} color={textPrimary} />
            </Pressable>

            <Text
              style={{
                fontSize: 22,
                fontWeight: '700',
                color: textPrimary,
                letterSpacing: -0.3,
              }}
            >
              Account
            </Text>
          </View>

          {/* Registered Account Info Bubble */}
          <View style={{ paddingHorizontal: 20, marginBottom: 18 }}>
            <View style={[glassBubbleCardStyle, { padding: 18 }]}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: textSecondary,
                  marginBottom: 4,
                }}
              >
                Signed in with
              </Text>
              <Text
                style={{
                  fontSize: 17.5,
                  fontWeight: '700',
                  color: textPrimary,
                  letterSpacing: 0.2,
                }}
              >
                {resolvedMobile}
              </Text>
            </View>
          </View>

          {/* Account Actions Grouped Bubble */}
          <View style={{ paddingHorizontal: 20 }}>
            <View style={glassBubbleCardStyle}>
              {/* Row 1: Log out */}
              <Pressable onPress={() => setConfirmAction('logout')}>
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingLeft: 16,
                    paddingRight: 16,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      marginRight: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: iconBadgeBg,
                    }}
                  >
                    <Ionicons
                      name="log-out-outline"
                      size={20}
                      color={textPrimary}
                    />
                  </View>

                  <View
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 15,
                      borderBottomWidth: 0.8,
                      borderBottomColor: dividerColor,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: '700',
                          color: textPrimary,
                          marginBottom: 2,
                        }}
                      >
                        Log out
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{
                          fontSize: 13,
                          lineHeight: 17,
                          color: textSecondary,
                        }}
                      >
                        Sign out of MessageCo on this device
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={18}
                      color={textSecondary}
                    />
                  </View>
                </View>
              </Pressable>

              {/* Row 2: Delete account */}
              <Pressable onPress={() => setConfirmAction('delete')}>
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingLeft: 16,
                    paddingRight: 16,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      marginRight: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.12)'
                        : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.18)'
                        : 'rgba(15, 23, 42, 0.10)',
                    }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={19}
                      color="#EF4444"
                    />
                  </View>

                  <View
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 15,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: '700',
                          color: '#EF4444',
                          marginBottom: 2,
                        }}
                      >
                        Delete account
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{
                          fontSize: 13,
                          lineHeight: 17,
                          color: textSecondary,
                        }}
                      >
                        Permanently delete your account & messages
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={18}
                      color={textSecondary}
                    />
                  </View>
                </View>
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Centered Liquid Glass Confirmation Modal */}
        <Modal
          visible={Boolean(confirmAction)}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setConfirmAction(null)}
        >
          <Pressable
            onPress={() => setConfirmAction(null)}
            style={{
              flex: 1,
              backgroundColor: isDarkMode
                ? 'rgba(0, 0, 0, 0.62)'
                : 'rgba(15, 23, 42, 0.25)',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 26,
            }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{ width: '100%', maxWidth: 320 }}
            >
              <MotiView
                from={{ opacity: 0, scale: 0.9, translateY: 14 }}
                animate={{ opacity: 1, scale: 1, translateY: 0 }}
                transition={{
                  type: 'spring',
                  damping: 20,
                  stiffness: 270,
                }}
                style={{
                  width: '100%',
                  borderRadius: 28,
                  padding: 22,
                  backgroundColor: isDarkMode
                    ? 'rgba(28, 28, 32, 0.96)'
                    : 'rgba(255, 255, 255, 0.96)',
                  borderWidth: 1.4,
                  borderColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.24)'
                    : 'rgba(15, 23, 42, 0.10)',
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 14 },
                  shadowOpacity: isDarkMode ? 0.65 : 0.14,
                  shadowRadius: 24,
                  elevation: 12,
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(26px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(26px) saturate(190%)',
                  }),
                }}
              >
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: textPrimary,
                    marginBottom: 8,
                  }}
                >
                  {confirmAction === 'delete'
                    ? 'Delete account permanently?'
                    : 'Log out of MessageCo?'}
                </Text>

                <Text
                  style={{
                    fontSize: 14,
                    lineHeight: 20,
                    color: textSecondary,
                    marginBottom: 22,
                  }}
                >
                  {confirmAction === 'delete'
                    ? 'This will permanently erase your profile, groups, and chat history. This action cannot be undone.'
                    : 'You can sign back in anytime using your mobile number.'}
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    gap: 10,
                  }}
                >
                  <Pressable onPress={() => setConfirmAction(null)}>
                    <View
                      style={{
                        paddingVertical: 10,
                        paddingHorizontal: 18,
                        borderRadius: 999,
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(15, 23, 42, 0.06)',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: '600',
                          color: textPrimary,
                        }}
                      >
                        Cancel
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable onPress={handleConfirmSubmit}>
                    <View
                      style={{
                        paddingVertical: 10,
                        paddingHorizontal: 20,
                        borderRadius: 999,
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.16)'
                          : '#FFFFFF',
                        borderWidth: 1.3,
                        borderColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.28)'
                          : 'rgba(15, 23, 42, 0.14)',
                        shadowColor: '#000000',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.08,
                        shadowRadius: 8,
                        elevation: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: '700',
                          color:
                            confirmAction === 'delete'
                              ? '#EF4444'
                              : textPrimary,
                        }}
                      >
                        {confirmAction === 'delete' ? 'Delete' : 'Log out'}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              </MotiView>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    );
  }

  // =========================================================================
  // SUB-SCREEN 2: PRIVACY (APP LOCK)
  // =========================================================================
  if (section === 'privacy') {
    return (
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: Platform.OS === 'web' ? 24 : 52,
            paddingBottom: 40,
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              marginBottom: 24,
              gap: 14,
            }}
          >
            <Pressable
              onPress={() => setSection('main')}
              hitSlop={10}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="arrow-left" size={23} color={textPrimary} />
            </Pressable>

            <Text
              style={{
                fontSize: 22,
                fontWeight: '700',
                color: textPrimary,
                letterSpacing: -0.3,
              }}
            >
              Privacy
            </Text>
          </View>

          {/* App Lock Master Bubble */}
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <View style={[glassBubbleCardStyle, { padding: 18 }]}>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: iconBadgeBg,
                    }}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color={textPrimary}
                    />
                  </View>

                  <Text
                    style={{
                      fontSize: 16.5,
                      fontWeight: '700',
                      color: textPrimary,
                    }}
                  >
                    App lock
                  </Text>
                </View>

                <GlassToggle
                  value={isAppLockEnabled}
                  isDarkMode={isDarkMode}
                  onToggle={handleAppLockSwitch}
                />
              </View>

              <Text
                style={{
                  fontSize: 13.5,
                  lineHeight: 19,
                  color: textSecondary,
                }}
              >
                Require fingerprint, face unlock, or your phone PIN to open
                MessageCo.
              </Text>
            </View>
          </View>

          {/* Auto-Lock Timing Options Bubble */}
          {isAppLockEnabled && (
            <View style={{ paddingHorizontal: 20 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: textSecondary,
                  marginBottom: 10,
                  paddingLeft: 6,
                }}
              >
                Automatically lock
              </Text>

              <View style={glassBubbleCardStyle}>
                {LOCK_TIMEOUT_OPTIONS.map((opt, idx) => {
                  const isSelected = lockTimeout === opt.id;
                  const isLast = idx === LOCK_TIMEOUT_OPTIONS.length - 1;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => handleSelectTimeout(opt.id)}
                    >
                      <View
                        style={{
                          width: '100%',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 18,
                          paddingVertical: 15,
                          borderBottomWidth: isLast ? 0 : 0.8,
                          borderBottomColor: dividerColor,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 15.5,
                            fontWeight: isSelected ? '700' : '500',
                            color: textPrimary,
                          }}
                        >
                          {opt.label}
                        </Text>

                        {isSelected && (
                          <Ionicons
                            name="checkmark"
                            size={19}
                            color={textPrimary}
                          />
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // SUB-SCREEN 3: DISPLAY (LIGHT / DARK / SYSTEM THEME WITH ANIMATED PILL)
  // =========================================================================
  if (section === 'display') {
    return (
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: Platform.OS === 'web' ? 24 : 52,
            paddingBottom: 40,
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              marginBottom: 24,
              gap: 14,
            }}
          >
            <Pressable
              onPress={() => setSection('main')}
              hitSlop={10}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="arrow-left" size={23} color={textPrimary} />
            </Pressable>

            <Text
              style={{
                fontSize: 22,
                fontWeight: '700',
                color: textPrimary,
                letterSpacing: -0.3,
              }}
            >
              Display
            </Text>
          </View>

          <View style={{ paddingHorizontal: 20 }}>
            <Text
              style={{
                fontSize: 13.5,
                fontWeight: '700',
                color: textSecondary,
                marginBottom: 10,
                paddingLeft: 6,
              }}
            >
              Theme
            </Text>

            <View style={glassBubbleCardStyle}>
              {THEME_OPTIONS.map((opt, idx) => {
                const isSelected = themeMode === opt.id;
                const isLast = idx === THEME_OPTIONS.length - 1;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => handleSelectTheme(opt.id)}
                  >
                    <View
                      style={{
                        width: '100%',
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingLeft: 16,
                        paddingRight: 16,
                      }}
                    >
                      {/* Animated Theme Icon Badge */}
                      <MotiView
                        animate={{
                          scale: isSelected ? 1.08 : 1,
                          rotate: isSelected ? '0deg' : '-8deg',
                        }}
                        transition={{
                          type: 'spring',
                          damping: 16,
                          stiffness: 240,
                        }}
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          marginRight: 14,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isSelected
                            ? isDarkMode
                              ? 'rgba(255, 255, 255, 0.18)'
                              : 'rgba(15, 23, 42, 0.10)'
                            : iconBadgeBg,
                        }}
                      >
                        <Ionicons
                          name={opt.icon}
                          size={20}
                          color={textPrimary}
                        />
                      </MotiView>

                      <View
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 15,
                          borderBottomWidth: isLast ? 0 : 0.8,
                          borderBottomColor: dividerColor,
                        }}
                      >
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text
                            style={{
                              fontSize: 16,
                              fontWeight: '700',
                              color: textPrimary,
                              marginBottom: 2,
                            }}
                          >
                            {opt.label}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{ fontSize: 13, color: textSecondary }}
                          >
                            {opt.subtitle}
                          </Text>
                        </View>

                        {/* Spring-Animated Selection Checkmark */}
                        <MotiView
                          animate={{
                            scale: isSelected ? 1 : 0.88,
                            opacity: isSelected ? 1 : 0.45,
                          }}
                          transition={{
                            type: 'spring',
                            damping: 16,
                            stiffness: 260,
                          }}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: isSelected
                              ? isDarkMode
                                ? '#FFFFFF'
                                : '#0F172A'
                              : 'transparent',
                            borderWidth: 1.5,
                            borderColor: isSelected
                              ? isDarkMode
                                ? '#FFFFFF'
                                : '#0F172A'
                              : dividerColor,
                          }}
                        >
                          {isSelected && (
                            <MotiView
                              from={{ scale: 0.3, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{
                                type: 'spring',
                                damping: 14,
                                stiffness: 300,
                              }}
                            >
                              <Ionicons
                                name="checkmark"
                                size={14}
                                color={isDarkMode ? '#000000' : '#FFFFFF'}
                              />
                            </MotiView>
                          )}
                        </MotiView>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // MAIN SETTINGS SCREEN: ACCOUNT, PRIVACY & DISPLAY
  // =========================================================================
  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: Platform.OS === 'web' ? 24 : 52,
          paddingBottom: 40,
        }}
      >
        {/* Top Header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            marginBottom: 24,
            gap: 14,
          }}
        >
          <Pressable
            onPress={onBack}
            hitSlop={10}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <Feather name="arrow-left" size={23} color={textPrimary} />
          </Pressable>

          <Text
            style={{
              fontSize: 22,
              fontWeight: '700',
              color: textPrimary,
              letterSpacing: -0.3,
            }}
          >
            Settings
          </Text>
        </View>

        {/* Settings Categories Bubble: Account, Privacy & Display */}
        <View style={{ paddingHorizontal: 20 }}>
          <View style={glassBubbleCardStyle}>
            {/* Row 1: Account */}
            <Pressable onPress={() => setSection('account')}>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingLeft: 16,
                  paddingRight: 16,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    marginRight: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: iconBadgeBg,
                  }}
                >
                  <Ionicons
                    name="person-circle-outline"
                    size={23}
                    color={textPrimary}
                  />
                </View>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 16,
                    borderBottomWidth: 0.8,
                    borderBottomColor: dividerColor,
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text
                      style={{
                        fontSize: 16.5,
                        fontWeight: '700',
                        color: textPrimary,
                        marginBottom: 2,
                      }}
                    >
                      Account
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 13, color: textSecondary }}
                    >
                      Log out, delete account
                    </Text>
                  </View>

                  <Feather
                    name="chevron-right"
                    size={19}
                    color={textSecondary}
                  />
                </View>
              </View>
            </Pressable>

            {/* Row 2: Privacy */}
            <Pressable onPress={() => setSection('privacy')}>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingLeft: 16,
                  paddingRight: 16,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    marginRight: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: iconBadgeBg,
                  }}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={21}
                    color={textPrimary}
                  />
                </View>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 16,
                    borderBottomWidth: 0.8,
                    borderBottomColor: dividerColor,
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text
                      style={{
                        fontSize: 16.5,
                        fontWeight: '700',
                        color: textPrimary,
                        marginBottom: 2,
                      }}
                    >
                      Privacy
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 13, color: textSecondary }}
                    >
                      {isAppLockEnabled ? 'App lock enabled' : 'App lock'}
                    </Text>
                  </View>

                  <Feather
                    name="chevron-right"
                    size={19}
                    color={textSecondary}
                  />
                </View>
              </View>
            </Pressable>

            {/* Row 3: Display (Light / Dark / System Theme) */}
            <Pressable onPress={() => setSection('display')}>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingLeft: 16,
                  paddingRight: 16,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    marginRight: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: iconBadgeBg,
                  }}
                >
                  <Ionicons
                    name="contrast-outline"
                    size={21}
                    color={textPrimary}
                  />
                </View>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 16,
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text
                      style={{
                        fontSize: 16.5,
                        fontWeight: '700',
                        color: textPrimary,
                        marginBottom: 2,
                      }}
                    >
                      Display
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 13, color: textSecondary }}
                    >
                      Theme • {themeLabelMap[themeMode] || 'System default'}
                    </Text>
                  </View>

                  <Feather
                    name="chevron-right"
                    size={19}
                    color={textSecondary}
                  />
                </View>
              </View>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}