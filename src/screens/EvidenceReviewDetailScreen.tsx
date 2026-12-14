import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReviewStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { PendingEvidence } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { formatDateTime } from '../utils/formatters';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressBar } from '../components/ProgressBar';

type Props = NativeStackScreenProps<ReviewStackParamList, 'EvidenceReviewDetail'>;

export const EvidenceReviewDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { initialEvidence } = route.params;
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [evidence] = useState<PendingEvidence | undefined>(initialEvidence);
  const [processingAction, setProcessingAction] = useState<'approve' | 'reject' | null>(
    null,
  );
  const [imagePreviewVisible, setImagePreviewVisible] = useState(false);

  // Modal de rechazo / observación obligatoria
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [observation, setObservation] = useState('');
  const [observationError, setObservationError] = useState<string | null>(null);

  if (!evidence) {
    return (
      <View style={styles.container}>
        <InstitutionalHeader
          title="Revisión de Evidencia"
          showBack
          onBackPress={() => navigation.goBack()}
        />
        <View style={styles.fallbackWrap}>
          <Text style={styles.fallbackText}>No se encontró el detalle de la evidencia.</Text>
        </View>
      </View>
    );
  }

  const projectedProgress = Math.min(
    evidence.commitmentTargetGoal,
    evidence.currentCommitmentProgress + evidence.reportedProgress,
  );

  const handleOpenAttachment = async () => {
    const url = evidence.attachmentUrl;
    if (!url) {
      Alert.alert('Archivo no disponible', 'Esta evidencia no contiene enlace de descarga.');
      return;
    }

    if (evidence.attachmentType === 'image' && !url.startsWith('http')) {
      setImagePreviewVisible(true);
      return;
    }

    if (url.startsWith('http://') || url.startsWith('https://')) {
      try {
        await WebBrowser.openBrowserAsync(url);
      } catch {
        Alert.alert('Error al abrir archivo', 'No se pudo abrir el visor del documento.');
      }
      return;
    }

    Alert.alert(
      'Archivo adjunto local',
      `Archivo "${evidence.attachmentName}" listo en el dispositivo.`,
    );
  };

  const confirmApprove = () => {
    Alert.alert(
      'Confirmar aprobación',
      `¿Deseas aprobar esta evidencia? Se sumarán +${evidence.reportedProgress} ${evidence.unitLabel} al progreso del compromiso "${evidence.commitmentCode}".`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, aprobar',
          onPress: executeApprove,
        },
      ],
    );
  };

  const executeApprove = async () => {
    if (!user) return;
    setProcessingAction('approve');
    try {
      await commitmentsService.approveEvidence(evidence.id, user);
      Alert.alert(
        'Evidencia aprobada',
        'El avance fue validado y el progreso del compromiso se actualizó automáticamente.',
        [{ text: 'Volver a bandeja', onPress: () => navigation.goBack() }],
      );
    } catch (error) {
      const parsed = parseApiError(error);
      Alert.alert('No se pudo aprobar', parsed.message);
    } finally {
      setProcessingAction(null);
    }
  };

  const handleConfirmReject = async () => {
    const trimmed = observation.trim();
    if (!trimmed) {
      setObservationError('Debes ingresar el motivo u observación para rechazar.');
      return;
    }
    if (trimmed.length < 10) {
      setObservationError('Ingresa una observación clara de al menos 10 caracteres.');
      return;
    }
    if (!user) return;

    setObservationError(null);
    setProcessingAction('reject');

    try {
      await commitmentsService.rejectEvidence(evidence.id, trimmed, user);
      setRejectModalVisible(false);
      Alert.alert(
        'Evidencia observada',
        'Se registró la observación y el funcionario podrá corregir y reenviar el respaldo.',
        [{ text: 'Volver a bandeja', onPress: () => navigation.goBack() }],
      );
    } catch (error) {
      const parsed = parseApiError(error);
      setObservationError(parsed.message);
    } finally {
      setProcessingAction(null);
    }
  };

  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Revisión de Evidencia"
        subtitle={evidence.commitmentCode}
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 }]}
      >
        {/* Detalle del compromiso y funcionario */}
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.rowBetween}>
            <Text style={styles.code}>{evidence.commitmentCode}</Text>
            <StatusBadge status="EN_REVISION" />
          </View>

          <Text style={styles.title}>{evidence.commitmentTitle}</Text>

          <View style={styles.metaBlock}>
            <View style={styles.metaRow}>
              <Ionicons name="person-outline" size={16} color={COLORS.burgundy} />
              <Text style={styles.metaLabel}>Enviado por:</Text>
              <Text style={styles.metaValue}>{evidence.submittedByName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="business-outline" size={16} color={COLORS.burgundy} />
              <Text style={styles.metaLabel}>Delegación:</Text>
              <Text style={styles.metaValue} numberOfLines={1}>
                {evidence.delegationName}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={16} color={COLORS.burgundy} />
              <Text style={styles.metaLabel}>Fecha envío:</Text>
              <Text style={styles.metaValue}>{formatDateTime(evidence.submittedAt)}</Text>
            </View>
          </View>
        </View>

        {/* Impacto del avance */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.sectionHeading}>Avance Reportado</Text>
          <View style={styles.deltaBox}>
            <Text style={styles.deltaNumber}>
              +{evidence.reportedProgress} {evidence.unitLabel}
            </Text>
            <Text style={styles.deltaCaption}>
              Progreso proyectado al aprobar: {projectedProgress} /{' '}
              {evidence.commitmentTargetGoal} {evidence.unitLabel}
            </Text>
          </View>

          <ProgressBar
            current={projectedProgress}
            target={evidence.commitmentTargetGoal}
            unitLabel={evidence.unitLabel}
            status={
              projectedProgress >= evidence.commitmentTargetGoal
                ? 'CUMPLIDO'
                : 'EN_PROGRESO'
            }
          />

          <View style={styles.descriptionWrap}>
            <Text style={styles.descriptionLabel}>Comentario del funcionario</Text>
            <Text style={styles.descriptionBody}>
              {evidence.description || 'Sin comentario adicional.'}
            </Text>
          </View>
        </View>

        {/* Visor / descarga de archivo adjunto */}
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.sectionHeading}>Archivo de Respaldo Adjunto</Text>

          {evidence.attachmentType === 'image' && evidence.attachmentUrl ? (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setImagePreviewVisible(true)}
              style={styles.imageContainer}
            >
              <Image
                source={{ uri: evidence.attachmentUrl }}
                style={styles.attachmentImage}
                resizeMode="cover"
              />
              <View style={styles.zoomHint}>
                <Ionicons name="expand-outline" size={14} color={COLORS.textInverse} />
                <Text style={styles.zoomHintText}>Tocar para ampliar</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.pdfBox}>
              <Ionicons name="document-text" size={40} color={COLORS.dangerSolid} />
              <Text style={styles.pdfName} numberOfLines={2}>
                {evidence.attachmentName}
              </Text>
              <Text style={styles.pdfSub}>Documento PDF adjunto</Text>
            </View>
          )}

          <TouchableOpacity
            onPress={handleOpenAttachment}
            activeOpacity={0.82}
            style={styles.downloadButton}
          >
            <Ionicons
              name={
                evidence.attachmentType === 'pdf'
                  ? 'download-outline'
                  : 'open-outline'
              }
              size={18}
              color={COLORS.burgundy}
            />
            <Text style={styles.downloadButtonText}>
              {evidence.attachmentType === 'pdf'
                ? 'Abrir / Descargar PDF'
                : 'Abrir imagen en tamaño completo'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Barra inferior fija de acciones del Coordinador */}
      <View
        style={[
          styles.actionFooter,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            setObservation('');
            setObservationError(null);
            setRejectModalVisible(true);
          }}
          disabled={processingAction !== null}
          activeOpacity={0.85}
          style={[styles.actionBtn, styles.rejectBtn]}
        >
          <Ionicons name="close-circle-outline" size={19} color={COLORS.dangerText} />
          <Text style={styles.rejectBtnText}>Rechazar / Observar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={confirmApprove}
          disabled={processingAction !== null}
          activeOpacity={0.85}
          style={[styles.actionBtn, styles.approveBtn]}
        >
          {processingAction === 'approve' ? (
            <ActivityIndicator color={COLORS.textInverse} size="small" />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={19}
                color={COLORS.textInverse}
              />
              <Text style={styles.approveBtnText}>Aprobar evidencia</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Visor de imagen a pantalla completa */}
      <Modal
        visible={imagePreviewVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setImagePreviewVisible(false)}
      >
        <View style={styles.fullscreenOverlay}>
          <TouchableOpacity
            onPress={() => setImagePreviewVisible(false)}
            style={styles.fullscreenClose}
          >
            <Ionicons name="close" size={26} color={COLORS.textInverse} />
          </TouchableOpacity>
          <Image
            source={{ uri: evidence.attachmentUrl }}
            style={styles.fullscreenImage}
            resizeMode="contain"
          />
          <Text style={styles.fullscreenCaption}>{evidence.attachmentName}</Text>
        </View>
      </Modal>

      {/* Modal obligatorio para motivo de rechazo / observación */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={styles.modalIconDanger}>
                  <Ionicons name="alert-circle" size={20} color={COLORS.dangerText} />
                </View>
                <Text style={styles.modalTitle}>Rechazar / Observar Evidencia</Text>
              </View>
              <TouchableOpacity
                onPress={() => setRejectModalVisible(false)}
                disabled={processingAction === 'reject'}
              >
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Indica claramente qué debe corregir o complementar el funcionario. Esta
              observación quedará registrada en el historial del compromiso.
            </Text>

            <View style={styles.modalFieldGroup}>
              <Text style={styles.modalFieldLabel}>Motivo / observación obligatoria *</Text>
              <TextInput
                value={observation}
                onChangeText={(text) => {
                  setObservation(text);
                  if (observationError) setObservationError(null);
                }}
                placeholder="Ej: La fotografía no permite verificar el sector intervenido. Adjuntar imagen con referencia de calle..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={[
                  styles.modalTextarea,
                  observationError ? styles.modalTextareaError : null,
                ]}
                editable={processingAction !== 'reject'}
              />
              {observationError ? (
                <Text style={styles.modalFieldError}>{observationError}</Text>
              ) : null}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setRejectModalVisible(false)}
                disabled={processingAction === 'reject'}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleConfirmReject}
                disabled={processingAction === 'reject'}
                style={styles.modalConfirmRejectBtn}
              >
                {processingAction === 'reject' ? (
                  <ActivityIndicator color={COLORS.textInverse} size="small" />
                ) : (
                  <Text style={styles.modalConfirmRejectText}>Enviar Observación</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fallbackWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fallbackText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  code: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.burgundy,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 23,
  },
  metaBlock: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabel: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: '700',
    flex: 1,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  deltaBox: {
    backgroundColor: COLORS.progressBg,
    borderRadius: RADII.md,
    padding: 14,
    gap: 3,
  },
  deltaNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.progressText,
  },
  deltaCaption: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E40AF',
  },
  descriptionWrap: {
    gap: 4,
    paddingTop: 6,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  descriptionBody: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  imageContainer: {
    borderRadius: RADII.md,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E5E7EB',
  },
  attachmentImage: {
    width: '100%',
    height: 220,
  },
  zoomHint: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  zoomHintText: {
    color: COLORS.textInverse,
    fontSize: 11.5,
    fontWeight: '600',
  },
  pdfBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: '#FEF2F2',
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 6,
  },
  pdfName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  pdfSub: {
    fontSize: 12,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FDF2F5',
    borderWidth: 1,
    borderColor: '#F3C8D6',
    borderRadius: RADII.md,
    paddingVertical: 12,
  },
  downloadButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
  actionFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingTop: 12,
  },
  actionBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  rejectBtn: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  rejectBtnText: {
    color: COLORS.dangerText,
    fontSize: 13.5,
    fontWeight: '800',
  },
  approveBtn: {
    backgroundColor: COLORS.successSolid,
  },
  approveBtnText: {
    color: COLORS.textInverse,
    fontSize: 13.5,
    fontWeight: '800',
  },
  fullscreenOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 18, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  fullscreenClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  fullscreenImage: {
    width: '100%',
    height: '72%',
  },
  fullscreenCaption: {
    color: COLORS.textInverse,
    fontSize: 13,
    marginTop: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.glassCard,
    padding: SPACING.xl,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalIconDanger: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  modalSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  modalFieldGroup: {
    gap: 6,
  },
  modalFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalTextarea: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    minHeight: 104,
  },
  modalTextareaError: {
    borderColor: COLORS.dangerSolid,
    backgroundColor: '#FFF5F5',
  },
  modalFieldError: {
    fontSize: 12,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modalConfirmRejectBtn: {
    flex: 1.3,
    minHeight: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.dangerSolid,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  modalConfirmRejectText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
});
