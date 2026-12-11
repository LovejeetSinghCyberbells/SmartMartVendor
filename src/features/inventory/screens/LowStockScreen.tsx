import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader, InfoBanner } from '../../../shared/components/common';
import ProductCard from '../components/ProductCard';
import { useAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees, vendorHomeApi } from '../../home/services/vendorHomeApi';

const LowStockScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const [products, setProducts] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      price: string;
      stock: number;
      unit: string;
      image?: string;
    }>
  >([]);

  useEffect(() => {
    if (!isAuthenticated) {
      setProducts([]);
      return;
    }
    let active = true;
    vendorHomeApi
      .getLowStockInventory(50)
      .then((res) => {
        if (!active) return;
        const mapped = (res.data || []).map((row) => ({
          id: row.productId || row.id || '',
          name: row.name || row.productName || 'Product',
          category: 'Low Stock',
          price: row.price !== undefined ? formatPaiseToRupees(row.price) : '₹0',
          stock: row.stock ?? 0,
          unit: row.unit || 'unit',
        }));
        setProducts(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <ScreenHeader
        title="Low Stock"
        onBack={() => navigation.goBack()}
        showBorder={false}
      />

      <InfoBanner
        variant="warning"
        icon="alert-triangle"
        message={`${products.length} products need restocking`}
        style={{ marginHorizontal: 16, marginBottom: 12 }}
      />

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            onPress={() => navigation.navigate('ProductForm', { product: item })}
            onEdit={() => navigation.navigate('ProductForm', { product: item })}
          />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: '#1a1a1a',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fffbeb',
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    gap: 10,
  },
  alertText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: '#d97706',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
});

export default LowStockScreen;