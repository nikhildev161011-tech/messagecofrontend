import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  ScrollView,
  Modal,
  Share,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  useColorScheme,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Contacts from 'expo-contacts/legacy';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import { API_BASE_URL, socket } from '../config/api';

function normalizePhoneKey(rawPhone = '') {
  const digitsOnly = String(rawPhone).replace(/\D/g, '');
  if (digitsOnly.length >= 10) {
    return digitsOnly.slice(-10);
  }
  return digitsOnly;
}

function resolveAvatarUrl(rawUri, cacheKey = '') {
  if (!rawUri) return null;
  const normalized = String(rawUri).replace(/\\/g, '/').trim();
  if (!normalized) return null;

  let baseUrl = normalized;
  if (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('file://') ||
    normalized.startsWith('data:')
  ) {
    baseUrl = normalized;
  } else if (normalized.startsWith('/uploads/')) {
    baseUrl = `${API_BASE_URL}${normalized}`;
  } else if (normalized.startsWith('uploads/')) {
    baseUrl = `${API_BASE_URL}/${normalized}`;
  }

  if (
    !cacheKey ||
    baseUrl.startsWith('file://') ||
    baseUrl.startsWith('data:')
  ) {
    return baseUrl;
  }
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}v=${encodeURIComponent(String(cacheKey))}`;
}

export default function ContactsScreen({
  currentUser,
  themeMode = 'system',
  onOpenChat,
  onNewGroup,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const [fontsLoaded] = useFonts({
    Quicksand_700Bold,
  });

  const [contactsList, setContactsList] = useState([]);
  const [registeredUsersMap, setRegisteredUsersMap] = useState(new Map());
  const [brokenAvatarIds, setBrokenAvatarIds] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Add Contact sheet state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [isSavingContact, setIsSavingContact] = useState(false);

  const bgColor = isDarkMode ? '#000000' : '#F3F2EE';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#A1A1AA' : '#475569';
  const glassSurfaceBg = isDarkMode
    ? 'rgba(26, 26, 33, 0.90)'
    : 'rgba(255, 255, 255, 0.95)';
  const glassPillBg = isDarkMode
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.85)';
  const glassBorder = isDarkMode
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(255, 255, 255, 0.98)';
  const glassOuterStroke = isDarkMode
    ? 'rgba(255, 255, 255, 0.16)'
    : 'rgba(15, 23, 42, 0.11)';
  const saffronAccent = '#FF9500';

  const savedStorageKey = currentUser?._id
    ? `messageco_saved_contacts_${currentUser._id}`
    : null;

  const showNotice = useCallback((title, msg) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  }, []);

  // Fetch registered MessageCo users from backend to check who is on MessageCo
  const fetchBackendUsers = useCallback(async () => {
    const map = new Map();
    if (!currentUser?.token) return map;

    try {
      const response = await fetch(`${API_BASE_URL}/api/users`, {
        headers: {
          Authorization: `Bearer ${currentUser.token}`,
        },
      });
      if (response.ok) {
        const users = await response.json();
        (users || []).forEach((u) => {
          const normKey = normalizePhoneKey(u.phone);
          if (normKey) {
            map.set(normKey, u);
          }
        });
      }
    } catch (err) {
      console.error('Failed to fetch registered MessageCo users:', err);
    }
    setRegisteredUsersMap(map);
    return map;
  }, [currentUser?.token]);

  const loadDeviceContacts = useCallback(async () => {
    setIsLoading(true);
    setPermissionDenied(false);
    setBrokenAvatarIds({});

    const backendMap = await fetchBackendUsers();

    // Load contacts manually added inside MessageCo
    let manuallySaved = [];
    if (savedStorageKey) {
      try {
        const rawSaved = await AsyncStorage.getItem(savedStorageKey);
        if (rawSaved) {
          manuallySaved = JSON.parse(rawSaved);
        }
      } catch (e) {
        console.log('Failed to read saved contacts:', e);
      }
    }

    // Re-verify manually saved contacts against live backend users
    const verifiedManual = manuallySaved.map((item) => {
      const matched = backendMap.get(item.normKey);
      const rawAvatar = matched?.avatar || '';
      return {
        ...item,
        id: matched?._id || item.id,
        backendUserId: matched?._id || null,
        avatar: rawAvatar,
        avatarUri: resolveAvatarUrl(rawAvatar, matched?.updatedAt || rawAvatar),
        updatedAt: matched?.updatedAt || '',
        isOnMessageCo: Boolean(matched),
        isOnline: matched?.isOnline || false,
        lastSeen: matched?.lastSeen || null,
        publicKey: matched?.publicKey || '',
        about: matched?.about || '',
        statusText: matched
          ? matched.isOnline
            ? 'Online'
            : 'Available on MessageCo'
          : 'Not on MessageCo',
      };
    });

    if (Platform.OS === 'web') {
      setContactsList(verifiedManual);
      setIsLoading(false);
      return;
    }

    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        setContactsList(verifiedManual);
        setIsLoading(false);
        return;
      }

      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });

      const formatted = [...verifiedManual];
      const seenKeys = new Set(verifiedManual.map((c) => c.normKey));

      (data || []).forEach((item, idx) => {
        try {
          const primaryPhone =
            item?.phoneNumbers && item.phoneNumbers.length > 0
              ? item.phoneNumbers[0]?.number || ''
              : '';
          const normKey = normalizePhoneKey(primaryPhone);
          const displayName =
            (item?.name || '').trim() || primaryPhone || 'Contact';

          if (!primaryPhone && !item?.name) return;

          const dedupKey = normKey || `${displayName.toLowerCase()}_${idx}`;
          if (seenKeys.has(dedupKey)) return;
          seenKeys.add(dedupKey);

          const matchedBackendUser = normKey ? backendMap.get(normKey) : null;
          const isOnMessageCo = Boolean(matchedBackendUser);
          const rawAvatar = matchedBackendUser?.avatar || '';

          formatted.push({
            id: matchedBackendUser?._id || item?.id || `dev_cnt_${idx}`,
            backendUserId: matchedBackendUser?._id || null,
            name: displayName,
            phone: primaryPhone || 'No number',
            normKey,
            avatar: rawAvatar,
            avatarUri: resolveAvatarUrl(
              rawAvatar,
              matchedBackendUser?.updatedAt || rawAvatar
            ),
            updatedAt: matchedBackendUser?.updatedAt || '',
            isOnMessageCo,
            isOnline: matchedBackendUser?.isOnline || false,
            lastSeen: matchedBackendUser?.lastSeen || null,
            publicKey: matchedBackendUser?.publicKey || '',
            about: matchedBackendUser?.about || '',
            statusText: isOnMessageCo
              ? matchedBackendUser?.isOnline
                ? 'Online'
                : 'Available on MessageCo'
              : 'Not on MessageCo',
          });
        } catch (itemErr) {
          console.log('Skipping malformed contact item:', itemErr);
        }
      });

      setContactsList(formatted);
    } catch (err) {
      console.error('Contacts load error:', err);
      setContactsList(verifiedManual);
    } finally {
      setIsLoading(false);
    }
  }, [fetchBackendUsers, savedStorageKey]);

  useEffect(() => {
    loadDeviceContacts();
  }, [loadDeviceContacts]);

  // Live sync when any contact updates their profile DP, name, or online status
  useEffect(() => {
    const handleProfileUpdated = ({ userId, name, about, avatar }) => {
      const uid = String(userId || '');
      if (!uid) return;
      const version = Date.now();

      setBrokenAvatarIds((prev) => {
        if (!prev[uid]) return prev;
        const copy = { ...prev };
        delete copy[uid];
        return copy;
      });

      setContactsList((prev) =>
        prev.map((c) => {
          if (String(c.backendUserId || c.id) !== uid) return c;
          const nextRawAvatar =
            typeof avatar === 'string' ? avatar : c.avatar || '';
          return {
            ...c,
            name: name || c.name,
            about: typeof about === 'string' ? about : c.about,
            avatar: nextRawAvatar,
            avatarUri: resolveAvatarUrl(nextRawAvatar, version),
          };
        })
      );
    };

    const handleStatusChange = ({ userId, isOnline, lastSeen }) => {
      const uid = String(userId || '');
      if (!uid) return;
      setContactsList((prev) =>
        prev.map((c) =>
          String(c.backendUserId || c.id) === uid
            ? {
                ...c,
                isOnline: Boolean(isOnline),
                lastSeen: lastSeen || c.lastSeen,
              }
            : c
        )
      );
    };

    socket.on('profile_updated', handleProfileUpdated);
    socket.on('user_status_change', handleStatusChange);

    return () => {
      socket.off('profile_updated', handleProfileUpdated);
      socket.off('user_status_change', handleStatusChange);
    };
  }, []);

  const handleSaveNewContact = async () => {
    const cleanName = newName.trim();
    const cleanPhone = newPhone.trim();
    const normKey = normalizePhoneKey(cleanPhone);

    if (!cleanName || normKey.length < 10) {
      showNotice(
        'Invalid Input',
        'Please enter a valid name and 10-digit phone number.'
      );
      return;
    }

    setIsSavingContact(true);
    let savedId = `added_${Date.now()}`;

    try {
      const latestMap = await fetchBackendUsers();
      const matchedBackendUser = latestMap.get(normKey);

      if (Platform.OS !== 'web' && !permissionDenied) {
        try {
          const contactPayload = {
            [Contacts.Fields.FirstName]: cleanName,
            [Contacts.Fields.PhoneNumbers]: [
              {
                label: 'mobile',
                number: cleanPhone,
              },
            ],
          };
          const createdId = await Contacts.addContactAsync(contactPayload);
          if (createdId) savedId = createdId;
        } catch (deviceErr) {
          console.log('Device contact save skipped:', deviceErr);
        }
      }

      const isOnMessageCo = Boolean(matchedBackendUser);
      const rawAvatar = matchedBackendUser?.avatar || '';
      const addedEntry = {
        id: matchedBackendUser?._id || savedId,
        backendUserId: matchedBackendUser?._id || null,
        name: cleanName,
        phone: matchedBackendUser?.phone || cleanPhone,
        normKey,
        avatar: rawAvatar,
        avatarUri: resolveAvatarUrl(
          rawAvatar,
          matchedBackendUser?.updatedAt || rawAvatar
        ),
        updatedAt: matchedBackendUser?.updatedAt || '',
        isOnMessageCo,
        isOnline: matchedBackendUser?.isOnline || false,
        lastSeen: matchedBackendUser?.lastSeen || null,
        publicKey: matchedBackendUser?.publicKey || '',
        about: matchedBackendUser?.about || '',
        statusText: isOnMessageCo
          ? matchedBackendUser?.isOnline
            ? 'Online'
            : 'Available on MessageCo'
          : 'Not on MessageCo',
      };

      // Persist manually added contact in AsyncStorage
      if (savedStorageKey) {
        try {
          const rawExisting = await AsyncStorage.getItem(savedStorageKey);
          const existingManual = rawExisting ? JSON.parse(rawExisting) : [];
          const updatedManual = [
            addedEntry,
            ...existingManual.filter((c) => c.normKey !== normKey),
          ];
          await AsyncStorage.setItem(
            savedStorageKey,
            JSON.stringify(updatedManual)
          );
        } catch (storageErr) {
          console.log('Failed to persist manual contact:', storageErr);
        }
      }

      setContactsList((prev) => {
        const filtered = prev.filter((item) => item.normKey !== normKey);
        return [addedEntry, ...filtered];
      });
      setNewName('');
      setNewPhone('');
      setIsAddModalOpen(false);
    } catch (err) {
      console.error('Add contact error:', err);
      showNotice('Error', 'Could not save contact.');
    } finally {
      setIsSavingContact(false);
    }
  };

  const handleInviteContact = async (person) => {
    const inviteMessage = `Hey ${person.name}, join me on MessageCo!`;
    try {
      await Share.share({
        message: inviteMessage,
      });
    } catch (err) {
      if (Platform.OS === 'web') {
        window.alert(inviteMessage);
      } else {
        Alert.alert('Invite', inviteMessage);
      }
    }
  };

  const handleStartChatWithContact = (person) => {
    if (typeof onOpenChat === 'function') {
      onOpenChat({
        id: person.backendUserId || person.id,
        backendUserId: person.backendUserId || person.id,
        name: person.name,
        phone: person.phone,
        avatar: person.avatar || '',
        avatarUri:
          person.avatarUri ||
          resolveAvatarUrl(person.avatar, person.updatedAt || ''),
        isOnline: person.isOnline || false,
        lastSeen: person.lastSeen || null,
        publicKey: person.publicKey || '',
        isGroup: false,
      });
    }
  };

  const trimmedQuery = searchQuery.trim();
  const normalizedSearchDigits = trimmedQuery.replace(/\D/g, '');
  const looksLikeDirectNumber =
    normalizedSearchDigits.length >= 6 &&
    trimmedQuery.replace(/[\s+\-()]/g, '').length ===
      normalizedSearchDigits.length;

  const matchedDirectUser = useMemo(() => {
    if (!looksLikeDirectNumber) return null;
    const normQ = normalizePhoneKey(trimmedQuery);
    return registeredUsersMap.get(normQ) || null;
  }, [looksLikeDirectNumber, trimmedQuery, registeredUsersMap]);

  const filteredContacts = useMemo(() => {
    if (!trimmedQuery) return contactsList;
    const lowerQ = trimmedQuery.toLowerCase();
    const normQ = normalizePhoneKey(trimmedQuery);

    return contactsList.filter((c) => {
      const nameMatch = (c.name || '').toLowerCase().includes(lowerQ);
      const phoneMatch =
        (c.phone || '').toLowerCase().includes(lowerQ) ||
        (normQ && c.normKey && c.normKey.includes(normQ));
      return nameMatch || phoneMatch;
    });
  }, [contactsList, trimmedQuery]);

  const onMessageCoContacts = useMemo(
    () => filteredContacts.filter((c) => c.isOnMessageCo),
    [filteredContacts]
  );

  const inviteContacts = useMemo(
    () => filteredContacts.filter((c) => !c.isOnMessageCo),
    [filteredContacts]
  );

  const canSaveNewContact =
    newName.trim().length > 0 && normalizePhoneKey(newPhone).length >= 10;

  const renderContactRow = (person) => {
    const resolvedDp =
      person.isOnMessageCo && !brokenAvatarIds[person.id]
        ? person.avatarUri ||
          resolveAvatarUrl(person.avatar, person.updatedAt || person.avatar)
        : null;

    return (
      <View
        key={person.id}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 22,
          overflow: 'hidden',
          backgroundColor: glassSurfaceBg,
          borderWidth: 1.2,
          borderColor: glassOuterStroke,
          gap: 12,
          ...(Platform.OS === 'web' && {
            backdropFilter: 'blur(24px) saturate(190%)',
            WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          }),
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 18,
            right: 18,
            height: 1.2,
            backgroundColor: isDarkMode
              ? 'rgba(255, 255, 255, 0.32)'
              : '#FFFFFF',
          }}
        />

        <Pressable
          onPress={() =>
            person.isOnMessageCo
              ? handleStartChatWithContact(person)
              : handleInviteContact(person)
          }
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            ...(Platform.OS === 'web' && { cursor: 'pointer' }),
          }}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassPillBg,
              borderWidth: 1.2,
              borderColor: glassBorder,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(18px) saturate(200%)',
                WebkitBackdropFilter: 'blur(18px) saturate(200%)',
              }),
            }}
          >
            {resolvedDp ? (
              <Image
                key={resolvedDp}
                source={{ uri: resolvedDp }}
                style={{ width: 42, height: 42, borderRadius: 21 }}
                resizeMode="cover"
                onError={() =>
                  setBrokenAvatarIds((prev) => ({ ...prev, [person.id]: true }))
                }
              />
            ) : (
              <Text
                style={{
                  fontSize: 16,
                  fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                  fontWeight: fontsLoaded ? undefined : '700',
                  color: textPrimary,
                }}
              >
                {person.name.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 15.5,
                fontWeight: '700',
                color: textPrimary,
                letterSpacing: -0.2,
              }}
            >
              {person.name}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 12,
                fontWeight: '500',
                color: person.isOnline ? '#22C55E' : textSecondary,
                marginTop: 2,
              }}
            >
              {person.isOnline ? 'Online' : person.phone}
            </Text>
          </View>
        </Pressable>

        {person.isOnMessageCo ? (
          <Pressable
            onPress={() => handleStartChatWithContact(person)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: glassPillBg,
              borderWidth: 1.2,
              borderColor: glassBorder,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(16px) saturate(190%)',
                WebkitBackdropFilter: 'blur(16px) saturate(190%)',
                cursor: 'pointer',
              }),
            }}
          >
            <Text
              style={{ fontSize: 12.5, fontWeight: '700', color: textPrimary }}
            >
              Chat
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => handleInviteContact(person)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: glassPillBg,
              borderWidth: 1.2,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(16px) saturate(190%)',
                WebkitBackdropFilter: 'blur(16px) saturate(190%)',
                cursor: 'pointer',
              }),
            }}
          >
            <Text
              style={{ fontSize: 12.5, fontWeight: '700', color: textSecondary }}
            >
              Invite
            </Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Header */}
      <View
        style={{
          paddingTop: Platform.OS === 'web' ? 18 : 54,
          paddingHorizontal: 16,
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 27,
              fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
              fontWeight: fontsLoaded ? undefined : '800',
              color: textPrimary,
              letterSpacing: -0.4,
            }}
          >
            Contacts
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 12.5,
              fontWeight: '500',
              color: textSecondary,
              marginTop: 4,
            }}
          >
            {`${onMessageCoContacts.length} on MessageCo • ${contactsList.length} contacts`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => {
              setNewName(looksLikeDirectNumber ? '' : trimmedQuery);
              setNewPhone(looksLikeDirectNumber ? trimmedQuery : '');
              setIsAddModalOpen(true);
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.2,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <Feather name="user-plus" size={17} color={textPrimary} />
          </Pressable>

          <Pressable
            onPress={loadDeviceContacts}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.2,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <Feather name="refresh-cw" size={17} color={textPrimary} />
          </Pressable>

          {typeof onNewGroup === 'function' && (
            <Pressable
              onPress={onNewGroup}
              style={{
                height: 40,
                paddingHorizontal: 14,
                borderRadius: 20,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.2,
                borderColor: glassOuterStroke,
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Ionicons name="people-outline" size={17} color={textPrimary} />
              <Text
                style={{ fontSize: 13, fontWeight: '700', color: textPrimary }}
              >
                Group
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Search by Name or Phone Number */}
      <View style={{ paddingHorizontal: 16, marginBottom: 14 }}>
        <View
          style={{
            height: 44,
            borderRadius: 22,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: glassSurfaceBg,
            borderWidth: 1.2,
            borderColor: glassOuterStroke,
          }}
        >
          <Feather name="search" size={17} color={textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search name or phone number..."
            placeholderTextColor={textSecondary}
            keyboardType="default"
            style={{
              flex: 1,
              fontSize: 15,
              color: textPrimary,
              ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
            }}
          />
          {trimmedQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Feather name="x" size={16} color={textSecondary} />
            </Pressable>
          )}
        </View>

        {looksLikeDirectNumber && (
          <View
            style={{
              marginTop: 10,
              padding: 12,
              borderRadius: 20,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.2,
              borderColor: glassOuterStroke,
            }}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text
                style={{ fontSize: 14, fontWeight: '700', color: textPrimary }}
              >
                {matchedDirectUser
                  ? `${matchedDirectUser.name} (${trimmedQuery})`
                  : trimmedQuery}
              </Text>
              <Text
                style={{
                  fontSize: 11.5,
                  color: matchedDirectUser ? '#22C55E' : textSecondary,
                }}
              >
                {matchedDirectUser
                  ? 'Registered on MessageCo'
                  : 'Save contact, chat directly, or invite'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                onPress={() => {
                  setNewName(matchedDirectUser?.name || '');
                  setNewPhone(trimmedQuery);
                  setIsAddModalOpen(true);
                }}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: glassPillBg,
                  borderWidth: 1.2,
                  borderColor: glassOuterStroke,
                }}
              >
                <Text
                  style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}
                >
                  Save
                </Text>
              </Pressable>

              {matchedDirectUser ? (
                <Pressable
                  onPress={() =>
                    handleStartChatWithContact({
                      id: matchedDirectUser._id,
                      backendUserId: matchedDirectUser._id,
                      name: matchedDirectUser.name,
                      phone: matchedDirectUser.phone,
                      avatar: matchedDirectUser.avatar || '',
                      avatarUri: resolveAvatarUrl(
                        matchedDirectUser.avatar,
                        matchedDirectUser.updatedAt || ''
                      ),
                      isOnline: matchedDirectUser.isOnline,
                      lastSeen: matchedDirectUser.lastSeen,
                      publicKey: matchedDirectUser.publicKey,
                      isOnMessageCo: true,
                    })
                  }
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: glassPillBg,
                    borderWidth: 1.2,
                    borderColor: glassBorder,
                  }}
                >
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}
                  >
                    Chat
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() =>
                    handleInviteContact({
                      name: trimmedQuery,
                      phone: trimmedQuery,
                    })
                  }
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: glassPillBg,
                    borderWidth: 1.2,
                    borderColor: glassOuterStroke,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: textSecondary,
                    }}
                  >
                    Invite
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        )}
      </View>

      {isLoading ? (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <ActivityIndicator size="small" color={saffronAccent} />
          <Text style={{ fontSize: 13.5, color: textSecondary }}>
            Syncing contacts...
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: 110,
            gap: 18,
          }}
        >
          {onMessageCoContacts.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: textPrimary,
                  paddingLeft: 4,
                }}
              >
                On MessageCo ({onMessageCoContacts.length})
              </Text>
              <View style={{ gap: 8 }}>
                {onMessageCoContacts.map(renderContactRow)}
              </View>
            </View>
          )}

          {inviteContacts.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: textSecondary,
                  paddingLeft: 4,
                }}
              >
                Invite to MessageCo ({inviteContacts.length})
              </Text>
              <View style={{ gap: 8 }}>
                {inviteContacts.map(renderContactRow)}
              </View>
            </View>
          )}

          {filteredContacts.length === 0 && !looksLikeDirectNumber && (
            <View style={{ alignItems: 'center', paddingVertical: 50 }}>
              <Text style={{ fontSize: 14, color: textSecondary }}>
                No saved contacts yet. Tap + to add a contact.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* iMessage-Style Liquid Glass New Contact Sheet */}
      <Modal
        visible={isAddModalOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsAddModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            onPress={() => setIsAddModalOpen(false)}
            style={{
              flex: 1,
              backgroundColor: isDarkMode
                ? 'rgba(0, 0, 0, 0.68)'
                : 'rgba(15, 23, 42, 0.34)',
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingHorizontal: 12,
              paddingBottom: Platform.OS === 'web' ? 20 : 26,
            }}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{ width: '100%', maxWidth: 410 }}
            >
              <MotiView
                from={{ opacity: 0.4, translateY: 240, scale: 0.97 }}
                animate={{ opacity: 1, translateY: 0, scale: 1 }}
                transition={{ type: 'timing', duration: 220 }}
                style={{
                  width: '100%',
                  borderRadius: 32,
                  overflow: 'hidden',
                  paddingTop: 10,
                  paddingBottom: 22,
                  paddingHorizontal: 18,
                  backgroundColor: isDarkMode
                    ? 'rgba(22, 22, 28, 0.94)'
                    : 'rgba(248, 247, 244, 0.96)',
                  borderWidth: 1.4,
                  borderColor: glassBorder,
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 18 },
                  shadowOpacity: isDarkMode ? 0.78 : 0.18,
                  shadowRadius: 30,
                  elevation: 18,
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(34px) saturate(210%)',
                    WebkitBackdropFilter: 'blur(34px) saturate(210%)',
                    boxShadow: isDarkMode
                      ? 'inset 0 1.5px 2px rgba(255,255,255,0.40), 0 22px 44px rgba(0,0,0,0.82)'
                      : 'inset 0 2px 2.5px #FFFFFF, 0 18px 40px rgba(15,23,42,0.16)',
                  }),
                }}
              >
                {/* Grab Handle */}
                <View style={{ alignItems: 'center', marginBottom: 12 }}>
                  <View
                    style={{
                      width: 38,
                      height: 4.5,
                      borderRadius: 2.5,
                      backgroundColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.24)'
                        : 'rgba(15, 23, 42, 0.16)',
                    }}
                  />
                </View>

                {/* Top Bar: Cancel | New Contact | Done */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 18,
                  }}
                >
                  <Pressable
                    onPress={() => setIsAddModalOpen(false)}
                    hitSlop={10}
                    style={{
                      paddingVertical: 4,
                      paddingHorizontal: 4,
                      ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '600',
                        color: saffronAccent,
                      }}
                    >
                      Cancel
                    </Text>
                  </Pressable>

                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: '800',
                      color: textPrimary,
                      letterSpacing: -0.2,
                    }}
                  >
                    New Contact
                  </Text>

                  <Pressable
                    onPress={handleSaveNewContact}
                    disabled={!canSaveNewContact || isSavingContact}
                    hitSlop={10}
                    style={{
                      paddingVertical: 4,
                      paddingHorizontal: 4,
                      ...(Platform.OS === 'web' && {
                        cursor: canSaveNewContact ? 'pointer' : 'default',
                      }),
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '700',
                        color: canSaveNewContact
                          ? saffronAccent
                          : textSecondary,
                      }}
                    >
                      {isSavingContact ? 'Saving' : 'Done'}
                    </Text>
                  </Pressable>
                </View>

                {/* Live Liquid Glass Monogram Avatar Preview */}
                <View style={{ alignItems: 'center', marginBottom: 20 }}>
                  <View
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: 39,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: glassPillBg,
                      borderWidth: 1.5,
                      borderColor: glassBorder,
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 8 },
                      shadowOpacity: isDarkMode ? 0.45 : 0.08,
                      shadowRadius: 16,
                      elevation: 6,
                    }}
                  >
                    {newName.trim().length > 0 ? (
                      <Text
                        style={{
                          fontSize: 31,
                          fontFamily: fontsLoaded
                            ? 'Quicksand_700Bold'
                            : undefined,
                          fontWeight: fontsLoaded ? undefined : '700',
                          color: textPrimary,
                        }}
                      >
                        {newName.trim().charAt(0).toUpperCase()}
                      </Text>
                    ) : (
                      <Ionicons
                        name="person"
                        size={34}
                        color={textSecondary}
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '500',
                      color: textSecondary,
                      marginTop: 8,
                    }}
                  >
                    Saves to phone contacts & MessageCo
                  </Text>
                </View>

                {/* Form Card */}
                <View
                  style={{
                    borderRadius: 22,
                    overflow: 'hidden',
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.07)'
                      : '#FFFFFF',
                    borderWidth: 1.2,
                    borderColor: glassOuterStroke,
                  }}
                >
                  {/* Name Field Row */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 14,
                      height: 52,
                      gap: 12,
                      borderBottomWidth: 0.8,
                      borderBottomColor: glassOuterStroke,
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255, 149, 0, 0.14)',
                      }}
                    >
                      <Ionicons
                        name="person-outline"
                        size={17}
                        color={saffronAccent}
                      />
                    </View>

                    <TextInput
                      value={newName}
                      onChangeText={setNewName}
                      placeholder="Full name"
                      placeholderTextColor={textSecondary}
                      autoCapitalize="words"
                      style={{
                        flex: 1,
                        fontSize: 15.5,
                        fontWeight: '500',
                        color: textPrimary,
                        ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                      }}
                    />

                    {newName.length > 0 && (
                      <Pressable onPress={() => setNewName('')} hitSlop={8}>
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={textSecondary}
                        />
                      </Pressable>
                    )}
                  </View>

                  {/* Phone Field Row */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 14,
                      height: 52,
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(34, 197, 94, 0.14)',
                      }}
                    >
                      <Ionicons
                        name="call-outline"
                        size={17}
                        color="#22C55E"
                      />
                    </View>

                    <TextInput
                      value={newPhone}
                      onChangeText={setNewPhone}
                      placeholder="Mobile number (+91 ...)"
                      placeholderTextColor={textSecondary}
                      keyboardType="phone-pad"
                      style={{
                        flex: 1,
                        fontSize: 15.5,
                        fontWeight: '500',
                        color: textPrimary,
                        ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                      }}
                    />

                    {newPhone.length > 0 && (
                      <Pressable onPress={() => setNewPhone('')} hitSlop={8}>
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={textSecondary}
                        />
                      </Pressable>
                    )}
                  </View>
                </View>

                {/* Save Button */}
                <Pressable
                  onPress={handleSaveNewContact}
                  disabled={!canSaveNewContact || isSavingContact}
                  style={{
                    marginTop: 18,
                    height: 48,
                    borderRadius: 24,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 8,
                    backgroundColor: canSaveNewContact
                      ? saffronAccent
                      : glassPillBg,
                    borderWidth: 1.2,
                    borderColor: canSaveNewContact
                      ? 'rgba(255, 224, 178, 0.65)'
                      : glassOuterStroke,
                    ...(Platform.OS === 'web' && {
                      cursor: canSaveNewContact ? 'pointer' : 'default',
                    }),
                  }}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={19}
                    color={canSaveNewContact ? '#FFFFFF' : textSecondary}
                  />
                  <Text
                    style={{
                      fontSize: 15.5,
                      fontWeight: '700',
                      color: canSaveNewContact ? '#FFFFFF' : textSecondary,
                    }}
                  >
                    {isSavingContact ? 'Saving Contact...' : 'Save Contact'}
                  </Text>
                </Pressable>
              </MotiView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
