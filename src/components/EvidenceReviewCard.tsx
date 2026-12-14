import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { PendingEvidence } from '../types/sgr';
import { formatDateTime } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface EvidenceReviewCardProps {
  evidence: PendingEvidence;
  onPress: () => void;
}

export const EvidenceReviewCard: React.FC<EvidenceReviewCardProps> = ({
  evidence,
  onPress,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.card, SHADOWS.card]}
      accessibilityRole="button"
    >
      <View style={styles.headerRow}>
        <Text style={styles.code}>{evidence.commitmentCode}</Text>
        <StatusBadge status="EN_REVISION" compact />
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {evidence.commitmentTitle}
      </Text>

      <View style={styles.infoGrid}>
        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.infoText} numberOfLines={1}>
            {evidence.submittedByName}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="time-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.infoText}>
            {formatDateTime(evidence.submittedAt)}
          </Text>
        </View>
      </View>

      <View style={styles.bottomRow}>
        <View style={styles.progressPill}>
          <Ionicons name="trending-up" size={14} color={COLORS.progressText} />
          <Text style={styles.progressPillText}>
            +{evidence.reportedProgress} {evidence.unitLabel}
          </Text>
        </View>

        <View style={styles.fileChip}>
          <Ionicons
            name={evidence.attachmentType === 'pdf' ? 'document-text-outline' : 'image-outline'}
            size={14}
            color={COLORS.burgundy}
          />
          <Text style={styles.fileChipText}>
            {evidence.attachmentType === 'pdf' ? 'PDF adjunto' : 'Foto adjunta'}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.burgundy} />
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  infoGrid: {
    gap: 5,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 8,
  },
  progressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.progressBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  progressPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.progressText,
  },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  fileChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
});
