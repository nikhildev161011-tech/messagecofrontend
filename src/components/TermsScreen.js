import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Pressable,
  Modal,
  ScrollView,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import { MotiView } from 'moti';
import { Feather } from '@expo/vector-icons';

export default function TermsScreen({ onAgree }) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const [activeDoc, setActiveDoc] = useState(null);

  const { width, height } = useWindowDimensions();
  const illustrationWidth = Math.min(width * 0.82, 340);
  const illustrationHeight = Math.min(illustrationWidth * 0.88, height * 0.38);
  const pillButtonWidth = Math.min(width - 48, 360);

  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';
  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: bgColor,
        paddingHorizontal: 24,
        paddingTop: 48,
        paddingBottom: 36,
        justifyContent: 'space-between',
      }}
    >
      {/* Top & Center: Full Uncropped welcome.png + Welcome Copy */}
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MotiView
          from={{ opacity: 0, scale: 0.92, translateY: 14 }}
          animate={{ opacity: 1, scale: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 650 }}
          style={{
            width: illustrationWidth,
            height: illustrationHeight,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 24,
          }}
        >
          <Image
            source={require('../../assets/welcome.png')}
            style={{
              width: '100%',
              height: '100%',
            }}
            resizeMode="contain"
          />
        </MotiView>

        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 650, delay: 120 }}
          style={{ alignItems: 'center', maxWidth: 340 }}
        >
          <Text
            style={{
              fontSize: 24,
              fontWeight: '700',
              color: textPrimary,
              textAlign: 'center',
              letterSpacing: -0.3,
              marginBottom: 12,
            }}
          >
            Welcome to MessageCo
          </Text>

          <Text
            style={{
              fontSize: 13.5,
              lineHeight: 21,
              color: textSecondary,
              textAlign: 'center',
            }}
          >
            Read our{' '}
            <Text
              onPress={() => setActiveDoc('privacy')}
              style={{ color: '#F97316', fontWeight: '600' }}
            >
              Privacy Policy
            </Text>
            . Tap &ldquo;Agree and continue&rdquo; to accept the{' '}
            <Text
              onPress={() => setActiveDoc('terms')}
              style={{ color: '#F97316', fontWeight: '600' }}
            >
              Terms of Service
            </Text>
            .
          </Text>
        </MotiView>
      </View>

      {/* Bottom: Full-Width Pure Liquid Glass Pill Button */}
      <View style={{ width: '100%', alignItems: 'center' }}>
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={onAgree}
          style={{
            width: pillButtonWidth,
            height: 54,
            borderRadius: 27,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isDarkMode
              ? 'rgba(255, 255, 255, 0.11)'
              : '#FFFFFF',
            borderWidth: 1.4,
            borderColor: isDarkMode
              ? 'rgba(255, 255, 255, 0.25)'
              : 'rgba(15, 23, 42, 0.15)',
            shadowColor: isDarkMode ? '#000000' : '#0F172A',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: isDarkMode ? 0.45 : 0.08,
            shadowRadius: 10,
            elevation: 3,
            ...(Platform.OS === 'web' && {
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.11)'
                : 'rgba(255, 255, 255, 0.85)',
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

          <Text
            style={{
              color: isDarkMode ? '#FFFFFF' : '#0F172A',
              fontSize: 15.5,
              fontWeight: '700',
              letterSpacing: 0.2,
            }}
          >
            Agree and continue
          </Text>
        </TouchableOpacity>
      </View>

      {/* In-App Modal for Terms & Privacy Policy */}
      <Modal
        visible={activeDoc !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveDoc(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.65)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              width: '100%',
              maxWidth: 380,
              maxHeight: '75%',
              backgroundColor: isDarkMode ? '#121214' : '#FFFFFF',
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: isDarkMode
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(15,23,42,0.08)',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: '700',
                  color: textPrimary,
                }}
              >
                {activeDoc === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
              </Text>
              <Pressable onPress={() => setActiveDoc(null)} hitSlop={10}>
                <Feather name="x" size={20} color={textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text
                style={{
                  fontSize: 13.5,
                  lineHeight: 21,
                  color: textSecondary,
                }}
              >
                {activeDoc === 'privacy'
                  ? 'MessageCo respects your privacy. Your personal messages and calls are secured with end-to-end encryption so only you and the person you communicate with can read or listen to them. We never sell your account details or contacts to third parties.'
                  : 'By using MessageCo, you agree to use the service responsibly, follow applicable laws, and respect other users. Your account is used solely to verify your identity and connect you with people in your contacts.'}
              </Text>
            </ScrollView>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveDoc(null)}
              style={{
                marginTop: 16,
                backgroundColor: '#F97316',
                paddingVertical: 11,
                borderRadius: 999,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 14 }}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}