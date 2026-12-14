import React, { useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { parseApiError } from '../services/api';
import { IS_DEMO_MODE } from '../services/endpoints';
import { sessionStorage } from '../services/storage';
import { COLORS, GRADIENTS, RADII, SPACING } from '../theme/theme';
import { PrimaryGradientButton } from '../components/PrimaryGradientButton';
import { ForgotPasswordModal } from '../components/ForgotPasswordModal';

const FARO_BG = require('../../assets/faro-laserena-bg.jpg');
const LOGO_WHITE = require('../../assets/logo-laserena-blanco.png');

interface FormErrors {
  identifier?: string;
  password?: string;
}

export const LoginScreen: React.FC = () => {
  const { signIn, sessionNotice, clearSessionNotice } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [focusedField, setFocusedField] = useState<'identifier' | 'password' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgotModalVisible, setForgotModalVisible] = useState(false);

  useEffect(() => {
    let active = true;
    sessionStorage.getRememberedIdentifier().then((saved) => {
      if (active && saved) {
        setIdentifier(saved);
        setRememberMe(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const validate = (): boolean => {
    const errors: FormErrors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Ingresa tu usuario, correo electrónico o RUT.';
    }
    if (!password) {
      errors.password = 'Ingresa tu contraseña.';
    } else if (password.length < 4) {
      errors.password = 'La contraseña debe tener al menos 4 caracteres.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async () => {
    setSubmitError(null);
    clearSessionNotice();

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
    } catch (error) {
      const parsed = parseApiError(error);
      setSubmitError(parsed.message);
      if (parsed.fieldErrors) {
        setFieldErrors((prev) => ({
          ...prev,
          identifier:
            parsed.fieldErrors?.username ||
            parsed.fieldErrors?.identifier ||
            prev.identifier,
          password: parsed.fieldErrors?.password || prev.password,
        }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ImageBackground source={FARO_BG} style={styles.background} resizeMode="cover">
        {/* Degradado oscuro sutil en bordes superior e inferior para contraste */}
        <LinearGradient
          colors={[...GRADIENTS.loginTopOverlay]}
          style={styles.topGradient}
          pointerEvents="none"
        />
        <LinearGradient
          colors={[...GRADIENTS.loginBottomOverlay]}
          style={styles.bottomGradient}
          pointerEvents="none"
        />

        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Cabecera superior con logo institucional blanco monocromático */}
              <View style={styles.brandHeader}>
                <Image
                  source={LOGO_WHITE}
                  style={styles.brandLogo}
                  resizeMode="contain"
                  accessibilityLabel="Logo institucional Ilustre Municipalidad de La Serena"
                />
                <View style={styles.brandCaptionWrap}>
                  <Text style={styles.brandCity}>LA SERENA</Text>
                  <Text style={styles.brandDivider}>|</Text>
                  <Text style={styles.brandMuni}>ILUSTRE MUNICIPALIDAD</Text>
                </View>
              </View>

              {/* Tarjeta central Glassmorphism */}
              <View style={styles.glassOuter}>
                <BlurView
                  intensity={38}
                  tint="light"
                  experimentalBlurMethod="dimezisBlurView"
                  style={styles.blurFill}
                >
                  <View style={styles.glassInner}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardTitle}>Iniciar Sesión</Text>
                      <Text style={styles.cardSubtitle}>
                        Sistema Municipal | Gestión de Resultados (SGR)
                      </Text>
                    </View>

                    {sessionNotice ? (
                      <View style={styles.noticeBanner}>
                        <Ionicons
                          name="information-circle"
                          size={18}
                          color="#FEF3C7"
                        />
                        <Text style={styles.noticeText}>{sessionNotice}</Text>
                      </View>
                    ) : null}

                    {submitError ? (
                      <View style={styles.errorBanner}>
                        <Ionicons name="alert-circle" size={18} color="#FEE2E2" />
                        <Text style={styles.errorBannerText}>{submitError}</Text>
                      </View>
                    ) : null}

                    {/* Campo 1: Usuario, correo electrónico o RUT */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Usuario, correo electrónico o RUT
                      </Text>
                      <View
                        style={[
                          styles.inputContainer,
                          focusedField === 'identifier' && styles.inputFocused,
                          fieldErrors.identifier && styles.inputError,
                        ]}
                      >
                        <Ionicons
                          name="person-outline"
                          size={19}
                          color="rgba(255, 255, 255, 0.90)"
                        />
                        <TextInput
                          value={identifier}
                          onChangeText={(text) => {
                            setIdentifier(text);
                            if (fieldErrors.identifier) {
                              setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                            }
                            if (submitError) setSubmitError(null);
                          }}
                          onFocus={() => setFocusedField('identifier')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Tu usuario, correo o RUT"
                          placeholderTextColor="rgba(255, 255, 255, 0.70)"
                          autoCapitalize="none"
                          autoCorrect={false}
                          returnKeyType="next"
                          editable={!isSubmitting}
                          style={styles.input}
                        />
                      </View>
                      {fieldErrors.identifier ? (
                        <Text style={styles.inlineError}>{fieldErrors.identifier}</Text>
                      ) : null}
                    </View>

                    {/* Campo 2: Contraseña */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Contraseña</Text>
                      <View
                        style={[
                          styles.inputContainer,
                          focusedField === 'password' && styles.inputFocused,
                          fieldErrors.password && styles.inputError,
                        ]}
                      >
                        <Ionicons
                          name="lock-closed-outline"
                          size={19}
                          color="rgba(255, 255, 255, 0.90)"
                        />
                        <TextInput
                          value={password}
                          onChangeText={(text) => {
                            setPassword(text);
                            if (fieldErrors.password) {
                              setFieldErrors((prev) => ({ ...prev, password: undefined }));
                            }
                            if (submitError) setSubmitError(null);
                          }}
                          onFocus={() => setFocusedField('password')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Ingresa tu contraseña"
                          placeholderTextColor="rgba(255, 255, 255, 0.70)"
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          returnKeyType="done"
                          onSubmitEditing={handleLogin}
                          editable={!isSubmitting}
                          style={styles.input}
                        />
                        <TouchableOpacity
                          onPress={() => setShowPassword((prev) => !prev)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityLabel={
                            showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                          }
                        >
                          <Ionicons
                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color="rgba(255, 255, 255, 0.92)"
                          />
                        </TouchableOpacity>
                      </View>
                      {fieldErrors.password ? (
                        <Text style={styles.inlineError}>{fieldErrors.password}</Text>
                      ) : null}
                    </View>

                    {/* Fila de opciones: Recordarme + ¿Olvidaste tu contraseña? */}
                    <View style={styles.optionsRow}>
                      <TouchableOpacity
                        onPress={() => setRememberMe((prev) => !prev)}
                        activeOpacity={0.8}
                        style={styles.rememberRow}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: rememberMe }}
                      >
                        <View
                          style={[
                            styles.checkbox,
                            rememberMe && styles.checkboxChecked,
                          ]}
                        >
                          {rememberMe ? (
                            <Ionicons
                              name="checkmark"
                              size={13}
                              color={COLORS.textInverse}
                            />
                          ) : null}
                        </View>
                        <Text style={styles.rememberText}>Recordarme</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => setForgotModalVisible(true)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                      >
                        <Text style={styles.forgotLink}>
                          ¿Olvidaste tu contraseña?
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Botón principal institucional */}
                    <View style={styles.ctaWrap}>
                      <PrimaryGradientButton
                        title="Acceder al Portal →"
                        onPress={handleLogin}
                        loading={isSubmitting}
                      />
                    </View>

                    {IS_DEMO_MODE ? (
                      <View style={styles.demoHintBox}>
                        <Text style={styles.demoHintText}>
                          Modo Demo activo: usa "funcionario" o "coordinador" con cualquier clave (4+ caracteres).
                        </Text>
                      </View>
                    ) : null}

                    {/* Pie dentro de la tarjeta */}
                    <View style={styles.cardFooter}>
                      <Text style={styles.helpdeskText}>
                        Mesa de Ayuda: soporte@laserena.cl • DTI
                      </Text>
                      <Text style={styles.municipalityText}>
                        Ilustre Municipalidad de La Serena
                      </Text>
                    </View>
                  </View>
                </BlurView>
              </View>

              {/* Pie de pantalla: píldora oscura semitransparente */}
              <View style={styles.creditPill}>
                <Text style={styles.creditText}>
                  Desarrollo y fotografía · Kevin Encina Molina y Scarlett Williams Medalla
                </Text>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </ImageBackground>

      <ForgotPasswordModal
        visible={forgotModalVisible}
        initialIdentifier={identifier}
        onClose={() => setForgotModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#1B1624',
  },
  flex: {
    flex: 1,
  },
  background: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    gap: 20,
  },
  brandHeader: {
    alignItems: 'center',
    marginTop: 6,
    gap: 6,
  },
  brandLogo: {
    width: 210,
    height: 58,
  },
  brandCaptionWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(15, 20, 32, 0.34)',
  },
  brandCity: {
    color: COLORS.textInverse,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  brandDivider: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 11,
  },
  brandMuni: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.9,
  },
  glassOuter: {
    borderRadius: RADII.glassCard,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  blurFill: {
    width: '100%',
  },
  glassInner: {
    backgroundColor: COLORS.glassBackground,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 14,
  },
  cardHeader: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.92)',
    textAlign: 'center',
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(180, 83, 9, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(254, 243, 199, 0.5)',
    borderRadius: RADII.sm,
    padding: 10,
  },
  noticeText: {
    flex: 1,
    color: '#FEF3C7',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(153, 27, 27, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(254, 226, 226, 0.45)',
    borderRadius: RADII.sm,
    padding: 10,
  },
  errorBannerText: {
    flex: 1,
    color: '#FEE2E2',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textInverse,
    textShadowColor: 'rgba(0, 0, 0, 0.22)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.glassInputBg,
    borderWidth: 1,
    borderColor: COLORS.glassInputBorder,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  inputFocused: {
    borderColor: COLORS.glassInputFocusBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
  },
  inputError: {
    borderColor: '#FCA5A5',
    backgroundColor: 'rgba(185, 28, 28, 0.24)',
  },
  input: {
    flex: 1,
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 10,
  },
  inlineError: {
    color: '#FEE2E2',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(127, 29, 29, 0.55)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.crimson,
    borderColor: COLORS.crimson,
  },
  rememberText: {
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '600',
  },
  forgotLink: {
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  ctaWrap: {
    marginTop: 4,
  },
  demoHintBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  demoHintText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 15,
  },
  cardFooter: {
    alignItems: 'center',
    gap: 3,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.24)',
    marginTop: 2,
  },
  helpdeskText: {
    color: 'rgba(255, 255, 255, 0.90)',
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  municipalityText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  creditPill: {
    alignSelf: 'center',
    backgroundColor: COLORS.creditPillBg,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    maxWidth: '100%',
  },
  creditText: {
    color: COLORS.textInverse,
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.15,
  },
});
