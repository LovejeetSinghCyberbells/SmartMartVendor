import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LocalizedText from '../../../shared/i18n/LocalizedText';
import {
  ScreenHeader,
  AnimatedEntranceView,
  getStaggerDelay,
} from '../../../shared/components/common';
import EarningsCard from '../components/EarningsCard';
import SettlementCard from '../components/SettlementCard';
import EmptyEarnings from '../components/EmptyEarnings';
import { useAuth } from '../../auth/context/AuthContext';
import { formatPaiseToRupees } from '../../home/services/vendorHomeApi';
import {
  vendorApi,
  VendorEarningsSummary,
  VendorLedgerEntry,
  VendorSalesReportPoint,
  VendorTopProductRow,
} from '../../vendor/services/vendorApi';

const SETTLEMENTS: Array<{
  id: string;
  period: string;
  amount: string;
  status: 'Paid' | 'Processing';
  date: string;
}> = [];

const EarningsScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const [earnings, setEarnings] = useState<VendorEarningsSummary | null>(null);
  const [settlements, setSettlements] = useState(SETTLEMENTS);
  const [salesReport, setSalesReport] = useState<VendorSalesReportPoint[]>([]);
  const [topProducts, setTopProducts] = useState<VendorTopProductRow[]>([]);
  const [ledger, setLedger] = useState<VendorLedgerEntry[]>([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.allSettled([
      vendorApi.getEarnings(),
      vendorApi.listSettlements(1, 20),
      vendorApi.getSalesReport({ groupBy: 'day' }),
      vendorApi.getTopProducts({ limit: 5 }),
      vendorApi.listLedger({ page: 1, limit: 15 }),
    ]).then(([earningsRes, settlementsRes, salesRes, topRes, ledgerRes]) => {
      if (!active) return;
      if (earningsRes.status === 'fulfilled') setEarnings(earningsRes.value);
      if (settlementsRes.status === 'fulfilled') {
        const mapped = (settlementsRes.value.data || []).map((s) => ({
          id: s.id,
          period:
            s.periodStart && s.periodEnd
              ? `${new Date(s.periodStart).toLocaleDateString()} – ${new Date(s.periodEnd).toLocaleDateString()}`
              : 'Settlement',
          amount: formatPaiseToRupees(s.netPayable),
          status: (s.status.toLowerCase() === 'paid' ? 'Paid' : 'Processing') as 'Paid' | 'Processing',
          date: s.paidAt ? `Paid on ${new Date(s.paidAt).toLocaleDateString()}` : s.status,
        }));
        setSettlements(mapped);
      }
      if (salesRes.status === 'fulfilled') setSalesReport(salesRes.value);
      if (topRes.status === 'fulfilled') setTopProducts(topRes.value);
      if (ledgerRes.status === 'fulfilled') setLedger(ledgerRes.value.data || []);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <ScreenHeader
        title="Earnings"
        onBack={() => navigation.goBack()}
        showBorder={false}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <AnimatedEntranceView delay={60} direction="scale" bouncy style={{ flex: 1, marginRight: 6 }}>
            <EarningsCard
              title="Net Earnings"
              amount={earnings ? formatPaiseToRupees(earnings.net ?? earnings.netEarnings ?? 0) : '₹0'}
              subtitle="Current period"
              icon="trending-up"
              color="#258B3E"
              bgColor="#EAF5ED"
            />
          </AnimatedEntranceView>
          <AnimatedEntranceView delay={120} direction="scale" bouncy style={{ flex: 1, marginLeft: 6 }}>
            <EarningsCard
              title="Pending"
              amount={earnings ? formatPaiseToRupees(earnings.payoutPending ?? earnings.pendingPayout ?? 0) : '₹0'}
              subtitle="To be settled"
              icon="clock"
              color="#f59e0b"
              bgColor="#fffbeb"
            />
          </AnimatedEntranceView>
        </View>

        <View style={styles.summaryRow}>
          <AnimatedEntranceView delay={180} direction="scale" bouncy style={{ flex: 1, marginRight: 6 }}>
            <EarningsCard
              title="Gross Sales"
              amount={earnings ? formatPaiseToRupees(earnings.gross ?? earnings.grossSales ?? earnings.settledTotal ?? 0) : '₹0'}
              subtitle="Current period"
              icon="check-circle"
              color="#3b82f6"
              bgColor="#eff6ff"
            />
          </AnimatedEntranceView>
          <AnimatedEntranceView delay={240} direction="scale" bouncy style={{ flex: 1, marginLeft: 6 }}>
            <EarningsCard
              title="Commission"
              amount={earnings ? formatPaiseToRupees(earnings.commission ?? earnings.totalCommission ?? 0) : '₹0'}
              subtitle="Platform fee"
              icon="percent"
              color="#8b5cf6"
              bgColor="#f5f3ff"
            />
          </AnimatedEntranceView>
        </View>

        {/* Settlements List */}
        <AnimatedEntranceView delay={280} direction="up" distance={15}>
          <View style={styles.sectionHeader}>
            <LocalizedText style={styles.sectionTitle}>Settlement History</LocalizedText>
          </View>
        </AnimatedEntranceView>

        {settlements.length === 0 ? (
          <EmptyEarnings />
        ) : (
          settlements.map((item, idx) => (
            <AnimatedEntranceView
              key={item.id}
              delay={getStaggerDelay(idx, 320, 60)}
              direction="up"
              distance={18}
            >
              <SettlementCard
                settlement={item}
                onPress={() =>
                  navigation.navigate('SettlementDetail', { settlementId: item.id })
                }
              />
            </AnimatedEntranceView>
          ))
        )}

        {salesReport.length > 0 ? (
          <View style={styles.extraCard}>
            <LocalizedText style={styles.sectionTitle}>Daily Sales Breakdown</LocalizedText>
            {salesReport.slice(-7).map((pt, idx) => (
              <View key={pt.period || idx} style={styles.extraRow}>
                <LocalizedText style={styles.extraPrimary}>{pt.period}</LocalizedText>
                <LocalizedText style={styles.extraSecondary}>
                  {`${pt.orders} orders · ${formatPaiseToRupees(pt.net ?? pt.gross ?? 0)}`}
                </LocalizedText>
              </View>
            ))}
          </View>
        ) : null}

        {topProducts.length > 0 ? (
          <View style={styles.extraCard}>
            <LocalizedText style={styles.sectionTitle}>Top Selling Products</LocalizedText>
            {topProducts.map((p, idx) => (
              <View key={p.productId || idx} style={styles.extraRow}>
                <LocalizedText style={styles.extraPrimary} numberOfLines={1}>{p.name}</LocalizedText>
                <LocalizedText style={styles.extraSecondary}>
                  {`${p.qtySold} sold · ${formatPaiseToRupees(p.revenue)}`}
                </LocalizedText>
              </View>
            ))}
          </View>
        ) : null}

        {ledger.length > 0 ? (
          <View style={styles.extraCard}>
            <LocalizedText style={styles.sectionTitle}>Account Ledger</LocalizedText>
            {ledger.map((entry) => {
              const dateVal = entry.at || entry.createdAt;
              return (
                <View key={entry.id} style={styles.extraRow}>
                  <View style={{ flex: 1 }}>
                    <LocalizedText style={styles.extraPrimary}>
                      {entry.note || entry.type.replace(/_/g, ' ')}
                    </LocalizedText>
                    {dateVal ? (
                      <LocalizedText style={styles.extraMeta}>
                        {new Date(dateVal).toLocaleString()}
                      </LocalizedText>
                    ) : null}
                  </View>
                  <LocalizedText style={styles.extraSecondary}>
                    {formatPaiseToRupees(entry.amount)}
                  </LocalizedText>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={{ height: 40 }} />
      </ScrollView>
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
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  sectionHeader: {
    marginTop: 20,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    color: '#1a1a1a',
  },
  extraCard: {
    marginTop: 18,
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2f7',
    gap: 10,
  },
  extraPrimary: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Poppins-Medium',
    color: '#1e293b',
  },
  extraSecondary: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: '#258B3E',
  },
  extraMeta: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: '#64748b',
  },
});

export default EarningsScreen;