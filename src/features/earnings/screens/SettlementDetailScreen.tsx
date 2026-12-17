import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@react-native-vector-icons/feather';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import { Divider, ScreenHeader, SummaryRow } from '../../../shared/components/common';
import { useOptionalAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees } from '../../home/services/vendorHomeApi';
import { vendorApi, VendorSettlementDetail } from '../../vendor/services/vendorApi';

const SettlementDetailScreen = ({ route, navigation }: any) => {
  const { settlementId } = route.params || {};
  const insets = useSafeAreaInsets();
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const [detail, setDetail] = useState<VendorSettlementDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(isAuthenticated && settlementId));

  useEffect(() => {
    if (!isAuthenticated || !settlementId) {
      setLoading(false);
      return;
    }
    let active = true;
    vendorApi
      .getSettlementDetail(settlementId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, settlementId]);

  const periodText =
    detail?.periodStart && detail?.periodEnd
      ? `${new Date(detail.periodStart).toLocaleDateString()} – ${new Date(detail.periodEnd).toLocaleDateString()}`
      : 'Settlement Period';
  const statusUpper = (detail?.status || 'pending').toUpperCase();
  const paidOnText = detail?.paidAt ? new Date(detail.paidAt).toLocaleDateString() : 'Pending payout';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      <ScreenHeader
        title="Settlement Details"
        onBack={() => navigation.goBack()}
        showBorder={false}
      />

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#258B3E" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.statusBanner}>
            <Icon
              name={detail?.status === 'paid' ? 'check-circle' : 'clock'}
              size={24}
              color={detail?.status === 'paid' ? '#059669' : '#d97706'}
            />
            <View style={{ marginLeft: 12 }}>
              <LocalizedText style={styles.statusTitle}>Status: {statusUpper}</LocalizedText>
              <LocalizedText style={styles.statusSubtitle}>
                {detail?.paidAt ? `Paid on ${paidOnText}` : paidOnText}
              </LocalizedText>
            </View>
          </View>

          <View style={styles.amountCard}>
            <LocalizedText style={styles.amountLabel}>Net Payable</LocalizedText>
            <LocalizedText style={styles.amountValue}>
              {formatPaiseToRupees(detail?.netPayable ?? 0)}
            </LocalizedText>
            <LocalizedText style={styles.periodText}>{periodText}</LocalizedText>
          </View>

          <View style={styles.card}>
            <LocalizedText style={styles.sectionTitle}>Breakdown</LocalizedText>

            <SummaryRow label="Gross Sales" value={formatPaiseToRupees(detail?.grossSales ?? 0)} />
            <SummaryRow
              label="Platform Commission"
              value={`- ${formatPaiseToRupees(detail?.totalCommission ?? 0)}`}
              color="#ef4444"
            />
            <SummaryRow
              label="Refunds"
              value={`- ${formatPaiseToRupees(detail?.refunds ?? 0)}`}
              color="#ef4444"
            />

            <Divider marginVertical={8} />

            <SummaryRow
              label="Net Payable"
              value={formatPaiseToRupees(detail?.netPayable ?? 0)}
              isTotal
            />
          </View>

          <View style={styles.card}>
            <LocalizedText style={styles.sectionTitle}>Payment Info</LocalizedText>
            <SummaryRow icon="hash" label="UTR / Reference" value={detail?.reference || 'Not assigned'} />
            <SummaryRow
              icon="package"
              label="Orders in period"
              value={`${detail?.orderCount ?? 0} orders`}
            />
          </View>

          {Array.isArray(detail?.orders) && detail.orders.length > 0 ? (
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>
                Orders in Settlement ({detail.orders.length})
              </LocalizedText>
              {detail.orders.map((ord) => (
                <View key={ord.orderId} style={styles.lineRow}>
                  <View style={{ flex: 1 }}>
                    <LocalizedText style={styles.lineTitle}>
                      {ord.orderNo ? `#${ord.orderNo}` : ord.orderId.slice(-6).toUpperCase()}
                    </LocalizedText>
                    <LocalizedText style={styles.lineSub}>
                      {`${ord.paymentMethod ? ord.paymentMethod.toUpperCase() : 'ORDER'}${
                        ord.deliveredAt ? ` · ${new Date(ord.deliveredAt).toLocaleDateString()}` : ''
                      }`}
                    </LocalizedText>
                    <LocalizedText style={styles.lineSub}>
                      {`Sale ${formatPaiseToRupees(ord.salePaise)} · Fee -${formatPaiseToRupees(ord.commissionPaise)}${
                        ord.refundPaise > 0 ? ` · Refund -${formatPaiseToRupees(ord.refundPaise)}` : ''
                      }`}
                    </LocalizedText>
                  </View>
                  <LocalizedText style={styles.lineNet}>{formatPaiseToRupees(ord.netPaise)}</LocalizedText>
                </View>
              ))}
            </View>
          ) : null}

          {Array.isArray(detail?.adjustments) && detail.adjustments.length > 0 ? (
            <View style={styles.card}>
              <LocalizedText style={styles.sectionTitle}>Adjustments</LocalizedText>
              {detail.adjustments.map((adj) => (
                <View key={adj.id} style={styles.lineRow}>
                  <View style={{ flex: 1 }}>
                    <LocalizedText style={styles.lineTitle}>{(adj.type || 'ADJUSTMENT').toUpperCase()}</LocalizedText>
                    {adj.note ? <LocalizedText style={styles.lineSub}>{adj.note}</LocalizedText> : null}
                  </View>
                  <LocalizedText style={[styles.lineNet, adj.amount < 0 && { color: '#ef4444' }]}>
                    {formatPaiseToRupees(adj.amount)}
                  </LocalizedText>
                </View>
              ))}
            </View>
          ) : null}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  content: { padding: 16 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 16,
    borderRadius: 14,
    marginBottom: 14,
  },
  statusTitle: { fontSize: 15, fontFamily: 'Poppins-SemiBold', color: '#065f46' },
  statusSubtitle: { fontSize: 12, fontFamily: 'Poppins-Regular', color: '#059669' },
  amountCard: {
    backgroundColor: '#258B3E',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  amountLabel: { fontSize: 13, fontFamily: 'Poppins-Regular', color: '#d1fae5' },
  amountValue: { fontSize: 32, fontFamily: 'Poppins-Bold', color: '#ffffff', marginVertical: 4 },
  periodText: { fontSize: 13, fontFamily: 'Poppins-Medium', color: '#ecfdf5' },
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
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  lineTitle: { fontSize: 13, fontFamily: 'Poppins-SemiBold', color: '#1a1a1a' },
  lineSub: { fontSize: 11, fontFamily: 'Poppins-Regular', color: '#6b7280', marginTop: 2 },
  lineNet: { fontSize: 14, fontFamily: 'Poppins-Bold', color: '#258B3E', marginLeft: 10 },
});

export default SettlementDetailScreen;
