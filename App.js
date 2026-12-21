import './global.css';
import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SplashScreen from './src/components/SplashScreen';
import TermsScreen from './src/components/TermsScreen';
import Login from './src/components/Login';
import DashboardLayout from './src/dashboard/DashboardLayout';
import { socket } from './src/config/api';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);

  // Connect socket and emit user_online whenever currentUser is active (supports both _id and id)
  useEffect(() => {
    const uid = currentUser?._id || currentUser?.id;
    if (!uid) {
      if (socket.connected) {
        socket.disconnect();
      }
      return undefined;
    }

    const emitOnlineStatus = () => {
      socket.emit('user_online', String(uid));
    };

    if (!socket.connected) {
      socket.connect();
    } else {
      emitOnlineStatus();
    }

    socket.on('connect', emitOnlineStatus);

    return () => {
      socket.off('connect', emitOnlineStatus);
    };
  }, [currentUser]);

  // Check persisted login session on app launch
  useEffect(() => {
    const verifySession = async () => {
      try {
        const userSession = await AsyncStorage.getItem('messageco_user_session');
        if (userSession) {
          const parsedUser = JSON.parse(userSession);
          // Normalize user ID so both _id and id are always available
          const normalizedId = parsedUser?._id || parsedUser?.id;
          if (normalizedId) {
            const normalizedUser = {
              ...parsedUser,
              _id: String(normalizedId),
              id: String(normalizedId),
            };
            setCurrentUser(normalizedUser);
            setIsLoggedIn(true);
            setShowSplash(false);
            setHasAcceptedTerms(true);
          }
        }
      } catch (error) {
        console.error('Failed to read auth session:', error);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    verifySession();
  }, []);

  // Save session once phone verification succeeds
  const handleLoginSuccess = async (userData) => {
    try {
      const normalizedId = userData?._id || userData?.id;
      const normalizedUser = normalizedId
        ? {
            ...userData,
            _id: String(normalizedId),
            id: String(normalizedId),
          }
        : userData;

      await AsyncStorage.setItem(
        'messageco_user_session',
        JSON.stringify(normalizedUser)
      );
      setCurrentUser(normalizedUser);
      setIsLoggedIn(true);
    } catch (error) {
      console.error('Failed to save auth session:', error);
    }
  };

  if (isCheckingAuth) {
    return null;
  }

  // 1. Show Splash Screen for 3.5s until user completes full login
  if (!isLoggedIn && showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  // 2. Show Terms & Conditions screen after Splash
  if (!isLoggedIn && !hasAcceptedTerms) {
    return <TermsScreen onAgree={() => setHasAcceptedTerms(true)} />;
  }

  // 3. Show Phone Login screen after user agrees to terms
  if (!isLoggedIn) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <DashboardLayout
      currentUser={currentUser}
      onLogout={async () => {
        if (socket.connected) {
          socket.disconnect();
        }
        await AsyncStorage.removeItem('messageco_user_session');
        setCurrentUser(null);
        setIsLoggedIn(false);
      }}
    />
  );
}
