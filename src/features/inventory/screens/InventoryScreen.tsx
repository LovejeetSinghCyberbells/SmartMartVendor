import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/feather';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import {
  ScreenHeader,
  SearchBar,
  AnimatedEntranceView,
  getStaggerDelay,
} from '../../../shared/components/common';
import ProductCard from '../components/ProductCard';
import InventoryFilterTabs from '../components/InventoryFilterTabs';
import EmptyInventory from '../components/EmptyInventory';
import { useAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees } from '../../home/services/vendorHomeApi';
import { vendorApi } from '../../vendor/services/vendorApi';

const MOCK_PRODUCTS: Array<{
  id: string;
  name: string;
  category: string;
  price: string;
  stock: number;
  lowStockThreshold?: number;
  isLowStock?: boolean;
  unit: string;
  image?: string;
}> = [];

const InventoryScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState(MOCK_PRODUCTS);

  const loadInventory = useCallback(async () => {
    if (!isAuthenticated) {
      setProducts(MOCK_PRODUCTS);
      return;
    }
    try {
      const res = await vendorApi.listInventory({ limit: 50 });
      const mapped = (res.data || []).map((row) => ({
        id: row.productId || row.id || '',
        name: row.name || row.productName || 'Product',
        category: 'Store Catalog',
        price: row.price !== undefined ? formatPaiseToRupees(row.price) : '₹0',
        stock: row.stock ?? 0,
        lowStockThreshold: row.lowStockThreshold ?? 10,
        isLowStock: Boolean(row.isLowStock),
        unit: row.unit || '1 pc',
        image: 'https://cdn-icons-png.flaticon.com/512/3194/3194591.png',
      }));
      setProducts(mapped);
    } catch {
      // Keep current state on error
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadInventory();
    const unsub = navigation?.addListener?.('focus', loadInventory);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [loadInventory, navigation]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase());
      let matchesFilter = true;
      const itemIsLow = p.isLowStock ?? (p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 10));
      if (activeFilter === 'IN_STOCK') matchesFilter = p.stock > 0 && !itemIsLow;
      else if (activeFilter === 'LOW') matchesFilter = p.stock > 0 && itemIsLow;
      else if (activeFilter === 'OUT') matchesFilter = p.stock === 0;

      return matchesSearch && matchesFilter;
    });
  }, [activeFilter, products, search]);

  const counts = useMemo(() => {
    const isLow = (p: (typeof products)[number]) =>
      p.isLowStock ?? (p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 10));
    return {
      ALL: products.length,
      IN_STOCK: products.filter((p) => p.stock > 0 && !isLow(p)).length,
      LOW: products.filter((p) => p.stock > 0 && isLow(p)).length,
      OUT: products.filter((p) => p.stock === 0).length,
    };
  }, [products]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <ScreenHeader
        title="Inventory"
        onBack={() => navigation.goBack()}
        showBorder={false}
        rightElement={
          <TouchableOpacity
            style={styles.addBtn}
            scaleTo={0.88}
            onPress={() => navigation.navigate('ProductForm')}
          >
            <Icon name="plus" size={22} color="#258B3E" />
          </TouchableOpacity>
        }
      />

      {/* Search */}
      <AnimatedEntranceView delay={60} direction="down" distance={12}>
        <SearchBar
          placeholder="Search products..."
          value={search}
          onChangeText={setSearch}
        />
      </AnimatedEntranceView>

      {/* Filters */}
      <AnimatedEntranceView delay={120} direction="down" distance={10}>
        <View style={{ height: 80 }}>
          <InventoryFilterTabs
            active={activeFilter}
            onChange={setActiveFilter}
            counts={counts}
          />
        </View>
      </AnimatedEntranceView>

      {/* List */}
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyInventory onAdd={() => navigation.navigate('ProductForm')} />
        }
        renderItem={({ item, index }) => (
          <AnimatedEntranceView
            delay={getStaggerDelay(index, 140, 45)}
            direction="up"
            distance={20}
          >
            <ProductCard
              product={item}
              onPress={() =>
                navigation.navigate('ProductForm', { productId: item.id })
              }
              onEdit={() =>
                navigation.navigate('ProductForm', { productId: item.id })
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
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EAF5ED',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
    paddingTop: 8,
  },
});

export default InventoryScreen;