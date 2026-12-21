import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Image,
  Keyboard,
  Modal,
  Linking,
  Alert,
  ActivityIndicator,
  PanResponder,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import Svg, {
  Defs,
  Pattern,
  Rect,
  G,
  Path,
  Line,
  Circle,
  Polyline,
} from 'react-native-svg';
import {
  useAudioRecorder,
  AudioModule,
  RecordingPresets,
  createAudioPlayer,
} from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useFonts, Quicksand_700Bold } from '@expo-google-fonts/quicksand';
import { MotiView } from 'moti';
import { Feather, Ionicons } from '@expo/vector-icons';
import ContactProfileModal from './ContactProfileModal';
import CameraModal from './CameraModal';
import { API_BASE_URL, socket } from '../config/api';

const EDIT_WINDOW_MS = 15 * 60 * 1000;
const SWIPE_REPLY_THRESHOLD = 52;

const ATTACHMENT_OPTIONS = [
  { id: 'camera', label: 'Camera', icon: 'camera-outline' },
  { id: 'gallery', label: 'Photos', icon: 'image-outline' },
  { id: 'video', label: 'Video', icon: 'videocam-outline' },
  { id: 'location', label: 'Location', icon: 'location-outline' },
  { id: 'document', label: 'Document', icon: 'document-text-outline' },
  { id: 'contact', label: 'Contact', icon: 'person-outline' },
];

const QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '🙏', '🔥'];
const RECORDER_BAR_COUNT = 22;

function ChatDoodleWallpaper({ isDarkMode }) {
  const baseFill = isDarkMode ? '#000000' : '#F3F2EE';
  const strokeColor = isDarkMode ? '#FFFFFF' : '#0F172A';
  const strokeOpacity = isDarkMode ? 0.06 : 0.065;
  const saffronOpacity = isDarkMode ? 0.16 : 0.15;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: baseFill,
      }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="msgcoDoodleTile"
            width="210"
            height="210"
            patternUnits="userSpaceOnUse"
          >
            <Rect width="210" height="210" fill={baseFill} />

            <G
              transform="translate(22, 24) rotate(-8)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Rect x="0" y="0" width="38" height="26" rx="11" />
              <Path d="M9 26 L5 33 L15 26" />
              <Line x1="9" y1="10" x2="27" y2="10" />
              <Line x1="9" y1="16" x2="21" y2="16" />
            </G>

            <G
              transform="translate(106, 18) rotate(12)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M2 14 L28 2 L20 28 L13 18 Z" />
              <Line x1="28" y1="2" x2="13" y2="18" />
            </G>

            <G
              transform="translate(174, 30)"
              fill="#FF9500"
              fillOpacity={saffronOpacity}
            >
              <Path d="M8 0 C8 5 11 8 16 8 C11 8 8 11 8 16 C8 11 5 8 0 8 C5 8 8 5 8 0 Z" />
            </G>

            <G
              transform="translate(18, 92) rotate(5)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.7"
              fill="none"
              strokeLinecap="round"
            >
              <Rect x="0" y="0" width="44" height="20" rx="10" />
              <Line x1="9" y1="7" x2="9" y2="13" />
              <Line x1="14" y1="5" x2="14" y2="15" />
              <Line x1="19" y1="8" x2="19" y2="12" />
              <Line x1="24" y1="4" x2="24" y2="16" />
              <Line x1="29" y1="7" x2="29" y2="13" />
              <Line x1="34" y1="6" x2="34" y2="14" />
            </G>

            <G
              transform="translate(96, 86) rotate(-6)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Rect x="3" y="12" width="22" height="17" rx="5" />
              <Path d="M8 12 V8 A6 6 0 0 1 20 8 V12" />
              <Circle
                cx="14"
                cy="20"
                r="1.6"
                fill={strokeColor}
                fillOpacity={strokeOpacity}
              />
            </G>

            <G
              transform="translate(154, 88) rotate(9)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Rect x="0" y="5" width="30" height="21" rx="6" />
              <Path d="M8 5 L11 1 H19 L22 5" />
              <Circle cx="15" cy="15.5" r="5" />
            </G>

            <G
              transform="translate(32, 152) rotate(-10)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M12 28 C12 28 22 18 22 11 A10 10 0 1 0 2 11 C2 18 12 28 12 28 Z" />
              <Circle cx="12" cy="11" r="3.5" />
            </G>

            <G
              transform="translate(96, 156) rotate(-4)"
              stroke="#FF9500"
              strokeOpacity={saffronOpacity + 0.03}
              strokeWidth="1.9"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Polyline points="2,11 7,16 17,5" />
              <Polyline points="9,11 14,16 24,5" />
            </G>

            <G
              transform="translate(162, 148) rotate(8)"
              stroke={strokeColor}
              strokeOpacity={strokeOpacity}
              strokeWidth="1.6"
              fill="none"
              strokeLinecap="round"
            >
              <Circle cx="14" cy="14" r="13" />
              <Circle
                cx="9.5"
                cy="11.5"
                r="1.2"
                fill={strokeColor}
                fillOpacity={strokeOpacity}
              />
              <Circle
                cx="18.5"
                cy="11.5"
                r="1.2"
                fill={strokeColor}
                fillOpacity={strokeOpacity}
              />
              <Path d="M9.5 17 Q14 21 18.5 17" />
            </G>

            <Circle cx="76" cy="54" r="1.8" fill={strokeColor} fillOpacity={strokeOpacity} />
            <Circle cx="145" cy="58" r="1.5" fill="#FF9500" fillOpacity={saffronOpacity} />
            <Circle cx="72" cy="132" r="1.6" fill={strokeColor} fillOpacity={strokeOpacity} />
            <Circle cx="138" cy="134" r="1.8" fill={strokeColor} fillOpacity={strokeOpacity} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#msgcoDoodleTile)" />
      </Svg>
    </View>
  );
}

function LocationMapGraphic({ avatarUri, userInitial, isMe }) {
  return (
    <View
      style={{
        width: '100%',
        height: 118,
        backgroundColor: '#E5E9EC',
        position: 'relative',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 260 120">
        <Rect width="260" height="120" fill="#E6EAEF" />
        <Path d="M0 0 L75 0 L55 48 L0 36 Z" fill="#D5E5D5" />
        <Path d="M195 72 L260 65 L260 120 L180 120 Z" fill="#D8E6D8" />
        <Path
          d="M210 0 Q195 45 235 80 T225 120"
          stroke="#BBD7F0"
          strokeWidth="12"
          fill="none"
        />
        <Line x1="0" y1="78" x2="260" y2="52" stroke="#FFFFFF" strokeWidth="5" />
        <Line x1="88" y1="0" x2="115" y2="120" stroke="#FFFFFF" strokeWidth="5" />
        <Path d="M0 32 Q125 46 260 18" stroke="#F8D57E" strokeWidth="7" fill="none" />
        <Path
          d="M0 32 Q125 46 260 18"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeDasharray="6,4"
          fill="none"
        />
      </Svg>

      <View
        style={{
          position: 'absolute',
          top: 14,
          right: 26,
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 4,
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: '#94A3B8',
        }}
      >
        <Text style={{ fontSize: 9, fontWeight: '800', color: '#334155' }}>
          NH128C
        </Text>
      </View>

      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: '#FFFFFF',
            padding: 3,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.28,
            shadowRadius: 6,
            elevation: 6,
          }}
        >
          {avatarUri ? (
            <Image
              source={{ uri: avatarUri }}
              style={{ width: 42, height: 42, borderRadius: 21 }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: isMe ? '#FF9500' : '#0F172A',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 17, fontWeight: '800', color: '#FFFFFF' }}>
                {userInitial}
              </Text>
            </View>
          )}
        </View>
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 7,
            borderRightWidth: 7,
            borderTopWidth: 9,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: '#FFFFFF',
            marginTop: -1,
          }}
        />
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: isMe ? '#FF9500' : '#3B82F6',
            borderWidth: 2,
            borderColor: '#FFFFFF',
            marginTop: 2,
          }}
        />
      </View>
    </View>
  );
}

function DocumentPreviewHeader({ fileName, fileSize }) {
  const isPdf = String(fileName || '').toLowerCase().endsWith('.pdf');

  return (
    <View
      style={{
        width: '100%',
        height: 112,
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 14,
        paddingTop: 12,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: '#FFFFFF',
          borderTopLeftRadius: 10,
          borderTopRightRadius: 10,
          borderWidth: 1,
          borderBottomWidth: 0,
          borderColor: '#E2E8F0',
          padding: 12,
          gap: 7,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View
            style={{
              width: '58%',
              height: 8,
              borderRadius: 4,
              backgroundColor: '#CBD5E1',
            }}
          />
          <View
            style={{
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 4,
              backgroundColor: isPdf ? '#FEE2E2' : '#E0E7FF',
            }}
          >
            <Text
              style={{
                fontSize: 8.5,
                fontWeight: '800',
                color: isPdf ? '#DC2626' : '#4338CA',
              }}
            >
              {isPdf ? 'PDF' : 'DOC'}
            </Text>
          </View>
        </View>

        <View style={{ width: '92%', height: 6, borderRadius: 3, backgroundColor: '#E2E8F0' }} />
        <View style={{ width: '84%', height: 6, borderRadius: 3, backgroundColor: '#E2E8F0' }} />
        <View style={{ width: '70%', height: 6, borderRadius: 3, backgroundColor: '#F1F5F9' }} />
        <Text
          numberOfLines={1}
          style={{
            marginTop: 2,
            fontSize: 9.5,
            fontWeight: '600',
            color: '#64748B',
          }}
        >
          {fileSize || 'Document Preview'}
        </Text>
      </View>
    </View>
  );
}

function resolveMediaUrl(rawUri) {
  if (!rawUri) return null;
  if (rawUri.startsWith('/uploads/')) {
    return `${API_BASE_URL}${rawUri}`;
  }
  return rawUri;
}

function encodeMessagePayload(msgObj) {
  if (!msgObj.type || msgObj.type === 'text') {
    return msgObj.text || '';
  }
  return JSON.stringify({
    __msgco_media: true,
    type: msgObj.type,
    text: msgObj.text || '',
    imageUri: msgObj.imageUri || null,
    videoUri: msgObj.videoUri || null,
    audioUri: msgObj.audioUri || null,
    duration: msgObj.duration || null,
    title: msgObj.title || null,
    subtitle: msgObj.subtitle || null,
    coordsLabel: msgObj.coordsLabel || null,
    mapsUrl: msgObj.mapsUrl || null,
    fileUri: msgObj.fileUri || null,
    fileName: msgObj.fileName || null,
    fileSize: msgObj.fileSize || null,
    contactName: msgObj.contactName || null,
    contactPhone: msgObj.contactPhone || null,
  });
}

function decodeMessagePayload(rawCiphertext = '') {
  if (typeof rawCiphertext === 'string' && rawCiphertext.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawCiphertext);
      if (parsed && parsed.__msgco_media) {
        return {
          type: parsed.type,
          text: parsed.text || '',
          imageUri: resolveMediaUrl(parsed.imageUri),
          videoUri: resolveMediaUrl(parsed.videoUri),
          audioUri: resolveMediaUrl(parsed.audioUri),
          duration: parsed.duration || null,
          title: parsed.title || null,
          subtitle: parsed.subtitle || null,
          coordsLabel: parsed.coordsLabel || null,
          mapsUrl: parsed.mapsUrl || null,
          fileUri: resolveMediaUrl(parsed.fileUri),
          fileName: parsed.fileName || null,
          fileSize: parsed.fileSize || null,
          contactName: parsed.contactName || null,
          contactPhone: parsed.contactPhone || null,
        };
      }
    } catch (e) {
      // Fallback to plain text
    }
  }
  return { text: String(rawCiphertext || '') };
}

async function uriToBase64DataUri(uri, mimeType = 'application/octet-stream') {
  if (!uri) return null;
  if (uri.startsWith('data:')) return uri;

  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    const resultDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(blob);
    });
    if (typeof resultDataUrl === 'string' && resultDataUrl.startsWith('data:')) {
      if (resultDataUrl.startsWith('data:application/octet-stream') && mimeType) {
        return resultDataUrl.replace(
          'data:application/octet-stream',
          `data:${mimeType}`
        );
      }
      return resultDataUrl;
    }
  } catch (blobErr) {
    console.log('Blob conversion fallback:', blobErr);
  }

  if (Platform.OS !== 'web') {
    try {
      let readableUri = uri;
      if (uri.startsWith('content://') && FileSystem.cacheDirectory) {
        const tempCopy = `${FileSystem.cacheDirectory}tmp_upload_${Date.now()}`;
        await FileSystem.copyAsync({ from: uri, to: tempCopy });
        readableUri = tempCopy;
      }
      const base64 = await FileSystem.readAsStringAsync(readableUri, {
        encoding: FileSystem.EncodingType?.Base64 || 'base64',
      });
      if (base64) {
        return `data:${mimeType};base64,${base64}`;
      }
    } catch (fsErr) {
      console.error('Native FileSystem base64 fallback failed:', fsErr);
    }
  }

  return uri;
}

async function uploadMediaToServer(uri, fileName, mimeType) {
  if (!uri) return null;

  if (Platform.OS !== 'web' && !uri.startsWith('data:')) {
    try {
      let uploadableUri = uri;
      if (uri.startsWith('content://') && FileSystem.cacheDirectory) {
        const cleanFileName = (fileName || `media_${Date.now()}.mp4`).replace(
          /[^a-zA-Z0-9._-]/g,
          '_'
        );
        const dest = `${FileSystem.cacheDirectory}bin_${Date.now()}_${cleanFileName}`;
        await FileSystem.copyAsync({ from: uri, to: dest });
        uploadableUri = dest;
      }

      const uploadResult = await FileSystem.uploadAsync(
        `${API_BASE_URL}/api/upload-binary`,
        uploadableUri,
        {
          httpMethod: 'POST',
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: {
            'Content-Type': mimeType || 'application/octet-stream',
            'x-file-name': fileName || `media_${Date.now()}.mp4`,
          },
        }
      );

      if (uploadResult.status >= 200 && uploadResult.status < 300) {
        const parsed = JSON.parse(uploadResult.body);
        if (parsed?.filePath) return parsed.filePath;
      }
    } catch (nativeUploadErr) {
      console.error('Native binary upload fallback:', nativeUploadErr);
    }
  }

  const dataUri = await uriToBase64DataUri(uri, mimeType);
  if (!dataUri || !dataUri.startsWith('data:')) return uri;

  try {
    const res = await fetch(`${API_BASE_URL}/api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64Data: dataUri, fileName, mimeType }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.filePath) return json.filePath;
    }
  } catch (uploadErr) {
    console.error('Server media upload error:', uploadErr);
  }
  return dataUri;
}

function dataUriToBlob(dataUri) {
  const [header, base64] = dataUri.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function formatLastSeenLabel(lastSeenValue) {
  if (!lastSeenValue) return 'Offline';
  try {
    const date = new Date(lastSeenValue);
    if (Number.isNaN(date.getTime())) return 'Offline';
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const today = new Date();
    const isToday =
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();
    if (isToday) return `Last seen ${timeStr}`;
    const dateStr = date.toLocaleDateString([], { day: 'numeric', month: 'short' });
    return `Last seen ${dateStr}, ${timeStr}`;
  } catch (e) {
    return 'Offline';
  }
}

function formatTimeFromDate(dateValue) {
  try {
    const d = dateValue ? new Date(dateValue) : new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return '';
  }
}

function MiniSenderAvatar({ uri, name, isDarkMode }) {
  const initial = String(name || 'M').trim().charAt(0).toUpperCase() || 'M';
  return (
    <View
      style={{
        width: 18,
        height: 18,
        borderRadius: 9,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.16)'
          : 'rgba(15, 23, 42, 0.10)',
        borderWidth: 0.8,
        borderColor: isDarkMode
          ? 'rgba(255, 255, 255, 0.25)'
          : 'rgba(15, 23, 42, 0.14)',
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: 18, height: 18 }} resizeMode="cover" />
      ) : (
        <Text
          style={{
            fontSize: 9.5,
            fontWeight: '800',
            color: isDarkMode ? '#FFFFFF' : '#0F172A',
            includeFontPadding: false,
          }}
        >
          {initial}
        </Text>
      )}
    </View>
  );
}

function ChatVideoCardPreview({ videoUri }) {
  const resolvedUri = resolveMediaUrl(videoUri);
  const player = useVideoPlayer(resolvedUri || '', (p) => {
    p.loop = true;
    p.muted = true;
  });

  if (!resolvedUri) return null;

  return (
    <View
      style={{
        width: 225,
        height: 225,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: '#111115',
      }}
    >
      <VideoView
        player={player}
        style={{ width: 225, height: 225 }}
        nativeControls={false}
        contentFit="cover"
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0, 0, 0, 0.22)',
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.26)',
            borderWidth: 1.4,
            borderColor: 'rgba(255, 255, 255, 0.72)',
          }}
        >
          <Ionicons name="play" size={24} color="#FFFFFF" />
        </View>
      </View>
    </View>
  );
}

function InAppVideoModal({ visible, videoUri, title, onClose, onSave, isSaving }) {
  const resolvedUri = resolveMediaUrl(videoUri);
  const player = useVideoPlayer(resolvedUri || '', (p) => {
    p.loop = false;
    if (resolvedUri) p.play();
  });

  useEffect(() => {
    if (!visible && player) {
      try {
        player.pause();
      } catch (e) {
        // Ignore pause error
      }
    }
  }, [visible, player]);

  if (!visible || !resolvedUri) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.95)',
          justifyContent: 'space-between',
          paddingTop: Platform.OS === 'web' ? 20 : 50,
          paddingBottom: Platform.OS === 'web' ? 24 : 36,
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
            onPress={onClose}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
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

          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              marginHorizontal: 12,
              fontSize: 14,
              fontWeight: '700',
              color: '#FFFFFF',
              textAlign: 'center',
            }}
          >
            {title || 'Video'}
          </Text>

          <Pressable
            onPress={onSave}
            style={{
              height: 40,
              paddingHorizontal: 16,
              borderRadius: 20,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: 'rgba(255, 255, 255, 0.16)',
              borderWidth: 1.2,
              borderColor: 'rgba(255, 255, 255, 0.34)',
              ...(Platform.OS === 'web' && { cursor: 'pointer' }),
            }}
          >
            <Feather name="download" size={16} color="#FFFFFF" />
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </Pressable>
        </View>

        <View
          style={{
            width: '100%',
            height: '68%',
            borderRadius: 20,
            overflow: 'hidden',
            backgroundColor: '#0A0A0C',
          }}
        >
          <VideoView
            player={player}
            style={{ width: '100%', height: '100%' }}
            nativeControls
            contentFit="contain"
          />
        </View>

        <View style={{ height: 12 }} />
      </View>
    </Modal>
  );
}

function VoiceNoteBubbleContent({
  msg,
  isMe,
  isPlaying,
  textPrimary,
  textSecondary,
  saffronBubble,
  onTogglePlay,
}) {
  const [elapsedSec, setElapsedSec] = useState(0);

  const totalSec = React.useMemo(() => {
    const raw = msg.duration || '0:03';
    const parts = raw.split(':').map((n) => parseInt(n, 10) || 0);
    return Math.max(1, (parts[0] || 0) * 60 + (parts[1] || 0));
  }, [msg.duration]);

  useEffect(() => {
    if (!isPlaying) {
      setElapsedSec(0);
      return;
    }
    const interval = setInterval(() => {
      setElapsedSec((prev) => (prev + 1 <= totalSec ? prev + 1 : totalSec));
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, totalSec]);

  const progressRatio = isPlaying ? Math.min(1, elapsedSec / totalSec) : 0;

  const formatSec = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <Pressable
      onPress={onTogglePlay}
      style={{
        width: 196,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 2,
        ...(Platform.OS === 'web' && { cursor: 'pointer' }),
      }}
    >
      <Ionicons
        name={isPlaying ? 'pause-circle' : 'play-circle'}
        size={28}
        color={isMe ? '#FFFFFF' : saffronBubble}
      />

      <View style={{ flex: 1, gap: 5 }}>
        <View
          style={{
            height: 4,
            borderRadius: 2,
            overflow: 'hidden',
            backgroundColor: isMe
              ? 'rgba(255, 255, 255, 0.28)'
              : 'rgba(15, 23, 42, 0.14)',
          }}
        >
          <View
            style={{
              width: `${Math.round(progressRatio * 100)}%`,
              height: '100%',
              borderRadius: 2,
              backgroundColor: isMe ? '#FFFFFF' : saffronBubble,
            }}
          />
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: '700',
              color: isMe ? '#FFFFFF' : textPrimary,
              fontVariant: ['tabular-nums'],
            }}
          >
            {isPlaying ? formatSec(elapsedSec) : msg.duration || '0:03'}
          </Text>
          <Text
            style={{
              fontSize: 10.5,
              fontWeight: '500',
              color: isMe ? 'rgba(255,255,255,0.85)' : textSecondary,
            }}
          >
            {isPlaying ? 'Playing' : 'Voice'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function SwipeReplyBubble({ msg, isDeleted, onSwipeReply, onLongPressMsg, children }) {
  const [dragX, setDragX] = useState(0);
  const swipeTriggeredRef = useRef(false);
  const onSwipeReplyRef = useRef(onSwipeReply);
  const onLongPressRef = useRef(onLongPressMsg);

  useEffect(() => {
    onSwipeReplyRef.current = onSwipeReply;
    onLongPressRef.current = onLongPressMsg;
  }, [onSwipeReply, onLongPressMsg]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        if (isDeleted) return false;
        return (
          gestureState.dx > 12 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.4
        );
      },
      onPanResponderGrant: () => {
        swipeTriggeredRef.current = false;
      },
      onPanResponderMove: (_, gestureState) => {
        if (isDeleted) return;
        const clampedDx = Math.max(0, Math.min(gestureState.dx, 76));
        setDragX(clampedDx);
        if (clampedDx >= SWIPE_REPLY_THRESHOLD && !swipeTriggeredRef.current) {
          swipeTriggeredRef.current = true;
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        const shouldTrigger =
          !isDeleted &&
          (gestureState.dx >= SWIPE_REPLY_THRESHOLD || swipeTriggeredRef.current);
        setDragX(0);
        swipeTriggeredRef.current = false;
        if (shouldTrigger && typeof onSwipeReplyRef.current === 'function') {
          onSwipeReplyRef.current(msg);
        }
      },
      onPanResponderTerminate: () => {
        setDragX(0);
        swipeTriggeredRef.current = false;
      },
    })
  ).current;

  const replyIconOpacity = Math.min(1, dragX / SWIPE_REPLY_THRESHOLD);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', position: 'relative' }}>
      {dragX > 4 && (
        <View
          style={{
            position: 'absolute',
            left: -28,
            opacity: replyIconOpacity,
            width: 24,
            height: 24,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name="corner-up-left" size={15} color="#FF9500" />
        </View>
      )}

      <View {...panResponder.panHandlers} style={{ transform: [{ translateX: dragX }] }}>
        <Pressable
          onLongPress={() => {
            if (!isDeleted && typeof onLongPressRef.current === 'function') {
              onLongPressRef.current(msg);
            }
          }}
          delayLongPress={240}
          style={{ ...(Platform.OS === 'web' && { cursor: 'pointer' }) }}
        >
          {children}
        </Pressable>
      </View>
    </View>
  );
}

export default function ChatRoomScreen({
  chat,
  currentUser,
  themeMode = 'system',
  isMuted = false,
  isBlocked = false,
  isPeerTyping = false,
  onBack,
  onSendMessage,
  onToggleMute,
  onClearChat,
  onToggleBlock,
  onGroupUpdated,
}) {
  const systemScheme = useColorScheme();
  const isDarkMode =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';
  const { width } = useWindowDimensions();

  const [fontsLoaded] = useFonts({ Quicksand_700Bold });

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const scrollViewRef = useRef(null);
  const messageYPositionsRef = useRef({});
  const viewportHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const nativePlayerRef = useRef(null);
  const webMediaRecorderRef = useRef(null);
  const webAudioChunksRef = useRef([]);
  const webAudioPlayerRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [messages, setMessages] = useState([]);
  const [isInitialScrollReady, setIsInitialScrollReady] = useState(false);
  const [inputText, setInputText] = useState('');

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [pinnedMsgId, setPinnedMsgId] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [selectedMsgForMenu, setSelectedMsgForMenu] = useState(null);
  const [pendingDeleteMsg, setPendingDeleteMsg] = useState(null);

  const [simulatingTyping, setSimulatingTyping] = useState(false);
  const [livePeerTyping, setLivePeerTyping] = useState(false);
  const [groupTypingUsers, setGroupTypingUsers] = useState({});
  const [peerIsOnline, setPeerIsOnline] = useState(Boolean(chat?.isOnline));
  const [peerLastSeen, setPeerLastSeen] = useState(chat?.lastSeen || null);

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [playingVoiceId, setPlayingVoiceId] = useState(null);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [liveSharingLocId, setLiveSharingLocId] = useState(null);
  const [transferStatus, setTransferStatus] = useState(null);

  const [isRoomMenuOpen, setIsRoomMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [inChatSearch, setInChatSearch] = useState('');
  const [isContactSheetOpen, setIsContactSheetOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isAttachSheetOpen, setIsAttachSheetOpen] = useState(false);
  const [isAttachClosing, setIsAttachClosing] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState(null);
  const [activeVideoMsg, setActiveVideoMsg] = useState(null);
  const [isSavingMedia, setIsSavingMedia] = useState(false);

  const isGroupChat = Boolean(chat?.isGroup);
  const groupId = isGroupChat
    ? String(chat?.groupId || chat?.backendGroupId || chat?.id || '').replace(
        /^group_/,
        ''
      )
    : '';

  const [resolvedPeerId, setResolvedPeerId] = useState(
    String(chat?.backendUserId || chat?.id || '').replace(/^chat_/, '')
  );
  const peerUserId = isGroupChat ? '' : resolvedPeerId;
  const myUserId = String(currentUser?._id || currentUser?.id || '').replace(
    /^chat_/,
    ''
  );
  const myAvatarUri = resolveMediaUrl(
    currentUser?.avatarUri || currentUser?.avatar
  );

  useEffect(() => {
    if (isBlocked) setLivePeerTyping(false);
  }, [isBlocked]);

  useEffect(() => {
    if (!myUserId) return undefined;
    if (!socket.connected) socket.connect();
    socket.emit('user_online', myUserId);

    if (isGroupChat && groupId) {
      socket.emit('join_group', groupId);
    }

    const onSocketConnect = () => {
      socket.emit('user_online', myUserId);
      if (isGroupChat && groupId) {
        socket.emit('join_group', groupId);
      } else if (peerUserId) {
        socket.emit('mark_read', { senderId: peerUserId, receiverId: myUserId });
      }
    };

    socket.on('connect', onSocketConnect);
    return () => {
      socket.off('connect', onSocketConnect);
      if (isGroupChat && groupId) {
        socket.emit('leave_group', groupId);
      }
    };
  }, [myUserId, peerUserId, isGroupChat, groupId]);

  useEffect(() => {
    let isMounted = true;
    const initialId = String(chat?.backendUserId || chat?.id || '').replace(
      /^chat_/,
      ''
    );
    setResolvedPeerId(initialId);
    setPeerIsOnline(Boolean(chat?.isOnline));
    setPeerLastSeen(chat?.lastSeen || null);
    setLivePeerTyping(false);
    setGroupTypingUsers({});
    setIsInitialScrollReady(false);

    const loadHistoryAndPeerStatus = async () => {
      if (!currentUser?.token) {
        setIsInitialScrollReady(true);
        return;
      }

      try {
        if (isGroupChat) {
          if (!groupId) {
            setIsInitialScrollReady(true);
            return;
          }
          const res = await fetch(`${API_BASE_URL}/api/groups/${groupId}/messages`, {
            headers: { Authorization: `Bearer ${currentUser.token}` },
          });
          if (res.ok && isMounted) {
            const history = await res.json();
            const formatted = (history || []).map((m) => {
              const senderObj = m.sender || {};
              const senderId = String(
                typeof senderObj === 'string'
                  ? senderObj
                  : senderObj._id || senderObj.id || ''
              ).replace(/^chat_/, '');
              const isMe = senderId === myUserId;
              const decoded = decodeMessagePayload(m.ciphertext);
              return {
                id: String(m._id),
                serverId: String(m._id),
                ...decoded,
                senderName:
                  typeof senderObj === 'object'
                    ? senderObj.name || 'Member'
                    : 'Member',
                senderAvatar: isMe
                  ? myAvatarUri
                  : resolveMediaUrl(senderObj?.avatar),
                isMe,
                time: formatTimeFromDate(m.createdAt),
                sentAtMs: m.createdAt ? new Date(m.createdAt).getTime() : Date.now(),
                status: m.status || 'sent',
                reactions: [],
              };
            });
            setMessages(formatted);

            requestAnimationFrame(() => {
              scrollViewRef.current?.scrollToEnd({ animated: false });
              setTimeout(() => {
                scrollViewRef.current?.scrollToEnd({ animated: false });
                if (isMounted) setIsInitialScrollReady(true);
              }, 40);
            });
          } else if (isMounted) {
            setIsInitialScrollReady(true);
          }
          return;
        }

        if (!initialId) {
          setIsInitialScrollReady(true);
          return;
        }

        let activePeerId = initialId;
        const usersRes = await fetch(`${API_BASE_URL}/api/users`, {
          headers: { Authorization: `Bearer ${currentUser.token}` },
        });
        if (usersRes.ok && isMounted) {
          const allUsers = await usersRes.json();
          const cleanChatPhone = String(chat?.phone || '')
            .replace(/\D/g, '')
            .slice(-10);
          const freshPeer = (allUsers || []).find(
            (u) =>
              String(u._id) === initialId ||
              (cleanChatPhone &&
                String(u.phone || '').replace(/\D/g, '').slice(-10) ===
                  cleanChatPhone)
          );
          if (freshPeer) {
            activePeerId = String(freshPeer._id);
            setResolvedPeerId(activePeerId);
            setPeerIsOnline(Boolean(freshPeer.isOnline));
            setPeerLastSeen(freshPeer.lastSeen || null);
          }
        }

        const res = await fetch(`${API_BASE_URL}/api/messages/${activePeerId}`, {
          headers: { Authorization: `Bearer ${currentUser.token}` },
        });
        if (res.ok && isMounted) {
          const history = await res.json();
          const formatted = (history || []).map((m) => {
            const senderId = String(
              typeof m.sender === 'string'
                ? m.sender
                : m.sender?._id || m.sender?.id || ''
            ).replace(/^chat_/, '');
            const decoded = decodeMessagePayload(m.ciphertext);
            return {
              id: String(m._id),
              serverId: String(m._id),
              ...decoded,
              isMe: senderId === myUserId,
              time: formatTimeFromDate(m.createdAt),
              sentAtMs: m.createdAt ? new Date(m.createdAt).getTime() : Date.now(),
              status: m.status || 'sent',
              reactions: [],
            };
          });
          setMessages(formatted);

          requestAnimationFrame(() => {
            scrollViewRef.current?.scrollToEnd({ animated: false });
            setTimeout(() => {
              scrollViewRef.current?.scrollToEnd({ animated: false });
              if (isMounted) setIsInitialScrollReady(true);
            }, 40);
          });

          socket.emit('mark_read', { senderId: activePeerId, receiverId: myUserId });
        } else if (isMounted) {
          setIsInitialScrollReady(true);
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
        if (isMounted) setIsInitialScrollReady(true);
      }
    };

    loadHistoryAndPeerStatus();

    return () => {
      isMounted = false;
    };
  }, [
    chat?.id,
    chat?.backendUserId,
    chat?.phone,
    myUserId,
    myAvatarUri,
    currentUser?.token,
    isGroupChat,
    groupId,
  ]);

  useEffect(() => {
    if (!myUserId) return undefined;

    const handleReceiveGroupMessage = ({ groupId: incomingGroupId, message }) => {
      if (!isGroupChat || String(incomingGroupId) !== groupId || !message) return;

      const senderObj = message.sender || {};
      const senderId = String(
        typeof senderObj === 'string'
          ? senderObj
          : senderObj._id || senderObj.id || ''
      ).replace(/^chat_/, '');

      if (senderId === myUserId) return;

      const incomingId = String(message._id || `grp_${Date.now()}`);
      const decoded = decodeMessagePayload(message.ciphertext);

      setGroupTypingUsers((prev) => {
        if (!prev[senderId]) return prev;
        const next = { ...prev };
        delete next[senderId];
        return next;
      });

      setMessages((prev) => {
        if (prev.some((m) => m.id === incomingId || m.serverId === incomingId)) {
          return prev;
        }
        return [
          ...prev,
          {
            id: incomingId,
            serverId: incomingId,
            ...decoded,
            senderName:
              typeof senderObj === 'object'
                ? senderObj.name || 'Member'
                : 'Member',
            senderAvatar: resolveMediaUrl(senderObj?.avatar),
            isMe: false,
            time: formatTimeFromDate(message.createdAt),
            sentAtMs: message.createdAt
              ? new Date(message.createdAt).getTime()
              : Date.now(),
            status: 'read',
            reactions: [],
          },
        ];
      });

      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
    };

    const handleGroupTypingStatus = ({
      groupId: incomingGid,
      senderId,
      senderName,
      isTyping,
    }) => {
      if (!isGroupChat || String(incomingGid) !== groupId) return;
      const sid = String(senderId || '').trim();
      if (!sid || sid === myUserId) return;

      setGroupTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[sid] = senderName || 'Member';
        else delete next[sid];
        return next;
      });
    };

    const handleGroupMessageSentAck = ({
      groupId: ackGroupId,
      clientMsgId,
      message,
    }) => {
      if (!isGroupChat || String(ackGroupId) !== groupId || !message) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === clientMsgId
            ? {
                ...m,
                id: String(message._id || m.id),
                serverId: String(message._id),
                status: message.status || 'sent',
              }
            : m
        )
      );
    };

    const handleReceiveMessage = (incomingMsg) => {
      if (isGroupChat || isBlocked) return;

      const senderObj = incomingMsg.sender || {};
      const senderId = String(
        typeof senderObj === 'string'
          ? senderObj
          : senderObj._id || senderObj.id || ''
      ).replace(/^chat_/, '');

      if (senderId !== peerUserId) return;

      const incomingId = String(incomingMsg._id || `msg_${Date.now()}`);
      const decoded = decodeMessagePayload(incomingMsg.ciphertext);

      setMessages((prev) => {
        if (prev.some((m) => m.id === incomingId || m.serverId === incomingId)) {
          return prev;
        }
        return [
          ...prev,
          {
            id: incomingId,
            serverId: incomingId,
            ...decoded,
            isMe: false,
            time: formatTimeFromDate(incomingMsg.createdAt),
            sentAtMs: incomingMsg.createdAt
              ? new Date(incomingMsg.createdAt).getTime()
              : Date.now(),
            status: 'read',
            reactions: [],
          },
        ];
      });

      setPeerIsOnline(true);
      setLivePeerTyping(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);

      socket.emit('mark_read', { senderId: peerUserId, receiverId: myUserId });
    };

    const handleMessageSentAck = ({ clientMsgId, message }) => {
      if (!message) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === clientMsgId
            ? {
                ...m,
                id: String(message._id || m.id),
                serverId: String(message._id),
                status: message.status || 'sent',
              }
            : m
        )
      );
    };

    const handleMessagesDelivered = ({ byUserId }) => {
      if (String(byUserId) !== peerUserId) return;
      setMessages((prev) =>
        prev.map((m) => (m.isMe && m.status === 'sent' ? { ...m, status: 'delivered' } : m))
      );
    };

    const handleMessagesRead = ({ byUserId }) => {
      if (String(byUserId) !== peerUserId) return;
      setMessages((prev) => prev.map((m) => (m.isMe ? { ...m, status: 'read' } : m)));
    };

    const handleTypingStatus = ({ senderId, isTyping }) => {
      if (isGroupChat || isBlocked) {
        setLivePeerTyping(false);
        return;
      }
      if (String(senderId) === peerUserId) {
        const typingActive = Boolean(isTyping);
        setLivePeerTyping(typingActive);
        if (typingActive) {
          setTimeout(() => {
            scrollViewRef.current?.scrollToEnd({ animated: true });
          }, 80);
        }
      }
    };

    const handleStatusChange = ({ userId, isOnline, lastSeen }) => {
      if (!isGroupChat && String(userId) === peerUserId) {
        setPeerIsOnline(Boolean(isOnline));
        if (lastSeen) setPeerLastSeen(lastSeen);
      }
    };

    socket.on('receive_group_message', handleReceiveGroupMessage);
    socket.on('group_typing_status', handleGroupTypingStatus);
    socket.on('group_message_sent_ack', handleGroupMessageSentAck);
    socket.on('receive_message', handleReceiveMessage);
    socket.on('message_sent_ack', handleMessageSentAck);
    socket.on('messages_delivered', handleMessagesDelivered);
    socket.on('messages_read', handleMessagesRead);
    socket.on('typing_status', handleTypingStatus);
    socket.on('user_status_change', handleStatusChange);

    return () => {
      socket.off('receive_group_message', handleReceiveGroupMessage);
      socket.off('group_typing_status', handleGroupTypingStatus);
      socket.off('group_message_sent_ack', handleGroupMessageSentAck);
      socket.off('receive_message', handleReceiveMessage);
      socket.off('message_sent_ack', handleMessageSentAck);
      socket.off('messages_delivered', handleMessagesDelivered);
      socket.off('messages_read', handleMessagesRead);
      socket.off('typing_status', handleTypingStatus);
      socket.off('user_status_change', handleStatusChange);
    };
  }, [peerUserId, myUserId, isBlocked, isGroupChat, groupId]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 60);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const cleanupAudioResources = useCallback(() => {
    try {
      if (nativePlayerRef.current) {
        nativePlayerRef.current.pause();
        nativePlayerRef.current.remove();
        nativePlayerRef.current = null;
      }
      if (webAudioPlayerRef.current) {
        webAudioPlayerRef.current.pause();
        webAudioPlayerRef.current = null;
      }
    } catch (err) {
      console.log('Audio cleanup notice:', err);
    }
  }, []);

  const showNotice = useCallback((title, msg) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  }, []);

  const startRealVoiceRecording = useCallback(async () => {
    if (isBlocked) return;
    try {
      if (Platform.OS === 'web') {
        if (!navigator?.mediaDevices?.getUserMedia) {
          showNotice('Microphone', 'Browser does not support audio recording.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        webAudioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) webAudioChunksRef.current.push(e.data);
        };
        recorder.start();
        webMediaRecorderRef.current = recorder;
        setIsRecordingVoice(true);
        return;
      }

      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        showNotice(
          'Permission Required',
          'Please allow microphone access to record voice messages.'
        );
        return;
      }

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecordingVoice(true);
    } catch (err) {
      console.error('Start recording error:', err);
      showNotice('Recording Error', 'Could not start microphone recording.');
    }
  }, [isBlocked, audioRecorder, showNotice]);

  useEffect(() => {
    setInputText('');
    setReplyingTo(null);
    setEditingMsgId(null);
    setPinnedMsgId(null);
    setHighlightedMsgId(null);
    setSelectedMsgForMenu(null);
    setPendingDeleteMsg(null);
    setLiveSharingLocId(null);
    setActiveVideoMsg(null);
    setSimulatingTyping(false);
    setGroupTypingUsers({});
    setTransferStatus(null);
    setIsSearchOpen(false);
    setInChatSearch('');
    setPlayingVoiceId(null);
    messageYPositionsRef.current = {};

    return () => {
      cleanupAudioResources();
    };
  }, [chat?.id, cleanupAudioResources]);

  useEffect(() => {
    if (chat?.autoStartVoice && !isBlocked) {
      startRealVoiceRecording();
    }
  }, [chat?.id, chat?.autoStartVoice, isBlocked, startRealVoiceRecording]);

  useEffect(() => {
    if (!isRecordingVoice) {
      setRecordingSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordingSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecordingVoice]);

  if (!chat) return null;

  const groupTypingNames = Object.values(groupTypingUsers);
  const showTypingBubble =
    !isBlocked &&
    Boolean(
      isPeerTyping ||
        livePeerTyping ||
        simulatingTyping ||
        (isGroupChat && groupTypingNames.length > 0)
    );

  const bgColor = isDarkMode ? '#000000' : '#F3F2EE';
  const textPrimary = isDarkMode ? '#FFFFFF' : '#0F172A';
  const textSecondary = isDarkMode ? '#A1A1AA' : '#475569';
  const glassSurfaceBg = isDarkMode
    ? 'rgba(26, 26, 33, 0.86)'
    : 'rgba(255, 255, 255, 0.92)';
  const glassBorder = isDarkMode
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(255, 255, 255, 0.98)';
  const glassOuterStroke = isDarkMode
    ? 'rgba(255, 255, 255, 0.18)'
    : 'rgba(15, 23, 42, 0.12)';
  const receivedBubbleBg = isDarkMode
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(255, 255, 255, 0.94)';
  const saffronBubble = '#FF9500';

  const formatTimer = (totalSec) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const getCurrentTimeLabel = () => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 60);
  };

  const emitStructuredMessage = (msgObj, previewLabel) => {
    if (isBlocked) return;
    if (!socket.connected) socket.connect();

    if (isGroupChat && groupId && myUserId) {
      socket.emit('send_group_message', {
        senderId: myUserId,
        groupId,
        ciphertext: encodeMessagePayload(msgObj),
        iv: msgObj.type ? `media_${msgObj.type}` : 'msgco_group_v1',
        clientMsgId: msgObj.id,
      });
    } else if (peerUserId && myUserId) {
      socket.emit('send_message', {
        senderId: myUserId,
        receiverId: peerUserId,
        ciphertext: encodeMessagePayload(msgObj),
        iv: msgObj.type ? `media_${msgObj.type}` : 'plain_v1',
        clientMsgId: msgObj.id,
      });
    }

    if (typeof onSendMessage === 'function') {
      onSendMessage(chat, previewLabel);
    }
  };

  const handleInputTextChange = (text) => {
    setInputText(text);
    if (isBlocked || !myUserId) return;

    if (isGroupChat && groupId) {
      socket.emit('group_typing', {
        groupId,
        senderId: myUserId,
        senderName: currentUser?.name || 'Member',
        isTyping: text.trim().length > 0,
      });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('group_typing', {
          groupId,
          senderId: myUserId,
          senderName: currentUser?.name || 'Member',
          isTyping: false,
        });
      }, 2000);
      return;
    }

    if (!peerUserId) return;
    socket.emit('typing', {
      senderId: myUserId,
      receiverId: peerUserId,
      isTyping: text.trim().length > 0,
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing', {
        senderId: myUserId,
        receiverId: peerUserId,
        isTyping: false,
      });
    }, 2000);
  };

  const handleJumpToRepliedMessage = (targetMsgId) => {
    if (!targetMsgId || !scrollViewRef.current) return;
    const rawY = messageYPositionsRef.current[targetMsgId];
    if (typeof rawY !== 'number') return;

    const maxScrollY = Math.max(
      0,
      contentHeightRef.current - viewportHeightRef.current
    );
    const desiredY = Math.max(0, rawY - 18);
    const clampedY = Math.min(desiredY, maxScrollY);

    scrollViewRef.current.scrollTo({ y: clampedY, animated: true });
    setHighlightedMsgId(targetMsgId);
    setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === targetMsgId ? null : prev));
    }, 900);
  };

  const canEditMessageWithin15Min = (msg) => {
    if (!msg || !msg.isMe || msg.type || msg.isDeletedForEveryone) return false;
    const baseMs = typeof msg.sentAtMs === 'number' ? msg.sentAtMs : Date.now();
    return Date.now() - baseMs <= EDIT_WINDOW_MS;
  };

  const ensureLocalNativeUri = async (uri, fallbackName = 'media_file') => {
    const resolved = resolveMediaUrl(uri);
    if (!resolved) return null;
    const cleanName = fallbackName.replace(/[^a-zA-Z0-9._-]/g, '_');

    if (resolved.startsWith('data:') && FileSystem.cacheDirectory) {
      try {
        const commaIdx = resolved.indexOf(',');
        const base64Data =
          commaIdx !== -1 ? resolved.slice(commaIdx + 1) : resolved;
        const dest = `${FileSystem.cacheDirectory}save_${Date.now()}_${cleanName}`;
        await FileSystem.writeAsStringAsync(dest, base64Data, {
          encoding: FileSystem.EncodingType?.Base64 || 'base64',
        });
        return dest;
      } catch (e) {
        return resolved;
      }
    }

    if (
      (resolved.startsWith('file://') || resolved.startsWith('content://')) &&
      FileSystem.cacheDirectory
    ) {
      const dest = `${FileSystem.cacheDirectory}save_${Date.now()}_${cleanName}`;
      try {
        await FileSystem.copyAsync({ from: resolved, to: dest });
        return dest;
      } catch (e) {
        return resolved;
      }
    }

    if (
      (resolved.startsWith('http://') || resolved.startsWith('https://')) &&
      FileSystem.cacheDirectory
    ) {
      const dest = `${FileSystem.cacheDirectory}save_${Date.now()}_${cleanName}`;
      const res = await FileSystem.downloadAsync(resolved, dest);
      return res?.uri || resolved;
    }

    return resolved;
  };

  const downloadOrSaveAsset = async ({ uri, fileName, mediaKind = 'file' }) => {
    const resolvedUri = resolveMediaUrl(uri);
    if (!resolvedUri || isSavingMedia) {
      showNotice('Download Error', 'No file source found.');
      return;
    }

    setIsSavingMedia(true);
    setTransferStatus({ label: `Saving ${fileName || 'file'}...`, progress: 0.35 });

    try {
      const safeName = fileName || `MessageCo_${Date.now()}`;

      if (Platform.OS === 'web') {
        setTransferStatus({ label: `Downloading ${safeName}...`, progress: 0.75 });

        let blobUrl = null;
        if (resolvedUri.startsWith('data:')) {
          const blob = dataUriToBlob(resolvedUri);
          blobUrl = URL.createObjectURL(blob);
        } else {
          const response = await fetch(resolvedUri);
          const blob = await response.blob();
          blobUrl = URL.createObjectURL(blob);
        }

        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = safeName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

        setTransferStatus({ label: 'Saved to Downloads', progress: 1 });
        setTimeout(() => setTransferStatus(null), 1000);
        return;
      }

      const localUri = await ensureLocalNativeUri(resolvedUri, safeName);
      setTransferStatus({ label: `Saving ${safeName}...`, progress: 0.75 });

      if (mediaKind === 'photo' || mediaKind === 'video') {
        let savedToGallery = false;
        try {
          const perm = await MediaLibrary.requestPermissionsAsync(true);
          if (perm?.granted || perm?.accessPrivileges === 'limited') {
            await MediaLibrary.saveToLibraryAsync(localUri);
            savedToGallery = true;
          }
        } catch (mediaErr) {
          console.log('MediaLibrary gallery save fallback:', mediaErr);
        }

        if (savedToGallery) {
          setTransferStatus({ label: 'Saved to Gallery', progress: 1 });
          setTimeout(() => setTransferStatus(null), 1100);
          return;
        }
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        setTransferStatus(null);
        await Sharing.shareAsync(localUri, {
          dialogTitle: `Save ${safeName}`,
          mimeType:
            mediaKind === 'photo'
              ? 'image/jpeg'
              : mediaKind === 'video'
              ? 'video/mp4'
              : 'application/pdf',
        });
      } else {
        setTransferStatus({ label: 'Saved', progress: 1 });
        setTimeout(() => setTransferStatus(null), 900);
      }
    } catch (err) {
      console.error('Download/Save failed:', err);
      setTransferStatus(null);
      showNotice('Download Error', 'Could not download this file.');
    } finally {
      setIsSavingMedia(false);
    }
  };

  const handleCopyMessageText = async (msg) => {
    const content = msg?.text || '';
    if (!content || msg?.isDeletedForEveryone) return;
    try {
      await Clipboard.setStringAsync(content);
      setSelectedMsgForMenu(null);
      setTransferStatus({ label: 'Copied to clipboard', progress: 1 });
      setTimeout(() => setTransferStatus(null), 900);
    } catch (err) {
      console.error('Copy error:', err);
      setSelectedMsgForMenu(null);
    }
  };

  const handleToggleReaction = (targetMsgId, emoji) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== targetMsgId || m.isDeletedForEveryone) return m;
        const current = Array.isArray(m.reactions) ? m.reactions : [];
        const exists = current.includes(emoji);
        return {
          ...m,
          reactions: exists ? current.filter((item) => item !== emoji) : [...current, emoji],
        };
      })
    );
    setSelectedMsgForMenu(null);
  };

  const handleStartReply = useCallback(
    (msg) => {
      if (!msg || msg.isDeletedForEveryone || isBlocked) return;
      setEditingMsgId(null);
      setReplyingTo({
        id: msg.id,
        sender: msg.isMe ? 'You' : msg.senderName || chat.name,
        preview: msg.text || 'Attachment',
      });
      setSelectedMsgForMenu(null);
    },
    [chat.name, isBlocked]
  );

  const handleStartEdit = (msg) => {
    if (!canEditMessageWithin15Min(msg)) {
      setSelectedMsgForMenu(null);
      showNotice('Edit Expired', 'Messages can only be edited within 15 minutes.');
      return;
    }
    setReplyingTo(null);
    setEditingMsgId(msg.id);
    setInputText(msg.text || '');
    setSelectedMsgForMenu(null);
  };

  const handleTogglePinMessage = (msgId) => {
    setPinnedMsgId((prev) => (prev === msgId ? null : msgId));
    setSelectedMsgForMenu(null);
  };

  const handleOpenDeleteConfirm = (msg) => {
    setSelectedMsgForMenu(null);
    setPendingDeleteMsg(msg);
  };

  const handleConfirmDeleteForMe = () => {
    if (!pendingDeleteMsg) return;
    const targetId = pendingDeleteMsg.id;
    setMessages((prev) => prev.filter((m) => m.id !== targetId));
    if (pinnedMsgId === targetId) setPinnedMsgId(null);
    if (replyingTo?.id === targetId) setReplyingTo(null);
    if (editingMsgId === targetId) {
      setEditingMsgId(null);
      setInputText('');
    }
    setPendingDeleteMsg(null);
  };

  const handleConfirmDeleteForEveryone = () => {
    if (!pendingDeleteMsg) return;
    const targetId = pendingDeleteMsg.id;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === targetId
          ? {
              ...m,
              type: 'deleted',
              text: 'This message was deleted',
              imageUri: null,
              videoUri: null,
              audioUri: null,
              fileUri: null,
              reactions: [],
              replyTo: null,
              isDeletedForEveryone: true,
            }
          : m
      )
    );
    if (pinnedMsgId === targetId) setPinnedMsgId(null);
    if (replyingTo?.id === targetId) setReplyingTo(null);
    if (editingMsgId === targetId) {
      setEditingMsgId(null);
      setInputText('');
    }
    setPendingDeleteMsg(null);
  };

  const cancelRealVoiceRecording = async () => {
    setIsRecordingVoice(false);
    setRecordingSeconds(0);
    try {
      if (Platform.OS === 'web' && webMediaRecorderRef.current) {
        webMediaRecorderRef.current.stream?.getTracks().forEach((track) => track.stop());
        webMediaRecorderRef.current = null;
      } else if (audioRecorder.isRecording) {
        await audioRecorder.stop();
      }
    } catch (err) {
      console.log('Cancel recording cleanup:', err);
    }
  };

  const handleSendVoiceNote = async () => {
    if (isBlocked) return;
    const durationLabel = formatTimer(Math.max(recordingSeconds, 1));
    let recordedAudioUri = null;

    setTransferStatus({ label: 'Sending voice note...', progress: 0.5 });

    try {
      if (Platform.OS === 'web' && webMediaRecorderRef.current) {
        recordedAudioUri = await new Promise((resolve) => {
          const recorder = webMediaRecorderRef.current;
          recorder.onstop = () => {
            const blob = new Blob(webAudioChunksRef.current, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            recorder.stream?.getTracks().forEach((t) => t.stop());
            resolve(url);
          };
          recorder.stop();
        });
        webMediaRecorderRef.current = null;
      } else {
        await audioRecorder.stop();
        recordedAudioUri = audioRecorder.uri;
      }
    } catch (err) {
      console.error('Stop recording error:', err);
    }

    setIsRecordingVoice(false);
    setRecordingSeconds(0);

    const serverAudioPath = await uploadMediaToServer(
      recordedAudioUri,
      `voice_${Date.now()}.${Platform.OS === 'web' ? 'webm' : 'm4a'}`,
      Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4'
    );

    const clientMsgId = `voice_${Date.now()}`;
    const voiceMsg = {
      id: clientMsgId,
      type: 'voice',
      audioUri: resolveMediaUrl(serverAudioPath || recordedAudioUri),
      duration: durationLabel,
      text: `Voice message (${durationLabel})`,
      senderName: currentUser?.name || 'You',
      senderAvatar: myAvatarUri,
      replyTo: replyingTo || null,
      reactions: [],
      isMe: true,
      time: getCurrentTimeLabel(),
      sentAtMs: Date.now(),
      status: 'sent',
    };

    setReplyingTo(null);
    setMessages((prev) => [...prev, voiceMsg]);
    setTransferStatus(null);

    emitStructuredMessage(
      { ...voiceMsg, audioUri: serverAudioPath || recordedAudioUri },
      `Voice message (${durationLabel})`
    );
    scrollToBottom();
  };

  const handleTogglePlayVoice = async (msg) => {
    const playableUri = resolveMediaUrl(msg.audioUri);
    if (!playableUri) {
      showNotice('Voice Note', 'Audio file is unavailable for this message.');
      return;
    }

    if (playingVoiceId === msg.id) {
      setPlayingVoiceId(null);
      cleanupAudioResources();
      return;
    }

    try {
      cleanupAudioResources();
      setPlayingVoiceId(msg.id);

      if (Platform.OS === 'web') {
        const audio = new window.Audio(playableUri);
        webAudioPlayerRef.current = audio;
        audio.onended = () => {
          setPlayingVoiceId(null);
          webAudioPlayerRef.current = null;
        };
        audio.onerror = () => {
          setPlayingVoiceId(null);
          showNotice('Playback Error', 'Audio format not supported by browser.');
        };
        await audio.play();
        return;
      }

      const localPlayableUri = await ensureLocalNativeUri(
        playableUri,
        `voice_${msg.id}.m4a`
      );
      const player = createAudioPlayer({ uri: localPlayableUri });
      nativePlayerRef.current = player;
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          setPlayingVoiceId(null);
          player.remove();
          nativePlayerRef.current = null;
        }
      });
      player.play();
    } catch (err) {
      console.error('Playback error:', err);
      setPlayingVoiceId(null);
      showNotice('Playback Error', 'Unable to play this voice note.');
    }
  };

  const appendLocationMessage = (title, subtitle, mapsUrl, coordsLabel = '') => {
    const locId = `loc_${Date.now()}`;
    const locMsg = {
      id: locId,
      type: 'location',
      title,
      subtitle,
      coordsLabel,
      mapsUrl,
      text: subtitle,
      senderName: currentUser?.name || 'You',
      senderAvatar: myAvatarUri,
      replyTo: replyingTo || null,
      reactions: [],
      isMe: true,
      time: getCurrentTimeLabel(),
      sentAtMs: Date.now(),
      status: 'sent',
    };
    setReplyingTo(null);
    setLiveSharingLocId(locId);
    setMessages((prev) => [...prev, locMsg]);

    emitStructuredMessage(locMsg, 'Current Location');
    scrollToBottom();
  };

  const handleShareRealLocation = async () => {
    setIsFetchingLocation(true);
    setTransferStatus({ label: 'Getting GPS location...', progress: 0.4 });
    try {
      if (Platform.OS === 'web') {
        if (!navigator?.geolocation) {
          setIsFetchingLocation(false);
          setTransferStatus(null);
          appendLocationMessage(
            'Current Location',
            'Tap to view on Google Maps',
            'https://www.google.com/maps',
            'GPS Ready'
          );
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
            appendLocationMessage(
              'Current Location',
              `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              mapsUrl,
              `${latitude.toFixed(2)}° N, ${longitude.toFixed(2)}° E`
            );
            setIsFetchingLocation(false);
            setTransferStatus(null);
          },
          () => {
            appendLocationMessage(
              'Current Location',
              'Tap to view on Google Maps',
              'https://www.google.com/maps',
              'Map Pin'
            );
            setIsFetchingLocation(false);
            setTransferStatus(null);
          },
          { enableHighAccuracy: false, timeout: 8000 }
        );
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsFetchingLocation(false);
        setTransferStatus(null);
        showNotice(
          'Location Permission',
          'Please allow location permission to share location.'
        );
        return;
      }

      let coords = null;
      try {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown?.coords) coords = lastKnown.coords;
      } catch (e) {
        console.log('Last known location unavailable');
      }

      if (!coords) {
        try {
          const current = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Low,
          });
          coords = current?.coords || null;
        } catch (e) {
          console.log('Current GPS unavailable');
        }
      }

      if (coords) {
        const { latitude, longitude } = coords;
        let placeLabel = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        try {
          const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
          if (geocode && geocode.length > 0) {
            const g = geocode[0];
            const parts = [g.city || g.district || g.name, g.region].filter(Boolean);
            if (parts.length > 0) placeLabel = parts.join(', ');
          }
        } catch (geoErr) {
          console.log('Reverse geocode fallback');
        }
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
        appendLocationMessage(
          'Current Location',
          placeLabel,
          mapsUrl,
          `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
        );
      } else {
        appendLocationMessage(
          'Current Location',
          'Tap to view on Google Maps',
          'https://www.google.com/maps',
          'Map Pin'
        );
      }
    } catch (err) {
      console.error('Location error:', err);
      appendLocationMessage(
        'Current Location',
        'Tap to view on Google Maps',
        'https://www.google.com/maps',
        'Map Pin'
      );
    } finally {
      setIsFetchingLocation(false);
      setTransferStatus(null);
    }
  };

  const handlePickAndSendVideo = async () => {
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'video/*';
        input.onchange = async (event) => {
          const file = event.target?.files?.[0];
          if (!file) return;
          setTransferStatus({ label: 'Uploading video...', progress: 0.55 });
          const objectUrl = URL.createObjectURL(file);
          const serverVideoPath = await uploadMediaToServer(
            objectUrl,
            file.name || 'Video.mp4',
            file.type || 'video/mp4'
          );
          const videoMsg = {
            id: `vid_${Date.now()}`,
            type: 'video',
            videoUri: resolveMediaUrl(serverVideoPath || objectUrl),
            fileName: file.name || 'Video.mp4',
            text: 'Video',
            senderName: currentUser?.name || 'You',
            senderAvatar: myAvatarUri,
            replyTo: replyingTo || null,
            reactions: [],
            isMe: true,
            time: getCurrentTimeLabel(),
            sentAtMs: Date.now(),
            status: 'sent',
          };
          setReplyingTo(null);
          setMessages((prev) => [...prev, videoMsg]);
          setTransferStatus(null);
          emitStructuredMessage(
            { ...videoMsg, videoUri: serverVideoPath || objectUrl },
            'Video'
          );
          scrollToBottom();
        };
        input.click();
        return;
      }

      const result = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      setTransferStatus({ label: 'Uploading video...', progress: 0.6 });
      const asset = result.assets[0];
      const safeVidName = asset.name || `Video_${Date.now()}.mp4`;
      const serverVideoPath = await uploadMediaToServer(
        asset.uri,
        safeVidName,
        asset.mimeType || 'video/mp4'
      );

      const videoMsg = {
        id: `vid_${Date.now()}`,
        type: 'video',
        videoUri: resolveMediaUrl(serverVideoPath || asset.uri),
        fileName: safeVidName,
        text: 'Video',
        senderName: currentUser?.name || 'You',
        senderAvatar: myAvatarUri,
        replyTo: replyingTo || null,
        reactions: [],
        isMe: true,
        time: getCurrentTimeLabel(),
        sentAtMs: Date.now(),
        status: 'sent',
      };

      setReplyingTo(null);
      setMessages((prev) => [...prev, videoMsg]);
      setTransferStatus(null);
      emitStructuredMessage(
        { ...videoMsg, videoUri: serverVideoPath || asset.uri },
        'Video'
      );
      scrollToBottom();
    } catch (err) {
      console.error('Video send error:', err);
      setTransferStatus(null);
      showNotice('Video Error', 'Could not select or send this video.');
    }
  };

  const handlePickRealDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const file = result.assets[0];
      setTransferStatus({
        label: `Uploading ${file.name || 'document'}...`,
        progress: 0.6,
      });

      const serverDocPath = await uploadMediaToServer(
        file.uri,
        file.name || `Document_${Date.now()}.pdf`,
        file.mimeType || 'application/pdf'
      );

      const sizeKb = file.size ? `${Math.max(1, Math.round(file.size / 1024))} KB` : 'File';
      const ext = file.name?.includes('.')
        ? file.name.split('.').pop().toUpperCase()
        : 'PDF';

      const docMsg = {
        id: `doc_${Date.now()}`,
        type: 'document',
        fileUri: resolveMediaUrl(serverDocPath || file.uri),
        fileName: file.name || 'Document.pdf',
        fileSize: `${sizeKb} • ${ext}`,
        text: file.name || 'Document.pdf',
        senderName: currentUser?.name || 'You',
        senderAvatar: myAvatarUri,
        replyTo: replyingTo || null,
        reactions: [],
        isMe: true,
        time: getCurrentTimeLabel(),
        sentAtMs: Date.now(),
        status: 'sent',
      };

      setReplyingTo(null);
      setMessages((prev) => [...prev, docMsg]);
      setTransferStatus(null);
      emitStructuredMessage(
        { ...docMsg, fileUri: serverDocPath || file.uri },
        file.name || 'Document.pdf'
      );
      scrollToBottom();
    } catch (err) {
      console.error('Document pick error:', err);
      setTransferStatus(null);
      showNotice('Document Error', 'Unable to select document.');
    }
  };

  const handleSendText = () => {
    const trimmed = inputText.trim();
    if (!trimmed || isBlocked) return;

    if (editingMsgId) {
      const target = messages.find((m) => m.id === editingMsgId);
      if (!target || !canEditMessageWithin15Min(target)) {
        setEditingMsgId(null);
        setInputText('');
        showNotice('Edit Expired', 'Messages can only be edited within 15 minutes.');
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === editingMsgId ? { ...m, text: trimmed, edited: true } : m))
      );
      setEditingMsgId(null);
      setInputText('');
      return;
    }

    const clientMsgId = `msg_${Date.now()}`;
    const newMsg = {
      id: clientMsgId,
      text: trimmed,
      senderName: currentUser?.name || 'You',
      senderAvatar: myAvatarUri,
      replyTo: replyingTo || null,
      reactions: [],
      isMe: true,
      time: getCurrentTimeLabel(),
      sentAtMs: Date.now(),
      status: 'sent',
    };

    setReplyingTo(null);
    setMessages((prev) => [...prev, newMsg]);
    setInputText('');

    if (isGroupChat && groupId && myUserId) {
      socket.emit('group_typing', {
        groupId,
        senderId: myUserId,
        senderName: currentUser?.name || 'Member',
        isTyping: false,
      });
    } else if (peerUserId && myUserId) {
      socket.emit('typing', {
        senderId: myUserId,
        receiverId: peerUserId,
        isTyping: false,
      });
    }

    emitStructuredMessage(newMsg, trimmed);
    scrollToBottom();
  };

  const handleSendImageUri = async (payload) => {
    const resolvedUri = typeof payload === 'string' ? payload : payload?.uri || null;
    if (!resolvedUri || isBlocked) return;

    setTransferStatus({ label: 'Optimizing & uploading photo...', progress: 0.55 });

    let optimizedUri = resolvedUri;
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        resolvedUri,
        [{ resize: { width: 1200 } }],
        {
          compress: 0.78,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );
      if (manipulated?.base64) {
        optimizedUri = `data:image/jpeg;base64,${manipulated.base64}`;
      } else if (manipulated?.uri) {
        optimizedUri = await uriToBase64DataUri(manipulated.uri, 'image/jpeg');
      }
    } catch (manipErr) {
      optimizedUri = await uriToBase64DataUri(resolvedUri, 'image/jpeg');
    }

    const serverPhotoPath = await uploadMediaToServer(
      optimizedUri,
      `Photo_${Date.now()}.jpg`,
      'image/jpeg'
    );

    const imageMsg = {
      id: `img_${Date.now()}`,
      type: 'image',
      imageUri: resolveMediaUrl(serverPhotoPath || optimizedUri),
      fileName: `Photo_${Date.now()}.jpg`,
      text: 'Photo',
      senderName: currentUser?.name || 'You',
      senderAvatar: myAvatarUri,
      replyTo: replyingTo || null,
      reactions: [],
      isMe: true,
      time: getCurrentTimeLabel(),
      sentAtMs: Date.now(),
      status: 'sent',
    };

    setReplyingTo(null);
    setMessages((prev) => [...prev, imageMsg]);
    setTransferStatus(null);

    emitStructuredMessage(
      { ...imageMsg, imageUri: serverPhotoPath || optimizedUri },
      'Photo'
    );
    scrollToBottom();
  };

  const closeAttachSheet = (afterCallback) => {
    if (isAttachClosing) return;
    setIsAttachClosing(true);
    setTimeout(() => {
      setIsAttachClosing(false);
      setIsAttachSheetOpen(false);
      if (typeof afterCallback === 'function') afterCallback();
    }, 220);
  };

  const handleSelectAttachment = (optionId) => {
    closeAttachSheet(() => {
      if (optionId === 'camera' || optionId === 'gallery') {
        setIsCameraOpen(true);
        return;
      }
      if (optionId === 'video') {
        handlePickAndSendVideo();
        return;
      }
      if (optionId === 'location') {
        handleShareRealLocation();
        return;
      }
      if (optionId === 'document') {
        handlePickRealDocument();
        return;
      }
      if (optionId === 'contact') {
        const contactMsg = {
          id: `cnt_${Date.now()}`,
          type: 'contact_card',
          contactName: currentUser?.name || 'Nikhil Gupta',
          contactPhone: currentUser?.phone || '+91 98765 43210',
          text: 'Contact card',
          senderName: currentUser?.name || 'You',
          senderAvatar: myAvatarUri,
          replyTo: replyingTo || null,
          reactions: [],
          isMe: true,
          time: getCurrentTimeLabel(),
          sentAtMs: Date.now(),
          status: 'sent',
        };
        setReplyingTo(null);
        setMessages((prev) => [...prev, contactMsg]);
        emitStructuredMessage(contactMsg, 'Contact card');
        scrollToBottom();
      }
    });
  };

  const handleClearThread = () => {
    setMessages([]);
    setPinnedMsgId(null);
    setReplyingTo(null);
    setLiveSharingLocId(null);
    messageYPositionsRef.current = {};
    if (typeof onClearChat === 'function') onClearChat(chat);
  };

  const visibleMessages = inChatSearch.trim()
    ? messages.filter((m) =>
        (m.text || '').toLowerCase().includes(inChatSearch.toLowerCase())
      )
    : messages;

  const pinnedMessage = messages.find((m) => m.id === pinnedMsgId) || null;

  const statusSubtitle = isBlocked
    ? 'Blocked'
    : isGroupChat && groupTypingNames.length > 0
    ? `${groupTypingNames.join(', ')} is typing...`
    : showTypingBubble
    ? 'Typing...'
    : isGroupChat
    ? `${chat.members?.length || chat.participants?.length || 3} members`
    : peerIsOnline
    ? 'Online'
    : formatLastSeenLabel(peerLastSeen);

  const maxBubbleWidth = Math.min(width * 0.78, 300);
  const hasText = inputText.trim().length > 0;
  const menuMsgCanEdit = selectedMsgForMenu
    ? canEditMessageWithin15Min(selectedMsgForMenu)
    : false;
  const menuMsgCanCopy = Boolean(
    selectedMsgForMenu && !selectedMsgForMenu.isDeletedForEveryone && selectedMsgForMenu.text
  );

  const myInitial = currentUser?.name ? currentUser.name.trim().charAt(0).toUpperCase() : 'N';
  const peerInitial = chat?.name ? chat.name.trim().charAt(0).toUpperCase() : 'A';
  const resolvedChatAvatar = resolveMediaUrl(chat?.avatarUri || chat?.avatar);

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Top Navigation Bar */}
      <View
        style={{
          paddingTop: Platform.OS === 'web' ? 14 : 50,
          paddingBottom: 10,
          paddingHorizontal: 14,
          backgroundColor: 'transparent',
          zIndex: 30,
        }}
      >
        <View
          style={{
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <Pressable
            onPress={onBack}
            hitSlop={10}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.3,
              borderColor: glassOuterStroke,
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: isDarkMode ? 0.55 : 0.1,
              shadowRadius: 14,
              elevation: 6,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(26px) saturate(200%)',
                WebkitBackdropFilter: 'blur(26px) saturate(200%)',
                cursor: 'pointer',
              }),
            }}
          >
            <Feather name="chevron-left" size={23} color={textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => setIsContactSheetOpen(true)}
            style={{
              flex: 1,
              height: 50,
              borderRadius: 25,
              overflow: 'hidden',
              paddingLeft: 7,
              paddingRight: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 10,
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.3,
              borderColor: glassOuterStroke,
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: isDarkMode ? 0.55 : 0.1,
              shadowRadius: 14,
              elevation: 6,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(26px) saturate(200%)',
                WebkitBackdropFilter: 'blur(26px) saturate(200%)',
                cursor: 'pointer',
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
                height: 1.4,
                backgroundColor: isDarkMode ? 'rgba(255, 255, 255, 0.42)' : '#FFFFFF',
              }}
            />

            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.15)'
                  : 'rgba(15, 23, 42, 0.08)',
                borderWidth: 1,
                borderColor: glassOuterStroke,
              }}
            >
              {resolvedChatAvatar ? (
                <Image
                  source={{ uri: resolvedChatAvatar }}
                  style={{ width: 36, height: 36, borderRadius: 18 }}
                  resizeMode="cover"
                />
              ) : (
                <Text
                  style={{
                    fontSize: 15,
                    fontFamily: fontsLoaded ? 'Quicksand_700Bold' : undefined,
                    fontWeight: fontsLoaded ? undefined : '700',
                    color: textPrimary,
                    includeFontPadding: false,
                  }}
                >
                  {chat.name.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            <View style={{ flex: 1, alignItems: 'flex-start', justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    flexShrink: 1,
                    fontSize: 15.5,
                    fontWeight: '700',
                    color: textPrimary,
                    letterSpacing: -0.2,
                  }}
                >
                  {chat.name}
                </Text>
                <Feather name="chevron-right" size={13} color={textSecondary} />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
                {!isBlocked && !isGroupChat && (showTypingBubble || peerIsOnline) && (
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: showTypingBubble ? saffronBubble : '#22C55E',
                    }}
                  />
                )}
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: isBlocked
                      ? '#EF4444'
                      : showTypingBubble
                      ? saffronBubble
                      : peerIsOnline
                      ? '#22C55E'
                      : textSecondary,
                  }}
                >
                  {statusSubtitle}
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setIsRoomMenuOpen(true)}
            hitSlop={10}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.3,
              borderColor: glassOuterStroke,
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: isDarkMode ? 0.55 : 0.1,
              shadowRadius: 14,
              elevation: 6,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(26px) saturate(200%)',
                WebkitBackdropFilter: 'blur(26px) saturate(200%)',
                cursor: 'pointer',
              }),
            }}
          >
            <Feather name="more-vertical" size={19} color={textPrimary} />
          </Pressable>
        </View>

        {transferStatus && (
          <View
            style={{
              marginTop: 8,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 18,
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.1,
              borderColor: glassOuterStroke,
              gap: 6,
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
                <ActivityIndicator size="small" color={saffronBubble} />
                <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: textPrimary }}>
                  {transferStatus.label}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: saffronBubble,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {Math.round((transferStatus.progress || 0) * 100)}%
              </Text>
            </View>
            <View
              style={{
                height: 3.5,
                borderRadius: 2,
                overflow: 'hidden',
                backgroundColor: isDarkMode
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(15, 23, 42, 0.08)',
              }}
            >
              <View
                style={{
                  width: `${Math.round((transferStatus.progress || 0) * 100)}%`,
                  height: '100%',
                  borderRadius: 2,
                  backgroundColor: saffronBubble,
                }}
              />
            </View>
          </View>
        )}

        {pinnedMessage && (
          <Pressable
            onPress={() => handleTogglePinMessage(pinnedMessage.id)}
            style={{
              marginTop: 8,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 18,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.1,
              borderColor: glassOuterStroke,
            }}
          >
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="pin" size={14} color={saffronBubble} />
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: textPrimary }}>
                Pinned: {pinnedMessage.text}
              </Text>
            </View>
            <Feather name="x" size={14} color={textSecondary} />
          </Pressable>
        )}

        {isSearchOpen && (
          <View
            style={{
              marginTop: 10,
              height: 40,
              borderRadius: 20,
              overflow: 'hidden',
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.2,
              borderColor: glassOuterStroke,
            }}
          >
            <Feather name="search" size={15} color={textSecondary} />
            <TextInput
              value={inChatSearch}
              onChangeText={setInChatSearch}
              placeholder="Search in conversation..."
              placeholderTextColor={textSecondary}
              autoFocus
              style={{
                flex: 1,
                fontSize: 14,
                color: textPrimary,
                ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
              }}
            />
            <Pressable
              onPress={() => {
                setIsSearchOpen(false);
                setInChatSearch('');
              }}
            >
              <Feather name="x" size={16} color={textSecondary} />
            </Pressable>
          </View>
        )}
      </View>

      {isFetchingLocation && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 6,
          }}
        >
          <ActivityIndicator size="small" color={saffronBubble} />
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: textSecondary }}>
            Fetching live GPS location...
          </Text>
        </View>
      )}

      {/* Message Thread Scroll Area */}
      <View style={{ flex: 1, backgroundColor: bgColor, position: 'relative' }}>
        <ChatDoodleWallpaper isDarkMode={isDarkMode} />

        <ScrollView
          ref={scrollViewRef}
          style={{
            flex: 1,
            backgroundColor: 'transparent',
            opacity: isInitialScrollReady ? 1 : 0,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => {
            viewportHeightRef.current = e.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_, h) => {
            contentHeightRef.current = h;
            if (!isInitialScrollReady && h > 0) {
              scrollViewRef.current?.scrollToEnd({ animated: false });
            }
          }}
          contentContainerStyle={{
            paddingHorizontal: 14,
            paddingTop: 10,
            paddingBottom: keyboardHeight > 0 ? 44 : 28,
          }}
        >
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <View
              style={{
                paddingHorizontal: 13,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: glassSurfaceBg,
                borderWidth: 1,
                borderColor: glassOuterStroke,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: textSecondary }}>
                Today
              </Text>
            </View>
          </View>

          {visibleMessages.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 60 }}>
              <Text style={{ fontSize: 14, color: textSecondary, textAlign: 'center' }}>
                {inChatSearch.trim() ? 'No matching messages found' : `Say hello to ${chat.name}`}
              </Text>
            </View>
          ) : (
            visibleMessages.map((msg, index) => {
              const isMe = Boolean(msg.isMe);
              const nextMsg = visibleMessages[index + 1];
              const isLastInCluster = !nextMsg || Boolean(nextMsg.isMe) !== isMe;
              const isPlayingThisVoice = playingVoiceId === msg.id;
              const hasReactions = Array.isArray(msg.reactions) && msg.reactions.length > 0;
              const isDeleted = msg.type === 'deleted' || Boolean(msg.isDeletedForEveryone);
              const isSharingThisLiveLoc = liveSharingLocId === msg.id;
              const isRichCard =
                msg.type === 'image' ||
                msg.type === 'video' ||
                msg.type === 'location' ||
                msg.type === 'document';
              const isHighlighted = highlightedMsgId === msg.id;

              return (
                <View
                  key={msg.id}
                  onLayout={(e) => {
                    messageYPositionsRef.current[msg.id] = e.nativeEvent.layout.y;
                  }}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: maxBubbleWidth,
                    marginBottom: hasReactions ? 18 : isLastInCluster ? 12 : 4,
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                  }}
                >
                  {isGroupChat && !isDeleted && (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        marginHorizontal: 8,
                        marginBottom: 3,
                      }}
                    >
                      <MiniSenderAvatar
                        uri={isMe ? myAvatarUri : msg.senderAvatar}
                        name={isMe ? currentUser?.name || 'You' : msg.senderName || 'Member'}
                        isDarkMode={isDarkMode}
                      />
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '600',
                          color: textSecondary,
                        }}
                      >
                        {isMe ? currentUser?.name || 'You' : msg.senderName || 'Member'}
                      </Text>
                    </View>
                  )}

                  <SwipeReplyBubble
                    msg={msg}
                    isDeleted={isDeleted}
                    onSwipeReply={handleStartReply}
                    onLongPressMsg={(m) => setSelectedMsgForMenu(m)}
                  >
                    <View
                      style={{
                        alignSelf: isMe ? 'flex-end' : 'flex-start',
                        maxWidth: maxBubbleWidth,
                        borderRadius: 21,
                        borderBottomRightRadius: isMe && isLastInCluster ? 6 : 21,
                        borderBottomLeftRadius: !isMe && isLastInCluster ? 6 : 21,
                        overflow: 'hidden',
                        paddingHorizontal: isRichCard ? 4 : 14,
                        paddingVertical: isRichCard ? 4 : 10,
                        backgroundColor: isDeleted
                          ? receivedBubbleBg
                          : isMe
                          ? saffronBubble
                          : receivedBubbleBg,
                        borderWidth: isHighlighted ? 1.8 : 1.2,
                        borderColor: isHighlighted
                          ? '#FFFFFF'
                          : isDeleted
                          ? glassOuterStroke
                          : isMe
                          ? 'rgba(255, 224, 178, 0.65)'
                          : glassOuterStroke,
                        shadowColor: isMe && !isDeleted ? '#FF9500' : '#000000',
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: isMe ? 0.24 : isDarkMode ? 0.35 : 0.07,
                        shadowRadius: 10,
                        elevation: 3,
                      }}
                    >
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 14,
                          right: 14,
                          height: 1.3,
                          backgroundColor:
                            isMe && !isDeleted
                              ? 'rgba(255, 255, 255, 0.52)'
                              : isDarkMode
                              ? 'rgba(255, 255, 255, 0.35)'
                              : '#FFFFFF',
                        }}
                      />

                      {!isDeleted && msg.replyTo && (
                        <Pressable
                          onPress={() => handleJumpToRepliedMessage(msg.replyTo.id)}
                          style={{
                            marginBottom: 6,
                            paddingLeft: 8,
                            paddingRight: 8,
                            paddingVertical: 5,
                            borderRadius: 12,
                            borderLeftWidth: 2.5,
                            borderLeftColor: isMe ? '#FFFFFF' : saffronBubble,
                            backgroundColor: isMe
                              ? 'rgba(255, 255, 255, 0.18)'
                              : 'rgba(15, 23, 42, 0.05)',
                            ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: isMe ? '#FFFFFF' : textPrimary,
                            }}
                          >
                            {msg.replyTo.sender}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontSize: 11.5,
                              color: isMe ? 'rgba(255,255,255,0.88)' : textSecondary,
                            }}
                          >
                            {msg.replyTo.preview}
                          </Text>
                        </Pressable>
                      )}

                      {isDeleted ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 1 }}>
                          <Feather name="slash" size={14} color={textSecondary} />
                          <Text
                            style={{
                              fontSize: 14,
                              fontStyle: 'italic',
                              fontWeight: '500',
                              color: textSecondary,
                            }}
                          >
                            This message was deleted
                          </Text>
                        </View>
                      ) : msg.type === 'image' && msg.imageUri ? (
                        <Pressable onPress={() => setPreviewImageUri(resolveMediaUrl(msg.imageUri))}>
                          <Image
                            source={{ uri: resolveMediaUrl(msg.imageUri) }}
                            style={{ width: 225, height: 225, borderRadius: 17 }}
                            resizeMode="cover"
                          />
                        </Pressable>
                      ) : msg.type === 'video' && msg.videoUri ? (
                        <Pressable onPress={() => setActiveVideoMsg(msg)}>
                          <ChatVideoCardPreview videoUri={msg.videoUri} />
                        </Pressable>
                      ) : msg.type === 'voice' ? (
                        <VoiceNoteBubbleContent
                          msg={msg}
                          isMe={isMe}
                          isPlaying={isPlayingThisVoice}
                          textPrimary={textPrimary}
                          textSecondary={textSecondary}
                          saffronBubble={saffronBubble}
                          onTogglePlay={() => handleTogglePlayVoice(msg)}
                        />
                      ) : msg.type === 'location' ? (
                        <View style={{ width: 248, borderRadius: 17, overflow: 'hidden' }}>
                          <Pressable onPress={() => msg.mapsUrl && Linking.openURL(msg.mapsUrl)}>
                            <LocationMapGraphic
                              avatarUri={isMe ? myAvatarUri : resolvedChatAvatar}
                              userInitial={isMe ? myInitial : peerInitial}
                              isMe={isMe}
                            />
                          </Pressable>

                          <View style={{ paddingHorizontal: 12, paddingTop: 9, paddingBottom: 8 }}>
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <View style={{ flex: 1 }}>
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    fontSize: 13.5,
                                    fontWeight: '800',
                                    color: isMe ? '#FFFFFF' : textPrimary,
                                  }}
                                >
                                  {isSharingThisLiveLoc
                                    ? 'Live location active'
                                    : msg.subtitle || 'Current Location'}
                                </Text>
                                {msg.coordsLabel ? (
                                  <Text
                                    numberOfLines={1}
                                    style={{
                                      fontSize: 11,
                                      marginTop: 1,
                                      color: isMe ? 'rgba(255,255,255,0.88)' : textSecondary,
                                    }}
                                  >
                                    {msg.coordsLabel}
                                  </Text>
                                ) : null}
                              </View>

                              <Pressable
                                onPress={() =>
                                  setLiveSharingLocId((prev) => (prev === msg.id ? null : msg.id))
                                }
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 15,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: isMe
                                    ? 'rgba(255,255,255,0.22)'
                                    : 'rgba(15,23,42,0.08)',
                                }}
                              >
                                <Ionicons
                                  name="radio-outline"
                                  size={16}
                                  color={isMe ? '#FFFFFF' : saffronBubble}
                                />
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      ) : msg.type === 'document' ? (
                        <Pressable
                          onPress={() =>
                            downloadOrSaveAsset({
                              uri: msg.fileUri,
                              fileName: msg.fileName,
                              mediaKind: 'file',
                            })
                          }
                          style={{ width: 248, borderRadius: 17, overflow: 'hidden' }}
                        >
                          <DocumentPreviewHeader fileName={msg.fileName} fileSize={msg.fileSize} />
                          <View
                            style={{
                              paddingHorizontal: 11,
                              paddingVertical: 9,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 9,
                            }}
                          >
                            <View
                              style={{
                                width: 34,
                                height: 38,
                                borderRadius: 8,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: '#EF4444',
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 9.5,
                                  fontWeight: '900',
                                  color: '#FFFFFF',
                                  letterSpacing: 0.3,
                                }}
                              >
                                {String(msg.fileName || '').toLowerCase().endsWith('.pdf')
                                  ? 'PDF'
                                  : 'DOC'}
                              </Text>
                            </View>

                            <View style={{ flex: 1 }}>
                              <Text
                                numberOfLines={2}
                                style={{
                                  fontSize: 13,
                                  fontWeight: '700',
                                  lineHeight: 17,
                                  color: isMe ? '#FFFFFF' : textPrimary,
                                }}
                              >
                                {msg.fileName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={{
                                  fontSize: 11,
                                  marginTop: 2,
                                  color: isMe ? 'rgba(255,255,255,0.88)' : textSecondary,
                                }}
                              >
                                {msg.fileSize}
                              </Text>
                            </View>

                            <View
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: isMe
                                  ? 'rgba(255,255,255,0.22)'
                                  : 'rgba(15,23,42,0.08)',
                              }}
                            >
                              <Feather name="download" size={15} color={isMe ? '#FFFFFF' : textPrimary} />
                            </View>
                          </View>
                        </Pressable>
                      ) : msg.type === 'contact_card' ? (
                        <View
                          style={{
                            width: 225,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 9,
                            paddingVertical: 1,
                          }}
                        >
                          <View
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 16,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: isMe
                                ? 'rgba(255,255,255,0.22)'
                                : 'rgba(15,23,42,0.08)',
                            }}
                          >
                            <Ionicons name="person-outline" size={16} color={isMe ? '#FFFFFF' : textPrimary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              numberOfLines={1}
                              style={{ fontSize: 13.5, fontWeight: '700', color: isMe ? '#FFFFFF' : textPrimary }}
                            >
                              {msg.contactName}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={{ fontSize: 11, color: isMe ? 'rgba(255,255,255,0.85)' : textSecondary }}
                            >
                              {msg.contactPhone}
                            </Text>
                          </View>
                        </View>
                      ) : (
                        <Text
                          style={{
                            fontSize: 15.5,
                            lineHeight: 20.5,
                            fontWeight: '500',
                            color: isMe ? '#FFFFFF' : textPrimary,
                          }}
                        >
                          {msg.text}
                        </Text>
                      )}
                    </View>
                  </SwipeReplyBubble>

                  {!isDeleted && hasReactions && (
                    <Pressable
                      onPress={() => setSelectedMsgForMenu(msg)}
                      style={{
                        marginTop: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 999,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 3,
                        backgroundColor: glassSurfaceBg,
                        borderWidth: 1,
                        borderColor: glassOuterStroke,
                      }}
                    >
                      {msg.reactions.map((emj, idx) => (
                        <Text key={idx} style={{ fontSize: 13 }}>
                          {emj}
                        </Text>
                      ))}
                    </Pressable>
                  )}

                  {isLastInCluster && (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 3,
                        paddingHorizontal: 6,
                      }}
                    >
                      {!isDeleted && msg.edited && (
                        <Text style={{ fontSize: 10.5, fontWeight: '600', color: textSecondary }}>
                          Edited •
                        </Text>
                      )}
                      <Text style={{ fontSize: 10.5, fontWeight: '500', color: textSecondary }}>
                        {msg.time}
                      </Text>
                      {!isDeleted && isMe && (
                        <Ionicons
                          name={
                            msg.status === 'delivered' || msg.status === 'read'
                              ? 'checkmark-done'
                              : 'checkmark'
                          }
                          size={13}
                          color={msg.status === 'read' ? saffronBubble : textSecondary}
                        />
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}

          {showTypingBubble && (
            <MotiView
              from={{ opacity: 0, translateY: 6 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 180 }}
              style={{
                alignSelf: 'flex-start',
                marginTop: 8,
                marginBottom: 18,
                paddingHorizontal: 14,
                paddingVertical: 11,
                borderRadius: 20,
                borderBottomLeftRadius: 6,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: receivedBubbleBg,
                borderWidth: 1.2,
                borderColor: glassOuterStroke,
              }}
            >
              {[0, 1, 2].map((dotIdx) => (
                <MotiView
                  key={dotIdx}
                  from={{ opacity: 0.35, translateY: 0 }}
                  animate={{ opacity: 1, translateY: -3 }}
                  transition={{
                    type: 'timing',
                    duration: 420,
                    delay: dotIdx * 130,
                    loop: true,
                    repeatReverse: true,
                  }}
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 3.5,
                    backgroundColor: textSecondary,
                  }}
                />
              ))}
            </MotiView>
          )}
        </ScrollView>
      </View>

      {/* Bottom Floating Composer Bar */}
      <View
        style={{
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom:
            Platform.OS === 'web'
              ? 14
              : keyboardHeight > 0
              ? keyboardHeight + 18
              : 26,
          backgroundColor: bgColor,
        }}
      >
        {(replyingTo || editingMsgId) && (
          <View
            style={{
              marginBottom: 8,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 18,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: glassSurfaceBg,
              borderWidth: 1.1,
              borderColor: glassOuterStroke,
            }}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: saffronBubble }}>
                {editingMsgId
                  ? 'Editing message (15m limit)'
                  : `Replying to ${replyingTo.sender}`}
              </Text>
              <Text numberOfLines={1} style={{ fontSize: 12.5, color: textSecondary }}>
                {editingMsgId ? inputText : replyingTo.preview}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setReplyingTo(null);
                setEditingMsgId(null);
                setInputText('');
              }}
            >
              <Feather name="x" size={16} color={textSecondary} />
            </Pressable>
          </View>
        )}

        {isBlocked ? (
          <Pressable
            onPress={() => {
              if (typeof onToggleBlock === 'function') {
                onToggleBlock({
                  ...chat,
                  backendUserId: resolvedPeerId || chat.backendUserId || chat.id,
                });
              }
            }}
            style={{
              width: '100%',
              height: 50,
              borderRadius: 25,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: isDarkMode
                ? 'rgba(239, 68, 68, 0.14)'
                : 'rgba(255, 255, 255, 0.94)',
              borderWidth: 1.3,
              borderColor: isDarkMode
                ? 'rgba(239, 68, 68, 0.34)'
                : 'rgba(239, 68, 68, 0.25)',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: isDarkMode ? 0.5 : 0.1,
              shadowRadius: 14,
              elevation: 6,
              ...(Platform.OS === 'web' && {
                backdropFilter: 'blur(24px) saturate(200%)',
                WebkitBackdropFilter: 'blur(24px) saturate(200%)',
                cursor: 'pointer',
              }),
            }}
          >
            <Ionicons name="ban-outline" size={17} color="#EF4444" />
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#EF4444' }}>
              You blocked this contact. Tap to unblock.
            </Text>
          </Pressable>
        ) : isRecordingVoice ? (
          <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={cancelRealVoiceRecording}
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
              }}
            >
              <Ionicons name="trash-outline" size={20} color={textPrimary} />
            </Pressable>

            <View
              style={{
                flex: 1,
                height: 46,
                borderRadius: 23,
                overflow: 'hidden',
                paddingLeft: 16,
                paddingRight: 5,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
              }}
            >
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 3,
                  overflow: 'hidden',
                  paddingRight: 10,
                }}
              >
                {Array.from({ length: RECORDER_BAR_COUNT }).map((_, idx) => {
                  const waveHeight =
                    8 + (Math.sin(recordingSeconds * 1.4 + idx * 0.75) + 1) * 7;
                  return (
                    <View
                      key={idx}
                      style={{
                        width: 2.6,
                        height: Math.round(waveHeight),
                        borderRadius: 2,
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.78)'
                          : 'rgba(15, 23, 42, 0.65)',
                      }}
                    />
                  );
                })}
              </View>

              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '600',
                  color: textPrimary,
                  marginRight: 10,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatTimer(recordingSeconds)}
              </Text>

              <Pressable
                onPress={handleSendVoiceNote}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: saffronBubble,
                }}
              >
                <Ionicons name="arrow-up" size={19} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Pressable
              onPress={() => setIsAttachSheetOpen(true)}
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
              }}
            >
              <Feather name="plus" size={22} color={textPrimary} />
            </Pressable>

            <View
              style={{
                flex: 1,
                minHeight: 46,
                maxHeight: 118,
                borderRadius: 23,
                overflow: 'hidden',
                paddingLeft: 16,
                paddingRight: 6,
                paddingVertical: 5,
                flexDirection: 'row',
                alignItems: 'flex-end',
                backgroundColor: glassSurfaceBg,
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
              }}
            >
              <TextInput
                value={inputText}
                onChangeText={handleInputTextChange}
                placeholder={editingMsgId ? 'Edit message...' : 'Message'}
                placeholderTextColor={textSecondary}
                multiline
                onFocus={scrollToBottom}
                style={{
                  flex: 1,
                  fontSize: 16,
                  lineHeight: 20,
                  color: textPrimary,
                  paddingTop: Platform.OS === 'web' ? 7 : 6,
                  paddingBottom: Platform.OS === 'web' ? 7 : 6,
                  paddingRight: 6,
                  ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                }}
              />

              {!hasText && !editingMsgId && (
                <Pressable
                  onPress={startRealVoiceRecording}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 4,
                  }}
                >
                  <Ionicons name="mic-outline" size={21} color={textSecondary} />
                </Pressable>
              )}

              <Pressable
                onPress={handleSendText}
                disabled={!hasText}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: hasText
                    ? saffronBubble
                    : isDarkMode
                    ? 'rgba(255, 255, 255, 0.12)'
                    : 'rgba(15, 23, 42, 0.08)',
                }}
              >
                <Ionicons
                  name={editingMsgId ? 'checkmark' : 'arrow-up'}
                  size={19}
                  color={hasText ? '#FFFFFF' : textSecondary}
                />
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {/* Long-Press Context Menu */}
      {Boolean(selectedMsgForMenu) && (
        <Modal
          visible={Boolean(selectedMsgForMenu)}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setSelectedMsgForMenu(null)}
        >
          <Pressable
            onPress={() => setSelectedMsgForMenu(null)}
            style={{
              flex: 1,
              backgroundColor: isDarkMode
                ? 'rgba(0, 0, 0, 0.56)'
                : 'rgba(15, 23, 42, 0.24)',
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: 22,
            }}
          >
            {selectedMsgForMenu && (
              <Pressable onPress={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 340, gap: 10 }}>
                <MotiView
                  from={{ opacity: 0, scale: 0.9, translateY: 8 }}
                  animate={{ opacity: 1, scale: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 180 }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 999,
                    backgroundColor: glassSurfaceBg,
                    borderWidth: 1.3,
                    borderColor: glassBorder,
                  }}
                >
                  {QUICK_REACTIONS.map((emj) => {
                    const active = (selectedMsgForMenu.reactions || []).includes(emj);
                    return (
                      <Pressable
                        key={emj}
                        onPress={() => handleToggleReaction(selectedMsgForMenu.id, emj)}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 18,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: active ? 'rgba(255, 149, 0, 0.24)' : 'transparent',
                        }}
                      >
                        <Text style={{ fontSize: 20 }}>{emj}</Text>
                      </Pressable>
                    );
                  })}
                </MotiView>

                <MotiView
                  from={{ opacity: 0, scale: 0.94, translateY: 10 }}
                  animate={{ opacity: 1, scale: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 180 }}
                  style={{
                    borderRadius: 24,
                    overflow: 'hidden',
                    backgroundColor: glassSurfaceBg,
                    borderWidth: 1.3,
                    borderColor: glassBorder,
                  }}
                >
                  {menuMsgCanCopy && (
                    <Pressable
                      onPress={() => handleCopyMessageText(selectedMsgForMenu)}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottomWidth: 0.8,
                        borderBottomColor: glassOuterStroke,
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '600', color: textPrimary }}>Copy</Text>
                      <Ionicons name="copy-outline" size={16} color={textPrimary} />
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => handleStartReply(selectedMsgForMenu)}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottomWidth: 0.8,
                      borderBottomColor: glassOuterStroke,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '600', color: textPrimary }}>Reply</Text>
                    <Ionicons name="arrow-undo-outline" size={16} color={textPrimary} />
                  </Pressable>

                  {menuMsgCanEdit && (
                    <Pressable
                      onPress={() => handleStartEdit(selectedMsgForMenu)}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottomWidth: 0.8,
                        borderBottomColor: glassOuterStroke,
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '600', color: textPrimary }}>Edit</Text>
                      <Ionicons name="create-outline" size={16} color={textPrimary} />
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => handleTogglePinMessage(selectedMsgForMenu.id)}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottomWidth: 0.8,
                      borderBottomColor: glassOuterStroke,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '600', color: textPrimary }}>
                      {pinnedMsgId === selectedMsgForMenu.id ? 'Unpin' : 'Pin'}
                    </Text>
                    <Ionicons name="bookmark-outline" size={16} color={saffronBubble} />
                  </Pressable>

                  <Pressable
                    onPress={() => handleOpenDeleteConfirm(selectedMsgForMenu)}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '700', color: '#EF4444' }}>Delete</Text>
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </Pressable>
                </MotiView>
              </Pressable>
            )}
          </Pressable>
        </Modal>
      )}

      {/* Delete Confirmation Card */}
      {Boolean(pendingDeleteMsg) && (
        <Modal
          visible={Boolean(pendingDeleteMsg)}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setPendingDeleteMsg(null)}
        >
          <Pressable
            onPress={() => setPendingDeleteMsg(null)}
            style={{
              flex: 1,
              backgroundColor: isDarkMode ? 'rgba(0, 0, 0, 0.62)' : 'rgba(15, 23, 42, 0.34)',
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: 24,
            }}
          >
            {pendingDeleteMsg && (
              <Pressable onPress={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 330 }}>
                <MotiView
                  from={{ opacity: 0, scale: 0.94, translateY: 8 }}
                  animate={{ opacity: 1, scale: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 180 }}
                  style={{
                    borderRadius: 28,
                    padding: 18,
                    backgroundColor: glassSurfaceBg,
                    borderWidth: 1.4,
                    borderColor: glassBorder,
                  }}
                >
                  <Text style={{ fontSize: 17, fontWeight: '800', color: textPrimary, marginBottom: 6 }}>
                    Delete message?
                  </Text>
                  <Text style={{ fontSize: 13.5, lineHeight: 19, color: textSecondary, marginBottom: 18 }}>
                    Choose how you want to remove this message.
                  </Text>

                  <View style={{ gap: 10 }}>
                    {pendingDeleteMsg.isMe && (
                      <Pressable
                        onPress={handleConfirmDeleteForEveryone}
                        style={{
                          paddingVertical: 12,
                          paddingHorizontal: 14,
                          borderRadius: 18,
                          alignItems: 'center',
                          backgroundColor: 'rgba(239, 68, 68, 0.14)',
                          borderWidth: 1,
                          borderColor: 'rgba(239, 68, 68, 0.28)',
                        }}
                      >
                        <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#EF4444' }}>
                          Delete for everyone
                        </Text>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={handleConfirmDeleteForMe}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderRadius: 18,
                        alignItems: 'center',
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.10)'
                          : 'rgba(15, 23, 42, 0.06)',
                        borderWidth: 1,
                        borderColor: glassOuterStroke,
                      }}
                    >
                      <Text style={{ fontSize: 14.5, fontWeight: '700', color: textPrimary }}>
                        Delete for me
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setPendingDeleteMsg(null)}
                      style={{ paddingVertical: 10, alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '600', color: textSecondary }}>
                        Cancel
                      </Text>
                    </Pressable>
                  </View>
                </MotiView>
              </Pressable>
            )}
          </Pressable>
        </Modal>
      )}

      {Boolean(activeVideoMsg) && (
        <InAppVideoModal
          visible={Boolean(activeVideoMsg)}
          videoUri={activeVideoMsg?.videoUri || null}
          title={activeVideoMsg?.fileName || 'Video'}
          isSaving={isSavingMedia}
          onClose={() => setActiveVideoMsg(null)}
          onSave={() =>
            downloadOrSaveAsset({
              uri: activeVideoMsg?.videoUri,
              fileName: activeVideoMsg?.fileName || `Video_${Date.now()}.mp4`,
              mediaKind: 'video',
            })
          }
        />
      )}

      {Boolean(previewImageUri) && (
        <Modal
          visible={Boolean(previewImageUri)}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setPreviewImageUri(null)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0, 0, 0, 0.94)',
              justifyContent: 'space-between',
              paddingTop: Platform.OS === 'web' ? 20 : 50,
              paddingBottom: Platform.OS === 'web' ? 24 : 36,
              paddingHorizontal: 18,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Pressable
                onPress={() => setPreviewImageUri(null)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.28)',
                }}
              >
                <Feather name="x" size={21} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={() =>
                  downloadOrSaveAsset({
                    uri: previewImageUri,
                    fileName: `Photo_${Date.now()}.jpg`,
                    mediaKind: 'photo',
                  })
                }
                style={{
                  height: 40,
                  paddingHorizontal: 16,
                  borderRadius: 20,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.34)',
                }}
              >
                <Feather name="download" size={16} color="#FFFFFF" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
                  {isSavingMedia ? 'Saving...' : 'Save'}
                </Text>
              </Pressable>
            </View>

            <Image
              source={{ uri: previewImageUri }}
              style={{ width: '100%', height: '76%', borderRadius: 18 }}
              resizeMode="contain"
            />
            <View style={{ height: 20 }} />
          </View>
        </Modal>
      )}

      {/* Unified Squircle Frosted Glass Attachment Sheet */}
      {isAttachSheetOpen && (
        <Modal
          visible={isAttachSheetOpen}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={() => closeAttachSheet()}
        >
          <MotiView
            from={{ opacity: 0 }}
            animate={{ opacity: isAttachClosing ? 0 : 1 }}
            transition={{ type: 'timing', duration: 210 }}
            style={{
              flex: 1,
              backgroundColor: isDarkMode ? 'rgba(0, 0, 0, 0.58)' : 'rgba(15, 23, 42, 0.28)',
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingBottom: Platform.OS === 'web' ? 16 : 24,
              paddingHorizontal: 12,
            }}
          >
            <Pressable
              onPress={() => closeAttachSheet()}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            />

            <MotiView
              from={{ opacity: 0.4, translateY: 360, scale: 0.96 }}
              animate={{
                opacity: isAttachClosing ? 0 : 1,
                translateY: isAttachClosing ? 360 : 0,
                scale: isAttachClosing ? 0.96 : 1,
              }}
              transition={
                isAttachClosing
                  ? { type: 'timing', duration: 210 }
                  : { type: 'spring', damping: 22, stiffness: 240, mass: 0.85 }
              }
              style={{
                width: Math.min(width - 24, 410),
                borderRadius: 32,
                overflow: 'hidden',
                borderWidth: 1.5,
                borderColor: glassBorder,
              }}
            >
              <View
                style={{
                  width: '100%',
                  paddingTop: 14,
                  paddingBottom: 18,
                  paddingHorizontal: 18,
                  backgroundColor: isDarkMode
                    ? 'rgba(18, 18, 22, 0.88)'
                    : 'rgba(246, 245, 241, 0.92)',
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 14,
                  }}
                >
                  <Text style={{ fontSize: 17, fontWeight: '800', color: textPrimary }}>
                    Share
                  </Text>
                  <Pressable onPress={() => closeAttachSheet()} hitSlop={10}>
                    <Feather name="x" size={16} color={textPrimary} />
                  </Pressable>
                </View>

                <View style={{ gap: 9 }}>
                  {ATTACHMENT_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.id}
                      onPress={() => handleSelectAttachment(opt.id)}
                      style={{
                        width: '100%',
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 20,
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.06)'
                          : 'rgba(255, 255, 255, 0.84)',
                        borderWidth: 1.1,
                        borderColor: glassOuterStroke,
                        gap: 14,
                      }}
                    >
                      <Ionicons name={opt.icon} size={20} color={textPrimary} />
                      <Text style={{ flex: 1, fontSize: 15.5, fontWeight: '700', color: textPrimary }}>
                        {opt.label}
                      </Text>
                      <Feather name="chevron-right" size={17} color={textSecondary} />
                    </Pressable>
                  ))}
                </View>
              </View>
            </MotiView>
          </MotiView>
        </Modal>
      )}

      {isRoomMenuOpen && (
        <Modal
          visible={isRoomMenuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsRoomMenuOpen(false)}
        >
          <Pressable
            onPress={() => setIsRoomMenuOpen(false)}
            style={{ flex: 1, backgroundColor: 'transparent' }}
          >
            <MotiView
              from={{ opacity: 0, scale: 0.92, translateY: -8 }}
              animate={{ opacity: 1, scale: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 180 }}
              style={{
                position: 'absolute',
                top: Platform.OS === 'web' ? 66 : 98,
                right: 16,
                width: 215,
                borderRadius: 22,
                overflow: 'hidden',
                paddingVertical: 6,
                backgroundColor: isDarkMode
                  ? 'rgba(26, 26, 32, 0.94)'
                  : 'rgba(255, 255, 255, 0.96)',
                borderWidth: 1.3,
                borderColor: glassOuterStroke,
              }}
            >
              <Pressable
                onPress={() => {
                  setIsRoomMenuOpen(false);
                  setIsContactSheetOpen(true);
                }}
                style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
              >
                <Feather name="user" size={17} color={textPrimary} />
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: textPrimary }}>View info</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsRoomMenuOpen(false);
                  setIsSearchOpen(true);
                }}
                style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
              >
                <Feather name="search" size={17} color={textPrimary} />
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: textPrimary }}>Search chat</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsRoomMenuOpen(false);
                  setSimulatingTyping((prev) => !prev);
                }}
                style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
              >
                <Ionicons name="ellipsis-horizontal-circle-outline" size={18} color={saffronBubble} />
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: textPrimary }}>
                  {simulatingTyping ? 'Stop typing' : 'Simulate typing'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsRoomMenuOpen(false);
                  if (typeof onToggleMute === 'function') onToggleMute(chat);
                }}
                style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
              >
                <Ionicons
                  name={isMuted ? 'notifications-outline' : 'notifications-off-outline'}
                  size={18}
                  color={textPrimary}
                />
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: textPrimary }}>
                  {isMuted ? 'Unmute' : 'Mute'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsRoomMenuOpen(false);
                  handleClearThread();
                }}
                style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
              >
                <Ionicons name="refresh-outline" size={18} color={textPrimary} />
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: textPrimary }}>Clear chat</Text>
              </Pressable>

              {!isGroupChat && (
                <Pressable
                  onPress={() => {
                    setIsRoomMenuOpen(false);
                    if (typeof onToggleBlock === 'function') {
                      onToggleBlock({
                        ...chat,
                        backendUserId: resolvedPeerId || chat.backendUserId || chat.id,
                      });
                    }
                  }}
                  style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 12 }}
                >
                  <Ionicons name="ban-outline" size={18} color="#EF4444" />
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#EF4444' }}>
                    {isBlocked ? 'Unblock' : 'Block'}
                  </Text>
                </Pressable>
              )}
            </MotiView>
          </Pressable>
        </Modal>
      )}

      {isContactSheetOpen && (
        <ContactProfileModal
          visible={isContactSheetOpen}
          contact={chat}
          currentUser={currentUser}
          messages={messages}
          themeMode={themeMode}
          isMuted={isMuted}
          isBlocked={isBlocked}
          onClose={() => setIsContactSheetOpen(false)}
          onPressMessage={() => setIsContactSheetOpen(false)}
          onPressVoice={startRealVoiceRecording}
          onToggleMute={onToggleMute}
          onClearChat={handleClearThread}
          onGroupUpdated={onGroupUpdated}
          onToggleBlock={(c) => {
            if (typeof onToggleBlock === 'function') {
              onToggleBlock({
                ...c,
                backendUserId: resolvedPeerId || c.backendUserId || c.id,
              });
            }
          }}
          onOpenImagePreview={(uri) => setPreviewImageUri(uri)}
          onOpenVideoPreview={(vidMsg) => setActiveVideoMsg(vidMsg)}
          onDownloadDocument={(doc) =>
            downloadOrSaveAsset({
              uri: doc.fileUri,
              fileName: doc.fileName,
              mediaKind: 'file',
            })
          }
        />
      )}

      {isCameraOpen && (
        <CameraModal
          visible={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onMediaReady={handleSendImageUri}
        />
      )}
    </View>
  );
}
