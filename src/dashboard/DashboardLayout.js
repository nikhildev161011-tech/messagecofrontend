import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  Image,
  AppState,
  Appearance,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import ChatListScreen from './ChatListScreen';
import ChatRoomScreen from './ChatRoomScreen';
import ContactsScreen from './ContactsScreen';
import AboutScreen from './AboutScreen';
import ProfileScreen from './ProfileScreen';
import NewGroupScreen from './NewGroupScreen';
import SettingsScreen, {
  APP_LOCK_STORAGE_KEY,
  APP_LOCK_TIMEOUT_KEY,
  THEME_MODE_STORAGE_KEY,
} from './SettingsScreen';
import { API_BASE_URL, socket } from '../config/api';

const NAV_TABS = [
  { id: 'chats', label: 'Chats', icon: 'message-circle' },
  { id: 'contacts', label: 'Contacts', icon: 'users' },
  { id: 'about', label: 'About', icon: 'info' },
];

const DEFAULT_GROUP_SETTINGS = {
  addReactions: true,
  approveParticipants: false,
  sendMessages: true,
  pinMessages: false,
  editGroupInfo: true,
};

function normalizeId(rawId) {
  return String(rawId || '').replace(/^(chat_|group_)/, '');
}

function resolveAvatarUrl(rawUri) {
  if (!rawUri) return null;
  if (rawUri.startsWith('/uploads/')) {
    return `${API_BASE_URL}${rawUri}`;
  }
  return rawUri;
}

function sanitizeIncomingPreview(raw) {
  if (!raw) return 'New message';
  if (typeof raw === 'string' && raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.__msgco_media) {
        if (parsed.type === 'deleted') return 'This message was deleted';
        if (parsed.type === 'image') return 'Photo';
        if (parsed.type === 'video') return 'Video';
        if (parsed.type === 'voice') return parsed.text || 'Voice message';
        if (parsed.type === 'location') return parsed.subtitle || 'Location';
        if (parsed.type === 'document') return parsed.fileName || 'Document';
        if (parsed.type === 'contact_card') return parsed.contactName || 'Contact';
        return parsed.text || 'Attachment';
      }
    } catch (e) {
      // Ignore parse error
    }
  }
  return String(raw);
}

function mapGroupDocToChatItem(groupDoc) {
  const gid = normalizeId(groupDoc?._id || groupDoc?.id);
  const lastMsgText = groupDoc?.lastMessage?.text
    ? sanitizeIncomingPreview(groupDoc.lastMessage.text)
    : 'Group created';

  return {
    id: `group_${gid}`,
    groupId: gid,
    backendGroupId: gid,
    backendUserId: gid,
    name: groupDoc?.name || 'Group Chat',
    description: groupDoc?.description || '',
    avatar: groupDoc?.avatar || '',
    avatarUri: resolveAvatarUrl(groupDoc?.avatar),
    members: Array.isArray(groupDoc?.members) ? groupDoc.members : [],
    admins: Array.isArray(groupDoc?.admins) ? groupDoc.admins : [],
    participants: Array.isArray(groupDoc?.members) ? groupDoc.members : [],
    settings: {
      ...DEFAULT_GROUP_SETTINGS,
      ...(groupDoc?.settings || {}),
    },
    isGroup: true,
    isOnline: false,
    lastSeen: null,
    lastMessage: lastMsgText,
    unreadCount: 0,
    updatedAt: groupDoc?.updatedAt
      ? new Date(groupDoc.updatedAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Now',
  };
}

export default function DashboardLayout({ currentUser, onLogout }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState('system');
  const [themeTransitionKey, setThemeTransitionKey] = useState(0);
  const [prevVeilColor, setPrevVeilColor] = useState(null);

  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const { width } = useWindowDimensions();

  const [userProfile, setUserProfile] = useState(() => ({
    ...(currentUser || {}),
    avatarUri: resolveAvatarUrl(currentUser?.avatarUri || currentUser?.avatar),
  }));
  const [chatsList, setChatsList] = useState([]);

  const [activeTab, setActiveTab] = useState('chats');
  const [activeOverlay, setActiveOverlay] = useState(null);

  const [activeChat, setActiveChat] = useState(null);
  const [mutedIds, setMutedIds] = useState([]);
  const [blockedIds, setBlockedIds] = useState([]);

  const [isAppLockEnabled, setIsAppLockEnabled] = useState(false);
  const [lockTimeout, setLockTimeout] = useState('immediate');
  const [isLocked, setIsLocked] = useState(false);
  const backgroundTimestampRef = useRef(null);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';

  const chatsStorageKey = currentUser?._id
    ? `messageco_chats_${currentUser._id}`
    : null;

  useEffect(() => {
    if (currentUser) {
      setUserProfile((prev) => ({
        ...prev,
        ...currentUser,
        avatarUri: resolveAvatarUrl(
          currentUser.avatarUri || currentUser.avatar || prev.avatarUri
        ),
      }));
    }
  }, [currentUser]);

  // Persist chatsList changes locally
  const updateChatsList = (updater) => {
    setChatsList((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (chatsStorageKey) {
        AsyncStorage.setItem(chatsStorageKey, JSON.stringify(next)).catch(() => {});
      }
      return next;
    });
  };

  // Re-join all active group socket rooms on reconnect
  useEffect(() => {
    const myId = normalizeId(userProfile?._id || userProfile?.id);
    if (!myId) return undefined;

    const handleReconnectJoinGroups = () => {
      socket.emit('user_online', myId);
      (chatsList || []).forEach((item) => {
        if (item?.isGroup) {
          const gid = normalizeId(item.groupId || item.backendGroupId || item.id);
          if (gid) socket.emit('join_group', gid);
        }
      });
    };

    socket.on('connect', handleReconnectJoinGroups);
    return () => {
      socket.off('connect', handleReconnectJoinGroups);
    };
  }, [chatsList, userProfile?._id, userProfile?.id]);

  // Load saved chats and sync real mutedUsers, blockedUsers, fresh peer avatars, and groups
  useEffect(() => {
    const syncBackendState = async () => {
      if (chatsStorageKey) {
        try {
          const raw = await AsyncStorage.getItem(chatsStorageKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            setChatsList(
              parsed.map((c) => ({
                ...c,
                avatarUri: resolveAvatarUrl(c.avatarUri || c.avatar),
              }))
            );
          }
        } catch (err) {
          console.error('Failed to load saved chats:', err);
        }
      }

      if (!currentUser?.token) return;

      try {
        const prefRes = await fetch(`${API_BASE_URL}/api/users/me/preferences`, {
          headers: { Authorization: `Bearer ${currentUser.token}` },
        });
        if (prefRes.ok) {
          const pref = await prefRes.json();
          setMutedIds((pref.mutedUsers || []).map((id) => normalizeId(id)));
          setBlockedIds((pref.blockedUsers || []).map((id) => normalizeId(id)));
          if (pref.avatar) {
            const resolvedOwnAvatar = resolveAvatarUrl(pref.avatar);
            setUserProfile((prev) => ({
              ...prev,
              name: pref.name || prev.name,
              about: pref.about || prev.about,
              avatar: pref.avatar,
              avatarUri: resolvedOwnAvatar,
            }));
          }
        }

        const [usersRes, groupsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/users`, {
            headers: { Authorization: `Bearer ${currentUser.token}` },
          }),
          fetch(`${API_BASE_URL}/api/groups`, {
            headers: { Authorization: `Bearer ${currentUser.token}` },
          }),
        ]);

        const allUsers = usersRes.ok ? await usersRes.json() : [];
        const allGroups = groupsRes.ok ? await groupsRes.json() : [];
        const mappedGroups = Array.isArray(allGroups)
          ? allGroups.map(mapGroupDocToChatItem)
          : [];

        updateChatsList((prev) => {
          const updatedDirectChats = (prev || [])
            .filter((c) => !c.isGroup)
            .map((chatItem) => {
              const targetId = normalizeId(
                chatItem.backendUserId || chatItem.id
              );
              const cleanPhone = String(chatItem.phone || '')
                .replace(/\D/g, '')
                .slice(-10);
              const matched = (allUsers || []).find(
                (u) =>
                  normalizeId(u._id) === targetId ||
                  (cleanPhone &&
                    String(u.phone || '').replace(/\D/g, '').slice(-10) ===
                      cleanPhone)
              );
              if (!matched) return chatItem;
              return {
                ...chatItem,
                id: normalizeId(matched._id),
                backendUserId: normalizeId(matched._id),
                name: matched.name || chatItem.name,
                avatar: matched.avatar || chatItem.avatar || '',
                avatarUri: resolveAvatarUrl(
                  matched.avatar || chatItem.avatarUri
                ),
                isOnline: Boolean(matched.isOnline),
                lastSeen: matched.lastSeen || chatItem.lastSeen,
              };
            });

          const prevGroupsById = new Map(
            (prev || [])
              .filter((c) => c.isGroup)
              .map((g) => [normalizeId(g.groupId || g.id), g])
          );

          const mergedGroups = mappedGroups.map((g) => {
            const existing = prevGroupsById.get(normalizeId(g.groupId || g.id));
            if (!existing) return g;
            return {
              ...g,
              lastMessage:
                g.lastMessage && g.lastMessage !== 'Group created'
                  ? g.lastMessage
                  : existing.lastMessage || g.lastMessage,
              unreadCount: existing.unreadCount || 0,
            };
          });

          return [...mergedGroups, ...updatedDirectChats];
        });
      } catch (err) {
        console.error('Failed to sync backend preferences/avatars/groups:', err);
      }
    };

    syncBackendState();
  }, [chatsStorageKey, currentUser?.token]);

  // Listen to live Online / Last Seen, incoming 1-on-1 & group messages, block state sync & group events
  useEffect(() => {
    const handleStatusChange = ({ userId, isOnline, lastSeen }) => {
      const uid = normalizeId(userId);
      updateChatsList((prev) =>
        prev.map((c) =>
          !c.isGroup &&
          (normalizeId(c.id) === uid || normalizeId(c.backendUserId) === uid)
            ? { ...c, isOnline, lastSeen }
            : c
        )
      );
      setActiveChat((prev) =>
        prev &&
        !prev.isGroup &&
        (normalizeId(prev.id) === uid || normalizeId(prev.backendUserId) === uid)
          ? { ...prev, isOnline, lastSeen }
          : prev
      );
    };

    const handleProfileUpdated = ({ userId, name, about, avatar }) => {
      const uid = normalizeId(userId);
      const resolvedAvatar = resolveAvatarUrl(avatar);

      if (normalizeId(userProfile?._id || userProfile?.id) === uid) {
        setUserProfile((prev) => ({
          ...prev,
          name: name || prev.name,
          about: typeof about === 'string' ? about : prev.about,
          avatar: avatar || prev.avatar,
          avatarUri: resolvedAvatar,
        }));
      }

      updateChatsList((prev) =>
        prev.map((c) =>
          !c.isGroup &&
          (normalizeId(c.id) === uid || normalizeId(c.backendUserId) === uid)
            ? {
                ...c,
                name: name || c.name,
                about: typeof about === 'string' ? about : c.about,
                avatar: avatar || '',
                avatarUri: resolvedAvatar,
              }
            : c
        )
      );

      setActiveChat((prev) =>
        prev &&
        !prev.isGroup &&
        (normalizeId(prev.id) === uid || normalizeId(prev.backendUserId) === uid)
          ? {
              ...prev,
              name: name || prev.name,
              about: typeof about === 'string' ? about : prev.about,
              avatar: avatar || '',
              avatarUri: resolvedAvatar,
            }
          : prev
      );
    };

    const handleBlockStateSync = ({ blockerId, targetUserId, isBlocked }) => {
      const myId = normalizeId(userProfile?._id || userProfile?.id);
      if (normalizeId(blockerId) === myId) {
        const tId = normalizeId(targetUserId);
        setBlockedIds((prev) =>
          isBlocked
            ? prev.includes(tId)
              ? prev
              : [...prev, tId]
            : prev.filter((id) => id !== tId)
        );
      }
    };

    const handleReceiveMessage = (incomingMsg) => {
      const senderObj = incomingMsg.sender || {};
      const senderId = normalizeId(
        typeof senderObj === 'string' ? senderObj : senderObj._id
      );

      if (blockedIds.includes(senderId)) return;

      const previewText = sanitizeIncomingPreview(incomingMsg.ciphertext);
      const resolvedSenderAvatar = resolveAvatarUrl(senderObj.avatar);

      updateChatsList((prev) => {
        const exists = prev.some(
          (c) =>
            !c.isGroup &&
            (normalizeId(c.id) === senderId ||
              normalizeId(c.backendUserId) === senderId)
        );
        if (exists) {
          return prev.map((c) =>
            !c.isGroup &&
            (normalizeId(c.id) === senderId ||
              normalizeId(c.backendUserId) === senderId)
              ? {
                  ...c,
                  name: senderObj.name || c.name,
                  avatarUri: resolvedSenderAvatar || c.avatarUri,
                  lastMessage: previewText,
                  updatedAt: 'Now',
                  unreadCount:
                    activeChat &&
                    !activeChat.isGroup &&
                    (normalizeId(activeChat.id) === senderId ||
                      normalizeId(activeChat.backendUserId) === senderId)
                      ? 0
                      : (c.unreadCount || 0) + 1,
                }
              : c
          );
        }
        return [
          {
            id: senderId,
            backendUserId: senderId,
            name: senderObj.name || senderObj.phone || 'New Contact',
            phone: senderObj.phone || '',
            avatarUri: resolvedSenderAvatar,
            isGroup: false,
            isOnline: true,
            lastSeen: null,
            lastMessage: previewText,
            unreadCount: 1,
            updatedAt: 'Now',
          },
          ...prev,
        ];
      });
    };

    const handleGroupCreated = (groupDoc) => {
      if (!groupDoc) return;
      const mapped = mapGroupDocToChatItem(groupDoc);
      const gid = normalizeId(mapped.groupId);
      socket.emit('join_group', gid);

      updateChatsList((prev) => {
        const exists = prev.some(
          (c) => c.isGroup && normalizeId(c.groupId || c.id) === gid
        );
        if (exists) {
          return prev.map((c) =>
            c.isGroup && normalizeId(c.groupId || c.id) === gid
              ? { ...c, ...mapped }
              : c
          );
        }
        return [mapped, ...prev];
      });
    };

    const handleGroupUpdated = (groupDoc) => {
      if (!groupDoc) return;
      const mapped = mapGroupDocToChatItem(groupDoc);
      const gid = normalizeId(mapped.groupId);

      updateChatsList((prev) =>
        prev.map((c) =>
          c.isGroup && normalizeId(c.groupId || c.id) === gid
            ? {
                ...c,
                name: mapped.name,
                description: mapped.description,
                avatar: mapped.avatar,
                avatarUri: mapped.avatarUri,
                members: mapped.members,
                admins: mapped.admins,
                participants: mapped.participants,
                settings: mapped.settings,
              }
            : c
        )
      );

      setActiveChat((prev) =>
        prev && prev.isGroup && normalizeId(prev.groupId || prev.id) === gid
          ? {
              ...prev,
              name: mapped.name,
              description: mapped.description,
              avatar: mapped.avatar,
              avatarUri: mapped.avatarUri,
              members: mapped.members,
              admins: mapped.admins,
              participants: mapped.participants,
              settings: mapped.settings,
            }
          : prev
      );
    };

    const handleGroupRemoved = ({ groupId: removedId }) => {
      const gid = normalizeId(removedId);
      socket.emit('leave_group', gid);
      updateChatsList((prev) =>
        prev.filter((c) => !(c.isGroup && normalizeId(c.groupId || c.id) === gid))
      );
      setActiveChat((prev) =>
        prev && prev.isGroup && normalizeId(prev.groupId || prev.id) === gid
          ? null
          : prev
      );
    };

    const handleReceiveGroupMessage = ({ groupId: incomingGid, message }) => {
      const gid = normalizeId(incomingGid);
      if (!gid || !message) return;

      const senderObj = message.sender || {};
      const senderName =
        typeof senderObj === 'object' ? senderObj.name || 'Member' : 'Member';
      const preview = `${senderName}: ${sanitizeIncomingPreview(message.ciphertext)}`;

      updateChatsList((prev) =>
        prev.map((c) =>
          c.isGroup && normalizeId(c.groupId || c.id) === gid
            ? {
                ...c,
                lastMessage: preview,
                updatedAt: 'Now',
                unreadCount:
                  activeChat &&
                  activeChat.isGroup &&
                  normalizeId(activeChat.groupId || activeChat.id) === gid
                    ? 0
                    : (c.unreadCount || 0) + 1,
              }
            : c
        )
      );
    };

    socket.on('user_status_change', handleStatusChange);
    socket.on('profile_updated', handleProfileUpdated);
    socket.on('block_state_sync', handleBlockStateSync);
    socket.on('receive_message', handleReceiveMessage);
    socket.on('group_created', handleGroupCreated);
    socket.on('group_updated', handleGroupUpdated);
    socket.on('group_members_updated', handleGroupUpdated);
    socket.on('group_removed', handleGroupRemoved);
    socket.on('receive_group_message', handleReceiveGroupMessage);

    return () => {
      socket.off('user_status_change', handleStatusChange);
      socket.off('profile_updated', handleProfileUpdated);
      socket.off('block_state_sync', handleBlockStateSync);
      socket.off('receive_message', handleReceiveMessage);
      socket.off('group_created', handleGroupCreated);
      socket.off('group_updated', handleGroupUpdated);
      socket.off('group_members_updated', handleGroupUpdated);
      socket.off('group_removed', handleGroupRemoved);
      socket.off('receive_group_message', handleReceiveGroupMessage);
    };
  }, [activeChat, chatsStorageKey, blockedIds, userProfile?._id, userProfile?.id]);

  // Persist Mute to MongoDB
  const handlePersistToggleMute = async (targetChat) => {
    const targetId = normalizeId(
      targetChat?.groupId || targetChat?.backendUserId || targetChat?.id
    );
    if (!targetId) return;

    setMutedIds((prev) =>
      prev.includes(targetId)
        ? prev.filter((id) => id !== targetId)
        : [...prev, targetId]
    );

    if (!currentUser?.token || targetChat?.isGroup) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/users/${targetId}/toggle-mute`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.mutedUsers)) {
          setMutedIds(data.mutedUsers.map((id) => normalizeId(id)));
        }
      }
    } catch (err) {
      console.error('Failed to persist mute:', err);
    }
  };

  // Single-source-of-truth Block/Unblock via Socket.io
  const handlePersistToggleBlock = async (targetChat) => {
    if (targetChat?.isGroup) return;
    const targetId = normalizeId(targetChat?.backendUserId || targetChat?.id);
    const myId = normalizeId(userProfile?._id || userProfile?.id);
    if (!targetId) return;

    const currentlyBlocked = blockedIds.includes(targetId);
    const nextBlocked = !currentlyBlocked;

    setBlockedIds((prev) =>
      nextBlocked
        ? [...new Set([...prev, targetId])]
        : prev.filter((id) => id !== targetId)
    );

    if (myId) {
      if (!socket.connected) socket.connect();
      socket.emit('toggle_block_user', {
        blockerId: myId,
        targetUserId: targetId,
        shouldBlock: nextBlocked,
      });
    }
  };

  // Persist Clear Chat timestamp in MongoDB
  const handlePersistClearChat = async (targetChat) => {
    const targetId = normalizeId(
      targetChat?.groupId || targetChat?.backendUserId || targetChat?.id
    );
    if (!targetId) return;

    updateChatsList((prev) =>
      prev.map((c) =>
        normalizeId(c.groupId || c.backendUserId || c.id) === targetId
          ? { ...c, lastMessage: 'No messages yet', unreadCount: 0 }
          : c
      )
    );

    if (!currentUser?.token || targetChat?.isGroup) return;
    try {
      await fetch(`${API_BASE_URL}/api/messages/${targetId}/clear`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
    } catch (err) {
      console.error('Failed to persist clear chat:', err);
    }
  };

  const handleGroupUpdatedFromRoom = (updatedGroup) => {
    const gid = normalizeId(updatedGroup?._id || updatedGroup?.id || updatedGroup?.groupId);
    if (!gid) return;
    const mapped = mapGroupDocToChatItem({
      ...updatedGroup,
      _id: gid,
    });

    const patchItem = (item) => {
      if (!item?.isGroup) return item;
      const itemGid = normalizeId(item.groupId || item.backendGroupId || item.id);
      if (itemGid !== gid) return item;
      return {
        ...item,
        name: mapped.name,
        description: mapped.description,
        avatar: mapped.avatar,
        avatarUri: mapped.avatarUri || item.avatarUri,
        members: mapped.members.length > 0 ? mapped.members : item.members,
        admins: mapped.admins.length > 0 ? mapped.admins : item.admins,
        participants: mapped.participants.length > 0 ? mapped.participants : item.participants,
        settings: {
          ...DEFAULT_GROUP_SETTINGS,
          ...(item.settings || {}),
          ...(updatedGroup?.settings || {}),
        },
      };
    };

    updateChatsList((prev) => prev.map(patchItem));
    setActiveChat((prev) => (prev ? patchItem(prev) : prev));
  };

  const handleGroupLeftFromRoom = (leftGroupId) => {
    const gid = normalizeId(leftGroupId);
    if (!gid) return;
    socket.emit('leave_group', gid);
    updateChatsList((prev) =>
      prev.filter((item) => {
        if (!item?.isGroup) return true;
        const itemGid = normalizeId(item.groupId || item.backendGroupId || item.id);
        return itemGid !== gid;
      })
    );
    setActiveChat(null);
  };

  const handleAnimatedThemeChange = (nextMode) => {
    setPrevVeilColor(isDarkMode ? '#000000' : '#F8F7F4');
    setThemeMode(nextMode);
    setThemeTransitionKey((k) => k + 1);
  };

  const triggerUnlockPrompt = async () => {
    if (Platform.OS === 'web') {
      setIsLocked(false);
      return;
    }
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock MessageCo',
        fallbackLabel: 'Use Passcode',
      });
      if (result.success) {
        setIsLocked(false);
      }
    } catch (err) {
      console.error('App unlock error:', err);
    }
  };

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_MODE_STORAGE_KEY);
        if (savedTheme) {
          setThemeMode(savedTheme);
          if (
            Platform.OS !== 'web' &&
            Appearance.setColorScheme &&
            savedTheme !== 'system'
          ) {
            Appearance.setColorScheme(savedTheme === 'dark' ? 'dark' : 'light');
          }
        }

        const savedEnabled = await AsyncStorage.getItem(APP_LOCK_STORAGE_KEY);
        const savedTimeout = await AsyncStorage.getItem(APP_LOCK_TIMEOUT_KEY);
        if (savedTimeout) setLockTimeout(savedTimeout);
        if (savedEnabled === 'true') {
          setIsAppLockEnabled(true);
          setIsLocked(true);
          triggerUnlockPrompt();
        }
      } catch (err) {
        console.log('Failed to load preferences:', err);
      }
    };
    loadPreferences();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (!isAppLockEnabled) return;

      if (nextState === 'background' || nextState === 'inactive') {
        backgroundTimestampRef.current = Date.now();
      } else if (nextState === 'active' && backgroundTimestampRef.current) {
        const elapsedMs = Date.now() - backgroundTimestampRef.current;
        backgroundTimestampRef.current = null;

        const requiredMs =
          lockTimeout === '1min'
            ? 60 * 1000
            : lockTimeout === '5min'
            ? 5 * 60 * 1000
            : 0;

        if (elapsedMs >= requiredMs) {
          setIsLocked(true);
          triggerUnlockPrompt();
        }
      }
    });

    return () => subscription.remove();
  }, [isAppLockEnabled, lockTimeout]);

  const handleOpenChatFromContact = (selectedContact) => {
    if (!selectedContact) return;

    const targetId = normalizeId(
      selectedContact.backendUserId || selectedContact.id
    );

    const existing = chatsList.find(
      (c) =>
        !c.isGroup &&
        (normalizeId(c.id) === targetId ||
          normalizeId(c.backendUserId) === targetId ||
          (c.phone && selectedContact.phone && c.phone === selectedContact.phone))
    );

    if (existing) {
      const updatedChat = {
        ...existing,
        id: targetId,
        backendUserId: targetId,
        name: selectedContact.name || existing.name,
        avatarUri:
          resolveAvatarUrl(selectedContact.avatar || selectedContact.avatarUri) ||
          existing.avatarUri,
        unreadCount: 0,
      };
      updateChatsList((prev) =>
        prev.map((c) => (c.id === existing.id ? updatedChat : c))
      );
      setActiveChat(updatedChat);
      setActiveTab('chats');
      return;
    }

    const newChatThread = {
      id: targetId,
      backendUserId: targetId,
      name: selectedContact.name,
      phone: selectedContact.phone || '',
      avatarUri: resolveAvatarUrl(
        selectedContact.avatar || selectedContact.avatarUri
      ),
      isGroup: false,
      isOnline: selectedContact.isOnline || false,
      lastSeen: selectedContact.lastSeen || null,
      publicKey: selectedContact.publicKey || '',
      lastMessage: 'Tap to start messaging',
      unreadCount: 0,
      updatedAt: 'Now',
    };

    updateChatsList((prev) => [newChatThread, ...prev]);
    setActiveChat(newChatThread);
    setActiveTab('chats');
  };

  const renderThemeTransitionVeil = () => {
    if (!prevVeilColor || themeTransitionKey === 0) return null;
    return (
      <MotiView
        key={`theme_veil_${themeTransitionKey}`}
        pointerEvents="none"
        from={{ opacity: 0.88 }}
        animate={{ opacity: 0 }}
        transition={{
          type: 'timing',
          duration: 380,
        }}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: prevVeilColor,
          zIndex: 999,
        }}
      />
    );
  };

  if (isAppLockEnabled && isLocked) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: bgColor,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 32,
        }}
      >
        <Image
          source={
            isDarkMode
              ? require('../../assets/logo-dark.png')
              : require('../../assets/logo-light.png')
          }
          style={{ width: 78, height: 78, marginBottom: 20 }}
          resizeMode="contain"
        />

        <Text
          style={{
            fontSize: 22,
            fontWeight: '800',
            color: textPrimary,
            marginBottom: 8,
          }}
        >
          MessageCo Locked
        </Text>

        <Text
          style={{
            fontSize: 14,
            color: textSecondary,
            textAlign: 'center',
            marginBottom: 28,
          }}
        >
          Use your fingerprint, face ID, or passcode to unlock
        </Text>

        <Pressable onPress={triggerUnlockPrompt}>
          <View
            style={{
              height: 52,
              paddingHorizontal: 28,
              borderRadius: 26,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.16)'
                : '#FFFFFF',
              borderWidth: 1.4,
              borderColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.34)'
                : 'rgba(15, 23, 42, 0.16)',
            }}
          >
            <Ionicons name="finger-print" size={21} color={textPrimary} />
            <Text
              style={{
                fontSize: 15.5,
                fontWeight: '700',
                color: textPrimary,
              }}
            >
              Unlock
            </Text>
          </View>
        </Pressable>
      </View>
    );
  }

  const outerBarPadding = 6;
  const barWidth = Math.min(width - 40, 380);
  const innerTrackWidth = barWidth - outerBarPadding * 2;
  const segmentWidth = innerTrackWidth / NAV_TABS.length;
  const activeIndex = NAV_TABS.findIndex((t) => t.id === activeTab);

  if (activeOverlay === 'profile') {
    return (
      <View style={{ flex: 1 }}>
        <ProfileScreen
          currentUser={userProfile}
          themeMode={themeMode}
          onBack={() => setActiveOverlay(null)}
          onUpdateProfile={(updatedUser) => {
            const normalizedUpdated = {
              ...userProfile,
              ...updatedUser,
              avatarUri: resolveAvatarUrl(
                updatedUser?.avatarUri || updatedUser?.avatar
              ),
            };
            setUserProfile(normalizedUpdated);
            AsyncStorage.setItem(
              'messageco_user_session',
              JSON.stringify(normalizedUpdated)
            ).catch(() => {});
          }}
          onLogout={onLogout}
        />
        {renderThemeTransitionVeil()}
      </View>
    );
  }

  if (activeOverlay === 'new_group') {
    return (
      <View style={{ flex: 1 }}>
        <NewGroupScreen
          currentUser={userProfile}
          themeMode={themeMode}
          onBack={() => setActiveOverlay(null)}
          onCreateGroup={(newGroup) => {
            const mapped = newGroup?.isGroup
              ? {
                  ...newGroup,
                  id:
                    newGroup.id ||
                    `group_${normalizeId(newGroup.groupId || newGroup._id)}`,
                  groupId: normalizeId(
                    newGroup.groupId || newGroup._id || newGroup.id
                  ),
                  avatarUri: resolveAvatarUrl(
                    newGroup.avatarUri || newGroup.avatar
                  ),
                }
              : mapGroupDocToChatItem(newGroup);

            updateChatsList((prev) => {
              const gid = normalizeId(mapped.groupId || mapped.id);
              const filtered = prev.filter(
                (c) => !(c.isGroup && normalizeId(c.groupId || c.id) === gid)
              );
              return [mapped, ...filtered];
            });
            setActiveOverlay(null);
            setActiveTab('chats');
            setActiveChat(mapped);
          }}
        />
        {renderThemeTransitionVeil()}
      </View>
    );
  }

  if (activeOverlay === 'settings') {
    return (
      <View style={{ flex: 1 }}>
        <SettingsScreen
          currentUser={userProfile}
          isAppLockEnabled={isAppLockEnabled}
          lockTimeout={lockTimeout}
          themeMode={themeMode}
          onChangeThemeMode={handleAnimatedThemeChange}
          onToggleAppLock={(val) => setIsAppLockEnabled(val)}
          onChangeLockTimeout={(val) => setLockTimeout(val)}
          onBack={() => setActiveOverlay(null)}
          onLogout={onLogout}
          onDeleteAccount={async () => {
            await AsyncStorage.removeItem(APP_LOCK_STORAGE_KEY);
            await AsyncStorage.removeItem(APP_LOCK_TIMEOUT_KEY);
            if (typeof onLogout === 'function') onLogout();
          }}
        />
        {renderThemeTransitionVeil()}
      </View>
    );
  }

  if (activeChat) {
    const activeTargetId = normalizeId(
      activeChat.groupId || activeChat.backendUserId || activeChat.id
    );
    const isChatMuted = mutedIds.includes(activeTargetId);
    const isChatBlocked =
      !activeChat.isGroup && blockedIds.includes(activeTargetId);

    return (
      <View style={{ flex: 1 }}>
        <ChatRoomScreen
          chat={activeChat}
          currentUser={userProfile}
          themeMode={themeMode}
          isMuted={isChatMuted}
          isBlocked={isChatBlocked}
          onBack={() => setActiveChat(null)}
          onSendMessage={(targetChat, previewText) => {
            const targetKey = normalizeId(
              targetChat.groupId || targetChat.backendUserId || targetChat.id
            );
            updateChatsList((prev) =>
              prev.map((c) =>
                normalizeId(c.groupId || c.backendUserId || c.id) === targetKey
                  ? { ...c, lastMessage: previewText, updatedAt: 'Now' }
                  : c
              )
            );
          }}
          onToggleMute={handlePersistToggleMute}
          onClearChat={handlePersistClearChat}
          onToggleBlock={handlePersistToggleBlock}
          onGroupUpdated={handleGroupUpdatedFromRoom}
          onGroupLeft={handleGroupLeftFromRoom}
        />
        {renderThemeTransitionVeil()}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {activeTab === 'chats' && (
        <ChatListScreen
          currentUser={userProfile}
          externalChats={chatsList}
          mutedIds={mutedIds}
          blockedIds={blockedIds}
          themeMode={themeMode}
          onOpenProfile={() => setActiveOverlay('profile')}
          onOpenChat={(selectedChat) => {
            updateChatsList((prev) =>
              prev.map((c) =>
                c.id === selectedChat.id ? { ...c, unreadCount: 0 } : c
              )
            );
            setActiveChat(selectedChat);
          }}
          onMenuAction={(actionId, targetContact) => {
            if (actionId === 'settings') setActiveOverlay('settings');
            if (actionId === 'new_group') setActiveOverlay('new_group');
            if (actionId === 'mark_read') {
              updateChatsList((prev) =>
                prev.map((c) => ({ ...c, unreadCount: 0 }))
              );
            }
            if (
              (actionId === 'block_contact' ||
                actionId === 'unblock_contact') &&
              targetContact
            ) {
              handlePersistToggleBlock(targetContact);
            }
            if (
              (actionId === 'mute_contact' || actionId === 'unmute_contact') &&
              targetContact
            ) {
              handlePersistToggleMute(targetContact);
            }
            if (actionId === 'clear_chat' && targetContact) {
              handlePersistClearChat(targetContact);
            }
          }}
        />
      )}

      {activeTab === 'contacts' && (
        <ContactsScreen
          currentUser={userProfile}
          themeMode={themeMode}
          onOpenChat={handleOpenChatFromContact}
          onNewGroup={() => setActiveOverlay('new_group')}
        />
      )}

      {activeTab === 'about' && <AboutScreen themeMode={themeMode} />}

      {/* Bottom 3-Tab Pure Liquid Glass Floating Taskbar */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          bottom: 20,
          left: 0,
          right: 0,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: barWidth,
            height: 62,
            borderRadius: 31,
            padding: outerBarPadding,
            overflow: 'hidden',
            justifyContent: 'center',
            backgroundColor: isDarkMode
              ? 'rgba(18, 18, 22, 0.88)'
              : 'rgba(255, 255, 255, 0.86)',
            borderWidth: 1.4,
            borderColor: isDarkMode
              ? 'rgba(255, 255, 255, 0.16)'
              : 'rgba(15, 23, 42, 0.12)',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: isDarkMode ? 0.55 : 0.12,
            shadowRadius: 18,
            elevation: 10,
            ...(Platform.OS === 'web' && {
              backdropFilter: 'blur(22px) saturate(180%)',
              WebkitBackdropFilter: 'blur(22px) saturate(180%)',
              boxShadow: isDarkMode
                ? 'inset 0 1.5px 1.5px rgba(255,255,255,0.22), 0 12px 28px rgba(0,0,0,0.6)'
                : 'inset 0 1.5px 2px #FFFFFF, 0 10px 26px rgba(15,23,42,0.10)',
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

          <View
            style={{
              width: innerTrackWidth,
              height: 50,
              flexDirection: 'row',
              alignItems: 'center',
              position: 'relative',
            }}
          >
            <MotiView
              pointerEvents="none"
              animate={{
                translateX: activeIndex * segmentWidth,
              }}
              transition={{
                type: 'timing',
                duration: 220,
              }}
              style={{
                position: 'absolute',
                left: 0,
                width: segmentWidth,
                height: 50,
                borderRadius: 25,
                overflow: 'hidden',
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.72)',
                borderWidth: 1.3,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.30)'
                  : 'rgba(15, 23, 42, 0.14)',
                shadowColor: isDarkMode ? '#000000' : '#0F172A',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: isDarkMode ? 0.45 : 0.10,
                shadowRadius: 8,
                elevation: 4,
                ...(Platform.OS === 'web' && {
                  backdropFilter: 'blur(16px) saturate(200%)',
                  WebkitBackdropFilter: 'blur(16px) saturate(200%)',
                  boxShadow: isDarkMode
                    ? 'inset 0 1.5px 2px rgba(255,255,255,0.45), inset 0 -1px 2px rgba(255,255,255,0.08), 0 6px 14px rgba(0,0,0,0.4)'
                    : 'inset 0 1.5px 2px #FFFFFF, inset 0 -1px 2px rgba(15,23,42,0.06), 0 6px 14px rgba(15,23,42,0.09)',
                }),
              }}
            >
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 16,
                  right: 16,
                  height: 1.5,
                  backgroundColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.55)'
                    : '#FFFFFF',
                }}
              />
            </MotiView>

            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={{
                    width: segmentWidth,
                    height: 50,
                    alignItems: 'center',
                    justifyContent: 'center',
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Feather
                      name={tab.icon}
                      size={18}
                      color={isActive ? textPrimary : textSecondary}
                    />
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: isActive ? '700' : '600',
                        color: isActive ? textPrimary : textSecondary,
                        letterSpacing: isActive ? 0.2 : 0,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {renderThemeTransitionVeil()}
    </View>
  );
}
