import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { COLORS, GRADIENTS, RADII, SPACING } from '../theme/theme';

const LOGO_WHITE = require('../../assets/logo-laserena-blanco.png');

interface InstitutionalHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
}

export const InstitutionalHeader: React.FC<InstitutionalHeaderProps> = ({
  title,
  subtitle,
  showBack = false,
  onBackPress,
  rightAction,
}) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  return (
    <LinearGradient
      colors={[...GRADIENTS.header]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.container, { paddingTop: Math.max(insets.top, 12) + 8 }]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          {showBack ? (
            <TouchableOpacity
              onPress={onBackPress}
              activeOpacity={0.75}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Volver"
            >
              <Ionicons name="arrow-back" size={20} color={COLORS.textInverse} />
            </TouchableOpacity>
          ) : null}
          <Image
            source={LOGO_WHITE}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Logo Ilustre Municipalidad de La Serena"
          />
        </View>

        <View style={styles.rightGroup}>
          {rightAction}
          {user ? (
            <View style={styles.rolePill}>
              <Ionicons
                name={user.role === 'COORDINADOR' ? 'shield-checkmark' : 'person'}
                size={12}
                color={COLORS.textInverse}
              />
              <Text style={styles.rolePillText} numberOfLines={1}>
                {user.roleLabel || (user.role === 'COORDINADOR' ? 'Coordinador' : 'Funcionario')}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.metaRow}>
        {title ? (
          <View style={styles.titleBlock}>
            <Text style={styles.screenTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.delegationSub} numberOfLines={1}>
              {subtitle || user?.delegationName || 'Sistema de Gestión de Resultados (SGR)'}
            </Text>
          </View>
        ) : (
          <View style={styles.delegationRow}>
            <Ionicons name="location-outline" size={14} color="rgba(255,255,255,0.85)" />
            <Text style={styles.delegationText} numberOfLines={1}>
              {user?.delegationName || 'Ilustre Municipalidad de La Serena'}
            </Text>
          </View>
        )}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 118,
    height: 32,
  },
  rightGroup: {
    maxWidth: '55%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rolePill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  rolePillText: {
    flexShrink: 1,
    color: COLORS.textInverse,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  metaRow: {
    marginTop: 10,
  },
  titleBlock: {
    gap: 2,
  },
  screenTitle: {
    color: COLORS.textInverse,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  delegationSub: {
    color: 'rgba(255, 255, 255, 0.86)',
    fontSize: 12,
    fontWeight: '500',
  },
  delegationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  delegationText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
});
