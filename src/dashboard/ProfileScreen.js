import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  Modal,
  Alert,
  ScrollView,
  ActivityIndicator,
  useColorScheme,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import CameraModal from './CameraModal';
import { API_BASE_URL } from '../config/api';

function resolveAvatarUrl(rawUri) {
  if (!rawUri) return null;
  if (rawUri.startsWith('/uploads/')) {
    return `${API_BASE_URL}${rawUri}`;
  }
  return rawUri;
}

export default function ProfileScreen({
  currentUser,
  themeMode = 'system',
  onBack,
  onUpdateProfile,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const [fontsLoaded] = useFonts({
    Quicksand_700Bold,
  });

  const initialName = currentUser?.name || currentUser?.fullName || '';
  const resolvedMobile =
    currentUser?.fullNumber ||
    currentUser?.phone ||
    currentUser?.phoneNumber ||
    currentUser?.mobile ||
    '+91';

  const [name, setName] = useState(initialName);
  const [bio, setBio] = useState(
    currentUser?.about || currentUser?.bio || "Hello! I'm using MessageCo"
  );
  const [avatarUri, setAvatarUri] = useState(() =>
    resolveAvatarUrl(currentUser?.avatarUri || currentUser?.avatar)
  );
  const [isUploadingDp, setIsUploadingDp] = useState(false);

  const nameInputRef = useRef(null);
  const bioInputRef = useRef(null);
  const saveTimerRef = useRef(null);

  const [isPhotoMenuOpen, setIsPhotoMenuOpen] = useState(false);
  const [pressedOption, setPressedOption] = useState(null);
  const [isProfileCameraOpen, setIsProfileCameraOpen] = useState(false);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';
  const dividerColor = isDarkMode
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(15, 23, 42, 0.10)';
  const accentColor = isDarkMode ? '#60A5FA' : '#2563EB';

  const userInitial = name ? name.trim().charAt(0).toUpperCase() : 'M';

  // Persist profile fields (name, about, avatar) to MongoDB and broadcast via Socket.io
  const persistProfileToBackend = async (payload) => {
    if (!currentUser?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const updated = await res.json();
        const resolved = resolveAvatarUrl(updated.avatar);
        if (typeof onUpdateProfile === 'function') {
          onUpdateProfile({
            ...currentUser,
            ...updated,
            bio: updated.about,
            avatar: updated.avatar,
            avatarUri: resolved,
          });
        }
      }
    } catch (err) {
      console.error('Profile backend sync error:', err);
    }
  };

  const syncProfileLocalAndServer = (updates, immediateServer = false) => {
    const nextState = {
      ...currentUser,
      name,
      about: bio,
      bio,
      avatarUri,
      fullNumber: resolvedMobile,
      ...updates,
    };

    if (typeof onUpdateProfile === 'function') {
      onUpdateProfile(nextState);
    }

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    if (immediateServer) {
      persistProfileToBackend({
        name: nextState.name,
        about: nextState.about,
        ...(typeof nextState.avatar === 'string'
          ? { avatar: nextState.avatar }
          : {}),
      });
    } else {
      saveTimerRef.current = setTimeout(() => {
        persistProfileToBackend({
          name: nextState.name,
          about: nextState.about,
        });
      }, 650);
    }
  };

  const handleNameChange = (val) => {
    setName(val);
    syncProfileLocalAndServer({ name: val }, false);
  };

  const handleBioChange = (val) => {
    setBio(val);
    syncProfileLocalAndServer({ bio: val, about: val }, false);
  };

  // Compress, upload DP to /api/upload, save to MongoDB, and update UI instantly
  const uploadAndApplyAvatar = async (localUri) => {
    if (!localUri) return;
    setIsUploadingDp(true);
    setAvatarUri(localUri);

    try {
      let base64Payload = null;
      try {
        const manipulated = await ImageManipulator.manipulateAsync(
          localUri,
          [{ resize: { width: 640 } }],
          {
            compress: 0.82,
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true,
          }
        );
        if (manipulated?.base64) {
          base64Payload = `data:image/jpeg;base64,${manipulated.base64}`;
        }
      } catch (manipErr) {
        if (Platform.OS !== 'web' && FileSystem.readAsStringAsync) {
          const b64 = await FileSystem.readAsStringAsync(localUri, {
            encoding: FileSystem.EncodingType?.Base64 || 'base64',
          });
          if (b64) base64Payload = `data:image/jpeg;base64,${b64}`;
        }
      }

      if (!base64Payload && localUri.startsWith('data:')) {
        base64Payload = localUri;
      }

      if (base64Payload) {
        const uploadRes = await fetch(`${API_BASE_URL}/api/upload`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base64Data: base64Payload,
            fileName: `avatar_${Date.now()}.jpg`,
            mimeType: 'image/jpeg',
          }),
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          const serverRelativePath = uploadData.filePath;
          const fullServerUrl = resolveAvatarUrl(serverRelativePath);
          setAvatarUri(fullServerUrl);

          syncProfileLocalAndServer(
            {
              avatar: serverRelativePath,
              avatarUri: fullServerUrl,
            },
            true
          );
          return;
        }
      }

      // Fallback if upload endpoint is unreachable
      syncProfileLocalAndServer({ avatarUri: localUri }, false);
    } catch (err) {
      console.error('DP upload failed:', err);
    } finally {
      setIsUploadingDp(false);
    }
  };

  const handleSelectCamera = () => {
    setPressedOption('camera');
    setTimeout(() => {
      setPressedOption(null);
      setIsPhotoMenuOpen(false);
      setIsProfileCameraOpen(true);
    }, 130);
  };

  const handleSelectGallery = () => {
    setPressedOption('gallery');
    setTimeout(async () => {
      setPressedOption(null);
      setIsPhotoMenuOpen(false);
      try {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            'Gallery Permission Needed',
            'Please allow photo library access to choose a profile photo.'
          );
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.85,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          await uploadAndApplyAvatar(result.assets[0].uri);
        }
      } catch (error) {
        console.error('Gallery picker error:', error);
      }
    }, 130);
  };

  const handleSelectRemove = () => {
    setPressedOption('remove');
    setTimeout(() => {
      setPressedOption(null);
      setIsPhotoMenuOpen(false);
      setAvatarUri(null);
      syncProfileLocalAndServer({ avatar: '', avatarUri: null }, true);
    }, 130);
  };

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: Platform.OS === 'web' ? 24 : 52,
          paddingBottom: 60,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 20,
            marginBottom: 28,
            gap: 16,
          }}
        >
          <Pressable
            onPress={onBack}
            hitSlop={10}
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.6 : 1,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            })}
          >
            <Feather name="arrow-left" size={23} color={textPrimary} />
          </Pressable>

          <Text
            style={{
              fontSize: 21,
              fontWeight: '700',
              color: textPrimary,
              letterSpacing: -0.3,
            }}
          >
            Edit profile
          </Text>
        </View>

        <View style={{ alignItems: 'center', marginBottom: 34 }}>
          <Pressable
            onPress={() => setIsPhotoMenuOpen(true)}
            style={({ pressed }) => ({
              width: 112,
              height: 112,
              borderRadius: 56,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.10)'
                : 'rgba(15, 23, 42, 0.07)',
              borderWidth: 1.5,
              borderColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.24)'
                : 'rgba(15, 23, 42, 0.14)',
              opacity: pressed ? 0.85 : 1,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            })}
          >
            {avatarUri ? (
              <Image
                source={{ uri: avatarUri }}
                onError={() => {
                  setAvatarUri(null);
                }}
                style={{
                  width: 112,
                  height: 112,
                  borderRadius: 56,
                }}
                resizeMode="cover"
              />
            ) : (
              <Text
                style={{
                  fontSize: 44,
                  fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                  fontWeight: fontsLoaded ? undefined : '700',
                  color: textPrimary,
                  includeFontPadding: false,
                }}
              >
                {userInitial}
              </Text>
            )}

            {isUploadingDp && (
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.45)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ActivityIndicator color="#FF9500" />
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => setIsPhotoMenuOpen(true)}
            hitSlop={8}
            style={({ pressed }) => ({
              marginTop: 12,
              paddingVertical: 4,
              paddingHorizontal: 14,
              opacity: pressed ? 0.65 : 1,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            })}
          >
            <Text
              style={{
                fontSize: 15.5,
                fontWeight: '600',
                color: accentColor,
              }}
            >
              {isUploadingDp ? 'Syncing photo...' : 'Edit'}
            </Text>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 22 }}>
          <Pressable
            onPress={() => nameInputRef.current?.focus()}
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 18,
              paddingVertical: 14,
            }}
          >
            <View style={{ paddingTop: 4 }}>
              <Feather name="user" size={21} color={textSecondary} />
            </View>

            <View
              style={{
                flex: 1,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: textSecondary,
                  marginBottom: 4,
                }}
              >
                Name
              </Text>

              <TextInput
                ref={nameInputRef}
                value={name}
                onChangeText={handleNameChange}
                placeholder="Add your name"
                placeholderTextColor={textSecondary}
                maxLength={32}
                returnKeyType="done"
                style={{
                  fontSize: 16.5,
                  fontWeight: '600',
                  color: textPrimary,
                  paddingVertical: 2,
                  paddingHorizontal: 0,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />
            </View>
          </Pressable>

          <Pressable
            onPress={() => bioInputRef.current?.focus()}
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 18,
              paddingVertical: 14,
            }}
          >
            <View style={{ paddingTop: 4 }}>
              <Feather name="info" size={21} color={textSecondary} />
            </View>

            <View
              style={{
                flex: 1,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: textSecondary,
                  marginBottom: 4,
                }}
              >
                Bio
              </Text>

              <TextInput
                ref={bioInputRef}
                value={bio}
                onChangeText={handleBioChange}
                placeholder="Write something about yourself"
                placeholderTextColor={textSecondary}
                maxLength={120}
                multiline
                style={{
                  fontSize: 16,
                  fontWeight: '500',
                  color: textPrimary,
                  paddingVertical: 2,
                  paddingHorizontal: 0,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />
            </View>
          </Pressable>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 18,
              paddingVertical: 14,
            }}
          >
            <View style={{ paddingTop: 4 }}>
              <Feather name="phone" size={20} color={textSecondary} />
            </View>

            <View
              style={{
                flex: 1,
                paddingBottom: 16,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: textSecondary,
                  marginBottom: 4,
                }}
              >
                Mobile
              </Text>
              <Text
                style={{
                  fontSize: 16.5,
                  fontWeight: '600',
                  color: textPrimary,
                  letterSpacing: 0.2,
                }}
              >
                {resolvedMobile}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={isPhotoMenuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsPhotoMenuOpen(false)}
      >
        <Pressable
          onPress={() => setIsPhotoMenuOpen(false)}
          style={{
            flex: 1,
            backgroundColor: isDarkMode
              ? 'rgba(0, 0, 0, 0.55)'
              : 'rgba(15, 23, 42, 0.22)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 24,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 260 }}
          >
            <MotiView
              from={{ opacity: 0, scale: 0.86, translateY: 16 }}
              animate={{ opacity: 1, scale: 1, translateY: 0 }}
              transition={{
                type: 'spring',
                damping: 20,
                stiffness: 270,
                mass: 0.8,
              }}
              style={{
                width: '100%',
                borderRadius: 26,
                overflow: 'hidden',
                paddingVertical: 8,
                backgroundColor: isDarkMode
                  ? 'rgba(26, 26, 32, 0.94)'
                  : 'rgba(255, 255, 255, 0.94)',
                borderWidth: 1.4,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(15, 23, 42, 0.10)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 14 },
                shadowOpacity: isDarkMode ? 0.70 : 0.15,
                shadowRadius: 26,
                elevation: 14,
                ...(Platform.OS === 'web' && {
                  backgroundColor: isDarkMode
                    ? 'rgba(30, 30, 38, 0.78)'
                    : 'rgba(255, 255, 255, 0.78)',
                  backdropFilter: 'blur(28px) saturate(190%)',
                  WebkitBackdropFilter: 'blur(28px) saturate(190%)',
                  boxShadow: isDarkMode
                    ? 'inset 0 1.5px 1.5px rgba(255,255,255,0.40), 0 18px 40px rgba(0,0,0,0.75)'
                    : 'inset 0 1.5px 1.5px #FFFFFF, 0 16px 36px rgba(15,23,42,0.14)',
                }),
              }}
            >
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 24,
                  right: 24,
                  height: 1.5,
                  backgroundColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.45)'
                    : '#FFFFFF',
                }}
              />

              <Pressable
                onPressIn={() => setPressedOption('camera')}
                onPressOut={() => setPressedOption(null)}
                onPress={handleSelectCamera}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor:
                    pressedOption === 'camera'
                      ? isDarkMode
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(15, 23, 42, 0.06)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Ionicons name="camera" size={20} color={textPrimary} />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  Camera
                </Text>
              </Pressable>

              <View
                style={{
                  height: 1,
                  marginHorizontal: 18,
                  backgroundColor: dividerColor,
                }}
              />

              <Pressable
                onPressIn={() => setPressedOption('gallery')}
                onPressOut={() => setPressedOption(null)}
                onPress={handleSelectGallery}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor:
                    pressedOption === 'gallery'
                      ? isDarkMode
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(15, 23, 42, 0.06)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Ionicons name="images" size={20} color={textPrimary} />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  Gallery
                </Text>
              </Pressable>

              <View
                style={{
                  height: 1,
                  marginHorizontal: 18,
                  backgroundColor: dividerColor,
                }}
              />

              <Pressable
                onPressIn={() => setPressedOption('remove')}
                onPressOut={() => setPressedOption(null)}
                onPress={handleSelectRemove}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor:
                    pressedOption === 'remove'
                      ? 'rgba(239, 68, 68, 0.12)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Ionicons name="trash" size={20} color="#EF4444" />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: '#EF4444',
                  }}
                >
                  Remove
                </Text>
              </Pressable>
            </MotiView>
          </Pressable>
        </Pressable>
      </Modal>

      <CameraModal
        visible={isProfileCameraOpen}
        onClose={() => setIsProfileCameraOpen(false)}
        onMediaReady={(payload) => {
          const uri = typeof payload === 'string' ? payload : payload?.uri;
          if (uri) {
            uploadAndApplyAvatar(uri);
          }
        }}
      />
    </View>
  );
}
