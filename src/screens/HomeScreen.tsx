import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { Commitment } from '../types/sgr';
import { COLORS, FONTS, GRADIENTS, RADII, SHADOWS, SPACING } from '../theme/theme';
import {
  computeProgressPercent,
  formatDateShort,
  getCurrentPeriodInfo,
  getDueDateUrgency,
  getGreetingMeta,
  getShortFullName,
} from '../utils/formatters';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';
import {
  buildEvidenceNotifications,
  NotificationsModal,
} from '../components/NotificationsModal';

const LOGO_WHITE = require('../../assets/logo-laserena-blanco.png');

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, isCoordinator, pendingReviewCount, setPendingReviewCount } = useAuth();

  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const periodInfo = useMemo(() => getCurrentPeriodInfo(), []);
  const greetingMeta = useMemo(() => getGreetingMeta(), []);
  const displayName = useMemo(() => getShortFullName(user?.fullName), [user?.fullName]);

  const loadHomeData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const list = await commitmentsService.listCommitments();
        setCommitments(list);

        if (isCoordinator) {
          try {
            const pending = await commitmentsService.listPendingEvidences();
            setPendingReviewCount(pending.length);
          } catch {
            // No bloquear el inicio si falla el contador secundario
          }
        }
      } catch (error) {
        const parsed = parseApiError(error);
        setErrorMessage(parsed.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isCoordinator, setPendingReviewCount],
  );

  useFocusEffect(
    useCallback(() => {
      loadHomeData(commitments.length > 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadHomeData]),
  );

  const stats = useMemo(() => {
    const total = commitments.length;
    const completed = commitments.filter(
      (c) => c.status === 'CUMPLIDO' || c.status === 'APROBADO',
    ).length;
    const inProgress = commitments.filter((c) => c.status === 'EN_PROGRESO').length;
    const inReview = commitments.filter((c) => c.status === 'EN_REVISION').length;
    const needsAttention = commitments.filter(
      (c) =>
        c.status === 'OBSERVADO' ||
        c.status === 'RECHAZADO' ||
        c.status === 'ATRASADO',
    ).length;

    const avgPercent =
      total > 0
        ? Math.round(
            commitments.reduce(
              (acc, item) =>
                acc + computeProgressPercent(item.currentProgress, item.targetGoal),
              0,
            ) / total,
          )
        : 0;

    return { total, completed, inProgress, inReview, needsAttention, avgPercent };
  }, [commitments]);

  const notifications = useMemo(
    () =>
      buildEvidenceNotifications(commitments, {
        isCoordinator,
        pendingReviewCount,
      }),
    [commitments, isCoordinator, pendingReviewCount],
  );

  const upcomingCommitments = useMemo(() => {
    const active = commitments.filter(
      (c) => c.status !== 'CUMPLIDO' && c.status !== 'APROBADO',
    );
    return [...active].sort((a, b) => {
      const priorityA =
        a.status === 'OBSERVADO' || a.status === 'RECHAZADO' || a.status === 'ATRASADO'
          ? 0
          : 1;
      const priorityB =
        b.status === 'OBSERVADO' || b.status === 'RECHAZADO' || b.status === 'ATRASADO'
          ? 0
          : 1;
      if (priorityA !== priorityB) return priorityA - priorityB;

      const timeA = new Date(a.dueDate || '2099-12-31').getTime();
      const timeB = new Date(b.dueDate || '2099-12-31').getTime();
      return timeA - timeB;
    });
  }, [commitments]);

  const openCommitmentInTab = (commitment: Commitment) => {
    navigation.navigate('CommitmentsTab', {
      screen: 'CommitmentDetail',
      initial: false,
      params: {
        commitmentId: commitment.id,
        initialCommitment: commitment,
      },
    });
  };

  const openQuickEvidenceUpload = () => {
    navigation.navigate('UploadEvidenceTab');
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHomeData(true)}
            colors={[COLORS.burgundy]}
            tintColor={COLORS.burgundy}
          />
        }
      >
        {/* Cabecera minimalista, sobria y elegante — Identidad La Serena */}
        <LinearGradient
          colors={[...GRADIENTS.header]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroHeader, { paddingTop: Math.max(insets.top, 14) + 6 }]}
        >
          {/* Acento sutil en esquina superior derecha */}
          <View style={styles.subtleGlow} pointerEvents="none" />

          {/* Barra superior: Logo blanco + Campanita minimalista */}
          <View style={styles.heroTopRow}>
            <Image
              source={LOGO_WHITE}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Logo Ilustre Municipalidad de La Serena"
            />

            <TouchableOpacity
              onPress={() => setNotificationsOpen(true)}
              activeOpacity={0.78}
              style={styles.bellButton}
              accessibilityRole="button"
              accessibilityLabel="Ver notificaciones de evidencias"
            >
              <Ionicons
                name="notifications-outline"
                size={21}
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
          </View>

          {/* Bloque tipográfico editorial: limpio, sin íconos innecesarios ni cajas recargadas */}
          <View style={styles.welcomeBlock}>
            <Text style={styles.welcomeEyebrow}>{greetingMeta.timeGreeting}</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {displayName}
            </Text>

            <View style={styles.delegationRow}>
              <Ionicons
                name="location-outline"
                size={14}
                color="rgba(255, 255, 255, 0.80)"
              />
              <Text style={styles.delegationText} numberOfLines={1}>
                {user?.delegationName || 'Ilustre Municipalidad de La Serena'}
              </Text>
              <View style={styles.roleChip}>
                <Text style={styles.roleChipText}>
                  {user?.roleLabel || (isCoordinator ? 'Coordinador' : 'Funcionario')}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Cuerpo principal */}
        <View style={styles.body}>
          {/* Tarjeta principal: Periodo Actual + Avance General */}
          <View style={[styles.periodCard, SHADOWS.card]}>
            <View style={styles.periodHeaderRow}>
              <View style={styles.periodLeft}>
                <Text style={styles.periodEyebrow}>PERIODO ACTUAL</Text>
                <Text style={styles.periodTitle}>
                  {periodInfo.monthYear} · {periodInfo.quarterLabel}
                </Text>
              </View>
              <View style={styles.periodIconBox}>
                <Ionicons name="calendar-outline" size={18} color={COLORS.burgundy} />
              </View>
            </View>

            <View style={styles.progressNumberRow}>
              <View style={styles.percentHeadline}>
                <Text style={styles.percentBig}>{stats.avgPercent}%</Text>
                <Text style={styles.percentCaption}>avance medio</Text>
              </View>
              <Text style={styles.completedFraction}>
                {stats.completed}/{stats.total} cumplidos
              </Text>
            </View>

            <View style={styles.globalBarTrack}>
              <LinearGradient
                colors={[...GRADIENTS.primaryButton]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.globalBarFill,
                  { width: `${stats.avgPercent}%` },
                ]}
              />
            </View>

            <View style={styles.statsStrip}>
              <TouchableOpacity
                style={styles.statCell}
                onPress={() => navigation.navigate('CommitmentsTab')}
                activeOpacity={0.75}
              >
                <Text style={styles.statNumber}>{stats.total}</Text>
                <Text style={styles.statLabel}>Asignados</Text>
              </TouchableOpacity>

              <View style={styles.statHairline} />

              <TouchableOpacity
                style={styles.statCell}
                onPress={() => navigation.navigate('CommitmentsTab')}
                activeOpacity={0.75}
              >
                <Text style={[styles.statNumber, { color: COLORS.progressText }]}>
                  {stats.inProgress}
                </Text>
                <Text style={styles.statLabel}>En progreso</Text>
              </TouchableOpacity>

              <View style={styles.statHairline} />

              <TouchableOpacity
                style={styles.statCell}
                onPress={() => navigation.navigate('CommitmentsTab')}
                activeOpacity={0.75}
              >
                <Text style={[styles.statNumber, { color: COLORS.reviewText }]}>
                  {stats.inReview}
                </Text>
                <Text style={styles.statLabel}>En revisión</Text>
              </TouchableOpacity>

              <View style={styles.statHairline} />

              <TouchableOpacity
                style={styles.statCell}
                onPress={() => navigation.navigate('CommitmentsTab')}
                activeOpacity={0.75}
              >
                <Text style={[styles.statNumber, { color: COLORS.successText }]}>
                  {stats.completed}
                </Text>
                <Text style={styles.statLabel}>Cumplidos</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Aviso sobrio de evidencias pendientes */}
          {notifications.length > 0 ? (
            <TouchableOpacity
              onPress={() => setNotificationsOpen(true)}
              activeOpacity={0.82}
              style={[styles.noticeCard, SHADOWS.subtle]}
            >
              <View style={styles.noticeIconWrap}>
                <Ionicons
                  name="notifications-outline"
                  size={19}
                  color={COLORS.burgundy}
                />
              </View>
              <View style={styles.noticeTextWrap}>
                <Text style={styles.noticeTitle}>
                  {notifications.length === 1
                    ? '1 aviso de evidencia pendiente'
                    : `${notifications.length} avisos de evidencia pendientes`}
                </Text>
                <Text style={styles.noticeSub} numberOfLines={1}>
                  Revisa qué respaldos debes cargar en este periodo
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}

          {/* Accesos rápidos limpios */}
          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              onPress={openQuickEvidenceUpload}
              activeOpacity={0.84}
              style={[styles.quickActionCard, SHADOWS.subtle]}
            >
              <LinearGradient
                colors={[...GRADIENTS.primaryButton]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.quickIconPrimary}
              >
                <Ionicons name="camera-outline" size={20} color={COLORS.textInverse} />
              </LinearGradient>
              <Text style={styles.quickActionTitle}>Subir Evidencia</Text>
              <Text style={styles.quickActionSub}>Foto, galería o PDF</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('CommitmentsTab')}
              activeOpacity={0.84}
              style={[styles.quickActionCard, SHADOWS.subtle]}
            >
              <View style={styles.quickIconSecondary}>
                <Ionicons name="clipboard-outline" size={20} color={COLORS.burgundy} />
              </View>
              <Text style={styles.quickActionTitle}>Mis Compromisos</Text>
              <Text style={styles.quickActionSub}>Ver lista y filtros</Text>
            </TouchableOpacity>
          </View>

          {/* Acceso a Resumen de Delegación (solo Coordinador) */}
          {isCoordinator ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('DelegationSummary')}
              activeOpacity={0.84}
              style={[styles.coordinatorCard, SHADOWS.subtle]}
            >
              <View style={styles.quickIconSecondary}>
                <Ionicons name="bar-chart-outline" size={20} color={COLORS.burgundy} />
              </View>
              <View style={styles.coordinatorTexts}>
                <Text style={styles.quickActionTitle}>Resumen de Delegación</Text>
                <Text style={styles.quickActionSub}>
                  Cumplimiento consolidado y estado del equipo
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Sección: Compromisos con fecha límite */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleBlock}>
              <Text style={styles.sectionTitle}>Compromisos a fecha límite</Text>
              <Text style={styles.sectionSubtitle}>
                Abre un folio para ver el siguiente paso.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('CommitmentsTab')}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>Ver todos</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.burgundy} />
            </TouchableOpacity>
          </View>

          {loading && commitments.length === 0 ? (
            <LoadingState message="Cargando tu resumen SGR..." />
          ) : upcomingCommitments.length === 0 ? (
            <EmptyState
              iconName="checkmark-done-circle-outline"
              title="Todo al día en este periodo"
              description="No tienes compromisos próximos a vencer por el momento."
              actionLabel="Ver todos los compromisos"
              onActionPress={() => navigation.navigate('CommitmentsTab')}
            />
          ) : (
            <View style={styles.deadlineList}>
              {upcomingCommitments.map((item) => {
                const urgency = getDueDateUrgency(item.dueDate);
                const isDanger =
                  urgency.level === 'overdue' ||
                  item.status === 'OBSERVADO' ||
                  item.status === 'RECHAZADO' ||
                  item.status === 'ATRASADO';
                const isAmber = urgency.level === 'urgent' || urgency.level === 'soon';

                const accentColor = isDanger
                  ? COLORS.dangerSolid
                  : isAmber
                    ? COLORS.reviewSolid
                    : COLORS.progressSolid;
                const urgencyBg = isDanger
                  ? COLORS.dangerBg
                  : isAmber
                    ? COLORS.reviewBg
                    : COLORS.progressBg;
                const urgencyColor = isDanger
                  ? COLORS.dangerText
                  : isAmber
                    ? COLORS.reviewText
                    : COLORS.progressText;

                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => openCommitmentInTab(item)}
                    activeOpacity={0.85}
                    style={[styles.deadlineCard, SHADOWS.card]}
                    accessibilityRole="button"
                  >
                    <View style={[styles.cardAccentBar, { backgroundColor: accentColor }]} />

                    <View style={styles.deadlineCardBody}>
                      <View style={styles.deadlineCardTop}>
                        <View style={styles.deadlineLeftTags}>
                          <Text style={styles.deadlineCode}>{item.code}</Text>
                          <View style={[styles.urgencyPill, { backgroundColor: urgencyBg }]}>
                            <Text style={[styles.urgencyText, { color: urgencyColor }]}>
                              {urgency.label}
                            </Text>
                          </View>
                        </View>
                        <StatusBadge status={item.status} compact />
                      </View>

                      <Text style={styles.deadlineTitle} numberOfLines={2}>
                        {item.title}
                      </Text>

                      <ProgressBar
                        current={item.currentProgress}
                        target={item.targetGoal}
                        unitLabel={item.unitLabel}
                        status={item.status}
                      />

                      <View style={styles.deadlineFooter}>
                        <View style={styles.deadlineDateWrap}>
                          <Ionicons
                            name="calendar-outline"
                            size={13}
                            color={COLORS.textMuted}
                          />
                          <Text style={styles.deadlineDateText}>
                            Límite: {formatDateShort(item.dueDate)}
                          </Text>
                        </View>

                        <View style={styles.deadlineActionLink}>
                          <Text style={styles.deadlineActionText}>
                            Ver folio
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={14}
                            color={COLORS.burgundy}
                          />
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <NotificationsModal
        visible={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onSelectCommitment={openCommitmentInTab}
        onOpenReviewQueue={() => navigation.navigate('ReviewTab')}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 34,
  },
  heroHeader: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: 40,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    gap: 18,
    overflow: 'hidden',
  },
  subtleGlow: {
    position: 'absolute',
    top: -60,
    right: -45,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logo: {
    width: 114,
    height: 30,
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: COLORS.burgundy,
    fontSize: 9.5,
    fontFamily: FONTS.uiBold,
  },
  welcomeBlock: {
    gap: 4,
  },
  welcomeEyebrow: {
    color: 'rgba(255, 255, 255, 0.80)',
    fontSize: 13.5,
    fontFamily: FONTS.uiMedium,
    letterSpacing: 0.15,
  },
  userName: {
    color: COLORS.textInverse,
    fontSize: 25,
    fontFamily: FONTS.displayBold,
    letterSpacing: -0.4,
    lineHeight: 31,
  },
  delegationRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  delegationText: {
    color: 'rgba(255, 255, 255, 0.90)',
    fontSize: 12.5,
    fontFamily: FONTS.uiMedium,
    flexShrink: 1,
  },
  roleChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: RADII.pill,
  },
  roleChipText: {
    color: COLORS.textInverse,
    fontSize: 10.5,
    fontFamily: FONTS.uiSemiBold,
  },
  body: {
    paddingHorizontal: SPACING.lg,
    marginTop: -24,
    gap: 14,
  },
  periodCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 14,
  },
  periodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  periodLeft: {
    flex: 1,
    gap: 2,
  },
  periodEyebrow: {
    fontSize: 10.5,
    fontFamily: FONTS.uiBold,
    color: COLORS.burgundy,
    letterSpacing: 0.9,
  },
  periodTitle: {
    fontSize: 14,
    fontFamily: FONTS.uiSemiBold,
    color: COLORS.textPrimary,
  },
  periodIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressNumberRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  percentHeadline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
  },
  percentBig: {
    fontSize: 30,
    fontFamily: FONTS.displayExtraBold,
    color: COLORS.textPrimary,
    letterSpacing: -0.8,
  },
  percentCaption: {
    fontSize: 12.5,
    fontFamily: FONTS.uiMedium,
    color: COLORS.textMuted,
  },
  completedFraction: {
    fontSize: 12,
    fontFamily: FONTS.uiSemiBold,
    color: COLORS.textSecondary,
  },
  globalBarTrack: {
    height: 8,
    borderRadius: RADII.pill,
    backgroundColor: '#EEF0F4',
    overflow: 'hidden',
  },
  globalBarFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    fontSize: 17,
    fontFamily: FONTS.displayBold,
    color: COLORS.textPrimary,
  },
  statLabel: {
    textAlign: 'center',
    fontSize: 10.5,
    fontFamily: FONTS.uiMedium,
    color: COLORS.textMuted,
  },
  statHairline: {
    width: 1,
    height: 26,
    backgroundColor: COLORS.borderLight,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3D6DF',
  },
  noticeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTextWrap: {
    flex: 1,
    gap: 2,
  },
  noticeTitle: {
    fontSize: 13.5,
    fontFamily: FONTS.uiBold,
    color: COLORS.textPrimary,
  },
  noticeSub: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular,
    color: COLORS.textMuted,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 6,
  },
  quickIconPrimary: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickIconSecondary: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickActionTitle: {
    fontSize: 14,
    fontFamily: FONTS.displayBold,
    color: COLORS.textPrimary,
  },
  quickActionSub: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular,
    color: COLORS.textMuted,
  },
  coordinatorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  coordinatorTexts: {
    flex: 1,
    gap: 2,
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
    fontFamily: FONTS.uiSemiBold,
    color: COLORS.dangerText,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  sectionTitleBlock: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.displayBold,
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  seeAllText: {
    fontSize: 12.5,
    fontFamily: FONTS.uiBold,
    color: COLORS.burgundy,
  },
  deadlineList: {
    gap: 12,
  },
  deadlineCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
  },
  cardAccentBar: {
    width: 4,
  },
  deadlineCardBody: {
    flex: 1,
    padding: 14,
    gap: 10,
  },
  deadlineCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  deadlineLeftTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  deadlineCode: {
    fontSize: 12,
    fontFamily: FONTS.displayBold,
    color: COLORS.burgundy,
  },
  urgencyPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  urgencyText: {
    fontSize: 11,
    fontFamily: FONTS.uiSemiBold,
  },
  deadlineTitle: {
    fontSize: 14.5,
    fontFamily: FONTS.displaySemiBold,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  deadlineFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  deadlineDateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  deadlineDateText: {
    fontSize: 12,
    fontFamily: FONTS.uiMedium,
    color: COLORS.textMuted,
  },
  deadlineActionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  deadlineActionText: {
    fontSize: 12,
    fontFamily: FONTS.uiBold,
    color: COLORS.burgundy,
  },
});
