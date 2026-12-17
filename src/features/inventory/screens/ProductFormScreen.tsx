import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/feather';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import { ScreenHeader, AnimatedEntranceView } from '../../../shared/components/common';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { getApiErrorMessage } from '../../../shared/api/apiClient';
import { useOptionalAuth } from '../../auth/context/AuthContext';
import { ApiError } from '../../../shared/api/apiClient';
import { vendorApi, VendorCategoryRow, VendorProductUnit } from '../../vendor/services/vendorApi';
import { useStaffRole } from '../../team';

const VALID_UNITS: VendorProductUnit[] = ['g', 'kg', 'ml', 'l', 'piece', 'pack', 'dozen'];

function parseUnitInput(raw: string): { unit: VendorProductUnit; unitValue: number } {
  const cleaned = raw.trim().toLowerCase();
  const match = cleaned.match(/^(\d+)\s*([a-z]+)?$/);
  const val = match ? Math.max(1, parseInt(match[1], 10)) : 1;
  const suffix = (match?.[2] || cleaned) as VendorProductUnit;
  const unit: VendorProductUnit = VALID_UNITS.includes(suffix) ? suffix : 'piece';
  return { unit, unitValue: val };
}

const ProductFormScreen = ({ route, navigation }: any) => {
  const paramProduct = route.params?.product;
  const paramProductId: string | undefined = route.params?.productId || paramProduct?.id;
  const initialBarcode: string = route.params?.barcode || paramProduct?.barcode || '';
  const isEditing = Boolean(paramProduct || paramProductId);
  const insets = useSafeAreaInsets();
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const { showDialog, showToast } = useFeedback();
  const { currentEmployee } = useStaffRole();
  const canManageFloorPrice = Boolean(
    auth?.user?.role === 'vendor' || currentEmployee?.permissions?.storeManage,
  );

  const [loadingDetail, setLoadingDetail] = useState(Boolean(isAuthenticated && paramProductId && !paramProduct));
  const [name, setName] = useState(paramProduct?.name || '');
  const [categoryId, setCategoryId] = useState<string>(paramProduct?.categoryId || '');
  const [category, setCategory] = useState(paramProduct?.category || '');
  const [price, setPrice] = useState(String(paramProduct?.price ?? '').replace(/[^\d.]/g, ''));
  const [mrp, setMrp] = useState(String(paramProduct?.mrp ?? paramProduct?.price ?? '').replace(/[^\d.]/g, ''));
  const [floorPrice, setFloorPrice] = useState(
    paramProduct?.floorPrice !== undefined && paramProduct?.floorPrice !== null
      ? String(paramProduct.floorPrice).replace(/[^\d.]/g, '')
      : '',
  );
  const [stock, setStock] = useState(String(paramProduct?.stock ?? ''));
  const [initialStock, setInitialStock] = useState<number>(Number(paramProduct?.stock ?? 0));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(paramProduct?.lowStockThreshold ?? '10'));
  const [sku, setSku] = useState(paramProduct?.sku || '');
  const [barcode, setBarcode] = useState(initialBarcode);
  const [isActive, setIsActive] = useState<boolean>(paramProduct?.isActive ?? true);
  const [unit, setUnit] = useState(paramProduct?.unit || '1 piece');
  const [pickedImage, setPickedImage] = useState<{ uri: string; type: string; fileSize: number } | null>(null);
  const [categories, setCategories] = useState<VendorCategoryRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    vendorApi
      .listCategories()
      .then((cats) => {
        if (!active) return;
        setCategories(cats);
        if (cats.length > 0) {
          setCategoryId((prev) => prev || cats[0].id);
          setCategory((prev: string) => prev || cats[0].name);
        }
      })
      .catch(() => {});

    if (paramProductId) {
      Promise.allSettled([
        vendorApi.getProduct(paramProductId),
        vendorApi.getInventoryItem(paramProductId),
      ])
        .then(([prodRes, invRes]) => {
          if (!active) return;
          if (prodRes.status === 'fulfilled') {
            const p = prodRes.value;
            setName(p.name || '');
            if (p.categoryId) setCategoryId(p.categoryId);
            setPrice(String((p.price ?? 0) / 100));
            setMrp(String((p.mrp ?? p.price ?? 0) / 100));
            setFloorPrice(
              typeof p.floorPrice === 'number' ? String(p.floorPrice / 100) : '',
            );
            setSku(p.sku || '');
            setBarcode(p.barcode || '');
            setIsActive(p.isActive ?? true);
            setUnit(`${p.unitValue ?? 1} ${p.unit ?? 'piece'}`);
            if (typeof p.lowStockThreshold === 'number') {
              setLowStockThreshold(String(p.lowStockThreshold));
            }
          }
          if (invRes.status === 'fulfilled') {
            const s = invRes.value.stock ?? 0;
            setStock(String(s));
            setInitialStock(s);
            if (typeof invRes.value.lowStockThreshold === 'number') {
              setLowStockThreshold(String(invRes.value.lowStockThreshold));
            }
          }
        })
        .finally(() => {
          if (active) setLoadingDetail(false);
        });
    }
    return () => {
      active = false;
    };
  }, [isAuthenticated, paramProductId]);

  const handlePickImage = async () => {
    try {
      const res = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, quality: 0.8 });
      const asset = res.assets?.[0];
      if (!asset?.uri) return;
      setPickedImage({
        uri: asset.uri,
        type: asset.type || 'image/jpeg',
        fileSize: asset.fileSize || 400_000,
      });
    } catch {
      showToast('Could not open image picker.', 'error');
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !price.trim() || !stock.trim()) {
      showDialog({
        title: 'Missing Fields',
        message: 'Please fill in all required fields (Product Name, Price, and Stock).',
        type: 'warning',
      });
      return;
    }
    const priceNum = parseFloat(price);
    const mrpNum = parseFloat(mrp) || priceNum;
    const stockNum = parseInt(stock, 10) || 0;
    const thresholdNum = parseInt(lowStockThreshold, 10);
    if (isNaN(priceNum) || priceNum <= 0) {
      showDialog({ title: 'Invalid Price', message: 'Enter a valid rupee price.', type: 'warning' });
      return;
    }
    if (!isAuthenticated) {
      showToast(isEditing ? 'Product updated successfully' : 'Product added successfully', 'success');
      navigation.goBack();
      return;
    }
    setSaving(true);
    try {
      const parsed = parseUnitInput(unit || '1 piece');
      const pricePaise = Math.round(priceNum * 100);
      const mrpPaise = Math.max(pricePaise, Math.round(mrpNum * 100));
      const trimmedFloor = floorPrice.trim();
      const parsedFloor = trimmedFloor ? parseFloat(trimmedFloor) : NaN;
      const floorPricePaise =
        trimmedFloor && Number.isFinite(parsedFloor) && parsedFloor >= 0
          ? Math.round(parsedFloor * 100)
          : null;
      let savedProductId = paramProductId;

      if (isEditing && paramProductId) {
        await vendorApi.updateProduct(paramProductId, {
          name: name.trim(),
          ...(categoryId ? { categoryId } : {}),
          unit: parsed.unit,
          unitValue: parsed.unitValue,
          barcode: barcode.trim() || null,
          price: pricePaise,
          mrp: mrpPaise,
          ...(canManageFloorPrice ? { floorPrice: floorPricePaise } : {}),
          isActive,
        });
        const delta = stockNum - initialStock;
        if (delta !== 0 || Number.isFinite(thresholdNum)) {
          await vendorApi.adjustStock(paramProductId, {
            delta,
            reason: delta > 0 ? 'restock' : 'manual',
            ...(Number.isFinite(thresholdNum) && thresholdNum >= 0
              ? { lowStockThreshold: thresholdNum }
              : {}),
          });
        }
      } else {
        const availableCats = categories.length > 0 ? categories : await vendorApi.listCategories();
        const matchedCat =
          availableCats.find((c) => c.id === categoryId) ||
          availableCats.find((c) => c.name.toLowerCase().includes(category.trim().toLowerCase())) ||
          availableCats[0];
        if (!matchedCat?.id) {
          showDialog({ title: 'Category Required', message: 'Create a category first.', type: 'warning' });
          setSaving(false);
          return;
        }
        const created = await vendorApi.createProduct({
          name: name.trim(),
          categoryId: matchedCat.id,
          unit: parsed.unit,
          unitValue: parsed.unitValue,
          sku: sku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
          ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
          mrp: mrpPaise,
          price: pricePaise,
          ...(canManageFloorPrice && floorPricePaise !== null ? { floorPrice: floorPricePaise } : {}),
          openingStock: stockNum,
          ...(Number.isFinite(thresholdNum) && thresholdNum >= 0
            ? { lowStockThreshold: thresholdNum }
            : {}),
          isActive,
        });
        savedProductId = created.id;
      }

      if (pickedImage && savedProductId) {
        try {
          const presigned = await vendorApi.presignProductImage(
            savedProductId,
            pickedImage.type,
            pickedImage.fileSize,
          );
          const blobRes = await fetch(pickedImage.uri);
          if (blobRes.ok) {
            const putRes = await fetch(presigned.uploadUrl, {
              method: presigned.method || 'PUT',
              headers: presigned.headers || { 'Content-Type': pickedImage.type },
              body: await blobRes.blob(),
            });
            if (putRes.ok) {
              await vendorApi.updateProduct(savedProductId, { images: [presigned.publicUrl] });
            }
          }
        } catch (imgErr) {
          if (imgErr instanceof ApiError && imgErr.status === 503) {
            showToast('Product saved; image upload storage unavailable (HTTP 503).', 'info');
          }
        }
      }

      showToast(
        isEditing ? 'Product updated successfully' : 'Product added successfully',
        'success',
      );
      navigation.goBack();
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not save product.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!isEditing || !paramProductId) return;
    Alert.alert('Delete Product', `Remove "${name || 'this product'}" from catalog?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await vendorApi.deleteProduct(paramProductId);
            showToast('Product deleted', 'info');
            navigation.goBack();
          } catch (error) {
            showToast(getApiErrorMessage(error, 'Could not delete product.'), 'error');
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <ScreenHeader
        title={isEditing ? 'Edit Product' : 'Add Product'}
        onBack={() => navigation.goBack()}
        showBorder={false}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <AnimatedEntranceView delay={60} direction="up" distance={20}>
          <View style={styles.formCard}>
            {loadingDetail ? <ActivityIndicator color="#258B3E" style={{ marginVertical: 12 }} /> : null}
            <LocalizedText style={styles.label}>Product Name *</LocalizedText>
            <TextInput
              style={styles.input}
              placeholder="e.g. Amul Milk 1L"
              placeholderTextColor="#9ca3af"
              value={name}
              onChangeText={setName}
            />

            <LocalizedText style={styles.label}>Category</LocalizedText>
            {categories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {categories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.catChip, selected && styles.catChipActive]}
                      onPress={() => {
                        setCategoryId(cat.id);
                        setCategory(cat.name);
                      }}
                    >
                      <LocalizedText style={[styles.catChipText, selected && styles.catChipTextActive]}>
                        {cat.name}
                      </LocalizedText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <TextInput
                style={styles.input}
                placeholder="e.g. Dairy, Vegetables"
                placeholderTextColor="#9ca3af"
                value={category}
                onChangeText={setCategory}
              />
            )}

            <LocalizedText style={styles.label}>
              Minimum Floor Price (₹) {canManageFloorPrice ? '(Optional)' : '(Requires Store Manage)'}
            </LocalizedText>
            <TextInput
              style={[styles.input, !canManageFloorPrice && { backgroundColor: '#f3f4f6', color: '#9ca3af' }]}
              placeholder="No minimum floor"
              placeholderTextColor="#9ca3af"
              keyboardType="numeric"
              editable={canManageFloorPrice}
              value={floorPrice}
              onChangeText={setFloorPrice}
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>Selling Price (₹) *</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9ca3af"
                  keyboardType="numeric"
                  value={price}
                  onChangeText={setPrice}
                />
              </View>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>MRP (₹)</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9ca3af"
                  keyboardType="numeric"
                  value={mrp}
                  onChangeText={setMrp}
                />
              </View>
            </View>

            <LocalizedText style={styles.label}>
              Minimum Floor Price (₹) {canManageFloorPrice ? '(Optional)' : '(Requires Store Manage)'}
            </LocalizedText>
            <TextInput
              style={[styles.input, !canManageFloorPrice && { backgroundColor: '#f3f4f6', color: '#9ca3af' }]}
              placeholder="No minimum floor"
              placeholderTextColor="#9ca3af"
              keyboardType="numeric"
              editable={canManageFloorPrice}
              value={floorPrice}
              onChangeText={setFloorPrice}
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>Unit (e.g. 1 kg / 500 ml)</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="1 piece"
                  placeholderTextColor="#9ca3af"
                  value={unit}
                  onChangeText={setUnit}
                />
              </View>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>Current Stock *</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9ca3af"
                  keyboardType="numeric"
                  value={stock}
                  onChangeText={setStock}
                />
              </View>
            </View>

            <LocalizedText style={styles.label}>
              Minimum Floor Price (₹) {canManageFloorPrice ? '(Optional)' : '(Requires Store Manage)'}
            </LocalizedText>
            <TextInput
              style={[styles.input, !canManageFloorPrice && { backgroundColor: '#f3f4f6', color: '#9ca3af' }]}
              placeholder="No minimum floor"
              placeholderTextColor="#9ca3af"
              keyboardType="numeric"
              editable={canManageFloorPrice}
              value={floorPrice}
              onChangeText={setFloorPrice}
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>Low Stock Alert</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="10"
                  placeholderTextColor="#9ca3af"
                  keyboardType="numeric"
                  value={lowStockThreshold}
                  onChangeText={setLowStockThreshold}
                />
              </View>
              <View style={styles.half}>
                <LocalizedText style={styles.label}>SKU</LocalizedText>
                <TextInput
                  style={styles.input}
                  placeholder="Auto"
                  placeholderTextColor="#9ca3af"
                  value={sku}
                  editable={!isEditing}
                  onChangeText={setSku}
                />
              </View>
            </View>

            <LocalizedText style={styles.label}>Barcode (EAN / UPC)</LocalizedText>
            <TextInput
              style={styles.input}
              placeholder="Optional barcode"
              placeholderTextColor="#9ca3af"
              value={barcode}
              onChangeText={setBarcode}
            />

            <View style={styles.switchRow}>
              <LocalizedText style={styles.switchLabel}>Active for online orders</LocalizedText>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ false: '#d1d5db', true: '#258B3E' }}
                thumbColor="#ffffff"
              />
            </View>

            <TouchableOpacity style={styles.photoBtn} onPress={handlePickImage}>
              <Icon name="image" size={16} color="#258B3E" />
              <LocalizedText style={styles.photoBtnText}>
                {pickedImage ? 'Photo selected (will upload on save)' : 'Upload Product Photo'}
              </LocalizedText>
            </TouchableOpacity>

            {isEditing && paramProductId ? (
              <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} disabled={saving}>
                <Icon name="trash-2" size={15} color="#dc2626" />
                <LocalizedText style={styles.deleteBtnText}>Delete Product</LocalizedText>
              </TouchableOpacity>
            ) : null}
          </View>
        </AnimatedEntranceView>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Save Button */}
      <AnimatedEntranceView delay={120} direction="up" distance={20} bouncy>
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity style={styles.saveBtn} scaleTo={0.94} onPress={handleSave}>
            <LocalizedText style={styles.saveText}>
              {isEditing ? 'Update Product' : 'Add Product'}
            </LocalizedText>
          </TouchableOpacity>
        </View>
      </AnimatedEntranceView>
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
    backgroundColor: '#ffffff',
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
    fontSize: 17,
    fontFamily: 'Poppins-SemiBold',
    color: '#1a1a1a',
  },
  content: {
    padding: 16,
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Poppins-Medium',
    color: '#6b7280',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    fontFamily: 'Poppins-Regular',
    color: '#1a1a1a',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  saveBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#258B3E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: '#ffffff',
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    marginRight: 8,
    backgroundColor: '#ffffff',
  },
  catChipActive: {
    backgroundColor: '#258B3E',
    borderColor: '#258B3E',
  },
  catChipText: {
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
    color: '#374151',
  },
  catChipTextActive: {
    color: '#ffffff',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  switchLabel: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: '#1a1a1a',
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#eef8f0',
    borderWidth: 1,
    borderColor: '#cfe8d5',
  },
  photoBtnText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#1b6d30',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  deleteBtnText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#dc2626',
  },
});

export default ProductFormScreen;