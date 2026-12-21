import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  useColorScheme,
  Platform,
} from 'react-native';
import { MotiView } from 'moti';
import { Feather } from '@expo/vector-icons';

const MENU_ITEMS = [
  { id: 'new_group', label: 'New group', icon: 'users' },
  { id: 'mark_read', label: 'Mark all as read', icon: 'check-circle' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export default function ThreeDotMenu({
  visible,
  themeMode = 'system',
  onClose,
  onSelectOption,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const [pressedId, setPressedId] = useState(null);

  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const iconColor = isDarkMode ? '#F8FAFC' : '#1E293B';
  const dividerColor = isDarkMode
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(15, 23, 42, 0.06)';

  const handleItemPress = (itemId) => {
    setPressedId(itemId);
    setTimeout(() => {
      setPressedId(null);
      if (typeof onClose === 'function') {
        onClose();
      }
      if (typeof onSelectOption === 'function') {
        onSelectOption(itemId);
      }
    }, 150);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {/* Full-screen transparent backdrop to dismiss menu on outside tap */}
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: 'transparent',
        }}
      >
        {/* Single Clean Liquid Glass Menu Card (Zero inner square boxes) */}
        <MotiView
          from={{
            opacity: 0,
            scale: 0.85,
            translateY: -12,
            translateX: 8,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            translateY: 0,
            translateX: 0,
          }}
          transition={{
            type: 'spring',
            damping: 20,
            stiffness: 280,
            mass: 0.78,
          }}
          style={{
            position: 'absolute',
            top: Platform.OS === 'web' ? 62 : 92,
            right: 20,
            width: 218,
            borderRadius: 24,
            overflow: 'hidden',
            paddingVertical: 6,
            backgroundColor: isDarkMode
              ? 'rgba(24, 24, 29, 0.94)'
              : 'rgba(255, 255, 255, 0.94)',
            borderWidth: 1.3,
            borderColor: isDarkMode
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(15, 23, 42, 0.10)',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: isDarkMode ? 0.65 : 0.12,
            shadowRadius: 24,
            elevation: 12,
            ...(Platform.OS === 'web' && {
              backgroundColor: isDarkMode
                ? 'rgba(28, 28, 34, 0.78)'
                : 'rgba(255, 255, 255, 0.78)',
              backdropFilter: 'blur(26px) saturate(190%)',
              WebkitBackdropFilter: 'blur(26px) saturate(190%)',
              boxShadow: isDarkMode
                ? 'inset 0 1.5px 1.5px rgba(255,255,255,0.36), 0 18px 38px rgba(0,0,0,0.75)'
                : 'inset 0 1.5px 1.5px #FFFFFF, 0 14px 32px rgba(15,23,42,0.12)',
            }),
          }}
        >
          {/* Top Specular Glass Rim */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 20,
              right: 20,
              height: 1.5,
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.42)'
                : '#FFFFFF',
            }}
          />

          {/* Menu Items with Staggered Reveal & Smooth Pill Highlight */}
          {MENU_ITEMS.map((item, index) => {
            const isLast = index === MENU_ITEMS.length - 1;
            const isSelected = pressedId === item.id;

            return (
              <MotiView
                key={item.id}
                from={{ opacity: 0, translateY: -6 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{
                  type: 'timing',
                  duration: 200,
                  delay: 40 + index * 45,
                }}
              >
                <Pressable
                  onPressIn={() => setPressedId(item.id)}
                  onPressOut={() => setPressedId(null)}
                  onPress={() => handleItemPress(item.id)}
                  style={{
                    marginHorizontal: 8,
                    marginVertical: 2,
                    paddingVertical: 11,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    backgroundColor: isSelected
                      ? isDarkMode
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(15, 23, 42, 0.06)'
                      : 'transparent',
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <Feather name={item.icon} size={17} color={iconColor} />
                  <Text
                    style={{
                      fontSize: 14.5,
                      fontWeight: '600',
                      color: textPrimary,
                      letterSpacing: 0.1,
                    }}
                  >
                    {item.label}
                  </Text>
                </Pressable>

                {/* Crisp Hairline Divider */}
                {!isLast && (
                  <View
                    style={{
                      height: 1,
                      marginHorizontal: 16,
                      backgroundColor: dividerColor,
                    }}
                  />
                )}
              </MotiView>
            );
          })}
        </MotiView>
      </Pressable>
    </Modal>
  );
}