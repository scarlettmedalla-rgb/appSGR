import React, { useCallback, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommitmentsStackParamList } from '../navigation/types';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { Commitment } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { formatDateShort, formatDateTime } from '../utils/formatters';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';
import { PrimaryGradientButton } from '../components/PrimaryGradientButton';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';

type Props = NativeStackScreenProps<CommitmentsStackParamList, 'CommitmentDetail'>;

export const CommitmentDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { commitmentId, initialCommitment } = route.params;
  const insets = useSafeAreaInsets();

  const [commitment, setCommitment] = useState<Commitment | null>(
    initialCommitment ?? null,
  );
  const [loading, setLoading] = useState(!initialCommitment);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (!commitment) {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const fresh = await commitmentsService.getCommitmentDetail(commitmentId);
        setCommitment(fresh);
      } catch (error) {
        const parsed = parseApiError(error);
        setErrorMessage(parsed.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commitmentId],
  );

  useFocusEffect(
    useCallback(() => {
      loadDetail(Boolean(commitment));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadDetail]),
  );

  const openAttachment = async (url?: string) => {
    if (!url) return;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      try {
        await WebBrowser.openBrowserAsync(url);
      } catch {
        Alert.alert('No se pudo abrir el archivo', 'Intenta nuevamente más tarde.');
      }
    } else {
      Alert.alert(
        'Archivo adjunto local',
        'Esta evidencia fue adjuntada desde el dispositivo durante la sesión actual.',
      );
    }
  };

  const canRegisterEvidence =
    commitment &&
    commitment.status !== 'CUMPLIDO' &&
    commitment.status !== 'APROBADO';

  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Detalle del Compromiso"
        subtitle={commitment?.code || 'Seguimiento SGR'}
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {loading && !commitment ? (
        <LoadingState message="Cargando detalle del compromiso..." />
      ) : !commitment ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            iconName="alert-circle-outline"
            title="No pudimos cargar este compromiso"
            description={errorMessage || 'Verifica tu conexión e intenta nuevamente.'}
            actionLabel="Reintentar"
            onActionPress={() => loadDetail(false)}
          />
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: canRegisterEvidence ? 110 : 32 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadDetail(true)}
                colors={[COLORS.burgundy]}
                tintColor={COLORS.burgundy}
              />
            }
          >
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Tarjeta principal de encabezado y descripción */}
            <View style={[styles.card, SHADOWS.card]}>
              <View style={styles.topMetaRow}>
                <Text style={styles.codeBadge}>{commitment.code}</Text>
                <StatusBadge status={commitment.status} />
              </View>

              <Text style={styles.title}>{commitment.title}</Text>
              <Text style={styles.description}>{commitment.description}</Text>

              <View style={styles.divider} />

              <View style={styles.detailsList}>
                <View style={styles.detailItem}>
                  <View style={styles.detailIconWrap}>
                    <Ionicons name="business-outline" size={16} color={COLORS.burgundy} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>Delegación municipal</Text>
                    <Text style={styles.detailValue}>{commitment.delegationName}</Text>
                  </View>
                </View>

                <View style={styles.detailItem}>
                  <View style={styles.detailIconWrap}>
                    <Ionicons name="person-outline" size={16} color={COLORS.burgundy} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>Responsable asignado</Text>
                    <Text style={styles.detailValue}>{commitment.responsibleName}</Text>
                  </View>
                </View>

                <View style={styles.detailItem}>
                  <View style={styles.detailIconWrap}>
                    <Ionicons name="calendar-outline" size={16} color={COLORS.burgundy} />
                  </View>
                  <View style={styles.detailTextWrap}>
                    <Text style={styles.detailLabel}>Fecha límite</Text>
                    <Text style={styles.detailValue}>
                      {formatDateShort(commitment.dueDate)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Tarjeta Meta vs Avance actual */}
            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.sectionHeading}>Meta vs. Avance Actual</Text>
              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Avance actual</Text>
                  <Text style={styles.kpiValue}>{commitment.currentProgress}</Text>
                  <Text style={styles.kpiUnit}>{commitment.unitLabel}</Text>
                </View>
                <View style={styles.kpiSeparator} />
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Meta comprometida</Text>
                  <Text style={styles.kpiValue}>{commitment.targetGoal}</Text>
                  <Text style={styles.kpiUnit}>{commitment.unitLabel}</Text>
                </View>
              </View>

              <ProgressBar
                current={commitment.currentProgress}
                target={commitment.targetGoal}
                unitLabel={commitment.unitLabel}
                status={commitment.status}
              />
            </View>

            {/* Historial cronológico */}
            <View style={[styles.card, SHADOWS.card]}>
              <Text style={styles.sectionHeading}>
                Historial de Acciones y Observaciones
              </Text>

              {commitment.history.length === 0 ? (
                <Text style={styles.emptyHistoryText}>
                  Aún no existen acciones ni observaciones registradas para este compromiso.
                </Text>
              ) : (
                <View style={styles.timeline}>
                  {commitment.history.map((entry, index) => {
                    const isLast = index === commitment.history.length - 1;
                    const isObservation =
                      entry.statusResult === 'OBSERVADO' ||
                      entry.statusResult === 'RECHAZADO';

                    return (
                      <View key={entry.id} style={styles.timelineItem}>
                        <View style={styles.timelineAxis}>
                          <View
                            style={[
                              styles.timelineDot,
                              isObservation && styles.timelineDotDanger,
                            ]}
                          />
                          {!isLast ? <View style={styles.timelineLine} /> : null}
                        </View>

                        <View style={styles.timelineBody}>
                          <View style={styles.timelineHeader}>
                            <Text style={styles.timelineAction}>{entry.action}</Text>
                            {entry.statusResult ? (
                              <StatusBadge status={entry.statusResult} compact />
                            ) : null}
                          </View>

                          <Text style={styles.timelineMeta}>
                            {entry.actorName}
                            {entry.actorRole ? ` (${entry.actorRole})` : ''} •{' '}
                            {formatDateTime(entry.date)}
                          </Text>

                          {entry.progressAdded ? (
                            <View style={styles.deltaPill}>
                              <Text style={styles.deltaPillText}>
                                +{entry.progressAdded} {commitment.unitLabel} reportados
                              </Text>
                            </View>
                          ) : null}

                          {entry.comment ? (
                            <View
                              style={[
                                styles.commentBox,
                                isObservation && styles.commentBoxObservation,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.commentText,
                                  isObservation && styles.commentTextObservation,
                                ]}
                              >
                                {entry.comment}
                              </Text>
                            </View>
                          ) : null}

                          {entry.attachmentUrl ? (
                            <TouchableOpacity
                              onPress={() => openAttachment(entry.attachmentUrl)}
                              style={styles.attachmentLink}
                              activeOpacity={0.75}
                            >
                              <Ionicons
                                name={
                                  entry.attachmentType === 'pdf'
                                    ? 'document-text-outline'
                                    : 'image-outline'
                                }
                                size={15}
                                color={COLORS.burgundy}
                              />
                              <Text style={styles.attachmentLinkText} numberOfLines={1}>
                                {entry.attachmentName || 'Ver evidencia adjunta'}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>

          {canRegisterEvidence ? (
            <View
              style={[
                styles.floatingFooter,
                { paddingBottom: Math.max(insets.bottom, 12) },
              ]}
            >
              <PrimaryGradientButton
                title="Registrar Avance y Evidencia"
                iconName="cloud-upload-outline"
                iconPosition="left"
                onPress={() =>
                  navigation.navigate('SubmitEvidence', {
                    commitment,
                  })
                }
              />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    padding: 12,
    borderRadius: RADII.md,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.dangerText,
    fontSize: 12.5,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeBadge: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.burgundy,
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 24,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  detailsList: {
    gap: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detailIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  kpiBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  kpiSeparator: {
    width: 1,
    height: 44,
    backgroundColor: COLORS.border,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  kpiUnit: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  emptyHistoryText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  timeline: {
    gap: 4,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineAxis: {
    alignItems: 'center',
    width: 16,
  },
  timelineDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.burgundy,
    marginTop: 4,
  },
  timelineDotDanger: {
    backgroundColor: COLORS.dangerSolid,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.border,
    marginVertical: 4,
  },
  timelineBody: {
    flex: 1,
    paddingBottom: 16,
    gap: 6,
  },
  timelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  timelineAction: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  timelineMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  deltaPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.progressBg,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  deltaPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.progressText,
  },
  commentBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.sm,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.border,
  },
  commentBoxObservation: {
    backgroundColor: COLORS.dangerBg,
    borderLeftColor: COLORS.dangerSolid,
  },
  commentText: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  commentTextObservation: {
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  attachmentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#FDF2F5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  attachmentLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
    maxWidth: 220,
  },
  floatingFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(246, 247, 249, 0.96)',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingHorizontal: SPACING.lg,
    paddingTop: 12,
  },
});
