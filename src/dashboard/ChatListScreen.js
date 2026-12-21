import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  ScrollView,
  Modal,
  Alert,
  Linking,
  ActivityIndicator,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import ContactProfileModal from './ContactProfileModal';
import CameraModal from './CameraModal';
import { API_BASE_URL, socket } from '../config/api';

const STATUS_BG_COLORS = [
  '#FF9500', // Saffron
  '#0F172A', // Pitch Obsidian
  '#2563EB', // Royal Blue
  '#059669', // Emerald
  '#DC2626', // Crimson
  '#7C3AED', // Deep Violet
];

const URL_EXTRACT_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

function normalizeEntityId(rawId) {
  return String(rawId || '').replace(/^(chat_|group_)/, '');
}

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

function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Just now';
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const diffMin = Math.max(0, Math.floor(diffMs / 60000));
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return 'Yesterday';
  } catch (e) {
    return 'Today';
  }
}

function extractUrlsFromText(text = '') {
  const matches = String(text || '').match(URL_EXTRACT_REGEX);
  return matches ? matches : [];
}

function normalizeOpenableUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(blob);
  });
}

async function uploadStatusMediaToServer(uri, mediaType = 'image', webFileObj = null) {
  if (!uri && !webFileObj) return { filePath: '', error: 'No media selected' };

  const ext = mediaType === 'video' ? 'mp4' : 'jpg';
  const mimeType = mediaType === 'video' ? 'video/mp4' : 'image/jpeg';

  try {
    let base64Payload = null;

    if (mediaType === 'image' && uri && !webFileObj) {
      try {
        const manipulated = await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 1080 } }],
          {
            compress: 0.8,
            format: ImageManipulator.SaveFormat.JPEG,
            base64: true,
          }
        );
        if (manipulated?.base64) {
          base64Payload = `data:image/jpeg;base64,${manipulated.base64}`;
        }
      } catch (e) {
        // Fallback to native FileSystem or Blob reader
      }
    }

    if (!base64Payload && Platform.OS !== 'web' && uri && !uri.startsWith('data:')) {
      let readableUri = uri;
      if (uri.startsWith('content://') && FileSystem?.cacheDirectory) {
        const tempCopy = `${FileSystem.cacheDirectory}status_copy_${Date.now()}.${ext}`;
        await FileSystem.copyAsync({ from: uri, to: tempCopy });
        readableUri = tempCopy;
      }

      const rawBase64 = await FileSystem.readAsStringAsync(readableUri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      if (rawBase64 && rawBase64.length > 0) {
        base64Payload = `data:${mimeType};base64,${rawBase64}`;
      }
    }

    if (!base64Payload && (webFileObj || uri)) {
      const sourceBlob = webFileObj || (await (await fetch(uri)).blob());
      if (sourceBlob && sourceBlob.size > 0) {
        base64Payload = await blobToDataUrl(sourceBlob);
      }
    }

    if (typeof base64Payload !== 'string' || !base64Payload.startsWith('data:')) {
      return { filePath: '', error: 'Could not read media bytes from device' };
    }

    const upRes = await fetch(`${API_BASE_URL}/api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        base64Data: base64Payload,
        fileName: `media_${Date.now()}.${ext}`,
        mimeType,
      }),
    });

    if (upRes.ok) {
      const upJson = await upRes.json();
      if (upJson?.filePath) {
        return { filePath: upJson.filePath, error: null };
      }
    }
    return { filePath: '', error: `Server upload error (${upRes.status})` };
  } catch (err) {
    return { filePath: '', error: err?.message || 'Media upload failed' };
  }
}

function FloatingHeartItem({ heart }) {
  return (
    <MotiView
      pointerEvents="none"
      from={{
        opacity: 0,
        translateY: 0,
        translateX: heart.startX,
        scale: 0.35,
        rotate: '-12deg',
      }}
      animate={{
        opacity: [0, 1, 0.95, 0],
        translateY: -240,
        translateX: heart.startX + heart.driftX,
        scale: [0.35, heart.peakScale, heart.peakScale * 0.92, 0.7],
        rotate: heart.rotateTo,
      }}
      transition={{
        type: 'timing',
        duration: heart.duration,
        delay: heart.delay,
      }}
      style={{
        position: 'absolute',
        right: 22,
        bottom: 84,
        zIndex: 60,
      }}
    >
      <Ionicons name="heart" size={heart.size} color={heart.color} />
    </MotiView>
  );
}

function NativeStoryVideoView({ resolvedUri, isMuted, isPaused, width, height }) {
  const [isBuffering, setIsBuffering] = useState(true);
  const [videoError, setVideoError] = useState(null);

  const player = useVideoPlayer(resolvedUri, (p) => {
    p.loop = true;
    p.muted = Boolean(isMuted);
    p.play();
  });

  useEffect(() => {
    if (!player) return undefined;
    const sub = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') {
        setIsBuffering(false);
        setVideoError(null);
        if (!isPaused) player.play();
      } else if (status === 'loading') {
        setIsBuffering(true);
      } else if (status === 'error') {
        setIsBuffering(false);
        setVideoError(error?.message || 'Video playback error');
      }
    });
    return () => {
      sub.remove();
    };
  }, [player, isPaused]);

  useEffect(() => {
    if (!player) return;
    try {
      player.muted = Boolean(isMuted);
      if (isPaused) {
        player.pause();
      } else {
        player.play();
      }
    } catch (e) {
      // Ignore player sync notice
    }
  }, [isMuted, isPaused, player]);

  return (
    <View
      style={{
        width,
        height,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0A0A0C',
      }}
    >
      <VideoView
        player={player}
        style={{ width, height }}
        surfaceType="textureView"
        nativeControls
        contentFit="contain"
      />
      {isBuffering && !videoError && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator size="large" color="#FF9500" />
        </View>
      )}
      {videoError && (
        <View
          style={{
            position: 'absolute',
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: 'rgba(239, 68, 68, 0.85)',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
            {videoError}
          </Text>
        </View>
      )}
    </View>
  );
}

function StoryVideoPlayer({
  videoUri,
  isMuted,
  isPaused,
  playerWidth,
  playerHeight,
}) {
  const resolved = resolveMediaUrl(videoUri);
  const htmlVideoRef = useRef(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !htmlVideoRef.current) return;
    const vidEl = htmlVideoRef.current;
    vidEl.muted = Boolean(isMuted);
    if (isPaused) {
      vidEl.pause();
    } else {
      vidEl.play().catch(() => {
        vidEl.muted = true;
        vidEl.play().catch(() => {});
      });
    }
  }, [resolved, isMuted, isPaused]);

  if (!resolved) return null;

  return (
    <View
      style={{
        width: playerWidth,
        height: playerHeight,
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: '#0A0A0C',
      }}
    >
      {Platform.OS === 'web' ? (
        <video
          ref={htmlVideoRef}
          key={resolved}
          src={resolved}
          controls
          autoPlay
          loop
          playsInline
          preload="auto"
          muted={Boolean(isMuted)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            backgroundColor: '#0A0A0C',
          }}
        />
      ) : (
        <NativeStoryVideoView
          key={resolved}
          resolvedUri={resolved}
          isMuted={isMuted}
          isPaused={isPaused}
          width={playerWidth}
          height={playerHeight}
        />
      )}
    </View>
  );
}

function NativeRingVideoThumbnail({ resolvedUri }) {
  const thumbPlayer = useVideoPlayer(resolvedUri, (p) => {
    p.muted = true;
    p.loop = false;
  });

  useEffect(() => {
    if (!thumbPlayer) return undefined;
    const sub = thumbPlayer.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        try {
          thumbPlayer.currentTime = 0.2;
          thumbPlayer.pause();
        } catch (e) {
          // Ignore seek notice
        }
      }
    });
    return () => {
      sub.remove();
    };
  }, [thumbPlayer]);

  return (
    <VideoView
      player={thumbPlayer}
      style={{ width: 54, height: 54 }}
      surfaceType="textureView"
      nativeControls={false}
      contentFit="cover"
    />
  );
}

function RingVideoFramePreview({ videoUri }) {
  const resolved = resolveMediaUrl(videoUri);
  if (!resolved) return null;

  return (
    <View
      style={{
        width: 54,
        height: 54,
        borderRadius: 27,
        overflow: 'hidden',
        backgroundColor: '#111115',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {Platform.OS === 'web' ? (
        <video
          src={`${resolved}#t=0.2`}
          muted
          playsInline
          preload="metadata"
          style={{
            width: 54,
            height: 54,
            objectFit: 'cover',
            borderRadius: 27,
          }}
        />
      ) : (
        <NativeRingVideoThumbnail key={resolved} resolvedUri={resolved} />
      )}

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: 'rgba(0, 0, 0, 0.48)',
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.55)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="play" size={10} color="#FFFFFF" />
      </View>
    </View>
  );
}

function StatusRingPreviewContent({
  latestStatus,
  fallbackAvatarUrl,
  fallbackInitial,
  fontsLoaded,
  textPrimary,
  glassSurfaceBg,
}) {
  if (latestStatus) {
    if (latestStatus.type === 'video' && latestStatus.mediaUrl) {
      return <RingVideoFramePreview videoUri={latestStatus.mediaUrl} />;
    }

    if (latestStatus.type === 'image' && latestStatus.mediaUrl) {
      return (
        <Image
          source={{ uri: resolveMediaUrl(latestStatus.mediaUrl) }}
          style={{ width: 54, height: 54, borderRadius: 27 }}
          resizeMode="cover"
        />
      );
    }

    return (
      <View
        style={{
          width: 54,
          height: 54,
          borderRadius: 27,
          paddingHorizontal: 5,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: latestStatus.backgroundColor || '#FF9500',
        }}
      >
        <Text
          numberOfLines={2}
          style={{
            fontSize: 9.5,
            fontWeight: '800',
            color: '#FFFFFF',
            textAlign: 'center',
            lineHeight: 11.5,
          }}
        >
          {latestStatus.textContent}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{
        width: 54,
        height: 54,
        borderRadius: 27,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: glassSurfaceBg,
      }}
    >
      {fallbackAvatarUrl ? (
        <Image
          source={{ uri: fallbackAvatarUrl }}
          style={{ width: 54, height: 54, borderRadius: 27 }}
          resizeMode="cover"
        />
      ) : (
        <Text
          style={{
            fontSize: 20,
            fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
            fontWeight: fontsLoaded ? undefined : '700',
            color: textPrimary,
          }}
        >
          {fallbackInitial}
        </Text>
      )}
    </View>
  );
}

function StatusRichTextAndLinkCard({ textContent, maxCardWidth }) {
  const raw = String(textContent || '').trim();
  const urls = extractUrlsFromText(raw);
  const firstUrl = urls.length > 0 ? urls[0] : null;
  const openableUrl = firstUrl ? normalizeOpenableUrl(firstUrl) : '';
  const isYouTube = /youtu\.be|youtube\.com/i.test(openableUrl);

  const captionParagraph = firstUrl
    ? raw.replace(firstUrl, '').trim()
    : raw;

  const charLen = captionParagraph.length;
  const dynamicFontSize =
    charLen > 160 ? 16.5 : charLen > 95 ? 19.5 : charLen > 45 ? 23 : 27;
  const dynamicLineHeight = Math.round(dynamicFontSize * 1.38);

  return (
    <View
      style={{
        width: '100%',
        paddingHorizontal: 52,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
      }}
    >
      {captionParagraph.length > 0 && (
        <Text
          style={{
            width: '100%',
            fontSize: dynamicFontSize,
            lineHeight: dynamicLineHeight,
            fontWeight: '800',
            color: '#FFFFFF',
            textAlign: 'center',
            flexShrink: 1,
          }}
        >
          {captionParagraph}
        </Text>
      )}

      {firstUrl && (
        <Pressable
          onPress={() => {
            if (openableUrl) Linking.openURL(openableUrl);
          }}
          style={{
            width: Math.min(maxCardWidth - 88, 340),
            borderRadius: 22,
            padding: 14,
            backgroundColor: 'rgba(15, 15, 20, 0.42)',
            borderWidth: 1.3,
            borderColor: 'rgba(255, 255, 255, 0.36)',
            gap: 8,
            zIndex: 40,
            ...(Platform.OS === 'web' && {
              backdropFilter: 'blur(20px) saturate(190%)',
              WebkitBackdropFilter: 'blur(20px) saturate(190%)',
              cursor: 'pointer',
            }),
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: isYouTube
                    ? '#EF4444'
                    : 'rgba(255, 255, 255, 0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={isYouTube ? 'logo-youtube' : 'link'}
                  size={15}
                  color="#FFFFFF"
                />
              </View>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '800',
                  color: '#FFFFFF',
                  letterSpacing: 0.2,
                }}
              >
                {isYouTube ? 'YouTube Link' : 'Web Link'}
              </Text>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: 'rgba(255, 255, 255, 0.22)',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}>
                Open
              </Text>
              <Feather name="external-link" size={11} color="#FFFFFF" />
            </View>
          </View>

          <Text
            numberOfLines={2}
            style={{
              fontSize: 13,
              fontWeight: '600',
              color: '#93C5FD',
              textDecorationLine: 'underline',
              lineHeight: 18,
            }}
          >
            {firstUrl}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function ChatListScreen({
  currentUser,
  externalChats = [],
  mutedIds = [],
  blockedIds = [],
  themeMode = 'system',
  onOpenProfile,
  onOpenChat,
  onMenuAction,
  onDirectSendMedia,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const { width, height } = useWindowDimensions();

  const [fontsLoaded] = useFonts({
    Quicksand_700Bold,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [selectedContactForSheet, setSelectedContactForSheet] = useState(null);

  // Chat list long-press actions (Pin, Archive, Leave group [groups only], Delete chat)
  const [longPressTargetChat, setLongPressTargetChat] = useState(null);
  const [pressedChatAction, setPressedChatAction] = useState(null);
  const [pinnedIds, setPinnedIds] = useState([]);
  const [archivedIds, setArchivedIds] = useState([]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [showArchivedView, setShowArchivedView] = useState(false);
  const [isLeavingGroup, setIsLeavingGroup] = useState(false);

  const activeSheetContact = selectedContactForSheet
    ? (externalChats || []).find(
        (c) =>
          normalizeEntityId(c.groupId || c.backendUserId || c.id) ===
          normalizeEntityId(
            selectedContactForSheet.groupId ||
              selectedContactForSheet.backendUserId ||
              selectedContactForSheet.id
          )
      ) || selectedContactForSheet
    : null;

  const [isHeaderCameraOpen, setIsHeaderCameraOpen] = useState(false);
  const [pendingQuickMedia, setPendingQuickMedia] = useState(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [isSendingQuickMedia, setIsSendingQuickMedia] = useState(false);

  const [myStatusGroup, setMyStatusGroup] = useState(null);
  const [contactStatusGroups, setContactStatusGroups] = useState([]);
  const [isStatusComposerOpen, setIsStatusComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState('text');
  const [statusText, setStatusText] = useState('');
  const [statusBgColor, setStatusBgColor] = useState(STATUS_BG_COLORS[0]);
  const [statusMediaUri, setStatusMediaUri] = useState(null);
  const [statusWebFile, setStatusWebFile] = useState(null);
  const [statusCaption, setStatusCaption] = useState('');
  const [isPostingStatus, setIsPostingStatus] = useState(false);
  const [isStatusCameraOpen, setIsStatusCameraOpen] = useState(false);

  const [viewingGroup, setViewingGroup] = useState(null);
  const [viewingIndex, setViewingIndex] = useState(0);
  const [storyProgress, setStoryProgress] = useState(0);
  const [isStoryPaused, setIsStoryPaused] = useState(false);
  const [isStoryMuted, setIsStoryMuted] = useState(false);
  const [isViewersSheetOpen, setIsViewersSheetOpen] = useState(false);
  const [statusReplyText, setStatusReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [likeToastAlert, setLikeToastAlert] = useState(null);
  const [bottomPillNotice, setBottomPillNotice] = useState(null);
  const [floatingHearts, setFloatingHearts] = useState([]);
  const storyTimerRef = useRef(null);
  const noticeTimerRef = useRef(null);

  const bgColor = isDarkMode ? '#000000' : '#F8F7F4';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#475569';
  const glassSurfaceBg = isDarkMode
    ? 'rgba(22, 22, 28, 0.88)'
    : 'rgba(255, 255, 255, 0.92)';
  const glassOuterStroke = isDarkMode
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(15, 23, 42, 0.09)';
  const saffronAccent = '#FF9500';

  const storyMediaWidth = Math.min(width - 28, 520);
  const storyMediaHeight = Math.round(height * 0.64);

  const myUserId = normalizeEntityId(currentUser?._id || currentUser?.id);
  const chatMetaStorageKey = myUserId
    ? `messageco_chat_meta_${myUserId}`
    : null;

  const myAvatarUrl = resolveMediaUrl(
    currentUser?.avatarUri || currentUser?.avatar
  );
  const myInitial = currentUser?.name
    ? currentUser.name.trim().charAt(0).toUpperCase()
    : 'M';

  const showBottomLiquidPill = useCallback(
    (label, iconName = 'checkmark-circle', iconColor = '#FF9500') => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setBottomPillNotice({ label, iconName, iconColor });
      noticeTimerRef.current = setTimeout(() => {
        setBottomPillNotice(null);
      }, 2800);
    },
    []
  );

  useEffect(() => {
    if (!chatMetaStorageKey) return;
    AsyncStorage.getItem(chatMetaStorageKey)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.pinnedIds)) setPinnedIds(parsed.pinnedIds);
        if (Array.isArray(parsed?.archivedIds))
          setArchivedIds(parsed.archivedIds);
        if (Array.isArray(parsed?.deletedIds)) setDeletedIds(parsed.deletedIds);
      })
      .catch(() => {});
  }, [chatMetaStorageKey]);

  const persistChatMeta = useCallback(
    (nextPinned, nextArchived, nextDeleted) => {
      if (!chatMetaStorageKey) return;
      AsyncStorage.setItem(
        chatMetaStorageKey,
        JSON.stringify({
          pinnedIds: nextPinned,
          archivedIds: nextArchived,
          deletedIds: nextDeleted,
        })
      ).catch(() => {});
    },
    [chatMetaStorageKey]
  );

  const getChatKey = useCallback((chatItem) => {
    const id = normalizeEntityId(
      chatItem?.groupId || chatItem?.backendUserId || chatItem?.id
    );
    return chatItem?.isGroup ? `group_${id}` : id;
  }, []);

  const handleTogglePinChat = (chatItem) => {
    const key = getChatKey(chatItem);
    if (!key) return;
    const isPinned = pinnedIds.includes(key);
    const nextPinned = isPinned
      ? pinnedIds.filter((k) => k !== key)
      : [key, ...pinnedIds];
    setPinnedIds(nextPinned);
    persistChatMeta(nextPinned, archivedIds, deletedIds);
    setLongPressTargetChat(null);
    showBottomLiquidPill(
      isPinned ? 'Unpinned chat' : 'Pinned to top',
      'bookmark',
      saffronAccent
    );
  };

  const handleToggleArchiveChat = (chatItem) => {
    const key = getChatKey(chatItem);
    if (!key) return;
    const isArchived = archivedIds.includes(key);
    const nextArchived = isArchived
      ? archivedIds.filter((k) => k !== key)
      : [...archivedIds, key];
    const nextPinned = !isArchived
      ? pinnedIds.filter((k) => k !== key)
      : pinnedIds;
    setArchivedIds(nextArchived);
    setPinnedIds(nextPinned);
    persistChatMeta(nextPinned, nextArchived, deletedIds);
    setLongPressTargetChat(null);
    showBottomLiquidPill(
      isArchived ? 'Moved to Chats' : 'Chat archived',
      'archive',
      isArchived ? '#22C55E' : saffronAccent
    );
  };

  const performDeleteChat = (chatItem) => {
    const key = getChatKey(chatItem);
    if (!key) return;
    const nextDeleted = Array.from(new Set([...deletedIds, key]));
    const nextPinned = pinnedIds.filter((k) => k !== key);
    const nextArchived = archivedIds.filter((k) => k !== key);
    setDeletedIds(nextDeleted);
    setPinnedIds(nextPinned);
    setArchivedIds(nextArchived);
    persistChatMeta(nextPinned, nextArchived, nextDeleted);
    setLongPressTargetChat(null);
    if (typeof onMenuAction === 'function') {
      onMenuAction('delete_chat', chatItem);
    }
    showBottomLiquidPill('Chat deleted', 'trash-outline', '#EF4444');
  };

  const handleConfirmDeleteChat = (chatItem) => {
    if (!chatItem) return;
    if (Platform.OS === 'web') {
      const ok = window.confirm(`Delete chat with "${chatItem.name}"?`);
      if (ok) performDeleteChat(chatItem);
      return;
    }
    Alert.alert(
      'Delete chat',
      `Remove "${chatItem.name}" from your chat list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => performDeleteChat(chatItem),
        },
      ]
    );
  };

  const performLeaveGroup = async (chatItem) => {
    if (!chatItem?.isGroup || isLeavingGroup) return;
    const gid = normalizeEntityId(
      chatItem.groupId || chatItem.backendGroupId || chatItem.id
    );
    setIsLeavingGroup(true);
    try {
      if (
        currentUser?.token &&
        myUserId &&
        /^[a-fA-F0-9]{24}$/.test(gid) &&
        /^[a-fA-F0-9]{24}$/.test(myUserId)
      ) {
        const res = await fetch(
          `${API_BASE_URL}/api/groups/${gid}/members/${myUserId}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${currentUser.token}` },
          }
        );
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          Alert.alert(
            'Could not leave',
            errJson.message || 'Failed to leave group.'
          );
          return;
        }
      }

      const key = `group_${gid}`;
      const nextDeleted = Array.from(new Set([...deletedIds, key]));
      const nextPinned = pinnedIds.filter((k) => k !== key);
      const nextArchived = archivedIds.filter((k) => k !== key);
      setDeletedIds(nextDeleted);
      setPinnedIds(nextPinned);
      setArchivedIds(nextArchived);
      persistChatMeta(nextPinned, nextArchived, nextDeleted);
      setLongPressTargetChat(null);

      if (typeof onMenuAction === 'function') {
        onMenuAction('leave_group', chatItem);
      }
      showBottomLiquidPill('Left group', 'log-out-outline', '#EF4444');
    } catch (err) {
      console.error('Leave group error:', err);
      Alert.alert('Error', 'Could not leave group right now.');
    } finally {
      setIsLeavingGroup(false);
    }
  };

  const handleConfirmLeaveGroup = (chatItem) => {
    if (!chatItem?.isGroup) return;
    if (Platform.OS === 'web') {
      const ok = window.confirm(`Leave group "${chatItem.name}"?`);
      if (ok) performLeaveGroup(chatItem);
      return;
    }
    Alert.alert('Leave group', `Leave "${chatItem.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => performLeaveGroup(chatItem),
      },
    ]);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const fetchStatuses = useCallback(async () => {
    if (!currentUser?.token) return;
    try {
      const knownPhones = (externalChats || [])
        .map((c) => c.phone)
        .filter(Boolean)
        .join(',');

      const queryStr = knownPhones
        ? `?phones=${encodeURIComponent(knownPhones)}`
        : '';

      const res = await fetch(`${API_BASE_URL}/api/status${queryStr}`, {
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyStatusGroup(data.myStatusGroup || null);
        setContactStatusGroups(data.contactStatusGroups || []);

        setViewingGroup((prev) => {
          if (!prev) return null;
          if (prev.isMine) return data.myStatusGroup || null;
          const updatedPeer = (data.contactStatusGroups || []).find(
            (g) => String(g.user?._id) === String(prev.user?._id)
          );
          return updatedPeer || prev;
        });
      }
    } catch (err) {
      console.error('Failed to fetch statuses:', err);
    }
  }, [currentUser?.token, externalChats]);

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  useEffect(() => {
    const handleStatusUpdated = () => {
      fetchStatuses();
    };

    const handleStatusLikedAlert = (payload) => {
      if (String(payload?.ownerId) === myUserId) {
        setLikeToastAlert({
          likerName: payload.liker?.name || 'Someone',
          preview: payload.preview || 'your status',
        });
        fetchStatuses();
        setTimeout(() => {
          setLikeToastAlert(null);
        }, 3800);
      }
    };

    socket.on('status_updated', handleStatusUpdated);
    socket.on('status_liked_alert', handleStatusLikedAlert);

    return () => {
      socket.off('status_updated', handleStatusUpdated);
      socket.off('status_liked_alert', handleStatusLikedAlert);
    };
  }, [fetchStatuses, myUserId]);

  useEffect(() => {
    if (!viewingGroup || !currentUser?.token) return;
    const currentStory = viewingGroup.statuses?.[viewingIndex];
    if (!currentStory || viewingGroup.isMine) return;

    fetch(`${API_BASE_URL}/api/status/${currentStory._id}/view`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${currentUser.token}` },
    })
      .then(() => fetchStatuses())
      .catch(() => {});
  }, [viewingGroup, viewingIndex, currentUser?.token, fetchStatuses]);

  const handleGoPrevStory = useCallback(() => {
    if (viewingIndex > 0) {
      setViewingIndex((i) => i - 1);
      setStoryProgress(0);
    } else {
      setStoryProgress(0);
    }
  }, [viewingIndex]);

  const handleGoNextStory = useCallback(() => {
    if (viewingIndex + 1 < (viewingGroup?.statuses?.length || 0)) {
      setViewingIndex((i) => i + 1);
      setStoryProgress(0);
    } else {
      setViewingGroup(null);
      setViewingIndex(0);
      setStoryProgress(0);
      setIsViewersSheetOpen(false);
    }
  }, [viewingIndex, viewingGroup?.statuses?.length]);

  useEffect(() => {
    if (
      !viewingGroup ||
      isViewersSheetOpen ||
      isStoryPaused ||
      statusReplyText.trim().length > 0
    ) {
      if (storyTimerRef.current) clearInterval(storyTimerRef.current);
      return;
    }

    const currentStory = viewingGroup.statuses?.[viewingIndex];
    const totalMs = currentStory?.type === 'video' ? 15000 : 5500;
    const stepMs = 50;

    storyTimerRef.current = setInterval(() => {
      setStoryProgress((prev) => {
        const next = prev + stepMs / totalMs;
        if (next >= 1) {
          clearInterval(storyTimerRef.current);
          handleGoNextStory();
          return 0;
        }
        return next;
      });
    }, stepMs);

    return () => {
      if (storyTimerRef.current) clearInterval(storyTimerRef.current);
    };
  }, [
    viewingGroup,
    viewingIndex,
    isViewersSheetOpen,
    isStoryPaused,
    statusReplyText,
    handleGoNextStory,
  ]);

  const spawnFloatingHearts = () => {
    const batchId = Date.now();
    const palette = ['#FF2E63', '#EF4444', '#FF5E7E', '#FF9500'];
    const newHearts = [
      {
        id: `${batchId}_1`,
        startX: -4,
        driftX: -28,
        rotateTo: '-22deg',
        peakScale: 1.25,
        size: 32,
        color: palette[0],
        delay: 0,
        duration: 1250,
      },
      {
        id: `${batchId}_2`,
        startX: 10,
        driftX: 24,
        rotateTo: '18deg',
        peakScale: 1.12,
        size: 26,
        color: palette[1],
        delay: 110,
        duration: 1350,
      },
      {
        id: `${batchId}_3`,
        startX: -14,
        driftX: -10,
        rotateTo: '-14deg',
        peakScale: 1.05,
        size: 22,
        color: palette[2],
        delay: 220,
        duration: 1400,
      },
      {
        id: `${batchId}_4`,
        startX: 4,
        driftX: 14,
        rotateTo: '24deg',
        peakScale: 1.18,
        size: 28,
        color: palette[3],
        delay: 300,
        duration: 1300,
      },
    ];
    setFloatingHearts((prev) => [...prev, ...newHearts]);
    setTimeout(() => {
      setFloatingHearts((prev) =>
        prev.filter((h) => !h.id.startsWith(String(batchId)))
      );
    }, 1850);
  };

  const handleToggleLikeStory = async () => {
    if (!viewingGroup || viewingGroup.isMine || !currentUser?.token) return;
    const currentStory = viewingGroup.statuses?.[viewingIndex];
    if (!currentStory) return;

    const nextLiked = !currentStory.isLiked;
    if (nextLiked) {
      spawnFloatingHearts();
    }

    setViewingGroup((prev) => {
      if (!prev) return prev;
      const updatedStatuses = prev.statuses.map((s, idx) =>
        idx === viewingIndex ? { ...s, isLiked: nextLiked } : s
      );
      return { ...prev, statuses: updatedStatuses };
    });

    try {
      await fetch(`${API_BASE_URL}/api/status/${currentStory._id}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
      fetchStatuses();
    } catch (err) {
      console.error('Status like error:', err);
    }
  };

  const handleSendStatusReply = () => {
    const trimmed = statusReplyText.trim();
    if (!trimmed || !viewingGroup || viewingGroup.isMine || isSendingReply) return;

    const currentStory = viewingGroup.statuses?.[viewingIndex];
    const owner = viewingGroup.user;
    if (!owner?._id || !myUserId) return;

    setIsSendingReply(true);
    const storySnippet =
      currentStory?.type === 'video'
        ? currentStory.caption || 'Video status'
        : currentStory?.type === 'image'
        ? currentStory.caption || 'Photo status'
        : currentStory?.textContent || 'Status';

    const replyMessageText = `Replied to status ("${storySnippet.slice(
      0,
      36
    )}"): ${trimmed}`;

    if (!socket.connected) socket.connect();
    socket.emit('send_message', {
      senderId: myUserId,
      receiverId: String(owner._id),
      ciphertext: replyMessageText,
      iv: 'plain_v1',
      clientMsgId: `st_reply_${Date.now()}`,
    });

    setStatusReplyText('');
    setIsSendingReply(false);
    setViewingGroup(null);
    setViewingIndex(0);

    if (typeof onOpenChat === 'function') {
      onOpenChat({
        id: String(owner._id),
        backendUserId: String(owner._id),
        name: owner.name || 'Contact',
        phone: owner.phone || '',
        avatarUri: resolveMediaUrl(owner.avatar),
        isGroup: false,
      });
    }
  };

  const handlePickStatusPhoto = async () => {
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (event) => {
          const file = event.target?.files?.[0];
          if (!file) return;
          setStatusWebFile(file);
          setStatusMediaUri(URL.createObjectURL(file));
          setComposerMode('image');
          setIsStatusComposerOpen(true);
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow photo library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setStatusWebFile(null);
        setStatusMediaUri(result.assets[0].uri);
        setComposerMode('image');
        setIsStatusComposerOpen(true);
      }
    } catch (err) {
      console.error('Status photo picker error:', err);
    }
  };

  const handlePickStatusVideo = async () => {
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'video/*';
        input.onchange = (event) => {
          const file = event.target?.files?.[0];
          if (!file) return;
          setStatusWebFile(file);
          setStatusMediaUri(URL.createObjectURL(file));
          setComposerMode('video');
          setIsStatusComposerOpen(true);
        };
        input.click();
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Please allow video library access.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setStatusWebFile(null);
        setStatusMediaUri(result.assets[0].uri);
        setComposerMode('video');
        setIsStatusComposerOpen(true);
      }
    } catch (err) {
      console.error('Status video picker error:', err);
    }
  };

  const handlePublishStatus = async () => {
    if (!currentUser?.token || isPostingStatus) return;

    if (composerMode === 'text' && !statusText.trim()) {
      Alert.alert('Empty Status', 'Please write something for your status.');
      return;
    }
    if (
      (composerMode === 'image' || composerMode === 'video') &&
      !statusMediaUri &&
      !statusWebFile
    ) {
      return;
    }

    setIsPostingStatus(true);
    try {
      let uploadedPath = '';

      if (
        (composerMode === 'image' || composerMode === 'video') &&
        (statusMediaUri || statusWebFile)
      ) {
        const upRes = await uploadStatusMediaToServer(
          statusMediaUri,
          composerMode,
          statusWebFile
        );
        if (!upRes.filePath) {
          const msg = upRes.error || 'Could not upload media.';
          if (Platform.OS === 'web') window.alert(msg);
          else Alert.alert('Upload Failed', msg);
          setIsPostingStatus(false);
          return;
        }
        uploadedPath = upRes.filePath;
      }

      const res = await fetch(`${API_BASE_URL}/api/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify({
          type: composerMode,
          mediaUrl: uploadedPath,
          caption: statusCaption.trim(),
          textContent: statusText.trim(),
          backgroundColor: statusBgColor,
        }),
      });

      if (res.ok) {
        setIsStatusComposerOpen(false);
        setStatusText('');
        setStatusCaption('');
        setStatusMediaUri(null);
        setStatusWebFile(null);
        await fetchStatuses();
        showBottomLiquidPill('Status posted', 'checkmark-circle', '#22C55E');
      } else {
        const errData = await res.json().catch(() => ({}));
        const errMsg = errData.message || 'Failed to publish status.';
        if (Platform.OS === 'web') window.alert(errMsg);
        else Alert.alert('Status Error', errMsg);
      }
    } catch (err) {
      console.error('Publish status error:', err);
      Alert.alert('Status Error', 'Could not post status right now.');
    } finally {
      setIsPostingStatus(false);
    }
  };

  const handleSendQuickMediaToStatus = async () => {
    if (!pendingQuickMedia || !currentUser?.token || isSendingQuickMedia) return;
    setIsSendingQuickMedia(true);
    try {
      const normalizedType =
        pendingQuickMedia.type === 'video' ? 'video' : 'image';
      const upRes = await uploadStatusMediaToServer(
        pendingQuickMedia.uri,
        normalizedType,
        null
      );
      if (!upRes.filePath) {
        const msg = upRes.error || 'Could not upload media.';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Upload Failed', msg);
        setIsSendingQuickMedia(false);
        return;
      }

      const res = await fetch(`${API_BASE_URL}/api/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`,
        },
        body: JSON.stringify({
          type: normalizedType,
          mediaUrl: upRes.filePath,
          caption: (pendingQuickMedia.caption || '').trim(),
          textContent: '',
          backgroundColor: STATUS_BG_COLORS[0],
        }),
      });

      if (res.ok) {
        setPendingQuickMedia(null);
        setPickerSearch('');
        await fetchStatuses();
        showBottomLiquidPill('Status posted', 'checkmark-circle', '#22C55E');
      }
    } catch (err) {
      console.error('Quick status post error:', err);
    } finally {
      setIsSendingQuickMedia(false);
    }
  };

  const handleSendQuickMediaToContact = async (targetChat) => {
    if (!pendingQuickMedia || !targetChat || isSendingQuickMedia) return;
    const targetId = normalizeEntityId(targetChat.backendUserId || targetChat.id);
    if (!targetId || !myUserId) return;

    setIsSendingQuickMedia(true);
    try {
      const isVid = pendingQuickMedia.type === 'video';
      const upRes = await uploadStatusMediaToServer(
        pendingQuickMedia.uri,
        isVid ? 'video' : 'image',
        null
      );
      if (!upRes.filePath) {
        const msg = upRes.error || 'Could not upload media.';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Upload Failed', msg);
        setIsSendingQuickMedia(false);
        return;
      }

      const payload = JSON.stringify({
        __msgco_media: true,
        type: isVid ? 'video' : 'image',
        text: (pendingQuickMedia.caption || '').trim(),
        imageUri: isVid ? null : upRes.filePath,
        videoUri: isVid ? upRes.filePath : null,
      });

      if (!socket.connected) socket.connect();
      socket.emit('send_message', {
        senderId: myUserId,
        receiverId: targetId,
        ciphertext: payload,
        iv: isVid ? 'media_video' : 'media_image',
        clientMsgId: `cam_${Date.now()}`,
      });

      const previewLabel = isVid ? 'Video' : 'Photo';
      if (typeof onDirectSendMedia === 'function') {
        onDirectSendMedia(targetChat, previewLabel);
      }

      setPendingQuickMedia(null);
      setPickerSearch('');
      showBottomLiquidPill(
        `Sent to ${targetChat.name || 'Contact'}`,
        'checkmark-circle',
        '#22C55E'
      );

      if (typeof onOpenChat === 'function') {
        onOpenChat(targetChat);
      }
    } catch (err) {
      console.error('Quick contact media send error:', err);
    } finally {
      setIsSendingQuickMedia(false);
    }
  };

  const handleDeleteCurrentStory = async () => {
    if (!viewingGroup || !viewingGroup.isMine || !currentUser?.token) return;
    const currentStory = viewingGroup.statuses?.[viewingIndex];
    if (!currentStory) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/status/${currentStory._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${currentUser.token}` },
      });
      if (res.ok) {
        setViewingGroup(null);
        setViewingIndex(0);
        setIsViewersSheetOpen(false);
        await fetchStatuses();
        showBottomLiquidPill('Status deleted', 'trash-outline', '#EF4444');
      }
    } catch (err) {
      console.error('Delete status error:', err);
    }
  };

  const archivedCount = useMemo(() => {
    return (externalChats || []).filter((item) => {
      const key = getChatKey(item);
      return !deletedIds.includes(key) && archivedIds.includes(key);
    }).length;
  }, [externalChats, archivedIds, deletedIds, getChatKey]);

  const filteredChats = useMemo(() => {
    const base = (externalChats || []).filter((item) => {
      const key = getChatKey(item);
      if (deletedIds.includes(key)) return false;
      const isArchived = archivedIds.includes(key);
      if (showArchivedView ? !isArchived : isArchived) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (item.phone || '').toLowerCase().includes(q) ||
        (item.lastMessage || '').toLowerCase().includes(q)
      );
    });

    return [...base].sort((a, b) => {
      const aPinned = pinnedIds.includes(getChatKey(a)) ? 1 : 0;
      const bPinned = pinnedIds.includes(getChatKey(b)) ? 1 : 0;
      return bPinned - aPinned;
    });
  }, [
    externalChats,
    deletedIds,
    archivedIds,
    pinnedIds,
    showArchivedView,
    searchQuery,
    getChatKey,
  ]);

  const pickerFilteredContacts = (externalChats || []).filter((item) => {
    if (item.isGroup) return false;
    const tid = normalizeEntityId(item.backendUserId || item.id);
    if (blockedIds.includes(tid)) return false;
    if (!pickerSearch.trim()) return true;
    const q = pickerSearch.toLowerCase();
    return (
      (item.name || '').toLowerCase().includes(q) ||
      (item.phone || '').toLowerCase().includes(q)
    );
  });

  const activeStory = viewingGroup?.statuses?.[viewingIndex] || null;
  const hasMyStories = Boolean(
    myStatusGroup && myStatusGroup.statuses && myStatusGroup.statuses.length > 0
  );
  const myLatestStatus = hasMyStories
    ? myStatusGroup.statuses[myStatusGroup.statuses.length - 1]
    : null;
  const hasMultipleStories = (viewingGroup?.statuses?.length || 0) > 1;

  const longPressKey = longPressTargetChat
    ? getChatKey(longPressTargetChat)
    : '';
  const isLongPressPinned = longPressKey
    ? pinnedIds.includes(longPressKey)
    : false;
  const isLongPressArchived = longPressKey
    ? archivedIds.includes(longPressKey)
    : false;

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Live Status Like Toast Notification */}
      {likeToastAlert && (
        <MotiView
          from={{ opacity: 0, translateY: -24 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 220 }}
          style={{
            position: 'absolute',
            top: Platform.OS === 'web' ? 16 : 48,
            left: 18,
            right: 18,
            zIndex: 100,
            paddingHorizontal: 16,
            paddingVertical: 11,
            borderRadius: 22,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: isDarkMode
              ? 'rgba(28, 28, 34, 0.96)'
              : 'rgba(255, 255, 255, 0.97)',
            borderWidth: 1.3,
            borderColor: 'rgba(239, 68, 68, 0.35)',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.25,
            shadowRadius: 20,
            elevation: 14,
          }}
        >
          <Ionicons name="heart" size={19} color="#EF4444" />
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 13.5,
              fontWeight: '700',
              color: textPrimary,
            }}
          >
            {likeToastAlert.likerName} liked your status
          </Text>
        </MotiView>
      )}

      {/* Top Header */}
      <View
        style={{
          paddingTop: Platform.OS === 'web' ? 18 : 50,
          paddingBottom: 10,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {showArchivedView && (
            <Pressable
              onPress={() => setShowArchivedView(false)}
              hitSlop={8}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.2,
                borderColor: glassOuterStroke,
              }}
            >
              <Feather name="chevron-left" size={20} color={textPrimary} />
            </Pressable>
          )}
          <Text
            style={{
              fontSize: 25,
              fontWeight: '800',
              color: textPrimary,
              letterSpacing: -0.5,
            }}
          >
            {showArchivedView ? 'Archived' : 'MessageCo'}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Pressable
            onPress={() => setIsHeaderCameraOpen(true)}
            hitSlop={8}
            accessibilityLabel="Open Camera"
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.3,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                cursor: 'pointer',
              }),
            }}
          >
            <Ionicons name="camera-outline" size={20} color={textPrimary} />
          </Pressable>

          <Pressable
            onPress={onOpenProfile}
            hitSlop={8}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.4,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            {myAvatarUrl ? (
              <Image
                source={{ uri: myAvatarUrl }}
                style={{ width: 42, height: 42, borderRadius: 21 }}
                resizeMode="cover"
              />
            ) : (
              <Text
                style={{
                  fontSize: 17,
                  fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                  fontWeight: fontsLoaded ? undefined : '700',
                  color: textPrimary,
                  includeFontPadding: false,
                }}
              >
                {myInitial}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => setIsHeaderMenuOpen(true)}
            hitSlop={10}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.3,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <Feather name="more-vertical" size={19} color={textPrimary} />
          </Pressable>
        </View>
      </View>

      {/* Pure Liquid Glass Search Capsule */}
      <View style={{ paddingHorizontal: 18, marginBottom: 10 }}>
        <View
          style={{
            height: 44,
            borderRadius: 22,
            paddingHorizontal: 15,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: glassSurfaceBg,
            borderWidth: 1.2,
            borderColor: glassOuterStroke,
            ...(Platform.OS === 'web' && {
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            }),
          }}
        >
          <Feather name="search" size={17} color={textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search chats or people..."
            placeholderTextColor={textSecondary}
            style={{
              flex: 1,
              fontSize: 14.5,
              color: textPrimary,
              ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
            }}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Feather name="x" size={16} color={textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Top Liquid Glass Story Tray */}
      {!showArchivedView && (
        <View style={{ marginBottom: 10 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 18,
              gap: 14,
              alignItems: 'center',
            }}
          >
            <View style={{ alignItems: 'center', width: 68 }}>
              <View style={{ position: 'relative' }}>
                <Pressable
                  onPress={() => {
                    if (hasMyStories) {
                      setViewingGroup(myStatusGroup);
                      setViewingIndex(0);
                      setStoryProgress(0);
                      setStatusReplyText('');
                    } else {
                      setComposerMode('text');
                      setStatusMediaUri(null);
                      setStatusWebFile(null);
                      setIsStatusComposerOpen(true);
                    }
                  }}
                  style={{
                    width: 63,
                    height: 63,
                    borderRadius: 31.5,
                    padding: 2.5,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: hasMyStories
                      ? saffronAccent
                      : glassOuterStroke,
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <StatusRingPreviewContent
                    latestStatus={myLatestStatus}
                    fallbackAvatarUrl={myAvatarUrl}
                    fallbackInitial={myInitial}
                    fontsLoaded={fontsLoaded}
                    textPrimary={textPrimary}
                    glassSurfaceBg={glassSurfaceBg}
                  />
                </Pressable>

                <Pressable
                  onPress={() => {
                    setComposerMode('text');
                    setStatusMediaUri(null);
                    setStatusWebFile(null);
                    setIsStatusComposerOpen(true);
                  }}
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: saffronAccent,
                    borderWidth: 2,
                    borderColor: bgColor,
                    alignItems: 'center',
                    justifyContent: 'center',
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <Feather name="plus" size={13} color="#FFFFFF" />
                </Pressable>
              </View>

              <Text
                numberOfLines={1}
                style={{
                  marginTop: 5,
                  fontSize: 11.5,
                  fontWeight: '600',
                  color: textSecondary,
                }}
              >
                My Status
              </Text>
            </View>

            {contactStatusGroups.map((group) => {
              const peer = group.user || {};
              const peerAvatar = resolveMediaUrl(peer.avatar);
              const initial = peer.name
                ? peer.name.trim().charAt(0).toUpperCase()
                : 'U';
              const latestPeerStatus =
                group.statuses && group.statuses.length > 0
                  ? group.statuses[group.statuses.length - 1]
                  : null;

              return (
                <Pressable
                  key={peer._id}
                  onPress={() => {
                    setViewingGroup(group);
                    setViewingIndex(0);
                    setStoryProgress(0);
                    setStatusReplyText('');
                  }}
                  style={{
                    alignItems: 'center',
                    width: 68,
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <View
                    style={{
                      width: 63,
                      height: 63,
                      borderRadius: 31.5,
                      padding: 2.5,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2.2,
                      borderColor: group.hasUnseen
                        ? saffronAccent
                        : isDarkMode
                        ? 'rgba(255, 255, 255, 0.28)'
                        : 'rgba(15, 23, 42, 0.22)',
                    }}
                  >
                    <StatusRingPreviewContent
                      latestStatus={latestPeerStatus}
                      fallbackAvatarUrl={peerAvatar}
                      fallbackInitial={initial}
                      fontsLoaded={fontsLoaded}
                      textPrimary={textPrimary}
                      glassSurfaceBg={glassSurfaceBg}
                    />
                  </View>

                  <Text
                    numberOfLines={1}
                    style={{
                      marginTop: 5,
                      fontSize: 11.5,
                      fontWeight: group.hasUnseen ? '700' : '500',
                      color: group.hasUnseen ? textPrimary : textSecondary,
                    }}
                  >
                    {peer.name?.split(' ')[0] || 'Contact'}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Subtle Archived Bar (when archived chats exist) */}
      {!showArchivedView && archivedCount > 0 && (
        <View style={{ paddingHorizontal: 18, marginBottom: 8 }}>
          <Pressable
            onPress={() => setShowArchivedView(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 15,
              paddingVertical: 10,
              borderRadius: 20,
              backgroundColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.06)'
                : 'rgba(15, 23, 42, 0.04)',
              borderWidth: 1,
              borderColor: glassOuterStroke,
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Feather name="archive" size={16} color={textSecondary} />
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: textPrimary,
                }}
              >
                Archived
              </Text>
            </View>
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '700',
                color: saffronAccent,
              }}
            >
              {archivedCount}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Pure Liquid Glass Chat Cards List */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 2,
          paddingBottom: 115,
          gap: 10,
        }}
      >
        {filteredChats.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 90,
              gap: 8,
            }}
          >
            <Ionicons
              name={showArchivedView ? 'archive-outline' : 'chatbubbles-outline'}
              size={40}
              color={textSecondary}
            />
            <Text
              style={{
                fontSize: 15,
                fontWeight: '600',
                color: textSecondary,
              }}
            >
              {showArchivedView
                ? 'No archived chats'
                : 'No conversations yet'}
            </Text>
          </View>
        ) : (
          filteredChats.map((chatItem) => {
            const targetId = normalizeEntityId(
              chatItem.groupId || chatItem.backendUserId || chatItem.id
            );
            const chatKey = getChatKey(chatItem);
            const isItemPinned = pinnedIds.includes(chatKey);
            const isItemMuted = mutedIds.includes(targetId);
            const isItemBlocked =
              !chatItem.isGroup && blockedIds.includes(targetId);
            const avatarCacheKey =
              chatItem.updatedAtIso || chatItem.avatar || '';
            const avatarUrl = resolveMediaUrl(
              chatItem.avatarUri || chatItem.avatar,
              avatarCacheKey
            );
            const initial = chatItem.name
              ? chatItem.name.trim().charAt(0).toUpperCase()
              : 'C';
            const hasUnread = (chatItem.unreadCount || 0) > 0;

            return (
              <Pressable
                key={chatItem.id}
                delayLongPress={260}
                onLongPress={() => setLongPressTargetChat(chatItem)}
                onPress={() => {
                  if (typeof onOpenChat === 'function') onOpenChat(chatItem);
                }}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 13,
                  paddingHorizontal: 14,
                  borderRadius: 26,
                  backgroundColor: isDarkMode
                    ? 'rgba(24, 24, 30, 0.84)'
                    : 'rgba(255, 255, 255, 0.94)',
                  borderWidth: 1.25,
                  borderColor: hasUnread
                    ? 'rgba(255, 149, 0, 0.35)'
                    : isDarkMode
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(15, 23, 42, 0.08)',
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: isDarkMode ? 0.42 : 0.06,
                  shadowRadius: 14,
                  elevation: 4,
                  gap: 13,
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(22px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(22px) saturate(190%)',
                    boxShadow: isDarkMode
                      ? 'inset 0 1.2px 1.5px rgba(255,255,255,0.20), 0 8px 20px rgba(0,0,0,0.45)'
                      : 'inset 0 1.5px 2px #FFFFFF, 0 6px 18px rgba(15,23,42,0.06)',
                    cursor: 'pointer',
                  }),
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 22,
                    right: 22,
                    height: 1.2,
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 255, 255, 0.24)'
                      : '#FFFFFF',
                  }}
                />

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    setSelectedContactForSheet(chatItem);
                  }}
                  style={{ position: 'relative' }}
                >
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      overflow: 'hidden',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.10)'
                        : 'rgba(15, 23, 42, 0.05)',
                      borderWidth: 1.2,
                      borderColor: isDarkMode
                        ? 'rgba(255, 255, 255, 0.20)'
                        : 'rgba(15, 23, 42, 0.10)',
                    }}
                  >
                    {avatarUrl ? (
                      <Image
                        key={avatarUrl}
                        source={{ uri: avatarUrl }}
                        style={{ width: 52, height: 52, borderRadius: 26 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text
                        style={{
                          fontSize: 20,
                          fontFamily: fontsLoaded
                            ? 'Quicksand_700Bold'
                            : undefined,
                          fontWeight: fontsLoaded ? undefined : '700',
                          color: textPrimary,
                        }}
                      >
                        {initial}
                      </Text>
                    )}
                  </View>

                  {!isItemBlocked && !chatItem.isGroup && chatItem.isOnline && (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 1,
                        right: 1,
                        width: 13.5,
                        height: 13.5,
                        borderRadius: 6.75,
                        backgroundColor: '#22C55E',
                        borderWidth: 2.2,
                        borderColor: isDarkMode ? '#18181E' : '#FFFFFF',
                      }}
                    />
                  )}
                </Pressable>

                <View style={{ flex: 1 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: 16.5,
                        fontWeight: '700',
                        color: textPrimary,
                        letterSpacing: -0.2,
                        marginRight: 8,
                      }}
                    >
                      {chatItem.name}
                    </Text>

                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: hasUnread ? '700' : '600',
                        color: hasUnread ? saffronAccent : textSecondary,
                      }}
                    >
                      {chatItem.updatedAt || ''}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontSize: 13.5,
                        fontWeight: hasUnread ? '600' : '400',
                        color: isItemBlocked
                          ? '#EF4444'
                          : hasUnread
                          ? textPrimary
                          : textSecondary,
                      }}
                    >
                      {isItemBlocked
                        ? 'Blocked contact'
                        : chatItem.lastMessage || 'Tap to message'}
                    </Text>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      {isItemPinned && (
                        <Feather
                          name="bookmark"
                          size={13.5}
                          color={saffronAccent}
                        />
                      )}
                      {isItemMuted && (
                        <Ionicons
                          name="notifications-off"
                          size={14}
                          color={textSecondary}
                        />
                      )}
                      {hasUnread && (
                        <View
                          style={{
                            minWidth: 21,
                            height: 21,
                            borderRadius: 10.5,
                            paddingHorizontal: 6,
                            backgroundColor: saffronAccent,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '800',
                              color: '#FFFFFF',
                            }}
                          >
                            {chatItem.unreadCount}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Centered Liquid Glass Long-Press Action Card (Pin / Archive / Leave group [group only] / Delete chat) */}
      <Modal
        visible={Boolean(longPressTargetChat)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLongPressTargetChat(null)}
      >
        <Pressable
          onPress={() => setLongPressTargetChat(null)}
          style={{
            flex: 1,
            backgroundColor: isDarkMode
              ? 'rgba(0, 0, 0, 0.56)'
              : 'rgba(15, 23, 42, 0.24)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 24,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 272 }}
          >
            <MotiView
              from={{ opacity: 0, scale: 0.88, translateY: 14 }}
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
                  ? 'rgba(26, 26, 32, 0.95)'
                  : 'rgba(255, 255, 255, 0.96)',
                borderWidth: 1.4,
                borderColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.24)'
                  : 'rgba(15, 23, 42, 0.10)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 14 },
                shadowOpacity: isDarkMode ? 0.72 : 0.16,
                shadowRadius: 26,
                elevation: 14,
                ...(Platform.OS === 'web' && {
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

              {/* Pin / Unpin */}
              <Pressable
                onPressIn={() => setPressedChatAction('pin')}
                onPressOut={() => setPressedChatAction(null)}
                onPress={() => handleTogglePinChat(longPressTargetChat)}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 13,
                  backgroundColor:
                    pressedChatAction === 'pin'
                      ? isDarkMode
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(15, 23, 42, 0.06)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Feather
                  name="bookmark"
                  size={19}
                  color={isLongPressPinned ? saffronAccent : textPrimary}
                />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  {isLongPressPinned ? 'Unpin' : 'Pin'}
                </Text>
              </Pressable>

              <View
                style={{
                  height: 1,
                  marginHorizontal: 18,
                  backgroundColor: glassOuterStroke,
                }}
              />

              {/* Archive / Unarchive */}
              <Pressable
                onPressIn={() => setPressedChatAction('archive')}
                onPressOut={() => setPressedChatAction(null)}
                onPress={() => handleToggleArchiveChat(longPressTargetChat)}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 13,
                  backgroundColor:
                    pressedChatAction === 'archive'
                      ? isDarkMode
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(15, 23, 42, 0.06)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Feather name="archive" size={19} color={textPrimary} />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  {isLongPressArchived ? 'Unarchive' : 'Archive'}
                </Text>
              </Pressable>

              {/* Group-only: Leave group */}
              {longPressTargetChat?.isGroup && (
                <>
                  <View
                    style={{
                      height: 1,
                      marginHorizontal: 18,
                      backgroundColor: glassOuterStroke,
                    }}
                  />
                  <Pressable
                    disabled={isLeavingGroup}
                    onPressIn={() => setPressedChatAction('leave')}
                    onPressOut={() => setPressedChatAction(null)}
                    onPress={() => handleConfirmLeaveGroup(longPressTargetChat)}
                    style={{
                      marginHorizontal: 8,
                      marginVertical: 2,
                      paddingVertical: 13,
                      paddingHorizontal: 16,
                      borderRadius: 999,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 13,
                      backgroundColor:
                        pressedChatAction === 'leave'
                          ? 'rgba(239, 68, 68, 0.12)'
                          : 'transparent',
                      ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                    }}
                  >
                    {isLeavingGroup ? (
                      <ActivityIndicator size="small" color="#EF4444" />
                    ) : (
                      <Feather name="log-out" size={19} color="#EF4444" />
                    )}
                    <Text
                      style={{
                        fontSize: 15.5,
                        fontWeight: '600',
                        color: '#EF4444',
                      }}
                    >
                      Leave group
                    </Text>
                  </Pressable>
                </>
              )}

              <View
                style={{
                  height: 1,
                  marginHorizontal: 18,
                  backgroundColor: glassOuterStroke,
                }}
              />

              {/* Delete chat */}
              <Pressable
                onPressIn={() => setPressedChatAction('delete')}
                onPressOut={() => setPressedChatAction(null)}
                onPress={() => handleConfirmDeleteChat(longPressTargetChat)}
                style={{
                  marginHorizontal: 8,
                  marginVertical: 2,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 13,
                  backgroundColor:
                    pressedChatAction === 'delete'
                      ? 'rgba(239, 68, 68, 0.12)'
                      : 'transparent',
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Feather name="trash-2" size={19} color="#EF4444" />
                <Text
                  style={{
                    fontSize: 15.5,
                    fontWeight: '600',
                    color: '#EF4444',
                  }}
                >
                  Delete chat
                </Text>
              </Pressable>
            </MotiView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Bottom Floating Pure Liquid Glass Toast Pill */}
      {bottomPillNotice && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 96,
            left: 0,
            right: 0,
            alignItems: 'center',
            zIndex: 120,
          }}
        >
          <MotiView
            from={{ opacity: 0, translateY: 16, scale: 0.94 }}
            animate={{ opacity: 1, translateY: 0, scale: 1 }}
            transition={{ type: 'timing', duration: 220 }}
            style={{
              height: 44,
              paddingHorizontal: 18,
              borderRadius: 22,
              overflow: 'hidden',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: isDarkMode
                ? 'rgba(26, 26, 33, 0.90)'
                : 'rgba(255, 255, 255, 0.94)',
              borderWidth: 1.3,
              borderColor: isDarkMode
                ? 'rgba(255, 255, 255, 0.24)'
                : 'rgba(15, 23, 42, 0.12)',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: isDarkMode ? 0.55 : 0.12,
              shadowRadius: 16,
              elevation: 10,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(24px) saturate(200%)',
                WebkitBackdropFilter: 'blur(24px) saturate(200%)',
                boxShadow: isDarkMode
                  ? 'inset 0 1.2px 1.5px rgba(255,255,255,0.32), 0 10px 24px rgba(0,0,0,0.6)'
                  : 'inset 0 1.5px 2px #FFFFFF, 0 8px 20px rgba(15,23,42,0.10)',
              }),
            }}
          >
            <Ionicons
              name={bottomPillNotice.iconName}
              size={18}
              color={bottomPillNotice.iconColor}
            />
            <Text
              style={{
                fontSize: 13.5,
                fontWeight: '700',
                color: textPrimary,
                letterSpacing: 0.1,
              }}
            >
              {bottomPillNotice.label}
            </Text>
          </MotiView>
        </View>
      )}

      {/* Top Three-Dot Liquid Glass Menu */}
      {isHeaderMenuOpen && (
        <Modal
          visible={isHeaderMenuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsHeaderMenuOpen(false)}
        >
          <Pressable
            onPress={() => setIsHeaderMenuOpen(false)}
            style={{ flex: 1 }}
          >
            <MotiView
              from={{ opacity: 0, scale: 0.92, translateY: -8 }}
              animate={{ opacity: 1, scale: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 170 }}
              style={{
                position: 'absolute',
                top: Platform.OS === 'web' ? 66 : 98,
                right: 18,
                width: 210,
                borderRadius: 22,
                paddingVertical: 6,
                backgroundColor: isDarkMode
                  ? 'rgba(26, 26, 32, 0.95)'
                  : 'rgba(255, 255, 255, 0.97)',
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.25,
                shadowRadius: 22,
                elevation: 12,
              }}
            >
              <Pressable
                onPress={() => {
                  setIsHeaderMenuOpen(false);
                  setComposerMode('text');
                  setStatusMediaUri(null);
                  setStatusWebFile(null);
                  setIsStatusComposerOpen(true);
                }}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Ionicons
                  name="aperture-outline"
                  size={18}
                  color={saffronAccent}
                />
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  New status
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsHeaderMenuOpen(false);
                  if (typeof onMenuAction === 'function')
                    onMenuAction('new_group');
                }}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Feather name="users" size={17} color={textPrimary} />
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  New group
                </Text>
              </Pressable>

              {archivedCount > 0 && (
                <Pressable
                  onPress={() => {
                    setIsHeaderMenuOpen(false);
                    setShowArchivedView((prev) => !prev);
                  }}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Feather name="archive" size={17} color={textPrimary} />
                  <Text
                    style={{
                      fontSize: 14.5,
                      fontWeight: '600',
                      color: textPrimary,
                    }}
                  >
                    {showArchivedView ? 'Show chats' : `Archived (${archivedCount})`}
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  setIsHeaderMenuOpen(false);
                  if (typeof onMenuAction === 'function')
                    onMenuAction('mark_read');
                }}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={18}
                  color={textPrimary}
                />
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  Mark all read
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsHeaderMenuOpen(false);
                  if (typeof onMenuAction === 'function')
                    onMenuAction('settings');
                }}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Feather name="settings" size={17} color={textPrimary} />
                <Text
                  style={{
                    fontSize: 14.5,
                    fontWeight: '600',
                    color: textPrimary,
                  }}
                >
                  Settings
                </Text>
              </Pressable>
            </MotiView>
          </Pressable>
        </Modal>
      )}

      {/* Status Composer Modal */}
      <Modal
        visible={isStatusComposerOpen}
        transparent={false}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setIsStatusComposerOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor:
              composerMode === 'text' ? statusBgColor : '#000000',
            justifyContent: 'space-between',
            paddingTop: Platform.OS === 'web' ? 20 : 50,
            paddingBottom: Platform.OS === 'web' ? 24 : 34,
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
              onPress={() => setIsStatusComposerOpen(false)}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.16)',
                borderWidth: 1.2,
                borderColor: 'rgba(255, 255, 255, 0.34)',
                ...(Platform.OS === 'web' && {
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                  cursor: 'pointer',
                }),
              }}
            >
              <Feather name="x" size={20} color="#FFFFFF" />
            </Pressable>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {composerMode === 'text' && (
                <Pressable
                  onPress={() => {
                    const nextIdx =
                      (STATUS_BG_COLORS.indexOf(statusBgColor) + 1) %
                      STATUS_BG_COLORS.length;
                    setStatusBgColor(STATUS_BG_COLORS[nextIdx]);
                  }}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 255, 255, 0.34)',
                    ...(Platform.OS === 'web' && {
                      backdropFilter: 'blur(18px)',
                      WebkitBackdropFilter: 'blur(18px)',
                      cursor: 'pointer',
                    }),
                  }}
                >
                  <Ionicons
                    name="color-palette-outline"
                    size={20}
                    color="#FFFFFF"
                  />
                </Pressable>
              )}

              <Pressable
                onPress={() => setIsStatusCameraOpen(true)}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.34)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    cursor: 'pointer',
                  }),
                }}
              >
                <Ionicons name="camera-outline" size={20} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={handlePickStatusPhoto}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.34)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    cursor: 'pointer',
                  }),
                }}
              >
                <Ionicons name="image-outline" size={20} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={handlePickStatusVideo}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.34)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    cursor: 'pointer',
                  }),
                }}
              >
                <Ionicons name="videocam-outline" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {composerMode === 'video' && statusMediaUri ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                marginVertical: 16,
              }}
            >
              <StoryVideoPlayer
                videoUri={statusMediaUri}
                isMuted={false}
                isPaused={false}
                playerWidth={storyMediaWidth}
                playerHeight={storyMediaHeight}
              />
            </View>
          ) : composerMode === 'image' && statusMediaUri ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                marginVertical: 16,
              }}
            >
              <Image
                source={{ uri: statusMediaUri }}
                style={{
                  width: storyMediaWidth,
                  height: storyMediaHeight,
                  borderRadius: 22,
                }}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 20,
              }}
            >
              <TextInput
                value={statusText}
                onChangeText={setStatusText}
                placeholder="Type a status or paste a link..."
                placeholderTextColor="rgba(255, 255, 255, 0.62)"
                multiline
                maxLength={320}
                autoFocus
                style={{
                  width: '100%',
                  fontSize: statusText.length > 90 ? 19 : 25,
                  fontWeight: '800',
                  color: '#FFFFFF',
                  textAlign: 'center',
                  lineHeight: statusText.length > 90 ? 27 : 34,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />
            </View>
          )}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 10,
            }}
          >
            {(composerMode === 'image' || composerMode === 'video') && (
              <View
                style={{
                  flex: 1,
                  minHeight: 50,
                  borderRadius: 25,
                  paddingHorizontal: 18,
                  justifyContent: 'center',
                  backgroundColor: 'rgba(24, 24, 30, 0.72)',
                  borderWidth: 1.3,
                  borderColor: 'rgba(255, 255, 255, 0.28)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(22px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(22px) saturate(190%)',
                  }),
                }}
              >
                <TextInput
                  value={statusCaption}
                  onChangeText={setStatusCaption}
                  placeholder="Add a caption..."
                  placeholderTextColor="rgba(255, 255, 255, 0.68)"
                  style={{
                    fontSize: 15,
                    color: '#FFFFFF',
                    paddingVertical: 10,
                    ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                  }}
                />
              </View>
            )}

            <Pressable
              onPress={handlePublishStatus}
              disabled={isPostingStatus}
              accessibilityLabel="Post Status"
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: saffronAccent,
                borderWidth: 1.4,
                borderColor: 'rgba(255, 255, 255, 0.55)',
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.35,
                shadowRadius: 16,
                elevation: 8,
                ...(Platform.OS === 'web' && { cursor: 'pointer' }),
              }}
            >
              {isPostingStatus ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={20} color="#FFFFFF" />
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Story Viewer */}
      {Boolean(viewingGroup && activeStory) && (
        <Modal
          visible={Boolean(viewingGroup && activeStory)}
          transparent={false}
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => {
            setViewingGroup(null);
            setViewingIndex(0);
            setIsViewersSheetOpen(false);
            setStatusReplyText('');
          }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor:
                activeStory?.type === 'text'
                  ? activeStory.backgroundColor || saffronAccent
                  : '#000000',
              justifyContent: 'space-between',
              paddingTop: Platform.OS === 'web' ? 16 : 48,
              paddingBottom: Platform.OS === 'web' ? 22 : 34,
              paddingHorizontal: 14,
            }}
          >
            <View style={{ zIndex: 25 }}>
              <View style={{ flexDirection: 'row', gap: 5, marginBottom: 12 }}>
                {(viewingGroup?.statuses || []).map((st, idx) => {
                  const fillPercent =
                    idx < viewingIndex
                      ? 100
                      : idx === viewingIndex
                      ? Math.round(storyProgress * 100)
                      : 0;
                  return (
                    <View
                      key={st._id}
                      style={{
                        flex: 1,
                        height: 3,
                        borderRadius: 2,
                        overflow: 'hidden',
                        backgroundColor: 'rgba(255, 255, 255, 0.30)',
                      }}
                    >
                      <View
                        style={{
                          width: `${fillPercent}%`,
                          height: '100%',
                          backgroundColor: '#FFFFFF',
                        }}
                      />
                    </View>
                  );
                })}
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      overflow: 'hidden',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                  >
                    {resolveMediaUrl(viewingGroup?.user?.avatar) ? (
                      <Image
                        source={{
                          uri: resolveMediaUrl(viewingGroup.user.avatar),
                        }}
                        style={{ width: 38, height: 38, borderRadius: 19 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: '800',
                          color: '#FFFFFF',
                        }}
                      >
                        {(viewingGroup?.user?.name || 'U')
                          .charAt(0)
                          .toUpperCase()}
                      </Text>
                    )}
                  </View>

                  <View>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: '#FFFFFF',
                      }}
                    >
                      {viewingGroup?.isMine
                        ? 'My Status'
                        : viewingGroup?.user?.name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '600',
                        color: 'rgba(255, 255, 255, 0.78)',
                      }}
                    >
                      {formatRelativeTime(activeStory?.createdAt)}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {activeStory?.type === 'video' && (
                    <Pressable
                      onPress={() => setIsStoryMuted((prev) => !prev)}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.16)',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.28)',
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <Ionicons
                        name={isStoryMuted ? 'volume-mute' : 'volume-high'}
                        size={18}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  )}

                  {viewingGroup?.isMine && (
                    <Pressable
                      onPress={handleDeleteCurrentStory}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: 'rgba(255, 255, 255, 0.16)',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.28)',
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => {
                      setViewingGroup(null);
                      setViewingIndex(0);
                      setIsViewersSheetOpen(false);
                      setStatusReplyText('');
                    }}
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(255, 255, 255, 0.16)',
                      borderWidth: 1,
                      borderColor: 'rgba(255, 255, 255, 0.28)',
                      ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                    }}
                  >
                    <Feather name="x" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>
            </View>

            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                position: 'relative',
                marginVertical: 12,
              }}
            >
              {activeStory?.type === 'video' && activeStory?.mediaUrl ? (
                <StoryVideoPlayer
                  videoUri={activeStory.mediaUrl}
                  isMuted={isStoryMuted}
                  isPaused={isStoryPaused || isViewersSheetOpen}
                  playerWidth={storyMediaWidth}
                  playerHeight={storyMediaHeight}
                />
              ) : activeStory?.type === 'image' && activeStory?.mediaUrl ? (
                <Pressable
                  onLongPress={() => setIsStoryPaused(true)}
                  onPressOut={() => setIsStoryPaused(false)}
                >
                  <Image
                    source={{ uri: resolveMediaUrl(activeStory.mediaUrl) }}
                    style={{
                      width: storyMediaWidth,
                      height: storyMediaHeight,
                      borderRadius: 20,
                    }}
                    resizeMode="contain"
                  />
                </Pressable>
              ) : (
                <StatusRichTextAndLinkCard
                  textContent={activeStory?.textContent}
                  maxCardWidth={storyMediaWidth}
                />
              )}

              {hasMultipleStories && viewingIndex > 0 && (
                <Pressable
                  onPress={handleGoPrevStory}
                  hitSlop={10}
                  style={{
                    position: 'absolute',
                    left: 4,
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(20, 20, 26, 0.62)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 255, 255, 0.36)',
                    zIndex: 30,
                    ...(Platform.OS === 'web' && {
                      backdropFilter: 'blur(16px)',
                      WebkitBackdropFilter: 'blur(16px)',
                      cursor: 'pointer',
                    }),
                  }}
                >
                  <Feather name="chevron-left" size={22} color="#FFFFFF" />
                </Pressable>
              )}

              {hasMultipleStories && (
                <Pressable
                  onPress={handleGoNextStory}
                  hitSlop={10}
                  style={{
                    position: 'absolute',
                    right: 4,
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(20, 20, 26, 0.62)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 255, 255, 0.36)',
                    zIndex: 30,
                    ...(Platform.OS === 'web' && {
                      backdropFilter: 'blur(16px)',
                      WebkitBackdropFilter: 'blur(16px)',
                      cursor: 'pointer',
                    }),
                  }}
                >
                  <Feather name="chevron-right" size={22} color="#FFFFFF" />
                </Pressable>
              )}
            </View>

            {floatingHearts.map((fh) => (
              <FloatingHeartItem key={fh.id} heart={fh} />
            ))}

            <View style={{ width: '100%', alignItems: 'center', zIndex: 25 }}>
              {activeStory?.caption ? (
                <View
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 18,
                    backgroundColor: 'rgba(0, 0, 0, 0.55)',
                    marginBottom: 12,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14.5,
                      fontWeight: '600',
                      color: '#FFFFFF',
                      textAlign: 'center',
                    }}
                  >
                    {activeStory.caption}
                  </Text>
                </View>
              ) : null}

              {viewingGroup?.isMine ? (
                <>
                  <Pressable
                    onPress={() => setIsViewersSheetOpen((prev) => !prev)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 20,
                      paddingVertical: 11,
                      borderRadius: 999,
                      backgroundColor: 'rgba(28, 28, 36, 0.85)',
                      borderWidth: 1.2,
                      borderColor: 'rgba(255, 255, 255, 0.28)',
                      ...(Platform.OS === 'web' && {
                        backdropFilter: 'blur(20px)',
                        WebkitBackdropFilter: 'blur(20px)',
                        cursor: 'pointer',
                      }),
                    }}
                  >
                    <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '700',
                        color: '#FFFFFF',
                      }}
                    >
                      Viewed by {activeStory?.viewers?.length || 0}
                    </Text>
                    <Feather
                      name={isViewersSheetOpen ? 'chevron-down' : 'chevron-up'}
                      size={16}
                      color="#FFFFFF"
                    />
                  </Pressable>

                  {isViewersSheetOpen && (
                    <View
                      style={{
                        width: '100%',
                        maxHeight: 260,
                        marginTop: 12,
                        borderRadius: 26,
                        padding: 16,
                        backgroundColor: 'rgba(18, 18, 22, 0.96)',
                        borderWidth: 1.3,
                        borderColor: 'rgba(255, 255, 255, 0.24)',
                      }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 12,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14.5,
                            fontWeight: '800',
                            color: '#FFFFFF',
                          }}
                        >
                          Viewed by {activeStory?.viewers?.length || 0}
                        </Text>
                        <Pressable
                          onPress={() => setIsViewersSheetOpen(false)}
                          hitSlop={8}
                        >
                          <Feather name="x" size={18} color="#94A3B8" />
                        </Pressable>
                      </View>

                      {(activeStory?.viewers || []).length === 0 ? (
                        <Text
                          style={{
                            fontSize: 13,
                            color: '#94A3B8',
                            paddingVertical: 14,
                            textAlign: 'center',
                          }}
                        >
                          No views yet
                        </Text>
                      ) : (
                        <ScrollView showsVerticalScrollIndicator={false}>
                          {(activeStory.viewers || []).map((v, idx) => {
                            const vUser = v.user || {};
                            const vAvatar = resolveMediaUrl(vUser.avatar);
                            const vInitial = vUser.name
                              ? vUser.name.trim().charAt(0).toUpperCase()
                              : 'U';

                            return (
                              <View
                                key={idx}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  paddingVertical: 8,
                                  borderBottomWidth:
                                    idx + 1 < activeStory.viewers.length
                                      ? 0.6
                                      : 0,
                                  borderBottomColor:
                                    'rgba(255, 255, 255, 0.10)',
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
                                      width: 40,
                                      height: 40,
                                      borderRadius: 20,
                                      overflow: 'hidden',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      backgroundColor:
                                        'rgba(255, 255, 255, 0.14)',
                                      borderWidth: 1,
                                      borderColor: 'rgba(255, 255, 255, 0.22)',
                                    }}
                                  >
                                    {vAvatar ? (
                                      <Image
                                        source={{ uri: vAvatar }}
                                        style={{
                                          width: 40,
                                          height: 40,
                                          borderRadius: 20,
                                        }}
                                        resizeMode="cover"
                                      />
                                    ) : (
                                      <Text
                                        style={{
                                          fontSize: 16,
                                          fontFamily: fontsLoaded
                                            ? 'Quicksand_700Bold'
                                            : undefined,
                                          fontWeight: fontsLoaded
                                            ? undefined
                                            : '700',
                                          color: '#FFFFFF',
                                        }}
                                      >
                                        {vInitial}
                                      </Text>
                                    )}
                                  </View>

                                  <View style={{ flex: 1 }}>
                                    <Text
                                      numberOfLines={1}
                                      style={{
                                        fontSize: 14.5,
                                        fontWeight: '700',
                                        color: '#FFFFFF',
                                      }}
                                    >
                                      {vUser.name || 'MessageCo User'}
                                    </Text>
                                    <Text
                                      style={{
                                        fontSize: 11.5,
                                        color: '#94A3B8',
                                        marginTop: 1,
                                      }}
                                    >
                                      {formatRelativeTime(v.viewedAt)}
                                    </Text>
                                  </View>
                                </View>

                                <View
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  {vUser?._id &&
                                    String(vUser._id) !== myUserId && (
                                      <Pressable
                                        onPress={() => {
                                          setIsViewersSheetOpen(false);
                                          setViewingGroup(null);
                                          setViewingIndex(0);
                                          if (typeof onOpenChat === 'function') {
                                            onOpenChat({
                                              id: String(vUser._id),
                                              backendUserId: String(vUser._id),
                                              name: vUser.name || 'MessageCo User',
                                              phone: vUser.phone || '',
                                              avatarUri: resolveMediaUrl(
                                                vUser.avatar
                                              ),
                                              isGroup: false,
                                            });
                                          }
                                        }}
                                        hitSlop={8}
                                        accessibilityLabel={`Message ${
                                          vUser.name || 'viewer'
                                        }`}
                                        style={{
                                          width: 32,
                                          height: 32,
                                          borderRadius: 16,
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          backgroundColor:
                                            'rgba(255, 149, 0, 0.16)',
                                          borderWidth: 1,
                                          borderColor:
                                            'rgba(255, 149, 0, 0.36)',
                                          ...(Platform.OS === 'web' && {
                                            cursor: 'pointer',
                                          }),
                                        }}
                                      >
                                        <Ionicons
                                          name="chatbubble-ellipses-outline"
                                          size={16}
                                          color="#FF9500"
                                        />
                                      </Pressable>
                                    )}

                                  {v.hasLiked && (
                                    <View
                                      style={{
                                        width: 30,
                                        height: 30,
                                        borderRadius: 15,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor:
                                          'rgba(239, 68, 68, 0.16)',
                                      }}
                                    >
                                      <Ionicons
                                        name="heart"
                                        size={16}
                                        color="#EF4444"
                                      />
                                    </View>
                                  )}
                                </View>
                              </View>
                            );
                          })}
                        </ScrollView>
                      )}
                    </View>
                  )}
                </>
              ) : (
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      height: 48,
                      borderRadius: 24,
                      paddingLeft: 16,
                      paddingRight: 6,
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: 'rgba(28, 28, 36, 0.78)',
                      borderWidth: 1.3,
                      borderColor: 'rgba(255, 255, 255, 0.34)',
                      ...(Platform.OS === 'web' && {
                        backdropFilter: 'blur(22px) saturate(190%)',
                        WebkitBackdropFilter: 'blur(22px) saturate(190%)',
                      }),
                    }}
                  >
                    <TextInput
                      value={statusReplyText}
                      onChangeText={setStatusReplyText}
                      placeholder="Reply to status..."
                      placeholderTextColor="rgba(255, 255, 255, 0.78)"
                      returnKeyType="send"
                      onSubmitEditing={handleSendStatusReply}
                      style={{
                        flex: 1,
                        fontSize: 14.5,
                        color: '#FFFFFF',
                        ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                      }}
                    />

                    {statusReplyText.trim().length > 0 && (
                      <Pressable
                        onPress={handleSendStatusReply}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: saffronAccent,
                          ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                        }}
                      >
                        <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
                      </Pressable>
                    )}
                  </View>

                  <Pressable
                    onPress={handleToggleLikeStory}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(28, 28, 36, 0.78)',
                      borderWidth: 1.3,
                      borderColor: 'rgba(255, 255, 255, 0.34)',
                      ...(Platform.OS === 'web' && {
                        backdropFilter: 'blur(22px)',
                        WebkitBackdropFilter: 'blur(22px)',
                        cursor: 'pointer',
                      }),
                    }}
                  >
                    <Ionicons
                      name={activeStory?.isLiked ? 'heart' : 'heart-outline'}
                      size={24}
                      color={activeStory?.isLiked ? '#EF4444' : '#FFFFFF'}
                    />
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* Header Camera Modal */}
      {isHeaderCameraOpen && (
        <CameraModal
          visible={isHeaderCameraOpen}
          actionLabel="Send"
          onClose={() => setIsHeaderCameraOpen(false)}
          onMediaReady={(uri, mediaType, caption = '') => {
            if (uri) {
              setPickerSearch('');
              setPendingQuickMedia({
                uri,
                type: mediaType === 'video' ? 'video' : 'photo',
                caption,
              });
            }
          }}
        />
      )}

      {/* Liquid Glass Contact / My Status Picker Sheet */}
      {Boolean(pendingQuickMedia) && (
        <Modal
          visible={Boolean(pendingQuickMedia)}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => {
            if (!isSendingQuickMedia) setPendingQuickMedia(null);
          }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0, 0, 0, 0.55)',
              justifyContent: 'flex-end',
            }}
          >
            <View
              style={{
                maxHeight: '78%',
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                paddingTop: 14,
                paddingBottom: Platform.OS === 'web' ? 24 : 34,
                paddingHorizontal: 18,
                backgroundColor: isDarkMode
                  ? 'rgba(20, 20, 26, 0.96)'
                  : 'rgba(255, 255, 255, 0.98)',
                borderTopWidth: 1.4,
                borderColor: glassOuterStroke,
              }}
            >
              <View style={{ alignItems: 'center', marginBottom: 10 }}>
                <View
                  style={{
                    width: 40,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: isDarkMode
                      ? 'rgba(255,255,255,0.24)'
                      : 'rgba(15,23,42,0.18)',
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '800',
                    color: textPrimary,
                  }}
                >
                  Send to...
                </Text>

                <Pressable
                  onPress={() => {
                    if (!isSendingQuickMedia) setPendingQuickMedia(null);
                  }}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: glassSurfaceBg,
                    borderWidth: 1,
                    borderColor: glassOuterStroke,
                  }}
                >
                  <Feather name="x" size={17} color={textPrimary} />
                </Pressable>
              </View>

              <View
                style={{
                  height: 42,
                  borderRadius: 21,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 9,
                  marginBottom: 12,
                  backgroundColor: glassSurfaceBg,
                  borderWidth: 1.1,
                  borderColor: glassOuterStroke,
                }}
              >
                <Feather name="search" size={16} color={textSecondary} />
                <TextInput
                  value={pickerSearch}
                  onChangeText={setPickerSearch}
                  placeholder="Search contact..."
                  placeholderTextColor={textSecondary}
                  style={{
                    flex: 1,
                    fontSize: 14,
                    color: textPrimary,
                    ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                  }}
                />
              </View>

              {isSendingQuickMedia && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    paddingVertical: 10,
                  }}
                >
                  <ActivityIndicator size="small" color={saffronAccent} />
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: saffronAccent,
                    }}
                  >
                    Sending media...
                  </Text>
                </View>
              )}

              <ScrollView showsVerticalScrollIndicator={false}>
                <Pressable
                  onPress={handleSendQuickMediaToStatus}
                  disabled={isSendingQuickMedia}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                    borderRadius: 20,
                    marginBottom: 8,
                    backgroundColor: isDarkMode
                      ? 'rgba(255, 149, 0, 0.14)'
                      : 'rgba(255, 149, 0, 0.10)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 149, 0, 0.35)',
                    gap: 12,
                    ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: saffronAccent,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="aperture" size={22} color="#FFFFFF" />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '800',
                        color: textPrimary,
                      }}
                    >
                      My Status
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: textSecondary,
                        marginTop: 1,
                      }}
                    >
                      Share with your 24-hour story
                    </Text>
                  </View>

                  <Ionicons name="send" size={17} color={saffronAccent} />
                </Pressable>

                {pickerFilteredContacts.map((contactItem) => {
                  const cAvatar = resolveMediaUrl(
                    contactItem.avatarUri || contactItem.avatar
                  );
                  const cInitial = contactItem.name
                    ? contactItem.name.trim().charAt(0).toUpperCase()
                    : 'C';

                  return (
                    <Pressable
                      key={contactItem.id}
                      onPress={() => handleSendQuickMediaToContact(contactItem)}
                      disabled={isSendingQuickMedia}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 10,
                        paddingHorizontal: 10,
                        borderRadius: 18,
                        gap: 12,
                        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                      }}
                    >
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 22,
                          overflow: 'hidden',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: glassSurfaceBg,
                          borderWidth: 1,
                          borderColor: glassOuterStroke,
                        }}
                      >
                        {cAvatar ? (
                          <Image
                            source={{ uri: cAvatar }}
                            style={{ width: 44, height: 44, borderRadius: 22 }}
                            resizeMode="cover"
                          />
                        ) : (
                          <Text
                            style={{
                              fontSize: 17,
                              fontWeight: '700',
                              color: textPrimary,
                            }}
                          >
                            {cInitial}
                          </Text>
                        )}
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 15,
                            fontWeight: '700',
                            color: textPrimary,
                          }}
                        >
                          {contactItem.name}
                        </Text>
                        {contactItem.phone ? (
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 12,
                              color: textSecondary,
                              marginTop: 1,
                            }}
                          >
                            {contactItem.phone}
                          </Text>
                        ) : null}
                      </View>

                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: saffronAccent,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="send" size={15} color="#FFFFFF" />
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Status Camera Modal */}
      {isStatusCameraOpen && (
        <CameraModal
          visible={isStatusCameraOpen}
          actionLabel="Post Status"
          onClose={() => setIsStatusCameraOpen(false)}
          onMediaReady={(uri, mediaType, caption = '') => {
            if (uri) {
              setStatusWebFile(null);
              setStatusMediaUri(uri);
              setStatusCaption(caption);
              setComposerMode(mediaType === 'video' ? 'video' : 'image');
              setIsStatusComposerOpen(true);
            }
          }}
        />
      )}

      {/* Contact Profile Quick Sheet from Chat List Avatar */}
      {activeSheetContact && (
        <ContactProfileModal
          visible={Boolean(activeSheetContact)}
          contact={activeSheetContact}
          currentUser={currentUser}
          themeMode={themeMode}
          isMuted={mutedIds.includes(
            normalizeEntityId(
              activeSheetContact.groupId ||
                activeSheetContact.backendUserId ||
                activeSheetContact.id
            )
          )}
          isBlocked={
            !activeSheetContact.isGroup &&
            blockedIds.includes(
              normalizeEntityId(
                activeSheetContact.backendUserId || activeSheetContact.id
              )
            )
          }
          onClose={() => setSelectedContactForSheet(null)}
          onPressMessage={(c) => {
            if (typeof onOpenChat === 'function') onOpenChat(c);
          }}
          onPressVoice={(c) => {
            if (typeof onOpenChat === 'function') {
              onOpenChat({ ...c, autoStartVoice: true });
            }
          }}
          onToggleMute={(c) => {
            if (typeof onMenuAction === 'function') {
              onMenuAction('mute_contact', c);
            }
          }}
          onClearChat={(c) => {
            if (typeof onMenuAction === 'function') {
              onMenuAction('clear_chat', c);
            }
          }}
          onToggleBlock={(c) => {
            if (typeof onMenuAction === 'function') {
              onMenuAction('block_contact', c);
            }
          }}
        />
      )}
    </View>
  );
}
