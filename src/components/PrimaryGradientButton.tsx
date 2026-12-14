import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, GRADIENTS, RADII, SHADOWS } from '../theme/theme';

interface PrimaryGradientButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  iconName?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
  colors?: readonly [string, string];
}

export const PrimaryGradientButton: React.FC<PrimaryGradientButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  iconName,
  iconPosition = 'right',
  style,
  colors = GRADIENTS.primaryButton,
}) => {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.86}
      disabled={isDisabled}
      onPress={onPress}
      style={[styles.touchable, SHADOWS.floating, isDisabled && styles.disabled, style]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <LinearGradient
        colors={[colors[0], colors[1]]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.gradient}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.textInverse} size="small" />
        ) : (
          <View style={styles.contentRow}>
            {iconName && iconPosition === 'left' ? (
              <Ionicons name={iconName} size={18} color={COLORS.textInverse} />
            ) : null}
            <Text style={styles.label}>{title}</Text>
            {iconName && iconPosition === 'right' ? (
              <Ionicons name={iconName} size={18} color={COLORS.textInverse} />
            ) : null}
          </View>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  touchable: {
    borderRadius: RADII.md,
    overflow: 'hidden',
    width: '100%',
  },
  disabled: {
    opacity: 0.65,
  },
  gradient: {
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.md,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    color: COLORS.textInverse,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
