import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/feather';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import LocalizedTextInput from '../../../shared/i18n/LocalizedTextInput';
import TouchableOpacity from '../../../shared/components/AnimatedTouchableOpacity';
import { AnimatedEntranceView, ScreenHeader, SummaryRow } from '../../../shared/components/common';
import { useFeedback } from '../../../shared/components/feedback/FeedbackProvider';
import { ApiError, getApiErrorMessage } from '../../../shared/api/apiClient';
import { useOptionalAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees } from '../../home/services/vendorHomeApi';
import {
  vendorApi,
  VendorDeliveryPartnerRow,
} from '../../vendor/services/vendorApi';
import { vendorRealtimeSocket } from '../../../shared/services/realtimeSocket';
import OrderStatusBadge, { OrderStatus } from '../components/OrderStatusBadge';

function mapApiStatusToUi(raw?: string): OrderStatus {
  const s = (raw || '').toLowerCase();
  if (s === 'placed') return 'NEW';
  if (s === 'accepted') return 'ACCEPTED';
  if (s === 'packing') return 'PACKING';
  if (s === 'ready_for_pickup') return 'READY';
  if (s === 'assigned') return 'ASSIGNED';
  if (s === 'picked_up') return 'PICKED_UP';
  if (s === 'out_for_delivery') return 'OUT_FOR_DELIVERY';
  if (s === 'delivered') return 'DELIVERED';
  if (s === 'rejected') return 'REJECTED';
  if (s === 'cancelled') return 'CANCELLED';
  return 'NEW';
}

const OrderDetailScreen = ({ route, navigation }: any) => {
  const params = route?.params || {};
  const targetOrderId: string = params.orderId || params.order?.id || '';
  const fallbackTitle: string = params.orderNo || targetOrderId || 'Order Details';
  const insets = useSafeAreaInsets();
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const { showToast } = useFeedback();

  const [detail, setDetail] = useState<any>(null);
  const [status, setStatus] = useState<OrderStatus>('NEW');
  const [loading, setLoading] = useState(Boolean(isAuthenticated && targetOrderId));
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [etaMinutesInput, setEtaMinutesInput] = useState('25');
  const [fulfilledMap, setFulfilledMap] = useState<Record<string, number>>({});
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [partners, setPartners] = useState<VendorDeliveryPartnerRow[]>([]);
  const [loadingPartners, setLoadingPartners] = useState(false);
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [handoverCode, setHandoverCode] = useState('');

  const loadOrder = useCallback(async () => {
    if (!isAuthenticated || !targetOrderId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await vendorApi.getOrderDetail(targetOrderId);
      setDetail(res);
      setStatus(mapApiStatusToUi(res.status));
      if (Array.isArray((res as any).items)) {
        const nextMap: Record<string, number> = {};
        for (const it of (res as any).items) {
          if (it.productId) {
            nextMap[it.productId] =
              typeof it.fulfilled === 'number'
                ? it.fulfilled
                : it.fulfilled === false
                  ? 0
                  : it.qty ?? 1;
          }
        }
        setFulfilledMap(nextMap);
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not load order details.'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, targetOrderId, showToast]);

  useEffect(() => {
    loadOrder();
    if (!isAuthenticated || !targetOrderId) return;
    return vendorRealtimeSocket.on('order.status_changed', (payload: any) => {
      if (!payload?.orderId || payload.orderId === targetOrderId) {
        loadOrder();
      }
    });
  }, [loadOrder, isAuthenticated, targetOrderId]);

  const handleAccept = async () => {
    if (!targetOrderId || submitting) return;
    if (!isAuthenticated) {
      setStatus('ACCEPTED');
      showToast('Order accepted successfully', 'success');
      return;
    }
    setSubmitting(true);
    try {
      const parsedEta = Number.parseInt(etaMinutesInput, 10);
      const updated = await vendorApi.acceptOrder(
        targetOrderId,
        Number.isFinite(parsedEta) && parsedEta > 0 ? parsedEta : undefined,
      );
      setStatus(mapApiStatusToUi(updated.status));
      await loadOrder();
      showToast('Order accepted successfully', 'success');
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not accept order.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReject = async () => {
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      showToast('Please enter a short reason (min 3 characters).', 'info');
      return;
    }
    if (!isAuthenticated) {
      setShowRejectModal(false);
      setStatus('REJECTED');
      navigation.goBack();
      return;
    }
    setSubmitting(true);
    try {
      await vendorApi.rejectOrder(targetOrderId, trimmed);
      setShowRejectModal(false);
      setStatus('REJECTED');
      showToast('Order rejected', 'info');
      navigation.goBack();
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not reject order.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (
    nextApiStatus: 'packing' | 'ready_for_pickup' | 'cancelled',
    uiStatus: OrderStatus,
    toast: string,
    reason?: string,
  ) => {
    if (!targetOrderId || submitting) return;
    if (!isAuthenticated) {
      setStatus(uiStatus);
      return;
    }
    setSubmitting(true);
    try {
      const updated = await vendorApi.updateOrderStatus(targetOrderId, nextApiStatus, reason);
      setStatus(mapApiStatusToUi(updated.status));
      await loadOrder();
      showToast(toast, 'success');
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not update order status.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePartialFulfilment = async () => {
    if (!targetOrderId || submitting || !isAuthenticated || items.length === 0) return;
    setSubmitting(true);
    try {
      const payload = items
        .filter((it: any) => it.productId)
        .map((it: any) => ({
          productId: it.productId,
          fulfilled: fulfilledMap[it.productId] ?? it.qty ?? 1,
        }));
      await vendorApi.updateOrderItems(targetOrderId, payload);
      await loadOrder();
      showToast('Item fulfilment updated', 'success');
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not update item fulfilment.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignPartnerModal = async () => {
    setShowAssignModal(true);
    if (!isAuthenticated) return;
    setLoadingPartners(true);
    try {
      const res = await vendorApi.listDeliveryPartners({ status: 'active' });
      setPartners(res.data || []);
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not load delivery partners.'), 'error');
    } finally {
      setLoadingPartners(false);
    }
  };

  const handleAssignPartner = async (partnerId: string) => {
    if (!targetOrderId || submitting) return;
    setSubmitting(true);
    try {
      const updated = await vendorApi.assignOrderPartner(targetOrderId, partnerId);
      setStatus(mapApiStatusToUi(updated.status));
      setShowAssignModal(false);
      await loadOrder();
      showToast('Delivery partner assigned', 'success');
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not assign delivery partner.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmHandover = async () => {
    const cleanCode = handoverCode.replace(/\D/g, '');
    if (!targetOrderId || cleanCode.length !== 4 || submitting) {
      showToast('Enter the 4-digit pickup code shown by the rider.', 'error');
      return;
    }
    if (!isAuthenticated) {
      setStatus('PICKED_UP');
      setShowHandoverModal(false);
      showToast('Pickup handover confirmed', 'success');
      return;
    }
    setSubmitting(true);
    try {
      const updated = await vendorApi.confirmOrderHandover(targetOrderId, cleanCode);
      setDetail(updated);
      setStatus(mapApiStatusToUi(updated.status));
      setShowHandoverModal(false);
      setHandoverCode('');
      showToast('Handover verified · Order marked Picked Up', 'success');
    } catch (error) {
      if (error instanceof ApiError) {
        const remaining = (error.details as { attemptsRemaining?: number } | undefined)?.attemptsRemaining;
        if (error.code === 'PICKUP_CODE_LOCKED') {
          showToast('Handover locked for 15 minutes after too many wrong attempts.', 'error');
        } else if (error.code === 'PICKUP_CODE_INVALID' && typeof remaining === 'number') {
          showToast(`Invalid pickup code. ${remaining} attempt(s) remaining.`, 'error');
        } else {
          showToast(getApiErrorMessage(error, 'Could not verify pickup code.'), 'error');
        }
      } else {
        showToast('Could not verify pickup code.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const orderTitle = detail?.orderNo ? `#${detail.orderNo}` : fallbackTitle;
  const customerName = detail?.customer?.name || 'Customer';
  const customerPhone = detail?.address?.phone || detail?.customer?.phone || 'Unavailable';
  const addressLine = detail?.address
    ? [detail.address.line1, detail.address.line2, detail.address.city, detail.address.pincode]
        .filter(Boolean)
        .join(', ')
    : 'Address unavailable';
  const items: any[] = detail?.items || [];
  const itemsSubtotal = detail?.pricing?.itemsSubtotal ?? detail?.itemsSubtotal ?? 0;
  const deliveryFee = detail?.pricing?.deliveryFee ?? 0;
  const grandTotal = detail?.pricing?.grandTotal ?? detail?.grandTotal ?? 0;
  const paymentMethod = (detail?.payment?.method || 'COD').toUpperCase();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <ScreenHeader
        title={orderTitle}
        onBack={() => navigation.goBack()}
        showBorder={false}
        rightElement={<OrderStatusBadge status={status} />}
      />

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#258B3E" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadOrder();
              }}
              colors={['#258B3E']}
              tintColor="#258B3E"
            />
          }
        >
          <AnimatedEntranceView delay={60} direction="up" distance={18}>
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>Customer</LocalizedText>
              <View style={styles.row}>
                <Icon name="user" size={18} color="#258B3E" />
                <LocalizedText style={styles.rowText}>{customerName}</LocalizedText>
              </View>
              <View style={styles.row}>
                <Icon name="phone" size={18} color="#258B3E" />
                <LocalizedText style={styles.rowText}>{customerPhone}</LocalizedText>
              </View>
              <View style={styles.row}>
                <Icon name="map-pin" size={18} color="#258B3E" />
                <LocalizedText style={styles.rowText}>{addressLine}</LocalizedText>
              </View>
              {detail?.deliveryPartner?.name ? (
                <View style={styles.row}>
                  <Icon name="truck" size={18} color="#258B3E" />
                  <LocalizedText style={styles.rowText}>
                    Rider: {detail.deliveryPartner.name} ({detail.deliveryPartner.phone || ''})
                  </LocalizedText>
                </View>
              ) : null}
            </View>
          </AnimatedEntranceView>

          <AnimatedEntranceView delay={140} direction="up" distance={18}>
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>
                Items ({detail?.itemCount ?? items.length})
              </LocalizedText>
              {items.length === 0 ? (
                <LocalizedText style={styles.itemQty}>No items recorded on this order.</LocalizedText>
              ) : (
                items.map((item, idx) => {
                  const fulfilledQty =
                    item.productId && fulfilledMap[item.productId] !== undefined
                      ? fulfilledMap[item.productId]
                      : item.qty;
                  return (
                    <View key={item.productId || idx} style={styles.itemRow}>
                      <View style={styles.itemLeft}>
                        <LocalizedText style={styles.itemName}>{item.name}</LocalizedText>
                        <LocalizedText style={styles.itemQty}>
                          Qty: {item.qty} {item.unit ? `(${item.unit})` : ''}
                        </LocalizedText>
                      </View>
                      {status === 'PACKING' && item.productId ? (
                        <TouchableOpacity
                          style={[
                            styles.fulfillBadge,
                            fulfilledQty === 0 && styles.fulfillBadgeMissing,
                          ]}
                          onPress={() =>
                            setFulfilledMap((prev) => ({
                              ...prev,
                              [item.productId]: fulfilledQty > 0 ? 0 : item.qty,
                            }))
                          }
                        >
                          <LocalizedText style={styles.fulfillBadgeText}>
                            {fulfilledQty > 0 ? `Packed (${fulfilledQty})` : 'Missing (0)'}
                          </LocalizedText>
                        </TouchableOpacity>
                      ) : null}
                      <LocalizedText style={styles.itemPrice}>
                        {formatPaiseToRupees(item.lineTotal ?? item.price ?? 0)}
                      </LocalizedText>
                    </View>
                  );
                })
              )}
              {status === 'PACKING' && items.length > 0 ? (
                <TouchableOpacity
                  style={styles.saveItemsBtn}
                  disabled={submitting}
                  onPress={handleSavePartialFulfilment}
                >
                  <LocalizedText style={styles.saveItemsBtnText}>
                    Save Packed Quantities
                  </LocalizedText>
                </TouchableOpacity>
              ) : null}
            </View>
          </AnimatedEntranceView>

          {status === 'NEW' ? (
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>Estimated Prep ETA (mins)</LocalizedText>
              <View style={styles.etaChipsRow}>
                {['15', '25', '40'].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.etaChip, etaMinutesInput === m && styles.etaChipActive]}
                    onPress={() => setEtaMinutesInput(m)}
                  >
                    <LocalizedText
                      style={[
                        styles.etaChipText,
                        etaMinutesInput === m && styles.etaChipTextActive,
                      ]}
                    >
                      {`${m} min`}
                    </LocalizedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {Array.isArray(detail?.statusHistory) && detail.statusHistory.length > 0 ? (
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>Order Timeline</LocalizedText>
              {detail.statusHistory.map((h: any, idx: number) => (
                <View key={idx} style={styles.historyRow}>
                  <LocalizedText style={styles.historyStatus}>
                    {String(h.to || '').replace(/_/g, ' ').toUpperCase()}
                  </LocalizedText>
                  <LocalizedText style={styles.historyTime}>
                    {h.at ? new Date(h.at).toLocaleString() : ''}
                  </LocalizedText>
                </View>
              ))}
            </View>
          ) : null}

          <AnimatedEntranceView delay={220} direction="up" distance={18}>
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>Payment</LocalizedText>
              <SummaryRow label="Items Total" value={formatPaiseToRupees(itemsSubtotal)} />
              <SummaryRow label="Delivery Fee" value={formatPaiseToRupees(deliveryFee)} />
              <SummaryRow label="Total" value={formatPaiseToRupees(grandTotal)} isTotal />
              <View style={styles.paymentMethod}>
                <LocalizedText style={styles.paymentMethodText}>
                  Payment: {paymentMethod}
                </LocalizedText>
              </View>
            </View>
          </AnimatedEntranceView>

          <View style={{ height: 120 }} />
        </ScrollView>
      )}

      {status === 'NEW' && (
        <AnimatedEntranceView delay={260} direction="up" distance={25} bouncy>
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.rejectBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => {
                setRejectReason('');
                setShowRejectModal(true);
              }}
            >
              <LocalizedText style={styles.rejectText}>Reject</LocalizedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.acceptBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={handleAccept}
            >
              <LocalizedText style={styles.acceptText}>
                {submitting ? 'Updating...' : 'Accept Order'}
              </LocalizedText>
            </TouchableOpacity>
          </View>
        </AnimatedEntranceView>
      )}

      {status === 'ACCEPTED' && (
        <AnimatedEntranceView delay={260} direction="up" distance={25} bouncy>
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.rejectBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => handleTransition('cancelled', 'CANCELLED', 'Order cancelled', 'Cancelled by store')}
            >
              <LocalizedText style={styles.rejectText}>Cancel</LocalizedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 2 }]}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => handleTransition('packing', 'PACKING', 'Packing started')}
            >
              <LocalizedText style={styles.primaryBtnText}>Start Packing</LocalizedText>
            </TouchableOpacity>
          </View>
        </AnimatedEntranceView>
      )}

      {status === 'PACKING' && (
        <AnimatedEntranceView delay={260} direction="up" distance={25} bouncy>
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.rejectBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => handleTransition('cancelled', 'CANCELLED', 'Order cancelled', 'Cancelled by store')}
            >
              <LocalizedText style={styles.rejectText}>Cancel</LocalizedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { flex: 2 }]}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => handleTransition('ready_for_pickup', 'READY', 'Order marked ready for pickup')}
            >
              <LocalizedText style={styles.primaryBtnText}>Mark as Ready</LocalizedText>
            </TouchableOpacity>
          </View>
        </AnimatedEntranceView>
      )}

      {status === 'READY' && (
        <AnimatedEntranceView delay={260} direction="up" distance={25} bouncy>
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.primaryBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={openAssignPartnerModal}
            >
              <LocalizedText style={styles.primaryBtnText}>Assign Delivery Partner</LocalizedText>
            </TouchableOpacity>
          </View>
        </AnimatedEntranceView>
      )}

      {status === 'ASSIGNED' && (
        <AnimatedEntranceView delay={260} direction="up" distance={25} bouncy>
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              style={styles.primaryBtn}
              scaleTo={0.94}
              disabled={submitting}
              onPress={() => {
                setHandoverCode('');
                setShowHandoverModal(true);
              }}
            >
              <LocalizedText style={styles.primaryBtnText}>Verify Pickup Handover Code</LocalizedText>
            </TouchableOpacity>
          </View>
        </AnimatedEntranceView>
      )}

      <Modal
        transparent
        visible={showRejectModal}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowRejectModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <LocalizedText style={styles.modalTitle}>Reject Order</LocalizedText>
            <LocalizedText style={styles.modalSub}>
              Enter the rejection reason shown to the customer.
            </LocalizedText>
            <LocalizedTextInput
              style={styles.modalInput}
              placeholder="e.g. Items out of stock"
              placeholderTextColor="#9ca3af"
              value={rejectReason}
              onChangeText={setRejectReason}
              maxLength={300}
            />
            <View style={styles.modalRow}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowRejectModal(false)}
              >
                <LocalizedText style={styles.modalCancelText}>Cancel</LocalizedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDanger}
                disabled={submitting}
                onPress={confirmReject}
              >
                <LocalizedText style={styles.modalDangerText}>
                  {submitting ? 'Rejecting...' : 'Reject'}
                </LocalizedText>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        transparent
        visible={showAssignModal}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <LocalizedText style={styles.modalTitle}>Assign Delivery Partner</LocalizedText>
            {loadingPartners ? (
              <ActivityIndicator style={{ marginVertical: 20 }} color="#258B3E" />
            ) : partners.length === 0 ? (
              <LocalizedText style={styles.modalSub}>
                No active delivery partners found right now.
              </LocalizedText>
            ) : (
              partners.map((partner) => (
                <TouchableOpacity
                  key={partner.id}
                  style={styles.partnerOption}
                  onPress={() => handleAssignPartner(partner.id)}
                >
                  <View>
                    <LocalizedText style={styles.itemName}>{partner.name}</LocalizedText>
                    <LocalizedText style={styles.itemQty}>
                      {partner.phone} · {partner.vehicleType}
                    </LocalizedText>
                  </View>
                  <Icon name="chevron-right" size={18} color="#258B3E" />
                </TouchableOpacity>
              ))
            )}
            <TouchableOpacity
              style={[styles.modalCancel, { marginTop: 14, flex: 0 }]}
              onPress={() => setShowAssignModal(false)}
            >
              <LocalizedText style={styles.modalCancelText}>Close</LocalizedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={showHandoverModal}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowHandoverModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <LocalizedText style={styles.modalTitle}>Verify Pickup Handover</LocalizedText>
            <LocalizedText style={styles.modalSub}>
              Enter the 4-digit handover code shown on the delivery partner’s phone.
            </LocalizedText>
            <LocalizedTextInput
              style={styles.modalInput}
              placeholder="4-digit code (e.g. 4821)"
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              maxLength={4}
              value={handoverCode}
              onChangeText={setHandoverCode}
            />
            <View style={styles.modalRow}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowHandoverModal(false)}
              >
                <LocalizedText style={styles.modalCancelText}>Cancel</LocalizedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.acceptBtn, { paddingVertical: 11 }]}
                disabled={submitting}
                onPress={handleConfirmHandover}
              >
                <LocalizedText style={styles.acceptText}>
                  {submitting ? 'Verifying...' : 'Confirm Handover'}
                </LocalizedText>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  content: { padding: 16 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Poppins-SemiBold',
    color: '#1a1a1a',
    marginBottom: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  rowText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: '#374151',
    marginLeft: 12,
    flex: 1,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  itemLeft: { flex: 1 },
  itemName: { fontSize: 14, fontFamily: 'Poppins-Medium', color: '#1a1a1a' },
  itemQty: { fontSize: 12, fontFamily: 'Poppins-Regular', color: '#9ca3af', marginTop: 2 },
  itemPrice: { fontSize: 14, fontFamily: 'Poppins-SemiBold', color: '#1a1a1a' },
  paymentMethod: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  paymentMethodText: { fontSize: 13, fontFamily: 'Poppins-Medium', color: '#258B3E' },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    gap: 12,
  },
  rejectBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
  },
  rejectText: { fontSize: 15, fontFamily: 'Poppins-SemiBold', color: '#dc2626' },
  acceptBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#258B3E',
    alignItems: 'center',
  },
  acceptText: { fontSize: 15, fontFamily: 'Poppins-SemiBold', color: '#ffffff' },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#258B3E',
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 15, fontFamily: 'Poppins-SemiBold', color: '#ffffff' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 18, padding: 18 },
  modalTitle: { fontSize: 17, fontFamily: 'Poppins-Bold', color: '#1a1a1a' },
  modalSub: { fontSize: 12, fontFamily: 'Poppins-Regular', color: '#6b7280', marginTop: 6 },
  modalInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#1a1a1a',
  },
  modalRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalCancel: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  modalCancelText: { fontFamily: 'Poppins-SemiBold', color: '#4b5563' },
  modalDanger: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#dc2626',
    alignItems: 'center',
  },
  modalDangerText: { fontFamily: 'Poppins-Bold', color: '#ffffff' },
  partnerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  fulfillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#eef8f0',
    marginRight: 8,
    alignSelf: 'center',
  },
  fulfillBadgeMissing: {
    backgroundColor: '#fee2e2',
  },
  fulfillBadgeText: {
    fontSize: 11,
    fontFamily: 'Poppins-SemiBold',
    color: '#1f2937',
  },
  saveItemsBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#eef8f0',
    alignItems: 'center',
  },
  saveItemsBtnText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#1b6d30',
  },
  etaChipsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  etaChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  etaChipActive: {
    backgroundColor: '#258B3E',
    borderColor: '#258B3E',
  },
  etaChipText: {
    fontSize: 13,
    fontFamily: 'Poppins-SemiBold',
    color: '#374151',
  },
  etaChipTextActive: {
    color: '#ffffff',
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  historyStatus: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#1a1a1a',
  },
  historyTime: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: '#6b7280',
  },
});

export default OrderDetailScreen;
