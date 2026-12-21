import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  Image,
  Modal,
  ScrollView,
  Linking,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import { API_BASE_URL } from '../config/api';

function resolveMediaUrl(rawUri, cacheKey = '') {
  if (!rawUri) return null;
  const normalized = String(rawUri).replace(/\\/g, '/').trim();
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

function normalizeId(raw) {
  if (!raw) return '';
  if (typeof raw === 'object') {
    return String(raw._id || raw.id || '');
  }
  return String(raw).replace(/^(chat_|group_)/, '');
}

// Theme-matched Liquid Glass Admin Pill Badge (text only, no shield icon)
function LiquidGlassAdminBadge({ isDarkMode, textPrimary }) {
  return (
    <View
      style={{
        paddingHorizontal: 9,
        paddingVertical: 3.5,
        borderRadius: 999,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(15, 23, 42, 0.06)',
        borderWidth: 1,
        borderColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.24)'
          : 'rgba(15, 23, 42, 0.12)',
      }}
    >
      <Text
        style={{
          fontSize: 11,
          fontWeight: '700',
          color: isDarkMode ? '#F1F5F9' : textPrimary,
          letterSpacing: 0.2,
        }}
      >
        Admin
      </Text>
    </View>
  );
}

// Theme-matched Liquid Glass toggle switch for group settings
function GlassToggle({ value, onToggle, isDarkMode, disabled = false }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onToggle}
      style={{
        width: 50,
        height: 30,
        borderRadius: 15,
        padding: 3,
        justifyContent: 'center',
        opacity: disabled ? 0.55 : 1,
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
        ...(Platform.OS === 'web' && {
          cursor: disabled ? 'default' : 'pointer',
        }),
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

export default function ContactProfileModal({
  visible,
  contact,
  currentUser,
  messages = [],
  themeMode = 'system',
  isMuted = false,
  isBlocked = false,
  onClose,
  onPressMessage,
  onPressVoice,
  onToggleMute,
  onClearChat,
  onToggleBlock,
  onGroupUpdated,
  onGroupLeft,
  onOpenImagePreview,
  onOpenVideoPreview,
  onDownloadDocument,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const { width } = useWindowDimensions();

  const [fontsLoaded] = useFonts({
    Quicksand_700Bold,
  });

  const [isClosing, setIsClosing] = useState(false);
  const [viewMode, setViewMode] = useState('profile'); // 'profile' | 'shared' | 'settings'
  const [sharedTab, setSharedTab] = useState('media'); // 'media' | 'docs' | 'links'
  const [isAvatarZoomed, setIsAvatarZoomed] = useState(false);

  // Group members, settings, DP upload, and long-press action card state
  const [groupDoc, setGroupDoc] = useState(null);
  const [selectedMemberForMenu, setSelectedMemberForMenu] = useState(null);
  const [isMemberActionLoading, setIsMemberActionLoading] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const groupId = contact?.isGroup
    ? normalizeId(contact?.groupId || contact?.backendGroupId || contact?.id)
    : '';
  const myUserId = normalizeId(currentUser?._id || currentUser?.id);

  useEffect(() => {
    if (visible) {
      setIsClosing(false);
      setViewMode('profile');
      setSharedTab('media');
      setIsAvatarZoomed(false);
      setSelectedMemberForMenu(null);
    }
  }, [visible, contact]);

  useEffect(() => {
    let active = true;
    const loadGroupDetails = async () => {
      if (!visible || !contact?.isGroup || !groupId) {
        setGroupDoc(null);
        return;
      }

      const initialMembers = Array.isArray(contact.members)
        ? contact.members
        : Array.isArray(contact.participants)
        ? contact.participants
        : [];
      const initialAdmins = Array.isArray(contact.admins) ? contact.admins : [];
      if (active) {
        setGroupDoc({
          _id: groupId,
          name: contact.name,
          description: contact.description || '',
          avatar: contact.avatar || '',
          updatedAt: contact.updatedAt || '',
          members: initialMembers,
          admins: initialAdmins,
          settings: contact.settings || {
            addReactions: true,
            approveParticipants: false,
            sendMessages: true,
            pinMessages: false,
            editGroupInfo: true,
          },
        });
      }

      if (!currentUser?.token || !/^[a-fA-F0-9]{24}$/.test(groupId)) return;

      try {
        const res = await fetch(`${API_BASE_URL}/api/groups/${groupId}`, {
          headers: { Authorization: `Bearer ${currentUser.token}` },
        });
        if (res.ok && active) {
          const fresh = await res.json();
          setGroupDoc(fresh);
        }
      } catch (err) {
        console.error('Failed to load group details:', err);
      }
    };

    loadGroupDetails();
    return () => {
      active = false;
    };
  }, [visible, contact, groupId, currentUser?.token]);

  const { mediaItems, docItems, linkItems } = useMemo(() => {
    const media = [];
    const docs = [];
    const links = [];
    const urlRegex = /(https?:\/\/[^\s]+)/gi;

    (messages || []).forEach((msg) => {
      if (msg.isDeletedForEveryone || msg.type === 'deleted') return;

      if (msg.type === 'image' && msg.imageUri) {
        media.push({
          id: msg.id,
          kind: 'image',
          uri: resolveMediaUrl(msg.imageUri),
          time: msg.time || '',
        });
      } else if (msg.type === 'video' && msg.videoUri) {
        media.push({
          id: msg.id,
          kind: 'video',
          uri: resolveMediaUrl(msg.videoUri),
          fileName: msg.fileName || 'Video',
          time: msg.time || '',
          rawMsg: msg,
        });
      } else if (msg.type === 'document' && msg.fileUri) {
        docs.push({
          id: msg.id,
          fileUri: resolveMediaUrl(msg.fileUri),
          fileName: msg.fileName || 'Document',
          fileSize: msg.fileSize || 'File',
          time: msg.time || '',
        });
      } else if (msg.type === 'location' && msg.mapsUrl) {
        links.push({
          id: msg.id,
          url: msg.mapsUrl,
          label: msg.subtitle || 'Shared Location',
          time: msg.time || '',
        });
      } else if (msg.text) {
        const foundUrls = msg.text.match(urlRegex);
        if (foundUrls) {
          foundUrls.forEach((url, idx) => {
            links.push({
              id: `${msg.id}_link_${idx}`,
              url,
              label: msg.text,
              time: msg.time || '',
            });
          });
        }
      }
    });

    return {
      mediaItems: media.reverse(),
      docItems: docs.reverse(),
      linkItems: links.reverse(),
    };
  }, [messages]);

  if (!contact) return null;

  const handleAnimatedClose = (afterCloseCallback) => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      if (typeof onClose === 'function') onClose();
      if (typeof afterCloseCallback === 'function') afterCloseCallback();
    }, 230);
  };

  const bgColor = isDarkMode ? '#000000' : '#F3F2EE';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#A1A1AA' : '#475569';
  const dividerColor = isDarkMode
    ? 'rgba(255, 255, 255, 0.13)'
    : 'rgba(15, 23, 42, 0.08)';
  const cardItemBg = isDarkMode ? 'rgba(255, 255, 255, 0.10)' : '#FFFFFF';
  const cardItemBorder = isDarkMode
    ? 'rgba(255, 255, 255, 0.20)'
    : 'rgba(15, 23, 42, 0.08)';
  const saffronAccent = '#FF9500';

  const sheetWidth = Math.min(width - 20, 410);
  const horizontalInnerPadding = 18;
  const pillGap = 10;
  const actionPillWidth = Math.floor(
    (sheetWidth - horizontalInnerPadding * 2 - pillGap * 2) / 3
  );

  const gridPadding = 14;
  const gridGap = 6;
  const threeColTileSize = Math.floor(
    (width - gridPadding * 2 - gridGap * 2) / 3
  );

  const rawMembers =
    groupDoc?.members || contact.members || contact.participants || [];
  const rawAdmins = groupDoc?.admins || contact.admins || [];
  const adminIdSet = new Set(rawAdmins.map((a) => normalizeId(a)));

  const normalizedMembers = rawMembers.map((m, idx) => {
    const isObj = m && typeof m === 'object';
    const mid = normalizeId(isObj ? m._id || m.id : m) || `m_${idx}`;
    return {
      id: mid,
      name: isObj
        ? m.name || m.phone || 'Member'
        : mid === myUserId
        ? currentUser?.name || 'You'
        : 'Member',
      phone: isObj ? m.phone || '' : '',
      avatarUri: isObj
        ? resolveMediaUrl(m.avatar || m.avatarUri, m.updatedAt || '')
        : null,
      isAdmin: adminIdSet.has(mid),
      isMe: mid === myUserId,
    };
  });

  const amIAdmin = myUserId
    ? adminIdSet.has(myUserId)
    : Boolean(contact.isAdmin);

  const groupSettings = {
    addReactions: true,
    approveParticipants: false,
    sendMessages: true,
    pinMessages: false,
    editGroupInfo: true,
    ...(groupDoc?.settings || contact.settings || {}),
  };

  const canEditGroupAvatar =
    contact.isGroup && (amIAdmin || Boolean(groupSettings.editGroupInfo));

  const handleChangeGroupAvatar = async () => {
    if (!contact?.isGroup || !groupId || isUploadingAvatar) return;
    if (!canEditGroupAvatar) {
      Alert.alert(
        'Permission denied',
        'Only group admins can change the group DP right now.'
      );
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets?.[0]?.uri) return;

    const asset = picked.assets[0];
    setIsUploadingAvatar(true);
    let uploadedPath = asset.uri;

    try {
      if (currentUser?.token && /^[a-fA-F0-9]{24}$/.test(groupId)) {
        const fileRes = await fetch(asset.uri);
        const blob = await fileRes.blob();
        const uploadRes = await fetch(`${API_BASE_URL}/api/upload-binary`, {
          method: 'POST',
          headers: {
            'Content-Type': asset.mimeType || 'image/jpeg',
            'x-file-name': asset.fileName || `group_${groupId}.jpg`,
          },
          body: blob,
        });
        if (uploadRes.ok) {
          const uploadedJson = await uploadRes.json();
          uploadedPath = uploadedJson.filePath || uploadedPath;
        }

        const patchRes = await fetch(`${API_BASE_URL}/api/groups/${groupId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentUser.token}`,
          },
          body: JSON.stringify({ avatar: uploadedPath }),
        });
        if (patchRes.ok) {
          const updated = await patchRes.json();
          setGroupDoc(updated);
          if (typeof onGroupUpdated === 'function') onGroupUpdated(updated);
          return;
        }
      }

      const fallbackDoc = {
        ...(groupDoc || contact),
        _id: groupId,
        avatar: uploadedPath,
        updatedAt: new Date().toISOString(),
      };
      setGroupDoc(fallbackDoc);
      if (typeof onGroupUpdated === 'function') onGroupUpdated(fallbackDoc);
    } catch (err) {
      console.error('Group DP upload failed:', err);
      Alert.alert('Upload failed', 'Could not update the group DP.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleToggleGroupSetting = async (key) => {
    if (!amIAdmin || isSavingSettings) return;
    const nextSettings = { ...groupSettings, [key]: !groupSettings[key] };
    setGroupDoc((prev) => ({ ...(prev || {}), settings: nextSettings }));

    if (!currentUser?.token || !/^[a-fA-F0-9]{24}$/.test(groupId)) {
      if (typeof onGroupUpdated === 'function') {
        onGroupUpdated({
          ...(groupDoc || contact),
          _id: groupId,
          settings: nextSettings,
        });
      }
      return;
    }

    setIsSavingSettings(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/groups/${groupId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify({ settings: nextSettings }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGroupDoc(updated);
        if (typeof onGroupUpdated === 'function') onGroupUpdated(updated);
      }
    } catch (err) {
      console.error('Update group settings failed:', err);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleRemoveOrLeaveMember = async (member) => {
    if (!member || isMemberActionLoading) return;
    const isSelf = member.isMe;
    setIsMemberActionLoading(true);
    try {
      if (
        currentUser?.token &&
        /^[a-fA-F0-9]{24}$/.test(groupId) &&
        /^[a-fA-F0-9]{24}$/.test(member.id)
      ) {
        const res = await fetch(
          `${API_BASE_URL}/api/groups/${groupId}/members/${member.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${currentUser.token}` },
          }
        );
        if (res.ok) {
          const updatedGroup = await res.json();
          setGroupDoc(updatedGroup);
          setSelectedMemberForMenu(null);
          if (isSelf) {
            handleAnimatedClose(() => {
              if (typeof onGroupLeft === 'function') onGroupLeft(groupId);
            });
          } else if (typeof onGroupUpdated === 'function') {
            onGroupUpdated(updatedGroup);
          }
          return;
        }
        const errJson = await res.json().catch(() => ({}));
        Alert.alert(
          'Action failed',
          errJson.message || 'Admin permission required.'
        );
        return;
      }

      setGroupDoc((prev) => {
        const base = prev || {
          _id: groupId,
          members: rawMembers,
          admins: rawAdmins,
        };
        const nextMembers = (base.members || []).filter(
          (m) => normalizeId(m) !== member.id
        );
        const nextAdmins = (base.admins || []).filter(
          (a) => normalizeId(a) !== member.id
        );
        const updated = { ...base, members: nextMembers, admins: nextAdmins };
        if (typeof onGroupUpdated === 'function') onGroupUpdated(updated);
        return updated;
      });
      setSelectedMemberForMenu(null);
      if (isSelf) {
        handleAnimatedClose(() => {
          if (typeof onGroupLeft === 'function') onGroupLeft(groupId);
        });
      }
    } catch (err) {
      console.error('Remove/leave member error:', err);
      Alert.alert('Error', 'Failed to update group membership.');
    } finally {
      setIsMemberActionLoading(false);
    }
  };

  const handleLeaveCurrentGroup = () => {
    if (!contact?.isGroup || !myUserId) return;
    Alert.alert(
      'Leave group',
      `Are you sure you want to leave "${contact.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () =>
            handleRemoveOrLeaveMember({
              id: myUserId,
              name: currentUser?.name || 'You',
              isMe: true,
              isAdmin: amIAdmin,
            }),
        },
      ]
    );
  };

  const handleToggleMemberAdmin = async (member) => {
    if (!member || !amIAdmin || isMemberActionLoading) return;
    const nextIsAdmin = !member.isAdmin;
    setIsMemberActionLoading(true);
    try {
      if (
        currentUser?.token &&
        /^[a-fA-F0-9]{24}$/.test(groupId) &&
        /^[a-fA-F0-9]{24}$/.test(member.id)
      ) {
        const res = await fetch(
          `${API_BASE_URL}/api/groups/${groupId}/admins/${member.id}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${currentUser.token}`,
            },
            body: JSON.stringify({ isAdmin: nextIsAdmin }),
          }
        );
        if (res.ok) {
          const updatedGroup = await res.json();
          setGroupDoc(updatedGroup);
          if (typeof onGroupUpdated === 'function') onGroupUpdated(updatedGroup);
          setSelectedMemberForMenu(null);
          return;
        }
      }

      const nextAdminIds = nextIsAdmin
        ? Array.from(new Set([...adminIdSet, member.id]))
        : Array.from(adminIdSet).filter((id) => id !== member.id);

      setGroupDoc((prev) => {
        const base = prev || {
          _id: groupId,
          members: rawMembers,
          admins: rawAdmins,
        };
        const updated = { ...base, admins: nextAdminIds };
        if (typeof onGroupUpdated === 'function') onGroupUpdated(updated);
        return updated;
      });
      setSelectedMemberForMenu(null);
    } catch (err) {
      console.error('Toggle admin error:', err);
    } finally {
      setIsMemberActionLoading(false);
    }
  };

  const quickActions = [
    {
      id: 'message',
      label: 'Message',
      icon: 'chatbubble-outline',
      active: false,
      onPress: () =>
        handleAnimatedClose(() => {
          if (typeof onPressMessage === 'function') onPressMessage(contact);
        }),
    },
    {
      id: 'voice',
      label: 'Voice',
      icon: 'mic-outline',
      active: false,
      onPress: () =>
        handleAnimatedClose(() => {
          if (typeof onPressVoice === 'function') onPressVoice(contact);
        }),
    },
    {
      id: 'mute',
      label: isMuted ? 'Muted' : 'Mute',
      icon: isMuted ? 'notifications-off' : 'notifications-outline',
      active: isMuted,
      onPress: () => {
        if (typeof onToggleMute === 'function') onToggleMute(contact);
      },
    },
  ];

  const subtitleText = contact.isGroup
    ? `${normalizedMembers.length || 1} members`
    : contact.phone ||
      contact.about ||
      contact.bio ||
      "Hello! I'm using MessageCo";

  const avatarCacheKey =
    groupDoc?.updatedAt || contact.updatedAt || groupDoc?.avatar || '';
  const resolvedContactAvatar = resolveMediaUrl(
    groupDoc?.avatar || contact.avatarUri || contact.avatar,
    avatarCacheKey
  );
  const totalSharedCount =
    mediaItems.length + docItems.length + linkItems.length;

  // FULL-SCREEN GROUP SETTINGS (LIVE ADMIN CONTROLS)
  if (viewMode === 'settings' && contact.isGroup) {
    const rows = [
      {
        key: 'addReactions',
        title: 'Add reactions',
        desc: 'Disabling reactions hides reactions and prevents members from reacting.',
      },
      {
        key: 'approveParticipants',
        title: 'Approve new participants',
        desc: 'When turned on, admins must approve anyone before joining.',
      },
      {
        key: 'sendMessages',
        title: 'Send messages',
        desc: 'Allow non-admin participants to send messages in this group.',
      },
      {
        key: 'pinMessages',
        title: 'Pin a message',
        desc: 'Allow participants to pin important messages.',
      },
      {
        key: 'editGroupInfo',
        title: 'Edit group info & icon',
        desc: 'Allow participants to update group name, description, or DP.',
      },
    ];

    return (
      <Modal
        visible={Boolean(visible)}
        transparent={false}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setViewMode('profile')}
      >
        <View style={{ flex: 1, backgroundColor: bgColor }}>
          <View
            style={{
              paddingTop: Platform.OS === 'web' ? 18 : 50,
              paddingBottom: 14,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              onPress={() => setViewMode('profile')}
              hitSlop={10}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: cardItemBg,
                borderWidth: 1.2,
                borderColor: cardItemBorder,
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="chevron-left" size={22} color={textPrimary} />
            </Pressable>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '800',
                  color: textPrimary,
                }}
              >
                Group settings
              </Text>
              <LiquidGlassAdminBadge
                isDarkMode={isDarkMode}
                textPrimary={textPrimary}
              />
            </View>

            <View style={{ width: 42 }} />
          </View>

          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 36,
              gap: 10,
            }}
          >
            {rows.map((r) => (
              <View
                key={r.key}
                style={{
                  padding: 16,
                  borderRadius: 22,
                  backgroundColor: cardItemBg,
                  borderWidth: 1.2,
                  borderColor: cardItemBorder,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '700',
                      color: textPrimary,
                    }}
                  >
                    {r.title}
                  </Text>
                  <GlassToggle
                    value={Boolean(groupSettings[r.key])}
                    disabled={!amIAdmin || isSavingSettings}
                    isDarkMode={isDarkMode}
                    onToggle={() => handleToggleGroupSetting(r.key)}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 13,
                    color: textSecondary,
                    lineHeight: 18,
                  }}
                >
                  {r.desc}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    );
  }

  // FULL-SCREEN SHARED MEDIA, DOCS & LINKS PAGE
  if (viewMode === 'shared') {
    return (
      <Modal
        visible={Boolean(visible)}
        transparent={false}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setViewMode('profile')}
      >
        <View style={{ flex: 1, backgroundColor: bgColor }}>
          <View
            style={{
              paddingTop: Platform.OS === 'web' ? 18 : 50,
              paddingBottom: 12,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              onPress={() => setViewMode('profile')}
              hitSlop={10}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: cardItemBg,
                borderWidth: 1.2,
                borderColor: cardItemBorder,
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="chevron-left" size={22} color={textPrimary} />
            </Pressable>

            <View style={{ alignItems: 'center' }}>
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: '800',
                  color: textPrimary,
                  letterSpacing: -0.2,
                }}
              >
                Shared Media & Links
              </Text>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '600',
                  color: textSecondary,
                }}
              >
                {contact.name}
              </Text>
            </View>

            <Pressable
              onPress={() => handleAnimatedClose()}
              hitSlop={10}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: cardItemBg,
                borderWidth: 1.2,
                borderColor: cardItemBorder,
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="x" size={19} color={textPrimary} />
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: gridPadding, marginBottom: 14 }}>
            <View
              style={{
                flexDirection: 'row',
                padding: 4,
                borderRadius: 18,
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(15, 23, 42, 0.06)',
                borderWidth: 1,
                borderColor: cardItemBorder,
              }}
            >
              {[
                { id: 'media', label: `Media (${mediaItems.length})` },
                { id: 'docs', label: `Docs (${docItems.length})` },
                { id: 'links', label: `Links (${linkItems.length})` },
              ].map((tab) => {
                const active = sharedTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setSharedTab(tab.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 14,
                      alignItems: 'center',
                      backgroundColor: active
                        ? isDarkMode
                          ? 'rgba(255, 255, 255, 0.18)'
                          : '#FFFFFF'
                        : 'transparent',
                      ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: active ? '700' : '600',
                        color: active ? textPrimary : textSecondary,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: gridPadding,
              paddingBottom: 40,
            }}
          >
            {sharedTab === 'media' &&
              (mediaItems.length === 0 ? (
                <View
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 120,
                    gap: 10,
                  }}
                >
                  <Ionicons
                    name="images-outline"
                    size={42}
                    color={textSecondary}
                  />
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '600',
                      color: textSecondary,
                    }}
                  >
                    No shared photos or videos yet
                  </Text>
                </View>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: gridGap,
                  }}
                >
                  {mediaItems.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        handleAnimatedClose(() => {
                          if (
                            item.kind === 'image' &&
                            typeof onOpenImagePreview === 'function'
                          ) {
                            onOpenImagePreview(item.uri);
                          } else if (
                            item.kind === 'video' &&
                            typeof onOpenVideoPreview === 'function'
                          ) {
                            onOpenVideoPreview(item.rawMsg);
                          }
                        });
                      }}
                      style={{
                        width: threeColTileSize,
                        height: threeColTileSize,
                        borderRadius: 12,
                        overflow: 'hidden',
                        backgroundColor: '#111115',
                        borderWidth: 1,
                        borderColor: cardItemBorder,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      {item.kind === 'image' ? (
                        <Image
                          source={{ uri: item.uri }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={{
                            flex: 1,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: '#18181B',
                            padding: 6,
                          }}
                        >
                          <Ionicons
                            name="play-circle"
                            size={32}
                            color={saffronAccent}
                          />
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 10,
                              fontWeight: '600',
                              color: '#FFFFFF',
                              marginTop: 4,
                            }}
                          >
                            {item.fileName}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>
              ))}

            {sharedTab === 'docs' &&
              (docItems.length === 0 ? (
                <View
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 120,
                    gap: 10,
                  }}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={42}
                    color={textSecondary}
                  />
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '600',
                      color: textSecondary,
                    }}
                  >
                    No shared documents yet
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {docItems.map((doc) => (
                    <Pressable
                      key={doc.id}
                      onPress={() => {
                        if (typeof onDownloadDocument === 'function') {
                          onDownloadDocument(doc);
                        }
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: 14,
                        borderRadius: 20,
                        backgroundColor: cardItemBg,
                        borderWidth: 1.1,
                        borderColor: cardItemBorder,
                        gap: 12,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 44,
                          borderRadius: 10,
                          backgroundColor: '#EF4444',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '900',
                            color: '#FFFFFF',
                          }}
                        >
                          PDF
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14,
                            fontWeight: '700',
                            color: textPrimary,
                          }}
                        >
                          {doc.fileName}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: textSecondary,
                            marginTop: 2,
                          }}
                        >
                          {doc.fileSize} • {doc.time}
                        </Text>
                      </View>
                      <Feather name="download" size={18} color={textPrimary} />
                    </Pressable>
                  ))}
                </View>
              ))}

            {sharedTab === 'links' &&
              (linkItems.length === 0 ? (
                <View
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 120,
                    gap: 10,
                  }}
                >
                  <Ionicons
                    name="link-outline"
                    size={42}
                    color={textSecondary}
                  />
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '600',
                      color: textSecondary,
                    }}
                  >
                    No shared links yet
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {linkItems.map((lnk) => (
                    <Pressable
                      key={lnk.id}
                      onPress={() => Linking.openURL(lnk.url)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: 14,
                        borderRadius: 20,
                        backgroundColor: cardItemBg,
                        borderWidth: 1.1,
                        borderColor: cardItemBorder,
                        gap: 12,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: 'rgba(255, 149, 0, 0.16)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Feather
                          name="external-link"
                          size={18}
                          color={saffronAccent}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: saffronAccent,
                          }}
                        >
                          {lnk.url}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 12,
                            color: textSecondary,
                            marginTop: 2,
                          }}
                        >
                          {lnk.label}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ))}
          </ScrollView>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (selectedMemberForMenu) {
          setSelectedMemberForMenu(null);
        } else if (isAvatarZoomed) {
          setIsAvatarZoomed(false);
        } else {
          handleAnimatedClose();
        }
      }}
    >
      {isAvatarZoomed && resolvedContactAvatar ? (
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.96)',
            justifyContent: 'space-between',
            paddingTop: Platform.OS === 'web' ? 20 : 50,
            paddingBottom: 36,
            paddingHorizontal: 18,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              onPress={() => setIsAvatarZoomed(false)}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                borderWidth: 1.2,
                borderColor: 'rgba(255, 255, 255, 0.28)',
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              <Feather name="x" size={21} color="#FFFFFF" />
            </Pressable>

            <Text style={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}>
              {contact.name}
            </Text>

            <View style={{ width: 42 }} />
          </View>

          <Image
            source={{ uri: resolvedContactAvatar }}
            style={{ width: '100%', height: '72%', borderRadius: 18 }}
            resizeMode="contain"
          />

          <View style={{ height: 20 }} />
        </View>
      ) : (
        <MotiView
          from={{ opacity: 0 }}
          animate={{ opacity: isClosing ? 0 : 1 }}
          transition={{ type: 'timing', duration: isClosing ? 210 : 250 }}
          style={{
            flex: 1,
            backgroundColor: isDarkMode
              ? 'rgba(0, 0, 0, 0.65)'
              : 'rgba(15, 23, 42, 0.36)',
            justifyContent: 'flex-end',
            alignItems: 'center',
            paddingBottom: Platform.OS === 'web' ? 16 : 24,
            paddingHorizontal: 10,
          }}
        >
          <Pressable
            onPress={() => handleAnimatedClose()}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />

          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{ width: sheetWidth, maxHeight: '88%' }}
          >
            <MotiView
              from={{ opacity: 0.4, translateY: 440, scale: 0.96 }}
              animate={{
                opacity: isClosing ? 0 : 1,
                translateY: isClosing ? 440 : 0,
                scale: isClosing ? 0.96 : 1,
              }}
              transition={
                isClosing
                  ? { type: 'timing', duration: 225 }
                  : {
                      type: 'spring',
                      damping: 22,
                      stiffness: 230,
                      mass: 0.85,
                    }
              }
              style={{
                width: '100%',
                borderRadius: 34,
                overflow: 'hidden',
                borderWidth: 1.5,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(255, 255, 255, 0.95)',
              }}
            >
              {Platform.OS !== 'web' && (
                <BlurView
                  intensity={90}
                  tint={isDarkMode ? 'dark' : 'light'}
                  experimentalBlurMethod="dimezisBlurView"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                  }}
                />
              )}

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingTop: 12,
                  paddingBottom: 22,
                  paddingHorizontal: horizontalInnerPadding,
                  backgroundColor: isDarkMode
                    ? 'rgba(22, 22, 28, 0.88)'
                    : 'rgba(244, 243, 239, 0.95)',
                }}
              >
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <View style={{ width: contact.isGroup ? 76 : 34 }} />
                  <View
                    style={{
                      width: 38,
                      height: 4.5,
                      borderRadius: 3,
                      backgroundColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.30)'
                        : 'rgba(15, 23, 42, 0.18)',
                    }}
                  />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {contact.isGroup && (
                      <Pressable
                        onPress={() => setViewMode('settings')}
                        hitSlop={10}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: cardItemBg,
                          borderWidth: 1.1,
                          borderColor: cardItemBorder,
                          ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                        }}
                      >
                        <Feather name="settings" size={16} color={textPrimary} />
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => handleAnimatedClose()}
                      hitSlop={10}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: cardItemBg,
                        borderWidth: 1.1,
                        borderColor: cardItemBorder,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <Feather name="x" size={17} color={textPrimary} />
                    </Pressable>
                  </View>
                </View>

                <View style={{ alignItems: 'center', marginBottom: 20 }}>
                  <Pressable
                    onPress={() => {
                      if (resolvedContactAvatar) setIsAvatarZoomed(true);
                    }}
                    style={{
                      width: 88,
                      height: 88,
                      borderRadius: 44,
                      overflow: 'hidden',
                      marginBottom: 10,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: cardItemBg,
                      borderWidth: 1.5,
                      borderColor: cardItemBorder,
                    }}
                  >
                    {isUploadingAvatar ? (
                      <ActivityIndicator size="small" color={textPrimary} />
                    ) : resolvedContactAvatar ? (
                      <Image
                        source={{ uri: resolvedContactAvatar }}
                        style={{ width: 88, height: 88, borderRadius: 44 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text
                        style={{
                          fontSize: 34,
                          fontFamily: fontsLoaded
                            ? 'Quicksand_700Bold'
                            : undefined,
                          fontWeight: fontsLoaded ? undefined : '700',
                          color: textPrimary,
                          includeFontPadding: false,
                        }}
                      >
                        {(contact.name || 'G').charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </Pressable>

                  {canEditGroupAvatar && (
                    <Pressable
                      disabled={isUploadingAvatar}
                      onPress={handleChangeGroupAvatar}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        borderRadius: 999,
                        marginBottom: 8,
                        backgroundColor: cardItemBg,
                        borderWidth: 1,
                        borderColor: cardItemBorder,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: textPrimary,
                        }}
                      >
                        {isUploadingAvatar ? 'Uploading...' : 'Edit'}
                      </Text>
                    </Pressable>
                  )}

                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 21,
                      fontWeight: '800',
                      color: textPrimary,
                      letterSpacing: -0.3,
                      marginBottom: 3,
                    }}
                  >
                    {contact.name}
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 13.5,
                      fontWeight: '500',
                      color: textSecondary,
                    }}
                  >
                    {subtitleText}
                  </Text>
                </View>

                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 18,
                  }}
                >
                  {quickActions.map((action) => (
                    <Pressable
                      key={action.id}
                      onPress={action.onPress}
                      style={{
                        width: actionPillWidth,
                        height: 68,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <View
                        style={{
                          width: actionPillWidth,
                          height: 68,
                          borderRadius: 20,
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          backgroundColor: action.active
                            ? isDarkMode
                              ? 'rgba(255, 255, 255, 0.24)'
                              : '#0F172A'
                            : cardItemBg,
                          borderWidth: 1.2,
                          borderColor: action.active
                            ? isDarkMode
                              ? 'rgba(255, 255, 255, 0.44)'
                              : '#0F172A'
                            : cardItemBorder,
                        }}
                      >
                        <Ionicons
                          name={action.icon}
                          size={21}
                          color={
                            action.active && !isDarkMode
                              ? '#FFFFFF'
                              : textPrimary
                          }
                        />
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '700',
                            color:
                              action.active && !isDarkMode
                                ? '#FFFFFF'
                                : textPrimary,
                          }}
                        >
                          {action.label}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>

                <View
                  style={{
                    width: '100%',
                    borderRadius: 24,
                    overflow: 'hidden',
                    backgroundColor: cardItemBg,
                    borderWidth: 1.2,
                    borderColor: cardItemBorder,
                    marginBottom: contact.isGroup ? 16 : 0,
                  }}
                >
                  <Pressable onPress={() => setViewMode('shared')}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        paddingVertical: 14,
                        borderBottomWidth: 0.8,
                        borderBottomColor: dividerColor,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '600',
                          color: textPrimary,
                        }}
                      >
                        Shared media & links
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        {totalSharedCount > 0 && (
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: '700',
                              color: textSecondary,
                            }}
                          >
                            {totalSharedCount}
                          </Text>
                        )}
                        <Feather
                          name="chevron-right"
                          size={17}
                          color={textSecondary}
                        />
                      </View>
                    </View>
                  </Pressable>

                  {contact.isGroup && (
                    <Pressable onPress={() => setViewMode('settings')}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 14,
                          paddingVertical: 14,
                          borderBottomWidth: 0.8,
                          borderBottomColor: dividerColor,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 15,
                            fontWeight: '600',
                            color: textPrimary,
                          }}
                        >
                          Group settings
                        </Text>
                        <Feather
                          name="chevron-right"
                          size={17}
                          color={textSecondary}
                        />
                      </View>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() =>
                      handleAnimatedClose(() => {
                        if (typeof onClearChat === 'function') {
                          onClearChat(contact);
                        }
                      })
                    }
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        paddingVertical: 14,
                        borderBottomWidth: contact.isGroup ? 0 : 0.8,
                        borderBottomColor: dividerColor,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '600',
                          color: textPrimary,
                        }}
                      >
                        Clear chat
                      </Text>
                      <Feather
                        name="chevron-right"
                        size={17}
                        color={textSecondary}
                      />
                    </View>
                  </Pressable>

                  {!contact.isGroup && (
                    <Pressable
                      onPress={() =>
                        handleAnimatedClose(() => {
                          if (typeof onToggleBlock === 'function') {
                            onToggleBlock(contact);
                          }
                        })
                      }
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 14,
                          paddingVertical: 14,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 15,
                            fontWeight: '700',
                            color: textPrimary,
                          }}
                        >
                          {isBlocked ? 'Unblock contact' : 'Block contact'}
                        </Text>
                        <Feather
                          name="chevron-right"
                          size={17}
                          color={textSecondary}
                        />
                      </View>
                    </Pressable>
                  )}
                </View>

                {contact.isGroup && normalizedMembers.length > 0 && (
                  <View
                    style={{
                      width: '100%',
                      borderRadius: 24,
                      overflow: 'hidden',
                      backgroundColor: cardItemBg,
                      borderWidth: 1.2,
                      borderColor: cardItemBorder,
                      paddingVertical: 10,
                      marginBottom: 14,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        paddingBottom: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: textSecondary,
                        }}
                      >
                        Participants ({normalizedMembers.length})
                      </Text>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: textSecondary,
                        }}
                      >
                        Long-press to manage
                      </Text>
                    </View>

                    {normalizedMembers.map((member, idx) => (
                      <Pressable
                        key={member.id}
                        delayLongPress={260}
                        onLongPress={() => setSelectedMemberForMenu(member)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 14,
                          paddingVertical: 10,
                          borderTopWidth: idx === 0 ? 0 : 0.8,
                          borderTopColor: dividerColor,
                          ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                        }}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 11,
                            flex: 1,
                          }}
                        >
                          <View
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 18,
                              overflow: 'hidden',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: isDarkMode
                                ? 'rgba(255, 255, 255, 0.12)'
                                : 'rgba(15, 23, 42, 0.08)',
                            }}
                          >
                            {member.avatarUri ? (
                              <Image
                                source={{ uri: member.avatarUri }}
                                style={{ width: 36, height: 36 }}
                                resizeMode="cover"
                              />
                            ) : (
                              <Text
                                style={{
                                  fontSize: 14,
                                  fontWeight: '700',
                                  color: textPrimary,
                                }}
                              >
                                {member.name.charAt(0).toUpperCase()}
                              </Text>
                            )}
                          </View>

                          <View style={{ flex: 1 }}>
                            <Text
                              numberOfLines={1}
                              style={{
                                fontSize: 14.5,
                                fontWeight: '600',
                                color: textPrimary,
                              }}
                            >
                              {member.isMe
                                ? `${member.name} (You)`
                                : member.name}
                            </Text>
                            {member.phone ? (
                              <Text
                                numberOfLines={1}
                                style={{
                                  fontSize: 11.5,
                                  color: textSecondary,
                                }}
                              >
                                {member.phone}
                              </Text>
                            ) : null}
                          </View>
                        </View>

                        {member.isAdmin && (
                          <LiquidGlassAdminBadge
                            isDarkMode={isDarkMode}
                            textPrimary={textPrimary}
                          />
                        )}
                      </Pressable>
                    ))}
                  </View>
                )}

                {contact.isGroup && (
                  <Pressable
                    disabled={isMemberActionLoading}
                    onPress={handleLeaveCurrentGroup}
                    style={{
                      width: '100%',
                      paddingVertical: 14,
                      borderRadius: 22,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: cardItemBg,
                      borderWidth: 1.2,
                      borderColor: cardItemBorder,
                      ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '700',
                        color: '#EF4444',
                      }}
                    >
                      Leave group
                    </Text>
                  </Pressable>
                )}
              </ScrollView>
            </MotiView>
          </Pressable>

          {Boolean(selectedMemberForMenu) && (
            <Modal
              visible={Boolean(selectedMemberForMenu)}
              transparent
              animationType="fade"
              statusBarTranslucent
              onRequestClose={() => setSelectedMemberForMenu(null)}
            >
              <Pressable
                onPress={() => setSelectedMemberForMenu(null)}
                style={{
                  flex: 1,
                  backgroundColor: isDarkMode
                    ? 'rgba(0, 0, 0, 0.56)'
                    : 'rgba(15, 23, 42, 0.28)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 28,
                }}
              >
                <Pressable
                  onPress={(e) => e.stopPropagation()}
                  style={{ width: '100%', maxWidth: 300 }}
                >
                  <MotiView
                    from={{ opacity: 0, scale: 0.92, translateY: 10 }}
                    animate={{ opacity: 1, scale: 1, translateY: 0 }}
                    transition={{ type: 'timing', duration: 180 }}
                    style={{
                      borderRadius: 26,
                      padding: 16,
                      backgroundColor: isDarkMode
                        ? 'rgba(26, 26, 32, 0.95)'
                        : 'rgba(255, 255, 255, 0.96)',
                      borderWidth: 1.4,
                      borderColor: cardItemBorder,
                      gap: 10,
                    }}
                  >
                    <View style={{ alignItems: 'center', marginBottom: 4 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 16,
                          fontWeight: '800',
                          color: textPrimary,
                        }}
                      >
                        {selectedMemberForMenu?.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: textSecondary }}>
                        {selectedMemberForMenu?.isAdmin
                          ? 'Group Admin'
                          : 'Member'}
                      </Text>
                    </View>

                    {selectedMemberForMenu?.isMe ? (
                      <Pressable
                        disabled={isMemberActionLoading}
                        onPress={() =>
                          handleRemoveOrLeaveMember(selectedMemberForMenu)
                        }
                        style={{
                          paddingVertical: 12,
                          paddingHorizontal: 14,
                          borderRadius: 18,
                          alignItems: 'center',
                          backgroundColor: isDarkMode
                            ? 'rgba(255, 255, 255, 0.12)'
                            : 'rgba(15, 23, 42, 0.06)',
                          borderWidth: 1,
                          borderColor: cardItemBorder,
                        }}
                      >
                        {isMemberActionLoading ? (
                          <ActivityIndicator size="small" color={textPrimary} />
                        ) : (
                          <Text
                            style={{
                              fontSize: 14.5,
                              fontWeight: '700',
                              color: textPrimary,
                            }}
                          >
                            Leave group
                          </Text>
                        )}
                      </Pressable>
                    ) : amIAdmin ? (
                      <>
                        <Pressable
                          disabled={isMemberActionLoading}
                          onPress={() =>
                            handleToggleMemberAdmin(selectedMemberForMenu)
                          }
                          style={{
                            paddingVertical: 12,
                            paddingHorizontal: 14,
                            borderRadius: 18,
                            alignItems: 'center',
                            backgroundColor: isDarkMode
                              ? 'rgba(255, 255, 255, 0.12)'
                              : 'rgba(15, 23, 42, 0.06)',
                            borderWidth: 1,
                            borderColor: cardItemBorder,
                          }}
                        >
                          {isMemberActionLoading ? (
                            <ActivityIndicator size="small" color={textPrimary} />
                          ) : (
                            <Text
                              style={{
                                fontSize: 14.5,
                                fontWeight: '700',
                                color: textPrimary,
                              }}
                            >
                              {selectedMemberForMenu?.isAdmin
                                ? 'Remove admin'
                                : 'Make admin'}
                            </Text>
                          )}
                        </Pressable>

                        <Pressable
                          disabled={isMemberActionLoading}
                          onPress={() =>
                            handleRemoveOrLeaveMember(selectedMemberForMenu)
                          }
                          style={{
                            paddingVertical: 12,
                            paddingHorizontal: 14,
                            borderRadius: 18,
                            alignItems: 'center',
                            backgroundColor: isDarkMode
                              ? 'rgba(255, 255, 255, 0.08)'
                              : 'rgba(15, 23, 42, 0.04)',
                            borderWidth: 1,
                            borderColor: cardItemBorder,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 14.5,
                              fontWeight: '700',
                              color: textPrimary,
                            }}
                          >
                            Remove from group
                          </Text>
                        </Pressable>
                      </>
                    ) : (
                      <Text
                        style={{
                          fontSize: 13,
                          color: textSecondary,
                          textAlign: 'center',
                          paddingVertical: 6,
                        }}
                      >
                        Only group admins can manage other members.
                      </Text>
                    )}

                    <Pressable
                      onPress={() => setSelectedMemberForMenu(null)}
                      style={{ paddingVertical: 8, alignItems: 'center' }}
                    >
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '600',
                          color: textSecondary,
                        }}
                      >
                        Cancel
                      </Text>
                    </Pressable>
                  </MotiView>
                </Pressable>
              </Pressable>
            </Modal>
          )}
        </MotiView>
      )}
    </Modal>
  );
}
