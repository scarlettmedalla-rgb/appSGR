import { evidenceStage } from '../utils/evidenceFlow';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { Commitment } from '../types/sgr';
import { formatDateShort } from '../utils/formatters';
import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';

interface CommitmentCardProps {
  commitment: Commitment;
  onPress: () => void;
  onUploadPress?: () => void;
}

export const CommitmentCard: React.FC<CommitmentCardProps> = ({
  commitment,
  onPress,
  onUploadPress,
}) => {
  const stage = evidenceStage(commitment);
  const canUpload = Boolean(onUploadPress) && stage.mode !== 'locked';

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.card, SHADOWS.card]}
      accessibilityRole="button"
    >
      <View style={styles.topRow}>
        <Text style={styles.code}>{commitment.code}</Text>
        <StatusBadge status={commitment.status} compact />
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {commitment.title}
      </Text>

      <View style={styles.progressSection}>
        <ProgressBar
          current={commitment.currentProgress}
          target={commitment.targetGoal}
          unitLabel={commitment.unitLabel}
          status={commitment.status}
        />
      </View>

      <View style={styles.footerRow}>
        <View style={styles.metaChip}>
          <Ionicons name="calendar-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.metaText}>
            Límite: {formatDateShort(commitment.dueDate)}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {canUpload ? (
            <TouchableOpacity
              onPress={onUploadPress}
              activeOpacity={0.8}
              style={styles.uploadPill}
              accessibilityRole="button"
            >
              <Ionicons name="camera-outline" size={14} color={COLORS.textInverse} />
              <Text style={styles.uploadPillText}>{stage.mode === 'backup' ? 'Adjuntar respaldo' : 'Subir evidencia'}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.arrowRow}>
              <Text style={styles.detailLink}>Ver detalle</Text>
              <Ionicons name="chevron-forward" size={15} color={COLORS.burgundy} />
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  code: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 21,
  },
  progressSection: {
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  uploadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.burgundy,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  uploadPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  arrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
});
