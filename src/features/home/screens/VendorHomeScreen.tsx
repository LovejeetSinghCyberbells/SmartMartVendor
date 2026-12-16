// VendorHomeScreen.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  StatusBar,
  Animated,
  Text as NativeText,
} from 'react-native';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import Icon from '@react-native-vector-icons/feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import OrderStatusBadge from '../../orders/components/OrderStatusBadge';
import { AnimatedEntranceView, LivePulseBeacon, BottomSheet } from '../../../shared/components/common';
import { useLocalization } from '../../../shared/i18n/LocalizationProvider';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '../../../shared/i18n/languages';
import { colors } from '../../../shared/theme/colors';
import {
  VendorHomeSkeleton,
  useVendorEntranceAnimation,
  AnimatedSectionWrapper,
} from '../components/animations';
import { formatPaiseToRupees, vendorHomeApi } from '../services/vendorHomeApi';
import { vendorRealtimeSocket } from '../../../shared/services/realtimeSocket';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { ApiError } from '../../../shared/api/apiClient';

const PENDING_ORDERS: Array<{
  id: string;
  backendOrderId: string;
  items: number;
  amount: string;
  time: string;
  status: string;
}> = [];

const QUICK_STATS = [
  { id: '1', label: 'Today’s Orders', value: '0', icon: 'shopping-bag' },
  { id: '2', label: 'Pending', value: '0', icon: 'clock' },
  { id: '3', label: 'Ready', value: '0', icon: 'check-circle' },
  { id: '4', label: 'Net Earnings', value: '₹0', icon: 'trending-up' },
];

const LOW_STOCK: Array<{ id: string; name: string; stock: number }> = [];

const VendorHomeScreen = ({ navigation }: any) => {
  const { showDialog } = useFeedback();
  const [isLoading, setIsLoading] = useState(true);
  const [storeOpen, setStoreOpen] = useState(true);
  const [togglingStore, setTogglingStore] = useState(false);
  const [storeName, setStoreName] = useState('My Store');
  const [storeId, setStoreId] = useState('');
  const [quickStats, setQuickStats] = useState(QUICK_STATS);
  const [pendingOrders, setPendingOrders] = useState(PENDING_ORDERS);
  const [lowStockItems, setLowStockItems] = useState(LOW_STOCK);
  const [sparklinePoints, setSparklinePoints] = useState<number[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showLanguage, setShowLanguage] = useState(false);
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useLocalization();

  const currentLanguage =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ??
    SUPPORTED_LANGUAGES.find((l) => l.code === DEFAULT_LANGUAGE)!;

  const { headerStyle, getSectionStyle, getStatCardStyle, isHeaderLanded } =
    useVendorEntranceAnimation(isLoading, insets.top);

  const dotScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (storeOpen) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(dotScale, {
            toValue: 1.35,
            duration: 850,
            useNativeDriver: true,
          }),
          Animated.timing(dotScale, {
            toValue: 1,
            duration: 850,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      dotScale.setValue(1);
    }
  }, [storeOpen, dotScale]);

  const loadVendorHome = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [dashboardRes, ordersRes, lowStockRes] = await Promise.allSettled([
        vendorHomeApi.getDashboard(),
        vendorHomeApi.getRecentOrders(12),
        vendorHomeApi.getLowStockInventory(5),
      ]);

      if (dashboardRes.status === 'fulfilled') {
        const d = dashboardRes.value;
        setStoreName(d.storeName);
        setStoreId(`#${d.vendorId.slice(-8).toUpperCase()}`);
        setStoreOpen(d.isOpen);
        const readyCount = d.ordersToday.byStatus?.ready_for_pickup ?? 0;
        const netToday = d.revenueToday.net ?? d.revenueToday.gross ?? 0;
        setQuickStats([
          { id: '1', label: 'Today’s Orders', value: String(d.ordersToday.total), icon: 'shopping-bag' },
          { id: '2', label: 'Pending', value: String(d.pendingCount), icon: 'clock' },
          { id: '3', label: 'Ready', value: String(readyCount), icon: 'check-circle' },
          { id: '4', label: 'Net Earnings', value: formatPaiseToRupees(netToday), icon: 'trending-up' },
        ]);
        if (Array.isArray(d.sparkline)) {
          setSparklinePoints(
            d.sparkline.map((p) => (typeof p === 'number' ? p : p.net ?? p.gross ?? p.orders ?? 0)),
          );
        }
      }

      if (ordersRes.status === 'fulfilled') {
        const liveOrders = ordersRes.value.data.filter(
          (o) => !['delivered', 'cancelled', 'rejected'].includes(o.status.toLowerCase()),
        );
        setPendingOrders(
          liveOrders.slice(0, 5).map((o) => {
            const totalPaise = o.grandTotal ?? o.pricing?.grandTotal ?? 0;
            return {
              id: o.orderNo || o.orderNumber || o.id,
              backendOrderId: o.id,
              items: o.itemCount ?? o.items?.reduce((sum, i) => sum + i.qty, 0) ?? 0,
              amount: formatPaiseToRupees(totalPaise),
              time: o.placedAt ? new Date(o.placedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
              status: o.status.toUpperCase(),
            };
          }),
        );
      }

      if (lowStockRes.status === 'fulfilled') {
        setLowStockItems(
          lowStockRes.value.data.slice(0, 5).map((item) => ({
            id: item.productId || item.id || '',
            name: item.name || item.productName || 'Product',
            stock: item.stock,
          })),
        );
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVendorHome(false);
    const unsubCreated = vendorRealtimeSocket.on('order.created', () => {
      loadVendorHome(false);
    });
    const unsubChanged = vendorRealtimeSocket.on('order.status_changed', () => {
      loadVendorHome(false);
    });
    return () => {
      unsubCreated();
      unsubChanged();
    };
  }, [loadVendorHome]);

  const handleToggleStoreStatus = async () => {
    if (togglingStore) {
      return;
    }
    const nextOpen = !storeOpen;
    setTogglingStore(true);
    setStoreOpen(nextOpen);
    try {
      const res = await vendorHomeApi.setStoreStatus(nextOpen);
      setStoreOpen(res.isOpen);
    } catch (error) {
      setStoreOpen(!nextOpen);
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to update store status right now.';
      showDialog('Store status failed', message);
    } finally {
      setTogglingStore(false);
    }
  };

  if (isLoading) {
    return <VendorHomeSkeleton />;
  }

  return (
    <View style={[styles.root, { backgroundColor: isHeaderLanded ? '#258B3E' : '#ffffff' }]}>
      <StatusBar barStyle={isHeaderLanded ? 'light-content' : 'dark-content'} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadVendorHome(true)}
            colors={['#258B3E']}
            tintColor="#258B3E"
          />
        }
      >
        
        {/* ===== HEADER ===== */}
        <Animated.View style={[styles.header, { paddingTop: insets.top + 10 }, headerStyle]}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <LocalizedText style={styles.storeName}>{storeName}</LocalizedText>
              <LocalizedText style={styles.storeId}>Store ID: {storeId}</LocalizedText>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.langButton}
                scaleTo={0.90}
                onPress={() => setShowLanguage(true)}
                accessibilityLabel="Change Language"
              >
                <Icon name="globe" size={13} color="#ffffff" style={{ marginRight: 4 }} />
                <NativeText style={styles.langButtonText}>
                  {currentLanguage.code.toUpperCase()}
                </NativeText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.statusToggle,
                  { backgroundColor: storeOpen ? '#ffffff' : 'rgba(255,255,255,0.25)' },
                ]}
                scaleTo={0.92}
                onPress={handleToggleStoreStatus}
                disabled={togglingStore}
              >
                <LivePulseBeacon
                  color={storeOpen ? '#258B3E' : '#ef4444'}
                  size={8}
                  pulseRadius={14}
                  active={storeOpen}
                  style={{ marginRight: 6 }}
                />
                <LocalizedText
                  style={[
                    styles.statusText,
                    { color: storeOpen ? '#1a1a1a' : '#ffffff' },
                  ]}
                >
                  {storeOpen ? 'Open' : 'Closed'}
                </LocalizedText>
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Stats */}
          <View style={styles.statsRow}>
            {quickStats.map((stat, idx) => (
              <Animated.View
                key={stat.id}
                style={[styles.statCardContainer, getStatCardStyle(idx)]}
              >
                <TouchableOpacity
                  style={styles.statCard}
                  activeOpacity={0.85}
                  scaleTo={0.92}
                  onPress={() => {
                    if (stat.label === 'Earnings') navigation.navigate('Earnings');
                    else navigation.navigate('Orders');
                  }}
                >
                  <Icon name={stat.icon as any} size={20} color="#ffffff" />
                  <LocalizedText
                    style={styles.statValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit={true}
                  >
                    {stat.value}
                  </LocalizedText>
                  <View style={styles.statLabelWrapper}>
                    <LocalizedText
                      style={styles.statLabel}
                      numberOfLines={2}
                      adjustsFontSizeToFit={true}
                    >
                      {stat.label}
                    </LocalizedText>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        </Animated.View>

        {/* ===== PENDING ORDERS ===== */}
        <AnimatedSectionWrapper animStyle={getSectionStyle(0)}>
          <View style={styles.sectionHeader}>
            <LocalizedText style={styles.sectionTitle}>Pending Orders</LocalizedText>
            <TouchableOpacity scaleTo={0.92} onPress={() => navigation.navigate('Orders')}>
              <LocalizedText style={styles.seeAll}>See All</LocalizedText>
            </TouchableOpacity>
          </View>

          {pendingOrders.map((order, idx) => (
            <AnimatedEntranceView
              key={order.id}
              delay={400 + idx * 75}
              direction="up"
              distance={20}
            >
              <TouchableOpacity
                style={styles.orderCard}
                activeOpacity={0.85}
                scaleTo={0.96}
                onPress={() =>
                  navigation.navigate('OrderDetail', {
                    orderId: order.backendOrderId,
                    orderNo: order.id,
                  })
                }
              >
                <View style={styles.orderLeft}>
                  <LocalizedText style={styles.orderId}>{order.id}</LocalizedText>
                  <LocalizedText style={styles.orderMeta}>
                    {order.items} items • {order.time}
                  </LocalizedText>
                </View>
                <View style={styles.orderRight}>
                  <LocalizedText style={styles.orderAmount}>{order.amount}</LocalizedText>
                  <OrderStatusBadge status={order.status as any} size="sm" />
                </View>
              </TouchableOpacity>
            </AnimatedEntranceView>
          ))}
          {sparklinePoints.length > 0 ? (
            <View style={styles.sparklineCard}>
              <LocalizedText style={styles.sparklineTitle}>7-Day Revenue Trend</LocalizedText>
              <View style={styles.sparklineBars}>
                {sparklinePoints.map((val, i) => {
                  const maxVal = Math.max(1, ...sparklinePoints);
                  const h = Math.max(6, Math.round((val / maxVal) * 34));
                  return <View key={i} style={[styles.sparklineBar, { height: h }]} />;
                })}
              </View>
            </View>
          ) : null}
        </AnimatedSectionWrapper>

        {/* ===== QUICK ACTIONS ===== */}
        <AnimatedSectionWrapper animStyle={getSectionStyle(1)}>
          <View style={styles.sectionHeader}>
            <LocalizedText style={styles.sectionTitle}>Quick Actions</LocalizedText>
          </View>
          <View style={styles.actionsGrid}>
            {[
              { icon: 'package', label: 'Orders', screen: 'Orders' },
              { icon: 'box', label: 'Inventory', screen: 'Inventory' },
              { icon: 'users', label: 'Team', screen: 'TeamManagement' },
              { icon: 'bar-chart-2', label: 'Earnings', screen: 'Earnings' },
              { icon: 'settings', label: 'Settings', screen: 'VendorSettings' },
              { icon: 'help-circle', label: 'Support', screen: 'HelpScreen' },
            ].map((item, idx) => (
              <AnimatedEntranceView
                key={item.label}
                delay={480 + idx * 50}
                direction="scale"
                bouncy
                style={styles.actionCardWrapper}
              >
                <TouchableOpacity
                  style={styles.actionCard}
                  scaleTo={0.90}
                  onPress={() => navigation.navigate(item.screen)}
                >
                  <View style={styles.actionIcon}>
                    <Icon name={item.icon as any} size={22} color="#258B3E" />
                  </View>
                  <LocalizedText style={styles.actionLabel}>{item.label}</LocalizedText>
                </TouchableOpacity>
              </AnimatedEntranceView>
            ))}
          </View>
        </AnimatedSectionWrapper>

        {/* ===== LOW STOCK ALERT ===== */}
        <AnimatedSectionWrapper animStyle={getSectionStyle(2)}>
          <View style={styles.sectionHeader}>
            <LocalizedText style={styles.sectionTitle}>Low Stock Alert</LocalizedText>
            <TouchableOpacity scaleTo={0.92} onPress={() => navigation.navigate('LowStock')}>
              <LocalizedText style={styles.seeAll}>Manage</LocalizedText>
            </TouchableOpacity>
          </View>

          {lowStockItems.map((item, idx) => (
            <AnimatedEntranceView
              key={item.id}
              delay={560 + idx * 65}
              direction="up"
              distance={16}
            >
              <TouchableOpacity
                style={styles.stockRow}
                activeOpacity={0.8}
                scaleTo={0.96}
                onPress={() => navigation.navigate('LowStock')}
              >
                <Icon name="alert-triangle" size={18} color="#f59e0b" />
                <LocalizedText style={styles.stockName}>{item.name}</LocalizedText>
                <LocalizedText style={styles.stockCount}>Only {item.stock} left</LocalizedText>
              </TouchableOpacity>
            </AnimatedEntranceView>
          ))}
          {sparklinePoints.length > 0 ? (
            <View style={styles.sparklineCard}>
              <LocalizedText style={styles.sparklineTitle}>7-Day Revenue Trend</LocalizedText>
              <View style={styles.sparklineBars}>
                {sparklinePoints.map((val, i) => {
                  const maxVal = Math.max(1, ...sparklinePoints);
                  const h = Math.max(6, Math.round((val / maxVal) * 34));
                  return <View key={i} style={[styles.sparklineBar, { height: h }]} />;
                })}
              </View>
            </View>
          ) : null}
        </AnimatedSectionWrapper>

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* ==================== QUICK LANGUAGE SELECTOR BOTTOM SHEET ==================== */}
      <BottomSheet visible={showLanguage} onClose={() => setShowLanguage(false)}>
        <LocalizedText style={styles.sheetHeading}>Select Language</LocalizedText>
        <LocalizedText style={styles.sheetSubheading}>
          Choose the language you are most comfortable with
        </LocalizedText>

        {SUPPORTED_LANGUAGES.map((lang) => {
          const selected = lang.code === language;
          return (
            <TouchableOpacity
              key={lang.code}
              style={[styles.langRow, selected && styles.langRowSelected]}
              scaleTo={0.96}
              onPress={() => {
                void setLanguage(lang.code)
                  .then(() => setShowLanguage(false))
                  .catch((error: unknown) => {
                    console.error('Unable to update the app language.', error);
                  });
              }}
            >
              <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                {selected && <View style={styles.radioInner} />}
              </View>
              <View style={{ flex: 1 }}>
                <LocalizedText style={styles.langNative}>{lang.nativeName}</LocalizedText>
                <NativeText style={styles.langLabel}>{lang.label}</NativeText>
              </View>
              {selected && <Icon name="check" size={18} color={colors.primary} />}
            </TouchableOpacity>
          );
        })}
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  scrollContent: { backgroundColor: '#ffffff', flexGrow: 1 },
  header: {
    backgroundColor: '#258B3E',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 20,
    paddingBottom: 22,
    marginBottom: 8,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  langButtonText: {
    color: '#ffffff',
    fontSize: 11,
    fontFamily: 'Poppins-Bold',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  storeName: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: '#ffffff',
  },
  storeId: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statCardContainer: {
    flex: 1,
    height: 96,
  },
  statCard: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: '#ffffff',
    marginTop: 4,
  },
  statLabelWrapper: {
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
    width: '100%',
  },
  statLabel: {
    fontSize: 10.5,
    fontFamily: 'Poppins-Medium',
    color: '#ffffff',
    textAlign: 'center',
    lineHeight: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
  },
  seeAll: {
    fontSize: 13,
    fontFamily: 'Poppins-Medium',
    color: '#258B3E',
  },
  orderCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8faf9',
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    padding: 16,
  },
  orderLeft: { flex: 1 },
  orderId: {
    fontSize: 15,
    fontFamily: 'Poppins-SemiBold',
    color: '#1a1a1a',
  },
  orderMeta: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#6b7280',
    marginTop: 3,
  },
  orderRight: { alignItems: 'flex-end' },
  orderAmount: {
    fontSize: 15,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: 'Poppins-SemiBold',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  actionCardWrapper: {
    width: '33.33%',
    alignItems: 'center',
    marginBottom: 18,
  },
  actionCard: {
    width: '100%',
    alignItems: 'center',
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#EAF5ED',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
    color: '#1a1a1a',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
  },
  stockName: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: '#1a1a1a',
    marginLeft: 10,
  },
  stockCount: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#d97706',
  },
  sheetHeading: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    fontWeight: '800',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  sheetSubheading: {
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: '#6b7280',
    marginBottom: 20,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    marginBottom: 10,
    backgroundColor: '#ffffff',
  },
  langRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  langNative: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    fontWeight: '700',
    color: '#1a1a1a',
  },
  langLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#6b7280',
    marginTop: 1,
  },
  sparklineCard: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: '#f6faf7',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2efe6',
  },
  sparklineTitle: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#1b6d30',
    marginBottom: 8,
  },
  sparklineBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 36,
    gap: 6,
  },
  sparklineBar: {
    flex: 1,
    borderRadius: 4,
    backgroundColor: '#258B3E',
  },
});

export default VendorHomeScreen;