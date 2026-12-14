import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, IS_DEMO_MODE } from '../services/endpoints';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { InstitutionalHeader } from '../components/InstitutionalHeader';

function getInitials(fullName?: string): string {
  if (!fullName) return 'LS';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const ProfileScreen: React.FC = () => {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOutPress = () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Seguro que deseas cerrar tu sesión en el portal móvil SGR La Serena?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar Sesión',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);
            try {
              await signOut();
            } finally {
              setSigningOut(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <InstitutionalHeader title="Mi Perfil y Seguridad" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Tarjeta de identidad del usuario */}
        <View style={[styles.identityCard, SHADOWS.card]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user?.fullName)}</Text>
          </View>
          <Text style={styles.fullName}>{user?.fullName || 'Usuario Municipal'}</Text>
          <View style={styles.roleBadge}>
            <Ionicons
              name={user?.role === 'COORDINADOR' ? 'shield-checkmark' : 'person-circle'}
              size={14}
              color={COLORS.burgundy}
            />
            <Text style={styles.roleText}>
              {user?.roleLabel || 'Funcionario Municipal'}
            </Text>
          </View>
        </View>

        {/* Información de cuenta y delegación */}
        <View style={[styles.infoCard, SHADOWS.card]}>
          <Text style={styles.sectionTitle}>Datos Institucionales</Text>

          <ProfileRow
            icon="mail-outline"
            label="Correo electrónico"
            value={user?.email || 'No registrado'}
          />
          <ProfileRow
            icon="card-outline"
            label="RUT"
            value={user?.rut || 'No registrado'}
          />
          <ProfileRow
            icon="person-outline"
            label="Usuario"
            value={user?.username || 'No registrado'}
          />
          <ProfileRow
            icon="business-outline"
            label="Delegación municipal asignada"
            value={user?.delegationName || 'Sin delegación asignada'}
          />
          <ProfileRow
            icon="shield-outline"
            label="Rol en SGR"
            value={user?.roleLabel || user?.role || 'Funcionario'}
            isLast
          />
        </View>

        {/* Estado de conexión y mesa de ayuda */}
        <View style={[styles.infoCard, SHADOWS.card]}>
          <Text style={styles.sectionTitle}>Conexión y Soporte DTI</Text>

          <ProfileRow
            icon="server-outline"
            label="Servidor SGR (AWS)"
            value={IS_DEMO_MODE ? `${API_BASE_URL} (Modo Demo local)` : API_BASE_URL}
          />
          <ProfileRow
            icon="help-buoy-outline"
            label="Mesa de Ayuda"
            value="soporte@laserena.cl • DTI"
            isLast
          />
        </View>

        {/* Botón Cerrar Sesión */}
        <TouchableOpacity
          onPress={handleSignOutPress}
          disabled={signingOut}
          activeOpacity={0.85}
          style={[styles.logoutButton, SHADOWS.subtle]}
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={20} color={COLORS.dangerText} />
          <Text style={styles.logoutText}>
            {signingOut ? 'Cerrando sesión...' : 'Cerrar Sesión'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.footerVersion}>
          Ilustre Municipalidad de La Serena • SGR Móvil v1.0.0
        </Text>
      </ScrollView>
    </View>
  );
};

interface ProfileRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  isLast?: boolean;
}

const ProfileRow: React.FC<ProfileRowProps> = ({ icon, label, value, isLast = false }) => (
  <View style={[styles.row, !isLast && styles.rowBorder]}>
    <View style={styles.rowIcon}>
      <Ionicons name={icon} size={18} color={COLORS.burgundy} />
    </View>
    <View style={styles.rowTexts}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: 14,
    paddingBottom: 36,
  },
  identityCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    paddingVertical: 22,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 8,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarText: {
    color: COLORS.textInverse,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  fullName: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDF2F5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  roleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTexts: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: RADII.md,
    minHeight: 52,
    marginTop: 4,
  },
  logoutText: {
    color: COLORS.dangerText,
    fontSize: 15,
    fontWeight: '800',
  },
  footerVersion: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
  },
});
