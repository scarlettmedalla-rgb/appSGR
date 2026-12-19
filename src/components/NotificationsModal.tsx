import { evidenceStage } from '../utils/evidenceFlow';
import React from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Commitment } from '../types/sgr';
import { COLORS, RADII, SPACING } from '../theme/theme';
import { formatDateShort, getDueDateUrgency } from '../utils/formatters';

export interface EvidenceNotificationItem {
  id: string;
  type: 'OBSERVED' | 'OVERDUE' | 'DUE_SOON' | 'PENDING_UPLOAD' | 'COORDINATOR_REVIEW';
  title: string;
  message: string;
  tag: string;
  commitment?: Commitment;
}

export function buildEvidenceNotifications(
  commitments: Commitment[],
  options?: { isCoordinator?: boolean; pendingReviewCount?: number },
): EvidenceNotificationItem[] {
  const items: EvidenceNotificationItem[] = [];

  if (options?.isCoordinator && (options.pendingReviewCount ?? 0) > 0) {
    const count = options.pendingReviewCount ?? 0;
    items.push({
      id: 'notif-coord-review',
      type: 'COORDINATOR_REVIEW',
      title:
        count === 1
          ? '1 evidencia pendiente por revisar'
          : `${count} evidencias pendientes por revisar`,
      message:
        'Funcionarios de tu delegación enviaron respaldos que esperan tu aprobación u observación.',
      tag: 'Bandeja Coordinador',
    });
  }

  commitments.forEach((c) => {
    if (evidenceStage(c).mode !== 'work') return;

    const urgency = getDueDateUrgency(c.dueDate);

    if (c.status === 'OBSERVADO') {
      items.push({
        id: `notif-obs-${c.id}`,
        type: 'OBSERVED',
        title: `Requiere nueva evidencia · ${c.code}`,
        message: `"${c.title}" fue observado. Sube el respaldo corregido para continuar su validación.`,
        tag: 'Observado',
        commitment: c,
      });
      return;
    }

    if (c.status === 'ATRASADO' || urgency.level === 'overdue') {
      items.push({
        id: `notif-over-${c.id}`,
        type: 'OVERDUE',
        title: `Fecha límite vencida · ${c.code}`,
        message: `"${c.title}" (${urgency.label}). Revisa el folio y registra la gestión pendiente.`,
        tag: urgency.label,
        commitment: c,
      });
      return;
    }

    if (c.status !== 'EN_REVISION' && (urgency.level === 'urgent' || urgency.level === 'soon')) {
      items.push({
        id: `notif-soon-${c.id}`,
        type: 'DUE_SOON',
        title: `Subir evidencia pronto · ${c.code}`,
        message: `"${c.title}" tiene fecha límite el ${formatDateShort(c.dueDate)} (${urgency.label}).`,
        tag: urgency.label,
        commitment: c,
      });
      return;
    }

    if (c.status === 'EN_PROGRESO') {
      items.push({
        id: `notif-prog-${c.id}`,
        type: 'PENDING_UPLOAD',
        title: `Registrar avance del periodo · ${c.code}`,
        message: `"${c.title}" lleva ${c.currentProgress}/${c.targetGoal} ${c.unitLabel}. Recuerda respaldar tus avances con evidencia.`,
        tag: `Límite ${formatDateShort(c.dueDate)}`,
        commitment: c,
      });
    }
  });

  return items;
}

interface NotificationsModalProps {
  visible: boolean;
  notifications: EvidenceNotificationItem[];
  onClose: () => void;
  onSelectCommitment: (commitment: Commitment) => void;
  onOpenReviewQueue?: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  visible,
  notifications,
  onClose,
  onSelectCommitment,
  onOpenReviewQueue,
}) => {
  const getVisualStyle = (type: EvidenceNotificationItem['type']) => {
    switch (type) {
      case 'OBSERVED':
      case 'OVERDUE':
        return {
          icon: 'alert-circle' as const,
          iconColor: COLORS.dangerText,
          iconBg: COLORS.dangerBg,
          tagBg: COLORS.dangerBg,
          tagColor: COLORS.dangerText,
        };
      case 'DUE_SOON':
        return {
          icon: 'time' as const,
          iconColor: COLORS.reviewText,
          iconBg: COLORS.reviewBg,
          tagBg: COLORS.reviewBg,
          tagColor: COLORS.reviewText,
        };
      case 'COORDINATOR_REVIEW':
        return {
          icon: 'checkmark-done-circle' as const,
          iconColor: COLORS.burgundy,
          iconBg: '#FDF2F5',
          tagBg: '#FDF2F5',
          tagColor: COLORS.burgundy,
        };
      default:
        return {
          icon: 'camera' as const,
          iconColor: COLORS.progressText,
          iconBg: COLORS.progressBg,
          tagBg: COLORS.progressBg,
          tagColor: COLORS.progressText,
        };
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.bellCircle}>
                <Ionicons name="notifications" size={18} color={COLORS.burgundy} />
              </View>
              <View>
                <Text style={styles.title}>Notificaciones de Evidencias</Text>
                <Text style={styles.subtitle}>
                  {notifications.length === 0
                    ? 'Todo al día en este periodo'
                    : `${notifications.length} ${
                        notifications.length === 1 ? 'aviso pendiente' : 'avisos pendientes'
                      }`}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Cerrar notificaciones"
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {notifications.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="checkmark-circle" size={44} color={COLORS.successSolid} />
              <Text style={styles.emptyTitle}>¡Excelente trabajo!</Text>
              <Text style={styles.emptyBody}>
                No tienes alertas pendientes de subida de evidencia por el momento.
              </Text>
            </View>
          ) : (
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item }) => {
                const visual = getVisualStyle(item.type);
                return (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    style={styles.itemCard}
                    onPress={() => {
                      onClose();
                      if (item.type === 'COORDINATOR_REVIEW') {
                        onOpenReviewQueue?.();
                      } else if (item.commitment) {
                        onSelectCommitment(item.commitment);
                      }
                    }}
                  >
                    <View style={[styles.itemIconWrap, { backgroundColor: visual.iconBg }]}>
                      <Ionicons name={visual.icon} size={20} color={visual.iconColor} />
                    </View>

                    <View style={styles.itemBody}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                      </View>
                      <Text style={styles.itemMessage} numberOfLines={3}>
                        {item.message}
                      </Text>
                      <View style={styles.itemFooter}>
                        <View style={[styles.tagPill, { backgroundColor: visual.tagBg }]}>
                          <Text style={[styles.tagText, { color: visual.tagColor }]}>
                            {item.tag}
                          </Text>
                        </View>
                        <View style={styles.ctaRow}>
                          <Text style={styles.ctaText}>
                            {item.type === 'COORDINATOR_REVIEW'
                              ? 'Ir a revisar'
                              : 'Ir al compromiso'}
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
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    paddingBottom: 28,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  bellCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 12,
  },
  separator: {
    height: 10,
  },
  itemCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.background,
    borderRadius: RADII.card,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  itemIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  itemBody: {
    flex: 1,
    gap: 5,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  itemMessage: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 17.5,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 8,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
});
