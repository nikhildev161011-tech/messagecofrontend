import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  Pressable,
  Linking,
  Alert,
  useColorScheme,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';

let VideoView = null;
let useVideoPlayer = null;
try {
  const expoVideo = require('expo-video');
  VideoView = expoVideo.VideoView;
  useVideoPlayer = expoVideo.useVideoPlayer;
} catch (e) {
  VideoView = null;
  useVideoPlayer = null;
}

const APP_VERSION = '1.0.0 Beta';
const BUILD_METADATA = 'MessageCo v1.0.0-beta • Android/Web • Socket Engine v1';
const PORTFOLIO_URL = 'https://nikhilportfolio-cda9.vercel.app/';
const ABOUT_VIDEO_SOURCE = require('../../assets/messageco-about.mp4');

const WHATS_NEW_ITEMS = [
  'Real-time one-to-one and group messaging with replies, edits, and media sharing',
  'Adaptive Liquid Glass interface across Light, Dark, and System display modes',
  'Biometric & device PIN App Lock with configurable auto-lock intervals',
  'Smart contact discovery, saved address book sync, and instant app invites',
];

const PERMISSIONS_DETAILS = [
  {
    name: 'Microphone Access',
    purpose:
      'Used strictly when you press and hold to record voice notes inside a conversation. Audio is never recorded in the background.',
  },
  {
    name: 'Camera & Photo Library',
    purpose:
      'Used only when you capture a photo or video directly in chat or select existing media from your gallery to share.',
  },
  {
    name: 'Device Contacts',
    purpose:
      'Used with your permission to identify which people in your address book already use MessageCo, save new contacts, and send app invitations.',
  },
  {
    name: 'Location Services',
    purpose:
      'Used solely when you actively choose to share your current pin location in a chat thread. Continuous background tracking is not performed.',
  },
  {
    name: 'Storage, Files & Biometric App Lock',
    purpose:
      'Used when attaching or downloading documents in chats, and for verifying your fingerprint, Face ID, or device PIN when App Lock is enabled.',
  },
];

const SECURITY_SNAPSHOT = [
  {
    title: 'Transport & Session Security',
    detail:
      'Client-server API requests and real-time socket events operate over encrypted HTTPS/TLS and secure WebSocket (WSS) channels using authenticated session tokens.',
  },
  {
    title: 'On-Device Protection & App Lock',
    detail:
      'Supports native biometric/passcode App Lock, per-chat mute and block controls, and immediate local state cleanup upon sign-out or chat clearing.',
  },
  {
    title: 'Account & Number Integrity',
    detail:
      'Mobile number verification ties each profile to a unique verified identity to help prevent unauthorized access and duplicate accounts.',
  },
];

const LEGAL_COMPLIANCE_SECTIONS = [
  {
    title: '1. Terms of Service & Acceptable Use',
    body: 'By using MessageCo (MessageCEO), you agree to communicate lawfully and responsibly. You must not use the platform for unsolicited bulk spam, impersonation, malware distribution, or any activity prohibited under Indian law, including the Information Technology Act, 2000 and the Bharatiya Nyaya Sanhita (BNS), 2023.',
  },
  {
    title: '2. Privacy & DPDP Act, 2023 Alignment',
    body: 'Designed in alignment with India’s Digital Personal Data Protection Act, 2023 (DPDP Act), MessageCo collects only essential account details (display name, mobile number, profile avatar) based on explicit consent and purpose limitation—solely to operate messaging, contact discovery, and account security.',
  },
  {
    title: '3. Abuse Reporting & Grievance Redressal',
    body: 'Users can immediately block unwanted contacts or clear conversations inside any chat room. Reports involving spam, harassment, or policy violations submitted through the support portal are reviewed within 24 to 72 hours in accordance with Indian intermediary guidelines.',
  },
  {
    title: '4. Data Retention & Account Erasure',
    body: 'Server storage is limited to your profile metadata, active session records, and message delivery queues. Selecting Delete Account in Settings permanently erases your profile and active session records from our servers, subject only to mandatory statutory retention requirements.',
  },
];

const OPEN_SOURCE_LICENSES = [
  { name: 'React Native & React', license: 'MIT License' },
  { name: 'Expo SDK, Expo Video & Expo Vector Icons', license: 'MIT License' },
  { name: 'Moti & React Native Reanimated', license: 'MIT License' },
  { name: 'Socket.IO Client', license: 'MIT License' },
  { name: 'AsyncStorage & Expo Local Authentication', license: 'MIT License' },
];

function ShowcaseVideoBanner({
  isMuted,
  onToggleMute,
  isDarkMode,
  strokeColor,
}) {
  if (!VideoView || !useVideoPlayer) {
    return null;
  }

  return (
    <ShowcaseVideoPlayerInner
      isMuted={isMuted}
      onToggleMute={onToggleMute}
      isDarkMode={isDarkMode}
      strokeColor={strokeColor}
    />
  );
}

function ShowcaseVideoPlayerInner({
  isMuted,
  onToggleMute,
  isDarkMode,
  strokeColor,
}) {
  const player = useVideoPlayer(ABOUT_VIDEO_SOURCE, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  useEffect(() => {
    if (!player) return;
    player.loop = true;
    player.muted = isMuted;
    try {
      player.play();
    } catch (e) {
      // Ignore playback race conditions
    }
  }, [player, isMuted]);

  return (
    <View
      style={{
        width: '100%',
        aspectRatio: 9 / 16,
        maxHeight: 500,
        borderRadius: 24,
        overflow: 'hidden',
        backgroundColor: isDarkMode ? '#09090B' : '#EAE8E3',
        borderWidth: 1.2,
        borderColor: strokeColor,
        position: 'relative',
      }}
    >
      <VideoView
        player={player}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
        allowsFullscreen={false}
      />

      <Pressable
        onPress={onToggleMute}
        style={{
          position: 'absolute',
          bottom: 14,
          right: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 999,
          backgroundColor: isDarkMode
            ? 'rgba(20, 20, 24, 0.78)'
            : 'rgba(255, 255, 255, 0.86)',
          borderWidth: 1.2,
          borderColor: isDarkMode
            ? 'rgba(255, 255, 255, 0.28)'
            : 'rgba(15, 23, 42, 0.14)',
          ...(Platform.OS === 'web' && {
            cursor: 'pointer',
            backdropFilter: 'blur(18px) saturate(180%)',
            WebkitBackdropFilter: 'blur(18px) saturate(180%)',
          }),
        }}
      >
        <Ionicons
          name={isMuted ? 'volume-mute' : 'volume-high'}
          size={16}
          color={isDarkMode ? '#FFFFFF' : '#0F172A'}
        />
        <Text
          style={{
            fontSize: 12.5,
            fontWeight: '700',
            color: isDarkMode ? '#FFFFFF' : '#0F172A',
          }}
        >
          {isMuted ? 'Tap to Unmute' : 'Sound On'}
        </Text>
      </Pressable>
    </View>
  );
}

function GlassAccordionCard({
  iconName,
  title,
  subtitle,
  isOpen,
  onToggle,
  isDarkMode,
  textPrimary,
  textSecondary,
  innerBg,
  strokeColor,
  children,
}) {
  return (
    <View
      style={{
        borderRadius: 20,
        backgroundColor: innerBg,
        borderWidth: 1,
        borderColor: strokeColor,
        overflow: 'hidden',
      }}
    >
      <Pressable
        onPress={onToggle}
        style={{
          paddingHorizontal: 14,
          paddingVertical: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          ...(Platform.OS === 'web' && { cursor: 'pointer' }),
        }}
      >
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 11,
          }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 42, 0.06)',
            }}
          >
            <Ionicons name={iconName} size={17} color={textPrimary} />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 14.5,
                fontWeight: '700',
                color: textPrimary,
              }}
            >
              {title}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                color: textSecondary,
                marginTop: 1,
              }}
            >
              {subtitle}
            </Text>
          </View>
        </View>

        <MotiView
          animate={{ rotate: isOpen ? '180deg' : '0deg' }}
          transition={{ type: 'timing', duration: 200 }}
        >
          <Feather name="chevron-down" size={18} color={textSecondary} />
        </MotiView>
      </Pressable>

      {isOpen && (
        <View
          style={{
            paddingHorizontal: 14,
            paddingBottom: 14,
            paddingTop: 4,
            borderTopWidth: 0.7,
            borderTopColor: strokeColor,
            gap: 10,
          }}
        >
          {children}
        </View>
      )}
    </View>
  );
}

export default function AboutScreen({ themeMode = 'system' }) {
  const systemScheme = useColorScheme() || 'light';
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const [isMuted, setIsMuted] = useState(true);
  const [buildCopied, setBuildCopied] = useState(false);
  const [expandedKey, setExpandedKey] = useState(null);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#A1A1AA' : '#475569';
  const glassSurfaceBg = isDarkMode
    ? 'rgba(24, 24, 28, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  const glassInnerBg = isDarkMode
    ? 'rgba(255, 255, 255, 0.05)'
    : 'rgba(15, 23, 42, 0.035)';
  const glassOuterStroke = isDarkMode
    ? 'rgba(255, 255, 255, 0.15)'
    : 'rgba(15, 23, 42, 0.09)';

  const handleToggleAccordion = (key) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  const handleCopyBuildInfo = async () => {
    try {
      await Clipboard.setStringAsync(BUILD_METADATA);
      setBuildCopied(true);
      setTimeout(() => setBuildCopied(false), 2200);
    } catch (e) {
      Alert.alert('Build Info', BUILD_METADATA);
    }
  };

  const handleOpenInquiry = async () => {
    try {
      const supported = await Linking.canOpenURL(PORTFOLIO_URL);
      if (supported || Platform.OS === 'web') {
        await Linking.openURL(PORTFOLIO_URL);
      } else {
        Alert.alert('Inquiry with Developer', PORTFOLIO_URL);
      }
    } catch (err) {
      if (Platform.OS === 'web') {
        window.open(PORTFOLIO_URL, '_blank', 'noopener,noreferrer');
      } else {
        Alert.alert('Inquiry with Developer', PORTFOLIO_URL);
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: Platform.OS === 'web' ? 20 : 54,
          paddingHorizontal: 16,
          paddingBottom: 116,
        }}
      >
        <View
          style={{
            borderRadius: 28,
            padding: 20,
            overflow: 'hidden',
            backgroundColor: glassSurfaceBg,
            borderWidth: 1.3,
            borderColor: glassOuterStroke,
            gap: 18,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDarkMode ? 0.45 : 0.07,
            shadowRadius: 20,
            elevation: 4,
            ...(Platform.OS === 'web' && {
              backdropFilter: 'blur(26px) saturate(200%)',
              WebkitBackdropFilter: 'blur(26px) saturate(200%)',
              boxShadow: isDarkMode
                ? 'inset 0 1.5px 1.5px rgba(255,255,255,0.22), 0 12px 28px rgba(0,0,0,0.55)'
                : 'inset 0 1.5px 2px #FFFFFF, 0 10px 26px rgba(15,23,42,0.08)',
            }),
          }}
        >
          {/* Top Glass Rim Highlight */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 24,
              right: 24,
              height: 1.4,
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.34)'
                : '#FFFFFF',
            }}
          />

          {/* Brand Logo & Borderless Tap-to-Copy Version 1.0.0 Beta */}
          <View style={{ alignItems: 'center', paddingTop: 6 }}>
            <Image
              source={
                isDarkMode
                  ? require('../../assets/logo-dark.png')
                  : require('../../assets/logo-light.png')
              }
              style={{ width: 156, height: 112 }}
              resizeMode="contain"
            />
            <Pressable
              onPress={handleCopyBuildInfo}
              hitSlop={8}
              style={{
                marginTop: 6,
                alignItems: 'center',
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '600',
                  color: textSecondary,
                  letterSpacing: 0.3,
                }}
              >
                Version {APP_VERSION}
              </Text>
              <Text
                style={{
                  fontSize: 11,
                  color: textSecondary,
                  opacity: 0.78,
                  marginTop: 2,
                }}
              >
                {buildCopied
                  ? 'Build info copied to clipboard'
                  : 'Tap version to copy build info'}
              </Text>
            </Pressable>
          </View>

          {/* Full-Width Showcase Reel (Muted by Default) */}
          <ShowcaseVideoBanner
            isMuted={isMuted}
            onToggleMute={() => setIsMuted((prev) => !prev)}
            isDarkMode={isDarkMode}
            strokeColor={glassOuterStroke}
          />

          {/* Platform Overview */}
          <View style={{ gap: 8 }}>
            <Text
              style={{
                fontSize: 16,
                fontWeight: '800',
                color: textPrimary,
                letterSpacing: -0.2,
              }}
            >
              About MessageCo
            </Text>
            <Text
              style={{
                fontSize: 13.5,
                lineHeight: 20.5,
                color: textSecondary,
              }}
            >
              MessageCo is a modern, real-time messaging platform engineered for
              fast, reliable one-to-one and group communication. Built with an
              adaptive Liquid Glass interface across Light and Dark modes, it
              enables instant text messaging, voice notes, photo and video
              sharing, live location pins, document transfers, message replies,
              and seamless contact discovery.
            </Text>
          </View>

          {/* What's New in 1.0.0 Beta (Without Sparkles Icon) */}
          <View
            style={{
              padding: 14,
              borderRadius: 20,
              backgroundColor: glassInnerBg,
              borderWidth: 1,
              borderColor: glassOuterStroke,
              gap: 8,
            }}
          >
            <Text
              style={{
                fontSize: 14.5,
                fontWeight: '700',
                color: textPrimary,
              }}
            >
              What’s New in {APP_VERSION}
            </Text>

            {WHATS_NEW_ITEMS.map((bullet) => (
              <View
                key={bullet}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    lineHeight: 19,
                    color: textSecondary,
                    fontWeight: '700',
                  }}
                >
                  •
                </Text>
                <Text
                  style={{
                    flex: 1,
                    fontSize: 12.5,
                    lineHeight: 18.5,
                    color: textSecondary,
                  }}
                >
                  {bullet}
                </Text>
              </View>
            ))}
          </View>

          {/* Collapsible Professional & Legal Sections */}
          <View style={{ gap: 10 }}>
            <GlassAccordionCard
              iconName="shield-checkmark-outline"
              title="Security & Architecture"
              subtitle="Transport encryption, App Lock & session integrity"
              isOpen={expandedKey === 'security'}
              onToggle={() => handleToggleAccordion('security')}
              isDarkMode={isDarkMode}
              textPrimary={textPrimary}
              textSecondary={textSecondary}
              innerBg={glassInnerBg}
              strokeColor={glassOuterStroke}
            >
              {SECURITY_SNAPSHOT.map((item) => (
                <View key={item.title} style={{ gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: textPrimary,
                    }}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      lineHeight: 18.5,
                      color: textSecondary,
                    }}
                  >
                    {item.detail}
                  </Text>
                </View>
              ))}
            </GlassAccordionCard>

            <GlassAccordionCard
              iconName="key-outline"
              title="Device Permissions & Transparency"
              subtitle="Camera, mic, contacts, location & biometric usage"
              isOpen={expandedKey === 'permissions'}
              onToggle={() => handleToggleAccordion('permissions')}
              isDarkMode={isDarkMode}
              textPrimary={textPrimary}
              textSecondary={textSecondary}
              innerBg={glassInnerBg}
              strokeColor={glassOuterStroke}
            >
              {PERMISSIONS_DETAILS.map((item) => (
                <View key={item.name} style={{ gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: textPrimary,
                    }}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      lineHeight: 18.5,
                      color: textSecondary,
                    }}
                  >
                    {item.purpose}
                  </Text>
                </View>
              ))}
            </GlassAccordionCard>

            <GlassAccordionCard
              iconName="document-text-outline"
              title="Legal, DPDP Privacy & Grievance Policy"
              subtitle="IT Act 2000, DPDP Act 2023 & abuse reporting"
              isOpen={expandedKey === 'legal'}
              onToggle={() => handleToggleAccordion('legal')}
              isDarkMode={isDarkMode}
              textPrimary={textPrimary}
              textSecondary={textSecondary}
              innerBg={glassInnerBg}
              strokeColor={glassOuterStroke}
            >
              {LEGAL_COMPLIANCE_SECTIONS.map((sec) => (
                <View key={sec.title} style={{ gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: textPrimary,
                    }}
                  >
                    {sec.title}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      lineHeight: 18.5,
                      color: textSecondary,
                    }}
                  >
                    {sec.body}
                  </Text>
                </View>
              ))}
            </GlassAccordionCard>

            <GlassAccordionCard
              iconName="code-slash-outline"
              title="Open-Source Licenses & Attributions"
              subtitle="Third-party libraries powering MessageCo"
              isOpen={expandedKey === 'licenses'}
              onToggle={() => handleToggleAccordion('licenses')}
              isDarkMode={isDarkMode}
              textPrimary={textPrimary}
              textSecondary={textSecondary}
              innerBg={glassInnerBg}
              strokeColor={glassOuterStroke}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: textSecondary,
                }}
              >
                MessageCo incorporates open-source software packages
                distributed under permissive licenses:
              </Text>
              {OPEN_SOURCE_LICENSES.map((lib) => (
                <View
                  key={lib.name}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingVertical: 2,
                  }}
                >
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: textPrimary,
                    }}
                  >
                    {lib.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color: textSecondary,
                    }}
                  >
                    {lib.license}
                  </Text>
                </View>
              ))}
            </GlassAccordionCard>
          </View>

          <View style={{ height: 0.8, backgroundColor: glassOuterStroke }} />

          {/* Developer & Liquid Glass Click Here Inquiry Button */}
          <View style={{ gap: 12 }}>
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '800',
                  color: textPrimary,
                  letterSpacing: -0.2,
                }}
              >
                Developer & Support
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  lineHeight: 19,
                  color: textSecondary,
                }}
              >
                Designed and engineered by Nikhil Gupta. For product feedback,
                business collaborations, technical inquiries, or support, tap
                the button below to connect directly with the developer.
              </Text>
            </View>

            {/* Pure Liquid Glass Click Here Button (Without Arrow Icon) */}
            <Pressable
              onPress={handleOpenInquiry}
              style={{
                minHeight: 54,
                borderRadius: 27,
                paddingHorizontal: 18,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.88)',
                borderWidth: 1.4,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.28)'
                  : 'rgba(15, 23, 42, 0.14)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isDarkMode ? 0.45 : 0.08,
                shadowRadius: 14,
                elevation: 4,
                ...(Platform.OS === 'web' && {
                  cursor: 'pointer',
                  backdropFilter: 'blur(20px) saturate(190%)',
                  WebkitBackdropFilter: 'blur(20px) saturate(190%)',
                  boxShadow: isDarkMode
                    ? 'inset 0 1.5px 2px rgba(255,255,255,0.35), 0 8px 20px rgba(0,0,0,0.45)'
                    : 'inset 0 1.5px 2px #FFFFFF, 0 6px 16px rgba(15,23,42,0.08)',
                }),
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(15, 23, 42, 0.06)',
                }}
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={18}
                  color={textPrimary}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 14.5,
                    fontWeight: '700',
                    color: textPrimary,
                  }}
                >
                  Click Here for Inquiry with Developer
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 11.5,
                    color: textSecondary,
                    marginTop: 1,
                  }}
                >
                  Connect directly with Nikhil Gupta for support & collaborations
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
