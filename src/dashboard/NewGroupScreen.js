import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Image,
  Modal,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import CameraModal from './CameraModal';
import { API_BASE_URL } from '../config/api';

const DUMMY_CONTACTS = [
  { id: 'c1', name: 'Mummy❤️', phone: '+91 98350 11204', bio: 'Always blessing you' },
  { id: 'c2', name: 'Papa', phone: '+91 94152 67890', bio: 'Work hard, stay humble' },
  { id: 'c3', name: 'Rohan Sharma', phone: '+91 91234 56789', bio: 'Coding & Cricket' },
  { id: 'c4', name: 'Aarav Verma', phone: '+91 99887 76655', bio: 'Building things' },
  { id: 'c5', name: 'Priya Singh', phone: '+91 98765 43210', bio: "Hello! I'm using MessageCo" },
  { id: 'c6', name: 'Vikram Yadav', phone: '+91 90123 45678', bio: 'At work' },
];

function resolveAvatarUrl(rawUri) {
  if (!rawUri) return null;
  if (rawUri.startsWith('/uploads/')) {
    return `${API_BASE_URL}${rawUri}`;
  }
  return rawUri;
}

async function uploadGroupAvatarIfNeeded(uri, token, assetMeta = {}) {
  if (!uri) return '';
  if (uri.startsWith('/uploads/')) return uri;

  const fileName = assetMeta?.fileName || `group_${Date.now()}.jpg`;
  const mimeType = assetMeta?.mimeType || 'image/jpeg';

  try {
    // Preferred path on Android/Expo Go: JSON base64 upload avoids BINARY_CONTENT enum crashes
    if (assetMeta?.base64) {
      const res = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          base64Data: assetMeta.base64,
          fileName,
          mimeType,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.filePath) return json.filePath;
      }
    }

    // Fallback 1: guarded legacy FileSystem uploadAsync when UploadType.BINARY_CONTENT exists
    const binaryUploadType = FileSystem?.UploadType?.BINARY_CONTENT;
    if (
      Platform.OS !== 'web' &&
      !uri.startsWith('data:') &&
      typeof FileSystem?.uploadAsync === 'function' &&
      binaryUploadType
    ) {
      const uploadResult = await FileSystem.uploadAsync(
        `${API_BASE_URL}/api/upload-binary`,
        uri,
        {
          httpMethod: 'POST',
          uploadType: binaryUploadType,
          headers: {
            'Content-Type': mimeType,
            'x-file-name': fileName,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      if (uploadResult.status >= 200 && uploadResult.status < 300) {
        const parsed = JSON.parse(uploadResult.body);
        if (parsed?.filePath) return parsed.filePath;
      }
    }

    // Fallback 2: fetch -> blob -> FileReader base64
    const response = await fetch(uri);
    const blob = await response.blob();
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const res = await fetch(`${API_BASE_URL}/api/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        base64Data,
        fileName,
        mimeType: blob.type || mimeType,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      return json?.filePath || '';
    }
  } catch (err) {
    console.error('Group avatar upload failed:', err);
  }
  return '';
}

// Reusable Liquid Glass Toggle Switch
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

// Theme-matched Liquid Glass Admin Pill Badge (no icon, text only)
function LiquidGlassAdminPill({ isDarkMode, textPrimary }) {
  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(255, 255, 255, 0.88)',
        borderWidth: 1.15,
        borderColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.24)'
          : 'rgba(15, 23, 42, 0.14)',
        ...(Platform.OS === 'web' && {
          backdropFilter: 'blur(16px) saturate(180%)',
          WebkitBackdropFilter: 'blur(16px) saturate(180%)',
          boxShadow: isDarkMode
            ? 'inset 0 1px 1px rgba(255,255,255,0.28), 0 4px 10px rgba(0,0,0,0.45)'
            : 'inset 0 1px 1.5px #FFFFFF, 0 3px 10px rgba(15,23,42,0.08)',
        }),
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 8,
          right: 8,
          height: 1,
          backgroundColor: isDarkMode
            ? 'rgba(255, 255, 255, 0.35)'
            : '#FFFFFF',
        }}
      />
      <Text
        style={{
          fontSize: 11.5,
          fontWeight: '700',
          color: textPrimary,
          letterSpacing: 0.2,
        }}
      >
        Admin
      </Text>
    </View>
  );
}

export default function NewGroupScreen({
  contacts,
  currentUser,
  themeMode = 'system',
  onBack,
  onCreateGroup,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const { width } = useWindowDimensions();

  const [fontsLoaded] = useFonts({
    Quicksand_700Bold,
  });

  // Navigation sub-steps: 'select' | 'details' | 'settings'
  const [step, setStep] = useState('select');

  // Directory contacts (loaded from backend if token exists)
  const [backendContacts, setBackendContacts] = useState([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);

  // Step 1: Member selection & search
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Step 2: Group info & photo
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupAvatarUri, setGroupAvatarUri] = useState(null);
  const [groupAvatarMeta, setGroupAvatarMeta] = useState(null);
  const [isPhotoMenuOpen, setIsPhotoMenuOpen] = useState(false);
  const [pressedOption, setPressedOption] = useState(null);
  const [isGroupCameraOpen, setIsGroupCameraOpen] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Step 3: Admin-controlled group settings
  const [groupSettings, setGroupSettings] = useState({
    addReactions: true,
    approveParticipants: false,
    sendMessages: true,
    pinMessages: false,
    editGroupInfo: true,
  });

  const myUserId = String(currentUser?._id || currentUser?.id || '');

  useEffect(() => {
    let mounted = true;
    const fetchUsers = async () => {
      if (!currentUser?.token) return;
      setIsLoadingContacts(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/users`, {
          headers: { Authorization: `Bearer ${currentUser.token}` },
        });
        if (res.ok && mounted) {
          const users = await res.json();
          const mapped = (Array.isArray(users) ? users : [])
            .filter((u) => String(u._id) !== myUserId)
            .map((u) => ({
              id: String(u._id),
              backendUserId: String(u._id),
              name: u.name || u.phone || 'User',
              phone: u.phone || '',
              bio: u.about || u.phone || "Hello! I'm using MessageCo",
              avatarUri: resolveAvatarUrl(u.avatar),
            }));
          setBackendContacts(mapped);
        }
      } catch (err) {
        console.error('Failed to load contacts for group:', err);
      } finally {
        if (mounted) setIsLoadingContacts(false);
      }
    };

    fetchUsers();
    return () => {
      mounted = false;
    };
  }, [currentUser?.token, myUserId]);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';
  const dividerColor = isDarkMode
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(15, 23, 42, 0.14)';
  const cardBg = isDarkMode ? 'rgba(255, 255, 255, 0.06)' : '#FFFFFF';

  const hiddenScrollbarWebStyle =
    Platform.OS === 'web'
      ? { scrollbarWidth: 'none', msOverflowStyle: 'none' }
      : {};

  const availableContacts =
    backendContacts.length > 0
      ? backendContacts
      : Array.isArray(contacts) && contacts.length > 0
      ? contacts
      : DUMMY_CONTACTS;

  const filteredContacts = availableContacts.filter((c) =>
    String(c.name || '')
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const selectedContacts = availableContacts.filter((c) =>
    selectedIds.includes(c.id)
  );

  const toggleContact = (contactId) => {
    setSelectedIds((prev) =>
      prev.includes(contactId)
        ? prev.filter((id) => id !== contactId)
        : [...prev, contactId]
    );
  };

  // Photo Menu Handlers (Camera | Gallery | Remove)
  const handleSelectCamera = () => {
    setPressedOption('camera');
    setTimeout(() => {
      setPressedOption(null);
      setIsPhotoMenuOpen(false);
      setIsGroupCameraOpen(true);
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
            'Please allow photo library access to set a group icon.'
          );
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
          base64: true,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          const asset = result.assets[0];
          setGroupAvatarUri(asset.uri);
          setGroupAvatarMeta({
            base64: asset.base64 || null,
            fileName: asset.fileName || `group_${Date.now()}.jpg`,
            mimeType: asset.mimeType || 'image/jpeg',
          });
        }
      } catch (err) {
        console.error('Group gallery error:', err);
      }
    }, 130);
  };

  const handleSelectRemove = () => {
    setPressedOption('remove');
    setTimeout(() => {
      setPressedOption(null);
      setIsPhotoMenuOpen(false);
      setGroupAvatarUri(null);
      setGroupAvatarMeta(null);
    }, 130);
  };

  const handleFinalizeCreate = async () => {
    const trimmedName = groupName.trim();
    if (!trimmedName) {
      setNameError(true);
      return;
    }

    if (isCreating) return;
    setIsCreating(true);

    const memberObjectIds = selectedContacts
      .map((c) => c.backendUserId || c.id)
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(String(id)));

    if (
      myUserId &&
      /^[a-fA-F0-9]{24}$/.test(myUserId) &&
      !memberObjectIds.includes(myUserId)
    ) {
      memberObjectIds.unshift(myUserId);
    }

    const adminObjectIds =
      myUserId && /^[a-fA-F0-9]{24}$/.test(myUserId) ? [myUserId] : [];

    try {
      const uploadedAvatar = await uploadGroupAvatarIfNeeded(
        groupAvatarUri,
        currentUser?.token,
        groupAvatarMeta || {}
      );
      const finalAvatarPath = uploadedAvatar || '';

      if (currentUser?.token) {
        const res = await fetch(`${API_BASE_URL}/api/groups`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentUser.token}`,
          },
          body: JSON.stringify({
            name: trimmedName,
            description: groupDescription.trim(),
            avatar: finalAvatarPath,
            members: memberObjectIds,
            admins: adminObjectIds,
            settings: { ...groupSettings },
          }),
        });

        if (res.ok) {
          const createdDoc = await res.json();
          const gid = String(createdDoc._id || createdDoc.id);
          const resolvedAvatar =
            resolveAvatarUrl(createdDoc.avatar || finalAvatarPath) ||
            groupAvatarUri ||
            null;

          const mappedGroup = {
            id: `group_${gid}`,
            groupId: gid,
            backendGroupId: gid,
            backendUserId: gid,
            name: createdDoc.name || trimmedName,
            description: createdDoc.description || groupDescription.trim(),
            avatar: createdDoc.avatar || finalAvatarPath,
            avatarUri: resolvedAvatar,
            members: createdDoc.members || selectedContacts,
            admins: createdDoc.admins || adminObjectIds,
            participants: createdDoc.members || selectedContacts,
            isGroup: true,
            isAdmin: true,
            adminName: currentUser?.name || 'You',
            settings: { ...groupSettings },
            lastMessage: groupDescription.trim()
              ? groupDescription.trim()
              : `You created this group • ${Math.max(
                  1,
                  (createdDoc.members || selectedContacts).length
                )} members`,
            unreadCount: 0,
            updatedAt: 'Just now',
          };

          if (typeof onCreateGroup === 'function') {
            onCreateGroup(mappedGroup);
          }
          return;
        }
      }

      const fallbackId = `grp_${Date.now()}`;
      const newGroupChat = {
        id: fallbackId,
        groupId: fallbackId,
        backendGroupId: fallbackId,
        name: trimmedName,
        description: groupDescription.trim(),
        avatar: finalAvatarPath,
        avatarUri: resolveAvatarUrl(finalAvatarPath) || groupAvatarUri,
        isGroup: true,
        isAdmin: true,
        adminName: currentUser?.name || 'You',
        participants: selectedContacts,
        members: selectedContacts,
        admins: myUserId ? [myUserId] : [],
        settings: { ...groupSettings },
        lastMessage: groupDescription.trim()
          ? groupDescription.trim()
          : `You created this group • ${selectedContacts.length + 1} members`,
        unreadCount: 0,
        updatedAt: 'Just now',
      };

      if (typeof onCreateGroup === 'function') {
        onCreateGroup(newGroupChat);
      }
    } catch (err) {
      console.error('Failed to create group:', err);
      Alert.alert('Error', 'Could not create group right now.');
    } finally {
      setIsCreating(false);
    }
  };

  // =========================================================================
  // SUB-SCREEN 3: GROUP SETTINGS (ADMIN CONTROLS)
  // =========================================================================
  if (step === 'settings') {
    return (
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <ScrollView
          style={[{ flex: 1 }, hiddenScrollbarWebStyle]}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: Platform.OS === 'web' ? 24 : 52,
            paddingBottom: 40,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              marginBottom: 24,
              gap: 16,
            }}
          >
            <Pressable
              onPress={() => setStep('details')}
              hitSlop={10}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Feather name="arrow-left" size={23} color={textPrimary} />
            </Pressable>

            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text
                  style={{
                    fontSize: 21,
                    fontWeight: '700',
                    color: textPrimary,
                    letterSpacing: -0.3,
                  }}
                >
                  Group settings
                </Text>
                <LiquidGlassAdminPill
                  isDarkMode={isDarkMode}
                  textPrimary={textPrimary}
                />
              </View>
              <Text style={{ fontSize: 12.5, color: textSecondary }}>
                Admin permissions for this group
              </Text>
            </View>
          </View>

          <View
            style={{
              paddingHorizontal: 22,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: dividerColor,
            }}
          >
            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 6,
              }}
            >
              <Text
                style={{ fontSize: 16.5, fontWeight: '600', color: textPrimary }}
              >
                Add reactions
              </Text>
              <GlassToggle
                value={groupSettings.addReactions}
                isDarkMode={isDarkMode}
                onToggle={() =>
                  setGroupSettings((s) => ({
                    ...s,
                    addReactions: !s.addReactions,
                  }))
                }
              />
            </View>
            <Text
              style={{
                fontSize: 13.5,
                color: textSecondary,
                lineHeight: 19,
                paddingRight: 56,
              }}
            >
              Disabling reactions will hide past reactions and prevent members
              from reacting to messages.
            </Text>
          </View>

          <View
            style={{
              paddingHorizontal: 22,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: dividerColor,
            }}
          >
            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 6,
              }}
            >
              <Text
                style={{ fontSize: 16.5, fontWeight: '600', color: textPrimary }}
              >
                Approve new participants
              </Text>
              <GlassToggle
                value={groupSettings.approveParticipants}
                isDarkMode={isDarkMode}
                onToggle={() =>
                  setGroupSettings((s) => ({
                    ...s,
                    approveParticipants: !s.approveParticipants,
                  }))
                }
              />
            </View>
            <Text
              style={{
                fontSize: 13.5,
                color: textSecondary,
                lineHeight: 19,
                paddingRight: 56,
              }}
            >
              When turned on, admins must approve anyone before they can join
              the group.
            </Text>
          </View>

          <View style={{ paddingHorizontal: 22, paddingTop: 22 }}>
            <Text
              style={{
                fontSize: 15.5,
                fontWeight: '700',
                color: textPrimary,
                marginBottom: 14,
              }}
            >
              What participants can do?
            </Text>

            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '500', color: textPrimary }}>
                Send messages
              </Text>
              <GlassToggle
                value={groupSettings.sendMessages}
                isDarkMode={isDarkMode}
                onToggle={() =>
                  setGroupSettings((s) => ({
                    ...s,
                    sendMessages: !s.sendMessages,
                  }))
                }
              />
            </View>

            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '500', color: textPrimary }}>
                Pin a message
              </Text>
              <GlassToggle
                value={groupSettings.pinMessages}
                isDarkMode={isDarkMode}
                onToggle={() =>
                  setGroupSettings((s) => ({
                    ...s,
                    pinMessages: !s.pinMessages,
                  }))
                }
              />
            </View>

            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '500', color: textPrimary }}>
                Edit group info & icon
              </Text>
              <GlassToggle
                value={groupSettings.editGroupInfo}
                isDarkMode={isDarkMode}
                onToggle={() =>
                  setGroupSettings((s) => ({
                    ...s,
                    editGroupInfo: !s.editGroupInfo,
                  }))
                }
              />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // SUB-SCREEN 2: GROUP DETAILS (ICON, NAME, DESCRIPTION, SETTINGS, CREATE)
  // =========================================================================
  if (step === 'details') {
    const canCreate = groupName.trim().length > 0 && !isCreating;
    const totalParticipantsCount = selectedContacts.length + 1;

    return (
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <ScrollView
          style={[{ flex: 1 }, hiddenScrollbarWebStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: Platform.OS === 'web' ? 24 : 52,
            paddingBottom: 120,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              marginBottom: 26,
              gap: 16,
            }}
          >
            <Pressable
              onPress={() => setStep('select')}
              hitSlop={10}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
              }}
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
              New group
            </Text>
          </View>

          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <Pressable
              onPress={() => setIsPhotoMenuOpen(true)}
              style={{
                width: 108,
                height: 108,
                borderRadius: 54,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.09)'
                  : 'rgba(15, 23, 42, 0.07)',
                borderWidth: 1.5,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(15, 23, 42, 0.16)',
              }}
            >
              {groupAvatarUri ? (
                <Image
                  source={{ uri: groupAvatarUri }}
                  style={{ width: 108, height: 108, borderRadius: 54 }}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons
                  name="camera"
                  size={34}
                  color={isDarkMode ? '#E2E8F0' : '#0F172A'}
                />
              )}
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: 22, marginBottom: 14 }}>
            <View
              style={{
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 10,
                backgroundColor: cardBg,
                borderWidth: 1.4,
                borderColor: nameError
                  ? '#EF4444'
                  : canCreate
                  ? isDarkMode
                    ? 'rgba(255, 255, 255, 0.42)'
                    : 'rgba(15, 23, 42, 0.35)'
                  : dividerColor,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: nameError ? '#EF4444' : textSecondary,
                  marginBottom: 2,
                }}
              >
                Group name*
              </Text>
              <TextInput
                value={groupName}
                onChangeText={(val) => {
                  setGroupName(val);
                  if (nameError && val.trim().length > 0) setNameError(false);
                }}
                placeholder="Enter group name"
                placeholderTextColor={textSecondary}
                maxLength={64}
                style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: textPrimary,
                  paddingVertical: 4,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />
            </View>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginTop: 5,
                paddingHorizontal: 4,
              }}
            >
              <Text style={{ fontSize: 12, color: '#EF4444' }}>
                {nameError ? 'Please enter a group name first' : ''}
              </Text>
              <Text style={{ fontSize: 12, color: textSecondary }}>
                {groupName.length}/64
              </Text>
            </View>
          </View>

          <View style={{ paddingHorizontal: 22, marginBottom: 22 }}>
            <View
              style={{
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingVertical: 12,
                backgroundColor: cardBg,
                borderWidth: 1.2,
                borderColor: dividerColor,
              }}
            >
              <TextInput
                value={groupDescription}
                onChangeText={setGroupDescription}
                placeholder="Add description (optional)"
                placeholderTextColor={textSecondary}
                maxLength={140}
                style={{
                  fontSize: 15.5,
                  color: textPrimary,
                  paddingVertical: 2,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />
            </View>
          </View>

          <Pressable onPress={() => setStep('settings')}>
            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 22,
                paddingVertical: 16,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderColor: dividerColor,
              }}
            >
              <Text
                style={{ fontSize: 16.5, fontWeight: '600', color: textPrimary }}
              >
                Group settings
              </Text>
              <Feather name="settings" size={20} color={textSecondary} />
            </View>
          </Pressable>

          {/* Participants List (Creator + Admin Pill first) */}
          <View style={{ paddingHorizontal: 22, paddingTop: 20 }}>
            <Text
              style={{
                fontSize: 15.5,
                fontWeight: '700',
                color: textPrimary,
                marginBottom: 14,
              }}
            >
              Participants ({totalParticipantsCount})
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 10,
                gap: 14,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  flex: 1,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(15, 23, 42, 0.08)',
                    borderWidth: 1,
                    borderColor: dividerColor,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 17,
                      fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                      fontWeight: fontsLoaded ? undefined : '700',
                      color: textPrimary,
                    }}
                  >
                    {(currentUser?.name || 'Y').charAt(0).toUpperCase()}
                  </Text>
                </View>

                <Text
                  numberOfLines={1}
                  style={{ fontSize: 16, fontWeight: '600', color: textPrimary }}
                >
                  {currentUser?.name || 'You'}
                </Text>
              </View>

              <LiquidGlassAdminPill
                isDarkMode={isDarkMode}
                textPrimary={textPrimary}
              />
            </View>

            {selectedContacts.map((member) => (
              <View
                key={member.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 10,
                  gap: 14,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(15, 23, 42, 0.08)',
                    borderWidth: 1,
                    borderColor: dividerColor,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 17,
                      fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                      fontWeight: fontsLoaded ? undefined : '700',
                      color: textPrimary,
                    }}
                  >
                    {member.name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <Text
                  style={{ fontSize: 16, fontWeight: '600', color: textPrimary }}
                >
                  {member.name}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>

        <View
          style={{
            position: 'absolute',
            bottom: 24,
            left: 22,
            right: 22,
            alignItems: 'center',
          }}
        >
          <Pressable
            onPress={handleFinalizeCreate}
            disabled={isCreating}
            style={{ width: '100%', maxWidth: 380 }}
          >
            <View
              style={{
                width: '100%',
                height: 56,
                borderRadius: 28,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDarkMode
                  ? canCreate
                    ? 'rgba(255, 255, 255, 0.18)'
                    : 'rgba(255, 255, 255, 0.08)'
                  : '#FFFFFF',
                borderWidth: 1.5,
                borderColor: isDarkMode
                  ? canCreate
                    ? 'rgba(255, 255, 255, 0.38)'
                    : 'rgba(255, 255, 255, 0.16)'
                  : canCreate
                  ? 'rgba(15, 23, 42, 0.24)'
                  : 'rgba(15, 23, 42, 0.14)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: isDarkMode ? 0.55 : 0.12,
                shadowRadius: 16,
                elevation: 6,
                ...(Platform.OS === 'web' && {
                  backdropFilter: 'blur(22px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(22px) saturate(180%)',
                  cursor: isCreating ? 'default' : 'pointer',
                }),
              }}
            >
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 28,
                  right: 28,
                  height: 1.5,
                  backgroundColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.42)'
                    : '#FFFFFF',
                }}
              />

              {isCreating ? (
                <ActivityIndicator size="small" color={textPrimary} />
              ) : (
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: '700',
                    color: canCreate ? textPrimary : textSecondary,
                    letterSpacing: 0.2,
                  }}
                >
                  Create
                </Text>
              )}
            </View>
          </Pressable>
        </View>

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
          visible={isGroupCameraOpen}
          onClose={() => setIsGroupCameraOpen(false)}
          onMediaReady={(uri) => {
            if (uri) {
              setGroupAvatarUri(uri);
              setGroupAvatarMeta({
                base64: null,
                fileName: `group_cam_${Date.now()}.jpg`,
                mimeType: 'image/jpeg',
              });
            }
          }}
        />
      </View>
    );
  }

  // =========================================================================
  // SUB-SCREEN 1: SELECT PARTICIPANTS + BOTTOM LIQUID GLASS PILL DOCK
  // =========================================================================
  const bottomBarWidth = Math.min(width - 36, 400);

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: Platform.OS === 'web' ? 24 : 52,
          paddingHorizontal: 20,
          paddingBottom: 14,
        }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 }}
        >
          <Pressable
            onPress={() => {
              if (isSearchActive) {
                setIsSearchActive(false);
                setSearchQuery('');
              } else if (onBack) {
                onBack();
              }
            }}
            hitSlop={10}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name="arrow-left" size={23} color={textPrimary} />
          </Pressable>

          {isSearchActive ? (
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search contacts..."
              placeholderTextColor={textSecondary}
              autoFocus
              style={{
                flex: 1,
                fontSize: 16.5,
                color: textPrimary,
                ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
              }}
            />
          ) : (
            <View>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '700',
                  color: textPrimary,
                  letterSpacing: -0.3,
                }}
              >
                New group
              </Text>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: textSecondary,
                }}
              >
                {selectedIds.length}/999
              </Text>
            </View>
          )}
        </View>

        <Pressable
          onPress={() => {
            if (isSearchActive) {
              setIsSearchActive(false);
              setSearchQuery('');
            } else {
              setIsSearchActive(true);
            }
          }}
          hitSlop={10}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather
            name={isSearchActive ? 'x' : 'search'}
            size={21}
            color={textPrimary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={[{ flex: 1 }, hiddenScrollbarWebStyle]}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 120,
        }}
      >
        {isLoadingContacts && filteredContacts.length === 0 ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#FF9500" />
          </View>
        ) : (
          filteredContacts.map((contact) => {
            const isSelected = selectedIds.includes(contact.id);
            return (
              <Pressable
                key={contact.id}
                onPress={() => toggleContact(contact.id)}
              >
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 12,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      paddingRight: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 24,
                        overflow: 'hidden',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.11)'
                          : 'rgba(15, 23, 42, 0.08)',
                        borderWidth: 1.2,
                        borderColor: isSelected
                          ? isDarkMode
                            ? 'rgba(255, 255, 255, 0.45)'
                            : '#0F172A'
                          : dividerColor,
                      }}
                    >
                      {contact.avatarUri ? (
                        <Image
                          source={{ uri: contact.avatarUri }}
                          style={{ width: 48, height: 48 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Text
                          style={{
                            fontSize: 18,
                            fontFamily: fontsLoaded
                              ? 'Quicksand_700Bold'
                              : undefined,
                            fontWeight: fontsLoaded ? undefined : '700',
                            color: textPrimary,
                            includeFontPadding: false,
                          }}
                        >
                          {contact.name.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 16.5,
                          fontWeight: '600',
                          color: textPrimary,
                          marginBottom: 2,
                        }}
                      >
                        {contact.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 13, color: textSecondary }}
                      >
                        {contact.bio}
                      </Text>
                    </View>
                  </View>

                  <View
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
                      <Feather
                        name="check"
                        size={14}
                        color={isDarkMode ? '#000000' : '#FFFFFF'}
                      />
                    )}
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {selectedContacts.length > 0 && (
        <MotiView
          from={{ opacity: 0, translateY: 28, scale: 0.94 }}
          animate={{ opacity: 1, translateY: 0, scale: 1 }}
          transition={{
            type: 'spring',
            damping: 20,
            stiffness: 230,
            mass: 0.85,
          }}
          style={{
            position: 'absolute',
            bottom: 22,
            left: 0,
            right: 0,
            alignItems: 'center',
          }}
        >
          <View
            style={{
              width: bottomBarWidth,
              height: 62,
              borderRadius: 31,
              padding: 6,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: isDarkMode
                ? 'rgba(18, 18, 22, 0.90)'
                : 'rgba(255, 255, 255, 0.88)',
              borderWidth: 1.4,
              borderColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.18)'
                : 'rgba(15, 23, 42, 0.14)',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: isDarkMode ? 0.55 : 0.12,
              shadowRadius: 18,
              elevation: 10,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(22px) saturate(180%)',
                WebkitBackdropFilter: 'blur(22px) saturate(180%)',
              }),
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 28,
                right: 28,
                height: 1.5,
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.28)'
                  : '#FFFFFF',
              }}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 4,
              }}
              style={{ flex: 1 }}
            >
              {selectedContacts.map((member) => (
                <MotiView
                  key={member.id}
                  from={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', damping: 18, stiffness: 250 }}
                >
                  <Pressable
                    onPress={() => toggleContact(member.id)}
                    style={{
                      height: 44,
                      borderRadius: 22,
                      paddingLeft: 6,
                      paddingRight: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      backgroundColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.12)'
                        : '#FFFFFF',
                      borderWidth: 1.2,
                      borderColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.28)'
                        : 'rgba(15, 23, 42, 0.14)',
                    }}
                  >
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.14)'
                          : 'rgba(15, 23, 42, 0.08)',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontFamily: fontsLoaded
                            ? 'Quicksand_700Bold'
                            : undefined,
                          fontWeight: fontsLoaded ? undefined : '700',
                          color: textPrimary,
                        }}
                      >
                        {member.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '700',
                        color: textPrimary,
                      }}
                    >
                      {member.name}
                    </Text>

                    <Feather name="x" size={14} color={textSecondary} />
                  </Pressable>
                </MotiView>
              ))}
            </ScrollView>

            <Pressable
              onPress={() => setStep('details')}
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                marginLeft: 6,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.16)'
                  : '#FFFFFF',
                borderWidth: 1.3,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.34)'
                  : 'rgba(15, 23, 42, 0.16)',
              }}
            >
              <Feather name="arrow-right" size={20} color={textPrimary} />
            </Pressable>
          </View>
        </MotiView>
      )}
    </View>
  );
}
