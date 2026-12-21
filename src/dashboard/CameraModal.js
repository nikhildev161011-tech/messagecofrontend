import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Modal,
  Pressable,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  useWindowDimensions,
  useColorScheme,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as MediaLibrary from 'expo-media-library';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';

const CAMERA_MODES = ['Photo', 'Video'];
const IOS_EASE = Easing.bezier(0.22, 1, 0.36, 1);

function CameraVideoPreviewPlayer({ uri }) {
  const player = useVideoPlayer(uri || '', (p) => {
    p.loop = true;
    if (uri) p.play();
  });

  if (!uri) return null;

  return (
    <VideoView
      player={player}
      style={{ flex: 1, width: '100%', height: '100%' }}
      nativeControls={false}
      contentFit="contain"
    />
  );
}

export default function CameraModal({
  visible,
  onClose,
  onMediaReady,
  actionLabel = 'Send',
}) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const { width } = useWindowDimensions();

  const cameraRef = useRef(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const [isCameraMounted, setIsCameraMounted] = useState(false);

  const [captureMode, setCaptureMode] = useState('Photo');
  const [facing, setFacing] = useState('back');
  const [flash, setFlash] = useState('off');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [galleryAssets, setGalleryAssets] = useState([]);
  const [hasGalleryAccess, setHasGalleryAccess] = useState(false);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [captionText, setCaptionText] = useState('');
  const [isCropping, setIsCropping] = useState(false);

  const openProgress = useSharedValue(0);
  const cameraOpacity = useSharedValue(0);
  const flipRotation = useSharedValue(0);
  const shutterScale = useSharedValue(1);
  const sendScale = useSharedValue(1);
  const modeIndexAnim = useSharedValue(0);

  const pillOuterPadding = 5;
  const pillBarWidth = Math.min(width - 96, 260);
  const pillInnerWidth = pillBarWidth - pillOuterPadding * 2;
  const pillSegmentWidth = pillInnerWidth / CAMERA_MODES.length;

  useEffect(() => {
    if (!visible) {
      setIsCameraMounted(false);
      setCaptionText('');
      openProgress.value = 0;
      cameraOpacity.value = 0;
      return;
    }

    openProgress.value = withTiming(1, {
      duration: 260,
      easing: IOS_EASE,
    });

    const mountTimer = setTimeout(() => {
      setIsCameraMounted(true);
      cameraOpacity.value = withTiming(1, { duration: 180 });
    }, 90);

    const initPermissionsAndGallery = async () => {
      if (!cameraPermission?.granted) {
        await requestCameraPermission();
      }
      if (!micPermission?.granted) {
        await requestMicPermission();
      }

      if (Platform.OS !== 'web') {
        try {
          const mediaPerm = await MediaLibrary.requestPermissionsAsync();
          if (mediaPerm.granted) {
            setHasGalleryAccess(true);
            const recentAssets = await MediaLibrary.getAssetsAsync({
              first: 18,
              mediaType: [
                MediaLibrary.MediaType.photo,
                MediaLibrary.MediaType.video,
              ],
              sortBy: [[MediaLibrary.SortBy.creationTime, false]],
            });
            setGalleryAssets(recentAssets.assets || []);
          }
        } catch (err) {
          console.log('Gallery thumbnails unavailable:', err);
        }
      }
    };

    initPermissionsAndGallery();

    return () => clearTimeout(mountTimer);
  }, [visible]);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${rem < 10 ? `0${rem}` : rem}`;
  };

  const handleCloseModal = () => {
    if (isRecording && cameraRef.current) {
      cameraRef.current.stopRecording();
    }
    setIsRecording(false);

    openProgress.value = withTiming(0, {
      duration: 200,
      easing: IOS_EASE,
    });

    setTimeout(() => {
      setIsCameraMounted(false);
      setPreviewMedia(null);
      setCaptionText('');
      if (typeof onClose === 'function') {
        onClose();
      }
    }, 200);
  };

  const containerAnimatedStyle = useAnimatedStyle(() => {
    const p = openProgress.value;
    return {
      opacity: p,
      transform: [
        { scale: 0.94 + p * 0.06 },
        { translateY: (1 - p) * 24 },
      ],
    };
  });

  const cameraFadeStyle = useAnimatedStyle(() => ({
    opacity: cameraOpacity.value,
  }));

  const flipIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${flipRotation.value}deg` }],
  }));

  const shutterAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterScale.value }],
  }));

  const sendButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sendScale.value }],
  }));

  const modePillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: modeIndexAnim.value * pillSegmentWidth }],
  }));

  const handleFlipCamera = () => {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
    flipRotation.value = withSpring(flipRotation.value + 180, {
      damping: 16,
      stiffness: 200,
    });
  };

  const handleSwitchMode = (mode, index) => {
    if (isRecording) return;
    setCaptureMode(mode);
    modeIndexAnim.value = withSpring(index, {
      damping: 20,
      stiffness: 230,
      mass: 0.8,
    });
  };

  const handleShutterPress = async () => {
    if (!cameraRef.current) return;

    if (captureMode === 'Photo') {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.85,
        });
        if (photo?.uri) {
          setCaptionText('');
          setPreviewMedia({ uri: photo.uri, type: 'photo' });
        }
      } catch (err) {
        console.error('Photo capture failed:', err);
      }
    } else {
      if (isRecording) {
        setIsRecording(false);
        cameraRef.current.stopRecording();
      } else {
        try {
          setIsRecording(true);
          const video = await cameraRef.current.recordAsync({
            maxDuration: 30,
          });
          setIsRecording(false);
          if (video?.uri) {
            setCaptionText('');
            setPreviewMedia({ uri: video.uri, type: 'video' });
          }
        } catch (err) {
          setIsRecording(false);
          console.error('Video recording failed:', err);
        }
      }
    }
  };

  const handleOpenSystemGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setCaptionText('');
        setPreviewMedia({
          uri: asset.uri,
          type: asset.type === 'video' ? 'video' : 'photo',
        });
      }
    } catch (err) {
      console.error('Gallery picker error:', err);
    }
  };

  const handleCropPreviewPhoto = async () => {
    if (!previewMedia || previewMedia.type !== 'photo' || isCropping) return;
    setIsCropping(true);
    try {
      const result = await ImageManipulator.manipulateAsync(
        previewMedia.uri,
        [{ rotate: 90 }],
        { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG }
      );
      if (result?.uri) {
        setPreviewMedia((prev) => (prev ? { ...prev, uri: result.uri } : prev));
      }
    } catch (err) {
      console.log('Image crop/rotate fallback:', err);
    } finally {
      setIsCropping(false);
    }
  };

  const handleSendMedia = () => {
    if (!previewMedia) return;
    const selected = previewMedia;
    const trimmedCaption = captionText.trim();
    openProgress.value = withTiming(0, { duration: 190, easing: IOS_EASE });

    setTimeout(() => {
      setIsCameraMounted(false);
      setPreviewMedia(null);
      setCaptionText('');
      if (typeof onMediaReady === 'function') {
        onMediaReady(selected.uri, selected.type, trimmedCaption);
      }
      if (typeof onClose === 'function') {
        onClose();
      }
    }, 190);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleCloseModal}
    >
      <Animated.View
        style={[
          {
            flex: 1,
            backgroundColor: '#000000',
          },
          containerAnimatedStyle,
        ]}
      >
        {previewMedia ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1, backgroundColor: '#000000' }}
          >
            {previewMedia.type === 'video' ? (
              <CameraVideoPreviewPlayer uri={previewMedia.uri} />
            ) : (
              <Image
                source={{ uri: previewMedia.uri }}
                style={{ flex: 1, width: '100%', height: '100%' }}
                resizeMode="contain"
              />
            )}

            {/* Minimal Top Bar: Cut/Close on left, Crop/Cut on right */}
            <View
              style={{
                position: 'absolute',
                top: Platform.OS === 'web' ? 24 : 52,
                left: 20,
                right: 20,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Pressable
                onPress={() => {
                  setPreviewMedia(null);
                  setCaptionText('');
                }}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: 'rgba(28, 28, 34, 0.56)',
                  borderWidth: 1.3,
                  borderColor: 'rgba(255, 255, 255, 0.30)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.75 : 1,
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(18px) saturate(180%)',
                    WebkitBackdropFilter: 'blur(18px) saturate(180%)',
                    cursor: 'pointer',
                  }),
                })}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>

              {previewMedia.type === 'photo' ? (
                <Pressable
                  onPress={handleCropPreviewPhoto}
                  disabled={isCropping}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: 'rgba(28, 28, 34, 0.56)',
                    borderWidth: 1.3,
                    borderColor: 'rgba(255, 255, 255, 0.30)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed || isCropping ? 0.72 : 1,
                    ...(Platform.OS === 'web' && {
                      backdropFilter: 'blur(18px) saturate(180%)',
                      WebkitBackdropFilter: 'blur(18px) saturate(180%)',
                      cursor: 'pointer',
                    }),
                  })}
                >
                  <Feather name="crop" size={19} color="#FFFFFF" />
                </Pressable>
              ) : (
                <View
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: 'rgba(28, 28, 34, 0.62)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 255, 255, 0.25)',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 12.5 }}>
                    Video Clip
                  </Text>
                </View>
              )}
            </View>

            {/* WhatsApp-style Liquid Glass Caption Pill + Circular Send Button */}
            <View
              style={{
                position: 'absolute',
                bottom: Platform.OS === 'web' ? 28 : 36,
                left: 16,
                right: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <View
                style={{
                  flex: 1,
                  minHeight: 52,
                  borderRadius: 26,
                  paddingHorizontal: 18,
                  justifyContent: 'center',
                  backgroundColor: 'rgba(24, 24, 30, 0.74)',
                  borderWidth: 1.3,
                  borderColor: 'rgba(255, 255, 255, 0.28)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(22px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(22px) saturate(190%)',
                  }),
                }}
              >
                <TextInput
                  value={captionText}
                  onChangeText={setCaptionText}
                  placeholder="Add a caption..."
                  placeholderTextColor="rgba(255, 255, 255, 0.65)"
                  multiline
                  maxLength={240}
                  style={{
                    color: '#FFFFFF',
                    fontSize: 15,
                    paddingVertical: 10,
                    maxHeight: 96,
                    ...(Platform.OS === 'web' && { outlineStyle: 'none' }),
                  }}
                />
              </View>

              <Pressable
                onPressIn={() => {
                  sendScale.value = withSpring(0.92, { damping: 16, stiffness: 260 });
                }}
                onPressOut={() => {
                  sendScale.value = withSpring(1, { damping: 16, stiffness: 260 });
                }}
                onPress={handleSendMedia}
                accessibilityLabel={actionLabel}
                style={{
                  ...(Platform.OS === 'web' && { cursor: 'pointer' }),
                }}
              >
                <Animated.View
                  style={[
                    {
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#FF9500',
                      borderWidth: 1.4,
                      borderColor: 'rgba(255, 255, 255, 0.55)',
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 8 },
                      shadowOpacity: 0.35,
                      shadowRadius: 16,
                      elevation: 8,
                    },
                    sendButtonAnimatedStyle,
                  ]}
                >
                  <Ionicons name="send" size={20} color="#FFFFFF" />
                </Animated.View>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        ) : (
          <View style={{ flex: 1 }}>
            {cameraPermission?.granted ? (
              isCameraMounted ? (
                <Animated.View style={[{ flex: 1 }, cameraFadeStyle]}>
                  <CameraView
                    ref={cameraRef}
                    style={{ flex: 1 }}
                    facing={facing}
                    flash={flash}
                    mode={captureMode === 'Video' ? 'video' : 'picture'}
                  />
                </Animated.View>
              ) : (
                <View style={{ flex: 1, backgroundColor: '#09090B' }} />
              )
            ) : (
              <View
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 32,
                }}
              >
                <Feather name="camera-off" size={42} color="#94A3B8" />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: 17,
                    fontWeight: '700',
                    marginTop: 14,
                    marginBottom: 8,
                    textAlign: 'center',
                  }}
                >
                  Camera access needed
                </Text>
                <Pressable
                  onPress={requestCameraPermission}
                  style={{
                    marginTop: 10,
                    paddingHorizontal: 22,
                    paddingVertical: 12,
                    borderRadius: 999,
                    backgroundColor: 'rgba(255, 255, 255, 0.88)',
                    borderWidth: 1.3,
                    borderColor: '#FFFFFF',
                  }}
                >
                  <Text style={{ color: '#0F172A', fontWeight: '700' }}>
                    Allow Camera
                  </Text>
                </Pressable>
              </View>
            )}

            <View
              style={{
                position: 'absolute',
                top: Platform.OS === 'web' ? 24 : 52,
                left: 20,
                right: 20,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Pressable
                onPress={handleCloseModal}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: 'rgba(20, 20, 26, 0.56)',
                  borderWidth: 1.2,
                  borderColor: 'rgba(255, 255, 255, 0.28)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.72 : 1,
                })}
              >
                <Ionicons name="close" size={21} color="#FFFFFF" />
              </Pressable>

              {isRecording && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: 'rgba(239, 68, 68, 0.88)',
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: '#FFFFFF',
                    }}
                  />
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                    {formatTimer(recordSeconds)}
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  onPress={() => setFlash((prev) => (prev === 'off' ? 'on' : 'off'))}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor:
                      flash === 'on'
                        ? 'rgba(255, 255, 255, 0.88)'
                        : 'rgba(20, 20, 26, 0.56)',
                    borderWidth: 1.2,
                    borderColor:
                      flash === 'on' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.28)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.72 : 1,
                  })}
                >
                  <Ionicons
                    name={flash === 'on' ? 'flash' : 'flash-off-outline'}
                    size={19}
                    color={flash === 'on' ? '#0F172A' : '#FFFFFF'}
                  />
                </Pressable>

                <Pressable
                  onPress={handleFlipCamera}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: 'rgba(20, 20, 26, 0.56)',
                    borderWidth: 1.2,
                    borderColor: 'rgba(255, 255, 255, 0.28)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.72 : 1,
                  })}
                >
                  <Animated.View style={flipIconStyle}>
                    <MaterialIcons
                      name="flip-camera-ios"
                      size={21}
                      color="#FFFFFF"
                    />
                  </Animated.View>
                </Pressable>
              </View>
            </View>

            <View
              style={{
                position: 'absolute',
                bottom: 24,
                left: 0,
                right: 0,
                alignItems: 'center',
              }}
            >
              {hasGalleryAccess && galleryAssets.length > 0 && (
                <View style={{ width: '100%', marginBottom: 18 }}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                      paddingHorizontal: 16,
                      gap: 8,
                    }}
                  >
                    {galleryAssets.map((asset) => {
                      const isVid = asset.mediaType === 'video';
                      return (
                        <Pressable
                          key={asset.id}
                          onPress={() => {
                            setCaptionText('');
                            setPreviewMedia({
                              uri: asset.uri,
                              type: isVid ? 'video' : 'photo',
                            });
                          }}
                          style={{
                            width: 58,
                            height: 58,
                            borderRadius: 12,
                            overflow: 'hidden',
                            borderWidth: 1.5,
                            borderColor: 'rgba(255, 255, 255, 0.45)',
                            backgroundColor: '#18181B',
                          }}
                        >
                          <Image
                            source={{ uri: asset.uri }}
                            style={{ width: '100%', height: '100%' }}
                            resizeMode="cover"
                          />
                          {isVid && (
                            <View
                              style={{
                                position: 'absolute',
                                bottom: 3,
                                right: 3,
                                width: 18,
                                height: 18,
                                borderRadius: 9,
                                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Ionicons name="play" size={10} color="#FFFFFF" />
                            </View>
                          )}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View
                style={{
                  width: '100%',
                  paddingHorizontal: 36,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 20,
                }}
              >
                <Pressable
                  onPress={handleOpenSystemGallery}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    overflow: 'hidden',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    borderWidth: 1.4,
                    borderColor: 'rgba(255, 255, 255, 0.35)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {galleryAssets[0]?.uri ? (
                    <Image
                      source={{ uri: galleryAssets[0].uri }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons name="images-outline" size={21} color="#FFFFFF" />
                  )}
                </Pressable>

                <Pressable
                  onPressIn={() => {
                    shutterScale.value = withSpring(0.90, { damping: 15, stiffness: 250 });
                  }}
                  onPressOut={() => {
                    shutterScale.value = withSpring(1, { damping: 15, stiffness: 250 });
                  }}
                  onPress={handleShutterPress}
                >
                  <Animated.View
                    style={[
                      {
                        width: 78,
                        height: 78,
                        borderRadius: 39,
                        borderWidth: 4,
                        borderColor: 'rgba(255, 255, 255, 0.85)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      shutterAnimatedStyle,
                    ]}
                  >
                    <View
                      style={{
                        width: isRecording ? 30 : 62,
                        height: isRecording ? 30 : 62,
                        borderRadius: isRecording ? 8 : 31,
                        backgroundColor:
                          captureMode === 'Video' ? '#EF4444' : '#FFFFFF',
                      }}
                    />
                  </Animated.View>
                </Pressable>

                <View style={{ width: 48, height: 48 }} />
              </View>

              <View
                style={{
                  width: pillBarWidth,
                  height: 52,
                  borderRadius: 26,
                  padding: pillOuterPadding,
                  overflow: 'hidden',
                  justifyContent: 'center',
                  backgroundColor: isDarkMode
                    ? 'rgba(18, 18, 22, 0.78)'
                    : 'rgba(255, 255, 255, 0.78)',
                  borderWidth: 1.4,
                  borderColor: isDarkMode
                    ? 'rgba(255, 255, 255, 0.24)'
                    : 'rgba(255, 255, 255, 0.92)',
                  ...(Platform.OS === 'web' && {
                    backdropFilter: 'blur(22px) saturate(180%)',
                    WebkitBackdropFilter: 'blur(22px) saturate(180%)',
                  }),
                }}
              >
                <View
                  style={{
                    width: pillInnerWidth,
                    height: 42,
                    flexDirection: 'row',
                    alignItems: 'center',
                    position: 'relative',
                  }}
                >
                  <Animated.View
                    style={[
                      {
                        position: 'absolute',
                        left: 0,
                        width: pillSegmentWidth,
                        height: 42,
                        borderRadius: 21,
                        overflow: 'hidden',
                        backgroundColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.16)'
                          : '#FFFFFF',
                        borderWidth: 1.2,
                        borderColor: isDarkMode
                          ? 'rgba(255, 255, 255, 0.36)'
                          : 'rgba(15, 23, 42, 0.14)',
                      },
                      modePillAnimatedStyle,
                    ]}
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
                  </Animated.View>

                  {CAMERA_MODES.map((mode, idx) => {
                    const isActive = captureMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        onPress={() => handleSwitchMode(mode, idx)}
                        style={{
                          width: pillSegmentWidth,
                          height: 42,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: isActive ? '700' : '600',
                            color: isActive
                              ? isDarkMode
                                ? '#FFFFFF'
                                : '#0F172A'
                              : isDarkMode
                              ? '#94A3B8'
                              : '#475569',
                          }}
                        >
                          {mode}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}
