import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { io } from 'socket.io-client';

const RENDER_BACKEND_URL = 'https://messagecobackend.onrender.com';

// Set to true only when explicitly debugging against a local/LAN server
const USE_LOCAL_BACKEND = false;

function resolveLocalBackendUrl() {
  // Laptop Web browser connects directly to localhost
  if (Platform.OS === 'web') {
    return 'http://localhost:5000';
  }

  // Expo Go on phone detects the laptop's current LAN IPv4
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost ||
    '';

  const detectedIp = hostUri.split(':')[0];
  if (detectedIp && /^\d+\.\d+\.\d+\.\d+$/.test(detectedIp)) {
    return `http://${detectedIp}:5000`;
  }

  // Fallback to current IPv4
  return 'http://172.24.21.189:5000';
}

function resolveBackendUrl() {
  // Allow EAS env override when provided
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (USE_LOCAL_BACKEND) {
    return resolveLocalBackendUrl();
  }

  return RENDER_BACKEND_URL;
}

export const API_BASE_URL = resolveBackendUrl();

// Shared Socket.io client instance with polling + websocket fallback
export const socket = io(API_BASE_URL, {
  autoConnect: false,
  transports: ['polling', 'websocket'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});
