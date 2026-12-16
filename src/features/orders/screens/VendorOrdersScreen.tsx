import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ScreenHeader,
  SearchBar,
  AnimatedEntranceView,
  getStaggerDelay,
} from '../../../shared/components/common';
import OrderCard from '../components/OrderCard';
import OrderFilterTabs from '../components/OrderFilterTabs';
import EmptyOrders from '../components/EmptyOrders';
import { useAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees } from '../../home/services/vendorHomeApi';
import { vendorApi } from '../../vendor/services/vendorApi';
import { vendorRealtimeSocket } from '../../../shared/services/realtimeSocket';

type UiOrderStatus =
  | 'NEW'
  | 'PACKING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED';

function mapVendorOrderStatus(raw: string): UiOrderStatus {
  const s = raw.toLowerCase();
  if (s === 'placed') return 'NEW';
  if (s === 'accepted' || s === 'packing') return 'PACKING';
  if (s === 'ready_for_pickup' || s === 'assigned') return 'READY';
  if (s === 'picked_up' || s === 'out_for_delivery') return 'OUT_FOR_DELIVERY';
  if (s === 'rejected') return 'REJECTED';
  if (s === 'cancelled') return 'CANCELLED';
  return 'DELIVERED';
}

interface VendorOrderCardItem {
  id: string;
  orderId: string;
  customerName: string;
  itemsCount: number;
  amount: string;
  time: string;
  status: UiOrderStatus;
  paymentMethod: 'ONLINE' | 'COD';
}

const MOCK_ORDERS: VendorOrderCardItem[] = [];

const VendorOrdersScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<VendorOrderCardItem[]>(MOCK_ORDERS);

  const loadOrders = useCallback(async () => {
    if (!isAuthenticated) {
      setOrders(MOCK_ORDERS);
      return;
    }
    try {
      const res = await vendorApi.listOrders({ limit: 50 });
      const mapped = (res.data || []).map((row) => {
        const rawMethod = (row.payment?.method || row.paymentMethod || 'online').toUpperCase();
        return {
          id: row.id,
          orderId: `#${row.orderNo || row.orderNumber || row.id}`,
          customerName: row.customer?.name || 'Customer',
          itemsCount: row.itemCount ?? 0,
          amount: formatPaiseToRupees(row.grandTotal ?? row.pricing?.grandTotal ?? 0),
          time: row.placedAt ? new Date(row.placedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
          status: mapVendorOrderStatus(row.status),
          paymentMethod: (rawMethod === 'COD' ? 'COD' : 'ONLINE') as 'ONLINE' | 'COD',
        };
      });
      setOrders(mapped);
    } catch {
      // Keep current list on error
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadOrders();
    const unsub = navigation?.addListener?.('focus', loadOrders);
    const unsubCreated = vendorRealtimeSocket.on('order.created', loadOrders);
    const unsubAccepted = vendorRealtimeSocket.on('order.accepted', loadOrders);
    const unsubChanged = vendorRealtimeSocket.on('order.status_changed', loadOrders);
    return () => {
      if (typeof unsub === 'function') unsub();
      unsubCreated();
      unsubAccepted();
      unsubChanged();
    };
  }, [loadOrders, navigation]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesFilter =
        activeFilter === 'ALL' || order.status === activeFilter;
      const matchesSearch =
        order.orderId.toLowerCase().includes(search.toLowerCase()) ||
        order.customerName.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, orders, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: orders.length };
    orders.forEach((o) => {
      c[o.status] = (c[o.status] || 0) + 1;
    });
    return c;
  }, [orders]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <ScreenHeader
        title="Orders"
        onBack={() => navigation.goBack()}
        showBorder={false}
      />

      {/* Search */}
      <AnimatedEntranceView delay={60} direction="down" distance={12}>
        <SearchBar
          placeholder="Search by order ID or customer"
          value={search}
          onChangeText={setSearch}
        />
      </AnimatedEntranceView>

      {/* Filters */}
      <AnimatedEntranceView delay={120} direction="down" distance={10}>
        <View style={{ height: 80 }}>
          <OrderFilterTabs
            active={activeFilter}
            onChange={setActiveFilter}
            counts={counts}
          />
        </View>
      </AnimatedEntranceView>

      {/* List */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<EmptyOrders />}
        renderItem={({ item, index }) => (
          <AnimatedEntranceView
            delay={getStaggerDelay(index, 140, 45)}
            direction="up"
            distance={20}
          >
            <OrderCard
              order={item}
              onPress={() =>
                navigation.navigate('OrderDetail', {
                  orderId: item.id,
                  orderNo: item.orderId,
                })
              }
            />
          </AnimatedEntranceView>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
    paddingTop: 8,
  },
});

export default VendorOrdersScreen;