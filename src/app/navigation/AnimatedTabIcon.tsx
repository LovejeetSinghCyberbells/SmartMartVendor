import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import Icon from '@react-native-vector-icons/feather';

type AnimatedTabIconProps = {
  name: React.ComponentProps<typeof Icon>['name'];
  color: string;
  size: number;
  focused: boolean;
};

const AnimatedTabIcon = ({ name, color, size, focused }: AnimatedTabIconProps) => {
  const scale = useRef(new Animated.Value(focused ? 1.08 : 1)).current;

  useEffect(() => {
    const anim = Animated.spring(scale, {
      toValue: focused ? 1.08 : 1,
      damping: 20,
      stiffness: 160,
      mass: 0.95,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [focused, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Icon name={name} size={size} color={color} />
    </Animated.View>
  );
};

export default AnimatedTabIcon;
