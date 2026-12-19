import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, getStatusStyle, RADII } from '../theme/theme';
import { CommitmentStatus } from '../types/sgr';
import { computeProgressPercent } from '../utils/formatters';

interface ProgressBarProps {
  current: number;
  target: number;
  unitLabel?: string;
  status?: CommitmentStatus;
  showNumbers?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  current,
  target,
  unitLabel,
  status = 'EN_PROGRESO',
  showNumbers = true,
}) => {
  const percent = computeProgressPercent(current, target);
  const statusStyle = getStatusStyle(status);

  return (
    <View style={styles.wrapper}>
      {showNumbers ? (
        <View style={styles.labelRow}>
          <Text style={styles.ratioText}>
            {unitLabel === '%' ? 'Avance del folio' : (
              <><Text style={styles.ratioStrong}>{current}</Text> / {target} {unitLabel}</>
            )}
          </Text>
          <Text style={[styles.percentText, { color: statusStyle.color }]}>
            {percent}%
          </Text>
        </View>
      ) : null}

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${percent}%`,
              backgroundColor: statusStyle.barColor,
            },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratioText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  ratioStrong: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  percentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  track: {
    height: 8,
    borderRadius: RADII.pill,
    backgroundColor: '#E8ECF2',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
});
