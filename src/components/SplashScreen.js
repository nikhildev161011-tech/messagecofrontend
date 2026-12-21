import React, { useEffect } from 'react';
import { View, Image, useWindowDimensions, useColorScheme } from 'react-native';
import { MotiView } from 'moti';

export default function SplashScreen({ onFinish }) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  // Scale logo dynamically for mobile viewports
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.66, 270);
  const logoHeight = logoWidth * 0.56;

  // Transition to Login after 3.5 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      if (onFinish) {
        onFinish();
      }
    }, 3500);

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isDarkMode ? '#000000' : '#F8F7F4',
      }}
    >
      {/* Center brand logo entrance */}
      <MotiView
        from={{
          opacity: 0,
          scale: 0.9,
          translateY: 10,
        }}
        animate={{
          opacity: 1,
          scale: 1,
          translateY: 0,
        }}
        transition={{
          type: 'timing',
          duration: 700,
        }}
        style={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <Image
          source={
            isDarkMode
              ? require('../../assets/logo-dark.png')
              : require('../../assets/logo-light.png')
          }
          style={{ width: logoWidth, height: logoHeight }}
          resizeMode="contain"
        />
      </MotiView>

      {/* Minimal coral progress pulse at bottom */}
      <MotiView
        from={{ opacity: 0.3, scaleX: 0.65 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{
          type: 'timing',
          duration: 900,
          loop: true,
        }}
        style={{
          position: 'absolute',
          bottom: 44,
          width: 44,
          height: 3.5,
          borderRadius: 999,
          backgroundColor: '#F97316',
        }}
      />
    </View>
  );
}