import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import type { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import TouchableOpacity from '../../shared/components/AnimatedTouchableOpacity';

interface VendorTabBarButtonProps extends BottomTabBarButtonProps {
  variant?: 'glow' | 'bar';
  indicatorColor?: string;
}

/**
 * Shared animated tab bar button for Vendor and Store-Staff bottom tabs.
 * Smoothly fades and scales the active indicator instead of snapping visibility.
 */
const VendorTabBarButton: React.FC<VendorTabBarButtonProps> = ({
  children,
  onPress,
  onLongPress,
  accessibilityState,
  accessibilityLabel,
  testID,
  variant = 'glow',
  indicatorColor = '#258B3E',
}) => {
  const isSelected = Boolean(accessibilityState?.selected);
  const activeAnim = useRef(new Animated.Value(isSelected ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(activeAnim, {
      toValue: isSelected ? 1 : 0,
      duration: 340,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
      useNativeDriver: true,
    }).start();
  }, [activeAnim, isSelected]);

  const barScaleX = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
    extrapolate: 'clamp',
  });

  const glowScale = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
    extrapolate: 'clamp',
  });

  const glowOpacity = activeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.2],
    extrapolate: 'clamp',
  });

  return (
    <TouchableOpacity
      style={styles.tabButton}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={accessibilityState}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      activeOpacity={1}
      scaleTo={0.95}
    >
      <View style={styles.tabIconContainer}>
        <View
          pointerEvents="none"
          style={
            variant === 'glow'
              ? styles.activeGlowContainer
              : styles.activeBarContainer
          }
        >
          {variant === 'glow' ? (
            <Animated.View
              style={[
                styles.activeGlow,
                {
                  backgroundColor: indicatorColor,
                  shadowColor: indicatorColor,
                  opacity: glowOpacity,
                  transform: [{ translateY: -25 }, { scale: glowScale }],
                },
              ]}
            />
          ) : (
            <Animated.View
              style={[
                styles.activeBar,
                {
                  backgroundColor: indicatorColor,
                  opacity: activeAnim,
                  transform: [{ scaleX: barScaleX }],
                },
              ]}
            />
          )}
        </View>
        {children}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tabButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
  },
  activeGlowContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? -25 : -15,
    width: 60,
    height: 25,
    overflow: 'hidden',
    alignItems: 'center',
  },
  activeGlow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 15,
  },
  activeBarContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? -25 : -15,
    width: 60,
    height: 40,
    alignItems: 'center',
  },
  activeBar: {
    width: 30,
    height: 3,
    borderRadius: 2,
  },
});

export default VendorTabBarButton;
