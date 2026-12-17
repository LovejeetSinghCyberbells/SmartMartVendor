import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleProp,
  ViewStyle,
} from 'react-native';

export type EntranceDirection = 'up' | 'down' | 'left' | 'right' | 'scale' | 'fade';

export interface AnimatedEntranceViewProps {
  children?: React.ReactNode;
  delay?: number;
  duration?: number;
  direction?: EntranceDirection;
  distance?: number;
  bouncy?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const AnimatedEntranceView: React.FC<AnimatedEntranceViewProps> = ({
  children,
  delay = 0,
  duration = 380,
  direction = 'up',
  distance = 14,
  bouncy = false,
  style,
}) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translation = useRef(
    new Animated.Value(
      direction === 'scale'
        ? 0.88
        : direction === 'up'
        ? distance
        : direction === 'down'
        ? -distance
        : direction === 'left'
        ? distance
        : direction === 'right'
        ? -distance
        : 0
    )
  ).current;

  useEffect(() => {
    const run = () => {
      if (bouncy || direction === 'scale') {
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: Math.min(duration, 320),
            easing: Easing.bezier(0.32, 0.72, 0, 1),
            useNativeDriver: true,
          }),
          Animated.spring(translation, {
            toValue: direction === 'scale' ? 1 : 0,
            damping: 20,
            stiffness: 180,
            mass: 0.9,
            useNativeDriver: true,
          }),
        ]).start();
      } else {
        const ease = Easing.bezier(0.32, 0.72, 0, 1);
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration,
            easing: ease,
            useNativeDriver: true,
          }),
          Animated.timing(translation, {
            toValue: 0,
            duration,
            easing: ease,
            useNativeDriver: true,
          }),
        ]).start();
      }
    };

    if (delay > 0) {
      const timer = setTimeout(run, delay);
      return () => clearTimeout(timer);
    }

    const frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [delay, duration, direction, distance, bouncy, opacity, translation]);

  const animatedTransform = (() => {
    switch (direction) {
      case 'up':
      case 'down':
        return [{ translateY: translation }];
      case 'left':
      case 'right':
        return [{ translateX: translation }];
      case 'scale':
        return [{ scale: translation }];
      case 'fade':
      default:
        return [];
    }
  })();

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: animatedTransform,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

/**
 * Helper to compute staggered delays for sequential items.
 * Example: `getDelay(index, 100, 60)` -> 100ms, 160ms, 220ms...
 */
export const getStaggerDelay = (
  index: number,
  baseDelay: number = 80,
  step: number = 50,
  maxDelay: number = 600
): number => {
  return Math.min(baseDelay + index * step, maxDelay);
};

export default AnimatedEntranceView;

