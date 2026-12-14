import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ReviewStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { PendingEvidence } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { EvidenceReviewCard } from '../components/EvidenceReviewCard';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';

type Props = NativeStackScreenProps<ReviewStackParamList, 'ReviewQueue'>;

export const ReviewQueueScreen: React.FC<Props> = ({ navigation }) => {
  const { setPendingReviewCount } = useAuth();

  const [evidences, setEvidences] = useState<PendingEvidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadQueue = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const list = await commitmentsService.listPendingEvidences();
        setEvidences(list);
        setPendingReviewCount(list.length);
      } catch (error) {
        const parsed = parseApiError(error);
        setErrorMessage(parsed.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [setPendingReviewCount],
  );

  useFocusEffect(
    useCallback(() => {
      loadQueue(evidences.length > 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadQueue]),
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return evidences;
    return evidences.filter(
      (ev) =>
        ev.commitmentTitle.toLowerCase().includes(q) ||
        ev.commitmentCode.toLowerCase().includes(q) ||
        ev.submittedByName.toLowerCase().includes(q),
    );
  }, [evidences, searchQuery]);

  const renderHeader = () => (
    <View style={styles.headerContent}>
      <View style={[styles.summaryBanner, SHADOWS.subtle]}>
        <View style={styles.summaryIconWrap}>
          <Ionicons name="documents-outline" size={22} color={COLORS.reviewText} />
        </View>
        <View style={styles.summaryTexts}>
          <Text style={styles.summaryTitle}>
            {evidences.length}{' '}
            {evidences.length === 1
              ? 'evidencia pendiente de revisión'
              : 'evidencias pendientes de revisión'}
          </Text>
          <Text style={styles.summarySub}>
            Solo se muestran registros enviados por funcionarios de tu delegación.
          </Text>
        </View>
      </View>

      <View style={[styles.searchBox, SHADOWS.subtle]}>
        <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Buscar por funcionario, compromiso o código..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {errorMessage ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <InstitutionalHeader title="Bandeja de Revisión" />

      {loading && evidences.length === 0 ? (
        <LoadingState message="Cargando evidencias pendientes..." />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadQueue(true)}
              colors={[COLORS.burgundy]}
              tintColor={COLORS.burgundy}
            />
          }
          renderItem={({ item }) => (
            <EvidenceReviewCard
              evidence={item}
              onPress={() =>
                navigation.navigate('EvidenceReviewDetail', {
                  evidenceId: item.id,
                  initialEvidence: item,
                })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              iconName="checkmark-done-circle-outline"
              title="Bandeja al día"
              description={
                searchQuery
                  ? 'No encontramos evidencias pendientes que coincidan con tu búsqueda.'
                  : 'No hay evidencias pendientes por aprobar o revisar en tu delegación.'
              }
              actionLabel={searchQuery ? 'Limpiar búsqueda' : 'Actualizar bandeja'}
              onActionPress={() => {
                if (searchQuery) {
                  setSearchQuery('');
                } else {
                  loadQueue(true);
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
  headerContent: {
    gap: 12,
    marginBottom: 14,
  },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  summaryIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.reviewBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTexts: {
    flex: 1,
    gap: 2,
  },
  summaryTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summarySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 16,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.dangerText,
  },
  separator: {
    height: 12,
  },
});
