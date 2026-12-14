import { Platform, ViewStyle } from 'react-native';
import { CommitmentStatus } from '../types/sgr';

export const COLORS = {
  // Institucional La Serena
  crimson: '#C8104B',
  headerStart: '#B51242',
  burgundy: '#8F1132',
  wineDark: '#7A0E29',

  // Superficies internas
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F3F6',
  border: '#E5E7EB',
  borderLight: '#EEF0F4',

  // Texto
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  textInverse: '#FFFFFF',

  // Glassmorphism Login
  glassBackground: 'rgba(255, 255, 255, 0.22)',
  glassBorder: 'rgba(255, 255, 255, 0.35)',
  glassInputBg: 'rgba(255, 255, 255, 0.20)',
  glassInputBorder: 'rgba(255, 255, 255, 0.36)',
  glassInputFocusBorder: 'rgba(255, 255, 255, 0.80)',
  creditPillBg: 'rgba(20, 23, 30, 0.72)',

  // Semánticos
  successText: '#15803D',
  successBg: '#DCFCE7',
  successSolid: '#15803D',

  progressText: '#1D4ED8',
  progressBg: '#DBEAFE',
  progressSolid: '#1D4ED8',

  reviewText: '#B45309',
  reviewBg: '#FEF3C7',
  reviewSolid: '#D97706',

  dangerText: '#B91C1C',
  dangerBg: '#FEE2E2',
  dangerSolid: '#DC2626',
} as const;

export const FONTS = {
  displaySemiBold: 'Montserrat_600SemiBold',
  displayBold: 'Montserrat_700Bold',
  displayExtraBold: 'Montserrat_800ExtraBold',
  uiRegular: 'PlusJakartaSans_400Regular',
  uiMedium: 'PlusJakartaSans_500Medium',
  uiSemiBold: 'PlusJakartaSans_600SemiBold',
  uiBold: 'PlusJakartaSans_700Bold',
} as const;

export const GRADIENTS = {
  primaryButton: ['#C8104B', '#7A0E29'] as const,
  header: ['#B51242', '#7A0E29'] as const,
  heroWarm: ['#C61649', '#9B1038', '#6F0A25'] as const,
  loginTopOverlay: ['rgba(12, 16, 28, 0.56)', 'rgba(12, 16, 28, 0.16)', 'rgba(12, 16, 28, 0.0)'] as const,
  loginBottomOverlay: ['rgba(12, 16, 28, 0.0)', 'rgba(12, 16, 28, 0.28)', 'rgba(12, 16, 28, 0.64)'] as const,
};

export const RADII = {
  sm: 10,
  md: 14,
  card: 16,
  glassCard: 24,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const SHADOWS: Record<'card' | 'floating' | 'subtle', ViewStyle> = {
  card: Platform.select({
    ios: {
      shadowColor: '#111827',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }) as ViewStyle,
  floating: Platform.select({
    ios: {
      shadowColor: '#7A0E29',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.28,
      shadowRadius: 14,
    },
    android: {
      elevation: 6,
    },
    default: {},
  }) as ViewStyle,
  subtle: Platform.select({
    ios: {
      shadowColor: '#111827',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }) as ViewStyle,
};

export interface StatusStyleConfig {
  label: string;
  color: string;
  backgroundColor: string;
  barColor: string;
  iconName: 'checkmark-circle' | 'trending-up' | 'time' | 'alert-circle';
}

export const STATUS_STYLES: Record<CommitmentStatus, StatusStyleConfig> = {
  CUMPLIDO: {
    label: 'Cumplido',
    color: COLORS.successText,
    backgroundColor: COLORS.successBg,
    barColor: COLORS.successSolid,
    iconName: 'checkmark-circle',
  },
  APROBADO: {
    label: 'Aprobado',
    color: COLORS.successText,
    backgroundColor: COLORS.successBg,
    barColor: COLORS.successSolid,
    iconName: 'checkmark-circle',
  },
  EN_PROGRESO: {
    label: 'En progreso',
    color: COLORS.progressText,
    backgroundColor: COLORS.progressBg,
    barColor: COLORS.progressSolid,
    iconName: 'trending-up',
  },
  EN_REVISION: {
    label: 'En revisión',
    color: COLORS.reviewText,
    backgroundColor: COLORS.reviewBg,
    barColor: COLORS.reviewSolid,
    iconName: 'time',
  },
  OBSERVADO: {
    label: 'Observado',
    color: COLORS.dangerText,
    backgroundColor: COLORS.dangerBg,
    barColor: COLORS.dangerSolid,
    iconName: 'alert-circle',
  },
  RECHAZADO: {
    label: 'Rechazado',
    color: COLORS.dangerText,
    backgroundColor: COLORS.dangerBg,
    barColor: COLORS.dangerSolid,
    iconName: 'alert-circle',
  },
  ATRASADO: {
    label: 'Atrasado',
    color: COLORS.dangerText,
    backgroundColor: COLORS.dangerBg,
    barColor: COLORS.dangerSolid,
    iconName: 'alert-circle',
  },
};

export function getStatusStyle(status: CommitmentStatus): StatusStyleConfig {
  return STATUS_STYLES[status] ?? STATUS_STYLES.EN_PROGRESO;
}
