import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authService } from '../services/authService';
import { parseApiError } from '../services/api';
import { COLORS, RADII, SPACING } from '../theme/theme';
import { PrimaryGradientButton } from './PrimaryGradientButton';

interface ForgotPasswordModalProps {
  visible: boolean;
  initialIdentifier?: string;
  onClose: () => void;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  visible,
  initialIdentifier = '',
  onClose,
}) => {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setIdentifier(initialIdentifier);
      setFieldError(null);
      setServerError(null);
      setSuccessMessage(null);
    }
  }, [visible, initialIdentifier]);

  const handleSubmit = async () => {
    const trimmed = identifier.trim();
    if (!trimmed) {
      setFieldError('Ingresa tu usuario, correo institucional o RUT.');
      return;
    }
    if (trimmed.length < 4) {
      setFieldError('El identificador debe tener al menos 4 caracteres.');
      return;
    }

    setFieldError(null);
    setServerError(null);
    setSubmitting(true);

    try {
      const result = await authService.requestPasswordReset(trimmed);
      setSuccessMessage(result.message);
    } catch (error) {
      const parsed = parseApiError(error);
      setServerError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <View style={styles.iconCircle}>
                <Ionicons name="key-outline" size={20} color={COLORS.burgundy} />
              </View>
              <View style={styles.headerTexts}>
                <Text style={styles.title}>Recuperar Contraseña</Text>
                <Text style={styles.subtitle}>Portal SGR • La Serena</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Cerrar modal"
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {successMessage ? (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={22} color={COLORS.successText} />
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : (
            <>
              <Text style={styles.description}>
                Ingresa tu usuario, correo electrónico municipal o RUT. Enviaremos las
                instrucciones de restablecimiento a tu correo registrado.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Usuario, correo o RUT</Text>
                <View
                  style={[
                    styles.inputWrap,
                    fieldError ? styles.inputWrapError : null,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={COLORS.textMuted}
                  />
                  <TextInput
                    value={identifier}
                    onChangeText={(text) => {
                      setIdentifier(text);
                      if (fieldError) setFieldError(null);
                    }}
                    placeholder="ej. usuario@laserena.cl o 12.345.678-9"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    style={styles.input}
                    editable={!submitting}
                  />
                </View>
                {fieldError ? (
                  <Text style={styles.errorText}>{fieldError}</Text>
                ) : null}
              </View>

              {serverError ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
                  <Text style={styles.errorBannerText}>{serverError}</Text>
                </View>
              ) : null}

              <PrimaryGradientButton
                title="Enviar instrucciones"
                onPress={handleSubmit}
                loading={submitting}
                iconName="paper-plane-outline"
              />
            </>
          )}

          <TouchableOpacity
            onPress={onClose}
            style={styles.cancelButton}
            activeOpacity={0.75}
          >
            <Text style={styles.cancelText}>
              {successMessage ? 'Volver al Inicio de Sesión' : 'Cancelar'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.glassCard,
    padding: SPACING.xl,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexts: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    backgroundColor: COLORS.background,
    minHeight: 48,
  },
  inputWrapError: {
    borderColor: COLORS.dangerSolid,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 10,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.dangerText,
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADII.sm,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.successBg,
    borderRadius: RADII.md,
    padding: 14,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.successText,
    fontWeight: '600',
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
