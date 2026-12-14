import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CommitmentsStackParamList } from '../navigation/types';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { Commitment, CommitmentStatus } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { useAuth } from '../context/AuthContext';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { MetricCard } from '../components/MetricCard';
import { CommitmentCard } from '../components/CommitmentCard';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import {
  buildEvidenceNotifications,
  NotificationsModal,
} from '../components/NotificationsModal';

type Props = NativeStackScreenProps<CommitmentsStackParamList, 'CommitmentsList'>;

type FilterKey = 'TODOS' | 'EN_PROGRESO' | 'EN_REVISION' | 'CUMPLIDOS' | 'OBSERVADOS';

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'EN_PROGRESO', label: 'En progreso' },
  { key: 'EN_REVISION', label: 'En revisión' },
  { key: 'CUMPLIDOS', label: 'Cumplidos' },
  { key: 'OBSERVADOS', label: 'Observados / Atrasados' },
];

function matchesFilter(status: CommitmentStatus, filter: FilterKey): boolean {
  if (filter === 'TODOS') return true;
  if (filter === 'EN_PROGRESO') return status === 'EN_PROGRESO';
  if (filter === 'EN_REVISION') return status === 'EN_REVISION';
  if (filter === 'CUMPLIDOS') return status === 'CUMPLIDO' || status === 'APROBADO';
  return status === 'OBSERVADO' || status === 'RECHAZADO' || status === 'ATRASADO';
}

export const CommitmentsListScreen: React.FC<Props> = ({ navigation }) => {
  const { isCoordinator, pendingReviewCount } = useAuth();
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const notifications = useMemo(
    () =>
      buildEvidenceNotifications(commitments, {
        isCoordinator,
        pendingReviewCount,
      }),
    [commitments, isCoordinator, pendingReviewCount],
  );

  const fetchCommitments = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMessage(null);

    try {
      const data = await commitmentsService.listCommitments();
      setCommitments(data);
    } catch (error) {
      const parsed = parseApiError(error);
      setErrorMessage(parsed.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCommitments(commitments.length > 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fetchCommitments]),
  );

  const metrics = useMemo(() => {
    const total = commitments.length;
    const inProgress = commitments.filter((c) => c.status === 'EN_PROGRESO').length;
    const inReview = commitments.filter((c) => c.status === 'EN_REVISION').length;
    const completed = commitments.filter(
      (c) => c.status === 'CUMPLIDO' || c.status === 'APROBADO',
    ).length;
    return { total, inProgress, inReview, completed };
  }, [commitments]);

  const filteredCommitments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return commitments.filter((item) => {
      const statusOk = matchesFilter(item.status, selectedFilter);
      if (!statusOk) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
    });
  }, [commitments, selectedFilter, searchQuery]);

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {/* Tarjetas resumen */}
      <View style={styles.metricsRow}>
        <MetricCard
          label="Asignados"
          value={metrics.total}
          accentColor={COLORS.burgundy}
          accentBg="#FDF2F5"
          iconName="clipboard-outline"
          active={selectedFilter === 'TODOS'}
          onPress={() => setSelectedFilter('TODOS')}
        />
        <MetricCard
          label="En progreso"
          value={metrics.inProgress}
          accentColor={COLORS.progressText}
          accentBg={COLORS.progressBg}
          iconName="trending-up"
          active={selectedFilter === 'EN_PROGRESO'}
          onPress={() => setSelectedFilter('EN_PROGRESO')}
        />
        <MetricCard
          label="En revisión"
          value={metrics.inReview}
          accentColor={COLORS.reviewText}
          accentBg={COLORS.reviewBg}
          iconName="time-outline"
          active={selectedFilter === 'EN_REVISION'}
          onPress={() => setSelectedFilter('EN_REVISION')}
        />
        <MetricCard
          label="Cumplidos"
          value={metrics.completed}
          accentColor={COLORS.successText}
          accentBg={COLORS.successBg}
          iconName="checkmark-circle-outline"
          active={selectedFilter === 'CUMPLIDOS'}
          onPress={() => setSelectedFilter('CUMPLIDOS')}
        />
      </View>

      {/* Barra de búsqueda */}
      <View style={[styles.searchBox, SHADOWS.subtle]}>
        <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar por título o código SGR..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filtros rápidos tipo chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        {FILTER_CHIPS.map((chip) => {
          const isActive = selectedFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              onPress={() => setSelectedFilter(chip.key)}
              activeOpacity={0.8}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {errorMessage ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={20} color={COLORS.dangerText} />
          <View style={styles.errorTexts}>
            <Text style={styles.errorTitle}>No se pudieron actualizar los compromisos</Text>
            <Text style={styles.errorBody}>{errorMessage}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.sectionTitleRow}>
        <Text style={styles.sectionTitle}>Compromisos de tu Delegación</Text>
        <Text style={styles.sectionCount}>
          {filteredCommitments.length}{' '}
          {filteredCommitments.length === 1 ? 'resultado' : 'resultados'}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Mis Compromisos"
        rightAction={
          <TouchableOpacity
            onPress={() => setNotificationsOpen(true)}
            activeOpacity={0.8}
            style={styles.bellBtn}
            accessibilityLabel="Ver notificaciones de evidencias"
          >
            <Ionicons
              name={notifications.length > 0 ? 'notifications' : 'notifications-outline'}
              size={18}
              color={COLORS.textInverse}
            />
            {notifications.length > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {notifications.length > 9 ? '9+' : notifications.length}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        }
      />

      {loading && commitments.length === 0 ? (
        <LoadingState message="Cargando tus compromisos asignados..." />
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
              onRefresh={() => fetchCommitments(true)}
              colors={[COLORS.burgundy]}
              tintColor={COLORS.burgundy}
            />
          }
          renderItem={({ item }) => (
            <CommitmentCard
              commitment={item}
              onPress={() =>
                navigation.navigate('CommitmentDetail', {
                  commitmentId: item.id,
                  initialCommitment: item,
                })
              }
              onUploadPress={() =>
                navigation.navigate('SubmitEvidence', {
                  commitment: item,
                })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              iconName="folder-open-outline"
              title="Sin compromisos para mostrar"
              description={
                searchQuery || selectedFilter !== 'TODOS'
                  ? 'No encontramos compromisos que coincidan con los filtros seleccionados.'
                  : 'Aún no tienes compromisos asignados en tu delegación municipal.'
              }
              actionLabel={
                searchQuery || selectedFilter !== 'TODOS'
                  ? 'Limpiar filtros'
                  : 'Actualizar listado'
              }
              onActionPress={() => {
                if (searchQuery || selectedFilter !== 'TODOS') {
                  setSearchQuery('');
                  setSelectedFilter('TODOS');
                } else {
                  fetchCommitments(true);
                }
              }}
            />
          }
        />
      )}

      <NotificationsModal
        visible={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onSelectCommitment={(commitment) =>
          navigation.navigate('CommitmentDetail', {
            commitmentId: commitment.id,
            initialCommitment: commitment,
          })
        }
      />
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
  listHeader: {
    gap: 14,
    marginBottom: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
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
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorTexts: {
    flex: 1,
    gap: 2,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.dangerText,
  },
  errorBody: {
    fontSize: 12,
    color: COLORS.dangerText,
    lineHeight: 17,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  separator: {
    height: 12,
  },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#F59E0B',
    borderWidth: 1.5,
    borderColor: '#8F1132',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
});
