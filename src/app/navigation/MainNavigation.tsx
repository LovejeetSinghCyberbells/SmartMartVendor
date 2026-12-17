import React from 'react';
import { StyleSheet, Platform } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
} from '@react-navigation/bottom-tabs';
import { SMOOTH_TAB_SCREEN_OPTIONS } from './tabTransitionConfig';
import VendorTabBarButton from './VendorTabBarButton';
import Icon from '@react-native-vector-icons/feather';
import AnimatedTabIcon from './AnimatedTabIcon';

// Screens
import { VendorHomeScreen as HomeScreen } from '../../features/home';
import { VendorOrdersScreen } from '../../features/orders';
import { ProfileScreen } from '../../features/account';

const Tab = createBottomTabNavigator();

const renderVendorTabBarButton = (props: BottomTabBarButtonProps) => (
  <VendorTabBarButton {...props} variant="glow" indicatorColor="#258B3E" />
);

const MainNavigation = () => {
  return (
    <Tab.Navigator
      backBehavior="history"
      detachInactiveScreens={false}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
        tabBarIcon: ({ focused }) => {
          let iconName: React.ComponentProps<typeof Icon>['name'] = 'home';

          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Orders') iconName = 'package';
          else if (route.name === 'Profile') iconName = 'user';

          return (
            <AnimatedTabIcon
              name={iconName}
              size={24}
              color={focused ? '#258B3E' : '#1a1a1a'}
              focused={focused}
            />
          );
        },
        ...SMOOTH_TAB_SCREEN_OPTIONS,
        tabBarButton: renderVendorTabBarButton,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Orders" component={VendorOrdersScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#ffffff',
    height: Platform.OS === 'ios' ? 85 : 70,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0,
    paddingTop: Platform.OS === 'ios' ? 10 : 0,
    borderTopWidth: 0,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.05,
    shadowRadius: 15,
  },
});

export default MainNavigation;