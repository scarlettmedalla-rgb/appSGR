import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { CommitmentStatus, DelegationSummary } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { MetricCard } from '../components/MetricCard';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';

type StatusFilter = 'TODOS' | 'EN_PROGRESO' | 'EN_REVISION' | 'CUMPLIDOS' | 'OBSERVADOS';

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'EN_PROGRESO', label: 'En progreso' },
  { key: 'EN_REVISION', label: 'En revisión' },
  { key: 'CUMPLIDOS', label: 'Cumplidos' },
  { key: 'OBSERVADOS', label: 'Observados / Atrasados' },
];

function matchStatus(status: CommitmentStatus, filter: StatusFilter): boolean {
  if (filter === 'TODOS') return true;
  if (filter === 'EN_PROGRESO') return status === 'EN_PROGRESO';
  if (filter === 'EN_REVISION') return status === 'EN_REVISION';
  if (filter === 'CUMPLIDOS') return status === 'CUMPLIDO' || status === 'APROBADO';
  return status === 'OBSERVADO' || status === 'RECHAZADO' || status === 'ATRASADO';
}

export const DelegationSummaryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { user, setPendingReviewCount } = useAuth();

  const [summary, setSummary] = useState<DelegationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('TODOS');

  const fetchSummary = useCallback(
    async (isRefresh = false) => {
      if (!user) return;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await commitmentsService.getDelegationSummary(user);
        setSummary(data);
        setPendingReviewCount(data.pendingEvidencesCount);
      } catch (error) {
        const parsed = parseApiError(error);
        setErrorMessage(parsed.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, setPendingReviewCount],
  );

  useFocusEffect(
    useCallback(() => {
      fetchSummary(Boolean(summary));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchSummary]),
  );

  const filteredCommitments = useMemo(() => {
    if (!summary) return [];
    return summary.commitments.filter((c) => matchStatus(c.status, filter));
  }, [summary, filter]);

  const renderHeader = () => {
    if (!summary) return null;

    return (
      <View style={styles.headerGap}>
        {/* Tarjeta principal de cumplimiento de la delegación */}
        <View style={[styles.complianceCard, SHADOWS.card]}>
          <View style={styles.complianceTop}>
            <View style={styles.complianceTexts}>
              <Text style={styles.complianceLabel}>Cumplimiento Global de Delegación</Text>
              <Text style={styles.delegationTitle}>{summary.delegationName}</Text>
            </View>
            <View style={styles.percentCircle}>
              <Text style={styles.percentValue}>{summary.compliancePercentage}%</Text>
            </View>
          </View>

          <ProgressBar
            current={summary.compliancePercentage}
            target={100}
            status={summary.compliancePercentage >= 80 ? 'CUMPLIDO' : 'EN_PROGRESO'}
            showNumbers={false}
          />

          <View style={styles.complianceFoot}>
            <Text style={styles.complianceFootText}>
              {summary.totalCommitments} compromisos monitoreados •{' '}
              {summary.pendingEvidencesCount} evidencias por revisar
            </Text>
          </View>
        </View>

        {/* Tarjetas métricas */}
        <View style={styles.metricsRow}>
          <MetricCard
            label="Cumplidos"
            value={summary.completedCount}
            accentColor={COLORS.successText}
            accentBg={COLORS.successBg}
            iconName="checkmark-circle-outline"
            active={filter === 'CUMPLIDOS'}
            onPress={() => setFilter('CUMPLIDOS')}
          />
          <MetricCard
            label="En progreso"
            value={summary.inProgressCount}
            accentColor={COLORS.progressText}
            accentBg={COLORS.progressBg}
            iconName="trending-up"
            active={filter === 'EN_PROGRESO'}
            onPress={() => setFilter('EN_PROGRESO')}
          />
          <MetricCard
            label="En revisión"
            value={summary.inReviewCount}
            accentColor={COLORS.reviewText}
            accentBg={COLORS.reviewBg}
            iconName="time-outline"
            active={filter === 'EN_REVISION'}
            onPress={() => setFilter('EN_REVISION')}
          />
          <MetricCard
            label="Observados"
            value={summary.observedOrDelayedCount}
            accentColor={COLORS.dangerText}
            accentBg={COLORS.dangerBg}
            iconName="alert-circle-outline"
            active={filter === 'OBSERVADOS'}
            onPress={() => setFilter('OBSERVADOS')}
          />
        </View>

        {/* Filtros por estado */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {FILTERS.map((chip) => {
            const active = filter === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                onPress={() => setFilter(chip.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {errorMessage ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>
          Estado de Compromisos ({filteredCommitments.length})
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Resumen de Delegación"
        showBack={navigation.canGoBack()}
        onBackPress={() => navigation.goBack()}
      />

      {loading && !summary ? (
        <LoadingState message="Calculando métricas de tu delegación..." />
      ) : (
        <FlatList
          data={filteredCommitments}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchSummary(true)}
              colors={[COLORS.burgundy]}
              tintColor={COLORS.burgundy}
            />
          }
          renderItem={({ item }) => (
            <View style={[styles.compactRowCard, SHADOWS.card]}>
              <View style={styles.rowTop}>
                <Text style={styles.code}>{item.code}</Text>
                <StatusBadge status={item.status} compact />
              </View>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.responsibleText}>
                Responsable: {item.responsibleName}
              </Text>
              <ProgressBar
                current={item.currentProgress}
                target={item.targetGoal}
                unitLabel={item.unitLabel}
                status={item.status}
              />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              iconName="analytics-outline"
              title="Sin compromisos en esta categoría"
              description={
                errorMessage ||
                'No existen compromisos que coincidan con el filtro seleccionado.'
              }
              actionLabel={filter !== 'TODOS' ? 'Ver todos' : 'Actualizar'}
              onActionPress={() => {
                if (filter !== 'TODOS') {
                  setFilter('TODOS');
                } else {
                  fetchSummary(true);
                }
              }}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 32,
  },
  headerGap: {
    gap: 14,
    marginBottom: 14,
  },
  complianceCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  complianceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  complianceTexts: {
    flex: 1,
    gap: 3,
  },
  complianceLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.burgundy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  delegationTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  percentCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FDF2F5',
    borderWidth: 2,
    borderColor: COLORS.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.burgundy,
  },
  complianceFoot: {
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  complianceFootText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.burgundy,
    borderColor: COLORS.burgundy,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.textInverse,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: COLORS.dangerText,
    fontSize: 12.5,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  compactRowCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 8,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  responsibleText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  separator: {
    height: 12,
  },
});
