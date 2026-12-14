import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { parseApiError } from '../services/api';
import { UPLOAD_LIMITS } from '../services/endpoints';
import { Commitment, LocalAttachment } from '../types/sgr';
import { COLORS, RADII, SHADOWS, SPACING } from '../theme/theme';
import { formatFileSize } from '../utils/formatters';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
import { PrimaryGradientButton } from '../components/PrimaryGradientButton';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { EmptyState } from '../components/EmptyState';

interface SubmitEvidenceRouteParams {
  commitment?: Commitment;
}

interface EvidenceFormErrors {
  commitment?: string;
  progressAmount?: string;
  description?: string;
  attachment?: string;
}

export const SubmitEvidenceScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const routeCommitment = (route.params as SubmitEvidenceRouteParams | undefined)?.commitment;
  const isStandaloneTab = !routeCommitment;

  const { user, pendingReviewCount, setPendingReviewCount } = useAuth();

  const [availableCommitments, setAvailableCommitments] = useState<Commitment[]>(
    routeCommitment ? [routeCommitment] : [],
  );
  const [selectedCommitment, setSelectedCommitment] = useState<Commitment | null>(
    routeCommitment ?? null,
  );
  const [loadingCommitments, setLoadingCommitments] = useState(isStandaloneTab);
  const [pickerModalVisible, setPickerModalVisible] = useState(false);

  const [progressAmountText, setProgressAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<LocalAttachment | null>(null);
  const [errors, setErrors] = useState<EvidenceFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (routeCommitment) {
      setSelectedCommitment(routeCommitment);
      setAvailableCommitments([routeCommitment]);
      setLoadingCommitments(false);
    }
  }, [routeCommitment]);

  const loadSelectableCommitments = useCallback(async () => {
    if (!isStandaloneTab) return;
    try {
      setLoadingCommitments((prev) => prev && availableCommitments.length === 0);
      const list = await commitmentsService.listCommitments();
      const editable = list.filter(
        (item) => item.status !== 'CUMPLIDO' && item.status !== 'APROBADO',
      );
      const finalOptions = editable.length > 0 ? editable : list;
      setAvailableCommitments(finalOptions);
      setSelectedCommitment((current) => {
        if (current) {
          const updatedMatch = finalOptions.find((c) => c.id === current.id);
          if (updatedMatch) return updatedMatch;
        }
        return finalOptions[0] ?? null;
      });
    } catch (error) {
      const parsed = parseApiError(error);
      setServerError(parsed.message);
    } finally {
      setLoadingCommitments(false);
    }
  }, [isStandaloneTab, availableCommitments.length]);

  useFocusEffect(
    useCallback(() => {
      if (isStandaloneTab) {
        loadSelectableCommitments();
      }
    }, [isStandaloneTab, loadSelectableCommitments]),
  );

  const validateAndSetAttachment = async (candidate: {
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
  }) => {
    const extension = candidate.name.split('.').pop()?.toLowerCase() ?? '';
    const mimeLower = candidate.mimeType.toLowerCase();

    const isAllowedFormat =
      UPLOAD_LIMITS.allowedMimeTypes.includes(mimeLower as never) ||
      UPLOAD_LIMITS.allowedExtensions.includes(extension as never);

    if (!isAllowedFormat) {
      setErrors((prev) => ({
        ...prev,
        attachment: 'Formato no permitido. Solo se aceptan archivos JPG, PNG o PDF.',
      }));
      return;
    }

    let resolvedSize = candidate.size ?? 0;
    if (!resolvedSize && Platform.OS !== 'web') {
      try {
        const info = await FileSystem.getInfoAsync(candidate.uri);
        if (info.exists && 'size' in info && typeof info.size === 'number') {
          resolvedSize = info.size;
        }
      } catch {
        // Continuar si Expo FileSystem no entrega tamaño
      }
    }

    if (resolvedSize > UPLOAD_LIMITS.maxFileSizeBytes) {
      setErrors((prev) => ({
        ...prev,
        attachment: `El archivo supera el límite máximo permitido de ${UPLOAD_LIMITS.maxFileSizeLabel}.`,
      }));
      return;
    }

    const kind: 'image' | 'pdf' =
      mimeLower.includes('pdf') || extension === 'pdf' ? 'pdf' : 'image';

    setAttachment({
      uri: candidate.uri,
      name: candidate.name,
      mimeType:
        kind === 'pdf'
          ? 'application/pdf'
          : extension === 'png' || mimeLower.includes('png')
            ? 'image/png'
            : 'image/jpeg',
      size: resolvedSize,
      kind,
    });
    setErrors((prev) => ({ ...prev, attachment: undefined }));
  };

  const handleTakePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permiso de cámara requerido',
          'Habilita el acceso a la cámara en la configuración de tu dispositivo para fotografiar evidencias.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const fileName = asset.fileName || `evidencia_camara_${Date.now()}.jpg`;

      await validateAndSetAttachment({
        uri: asset.uri,
        name: fileName,
        mimeType: asset.mimeType || 'image/jpeg',
        size: asset.fileSize,
      });
    } catch {
      Alert.alert(
        'No se pudo abrir la cámara',
        'Verifica los permisos de cámara e intenta nuevamente.',
      );
    }
  };

  const handlePickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permiso de galería requerido',
          'Habilita el acceso a tus fotografías para adjuntar respaldos desde la galería.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const fileName =
        asset.fileName ||
        asset.uri.split('/').pop() ||
        `evidencia_galeria_${Date.now()}.jpg`;

      await validateAndSetAttachment({
        uri: asset.uri,
        name: fileName,
        mimeType: asset.mimeType || 'image/jpeg',
        size: asset.fileSize,
      });
    } catch {
      Alert.alert(
        'No se pudo abrir la galería',
        'Intenta nuevamente o verifica los permisos de almacenamiento.',
      );
    }
  };

  const handlePickPdf = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const doc = result.assets[0];

      await validateAndSetAttachment({
        uri: doc.uri,
        name: doc.name || `documento_respaldo_${Date.now()}.pdf`,
        mimeType: doc.mimeType || 'application/pdf',
        size: doc.size,
      });
    } catch {
      Alert.alert(
        'No se pudo seleccionar el documento',
        'Intenta seleccionar nuevamente un archivo PDF válido.',
      );
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: EvidenceFormErrors = {};
    const parsedNumber = Number(progressAmountText.replace(',', '.'));

    if (!selectedCommitment) {
      nextErrors.commitment = 'Selecciona un compromiso para asociar esta evidencia.';
    }

    if (!progressAmountText.trim()) {
      nextErrors.progressAmount = 'Ingresa la cantidad de avance logrado.';
    } else if (Number.isNaN(parsedNumber) || parsedNumber <= 0) {
      nextErrors.progressAmount = 'Debe ser un valor numérico positivo mayor a 0.';
    }

    if (!description.trim()) {
      nextErrors.description = 'Describe brevemente la actividad o respaldo realizado.';
    } else if (description.trim().length < 10) {
      nextErrors.description = 'Ingresa al menos 10 caracteres de detalle.';
    }

    if (!attachment) {
      nextErrors.attachment = 'Debes tomar una foto o adjuntar una imagen (JPG/PNG) o PDF.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const resetForm = () => {
    setProgressAmountText('');
    setDescription('');
    setAttachment(null);
    setErrors({});
    setServerError(null);
  };

  const handleSubmit = async () => {
    setServerError(null);
    if (!validateForm() || !attachment || !user || !selectedCommitment) return;

    const progressAmount = Number(progressAmountText.replace(',', '.'));
    setSubmitting(true);

    try {
      const updatedCommitment = await commitmentsService.submitEvidence(
        {
          commitmentId: selectedCommitment.id,
          progressAmount,
          description: description.trim(),
          attachment,
        },
        user,
      );

      setPendingReviewCount(pendingReviewCount + 1);

      if (isStandaloneTab) {
        resetForm();
        await loadSelectableCommitments();
        Alert.alert(
          'Evidencia enviada a revisión',
          `Tu avance (+${progressAmount} ${selectedCommitment.unitLabel}) fue registrado en ${selectedCommitment.code}. El compromiso quedó en estado "En revisión".`,
          [
            { text: 'Subir otra', style: 'cancel' },
            {
              text: 'Ir a Compromisos',
              onPress: () => navigation.navigate('CommitmentsTab'),
            },
          ],
        );
      } else {
        Alert.alert(
          'Evidencia enviada a revisión',
          `Tu avance (+${progressAmount} ${selectedCommitment.unitLabel}) fue registrado correctamente. El estado del compromiso se actualizó a "En revisión".`,
          [
            {
              text: 'Ver compromiso',
              onPress: () =>
                navigation.navigate('CommitmentDetail', {
                  commitmentId: updatedCommitment.id,
                  initialCommitment: updatedCommitment,
                }),
            },
          ],
        );
      }
    } catch (error) {
      const parsed = parseApiError(error);
      setServerError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Subir Evidencia"
        subtitle={
          selectedCommitment
            ? `${selectedCommitment.code} • Captura fotográfica y respaldo`
            : 'Registro en terreno SGR'
        }
        showBack={!isStandaloneTab}
        onBackPress={() => navigation.goBack()}
      />

      {loadingCommitments && !selectedCommitment ? (
        <LoadingState message="Cargando compromisos disponibles..." />
      ) : !selectedCommitment && availableCommitments.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            iconName="camera-outline"
            title="Sin compromisos activos"
            description="No tienes compromisos pendientes para subir evidencias en este momento."
            actionLabel="Actualizar"
            onActionPress={loadSelectableCommitments}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Selector / contexto del compromiso */}
            <TouchableOpacity
              disabled={!isStandaloneTab || submitting}
              onPress={() => setPickerModalVisible(true)}
              activeOpacity={0.82}
              style={[styles.contextCard, SHADOWS.subtle]}
            >
              <View style={styles.contextTopRow}>
                <Text style={styles.contextLabel}>
                  {isStandaloneTab ? 'Compromiso a reportar' : 'Compromiso seleccionado'}
                </Text>
                {isStandaloneTab ? (
                  <View style={styles.changePill}>
                    <Text style={styles.changePillText}>Cambiar</Text>
                    <Ionicons name="chevron-down" size={14} color={COLORS.burgundy} />
                  </View>
                ) : null}
              </View>

              {selectedCommitment ? (
                <>
                  <Text style={styles.contextTitle}>{selectedCommitment.title}</Text>
                  <View style={styles.contextMetaRow}>
                    <Text style={styles.contextMeta}>
                      {selectedCommitment.code} • Avance:{' '}
                      {selectedCommitment.currentProgress} / {selectedCommitment.targetGoal}{' '}
                      {selectedCommitment.unitLabel}
                    </Text>
                    <StatusBadge status={selectedCommitment.status} compact />
                  </View>
                </>
              ) : (
                <Text style={styles.contextPlaceholder}>
                  Toca aquí para elegir un compromiso...
                </Text>
              )}
            </TouchableOpacity>
            {errors.commitment ? (
              <Text style={styles.fieldError}>{errors.commitment}</Text>
            ) : null}

            {serverError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
                <Text style={styles.errorBannerText}>{serverError}</Text>
              </View>
            ) : null}

            {/* Bloque destacado de captura y subida de evidencia */}
            <View style={[styles.formCard, SHADOWS.card]}>
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Foto o documento de evidencia *</Text>
                <Text style={styles.helperText}>
                  Toma una foto en terreno, sube desde tu galería (JPG/PNG) o adjunta un PDF (máx.{' '}
                  {UPLOAD_LIMITS.maxFileSizeLabel}).
                </Text>

                {/* Botón principal destacado: Tomar foto con cámara */}
                <TouchableOpacity
                  onPress={handleTakePhoto}
                  disabled={submitting}
                  activeOpacity={0.85}
                  style={styles.cameraPrimaryBtn}
                >
                  <View style={styles.cameraPrimaryIcon}>
                    <Ionicons name="camera" size={24} color={COLORS.textInverse} />
                  </View>
                  <View style={styles.cameraPrimaryTextWrap}>
                    <Text style={styles.cameraPrimaryTitle}>Tomar foto con cámara</Text>
                    <Text style={styles.cameraPrimarySub}>
                      Captura directa del respaldo en terreno
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.burgundy} />
                </TouchableOpacity>

                {/* Opciones secundarias: Galería y PDF */}
                <View style={styles.pickerGrid}>
                  <TouchableOpacity
                    onPress={handlePickFromGallery}
                    disabled={submitting}
                    activeOpacity={0.82}
                    style={styles.pickerOption}
                  >
                    <View style={styles.pickerIconCircle}>
                      <Ionicons name="images-outline" size={22} color={COLORS.burgundy} />
                    </View>
                    <Text style={styles.pickerOptionTitle}>Subir desde galería</Text>
                    <Text style={styles.pickerOptionSub}>Foto JPG / PNG</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handlePickPdf}
                    disabled={submitting}
                    activeOpacity={0.82}
                    style={styles.pickerOption}
                  >
                    <View style={styles.pickerIconCircle}>
                      <Ionicons
                        name="document-attach-outline"
                        size={22}
                        color={COLORS.burgundy}
                      />
                    </View>
                    <Text style={styles.pickerOptionTitle}>Adjuntar PDF</Text>
                    <Text style={styles.pickerOptionSub}>Acta o informe</Text>
                  </TouchableOpacity>
                </View>

                {errors.attachment ? (
                  <Text style={styles.fieldError}>{errors.attachment}</Text>
                ) : null}

                {/* Vista previa del archivo seleccionado */}
                {attachment ? (
                  <View style={styles.previewCard}>
                    {attachment.kind === 'image' ? (
                      <Image
                        source={{ uri: attachment.uri }}
                        style={styles.previewImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.pdfPreviewBanner}>
                        <Ionicons
                          name="document-text"
                          size={36}
                          color={COLORS.dangerSolid}
                        />
                        <Text style={styles.pdfPreviewBadge}>PDF LISTO PARA ENVIAR</Text>
                      </View>
                    )}

                    <View style={styles.previewMetaRow}>
                      <View style={styles.previewMetaText}>
                        <Text style={styles.previewFileName} numberOfLines={1}>
                          {attachment.name}
                        </Text>
                        <Text style={styles.previewFileSize}>
                          {attachment.kind === 'pdf' ? 'Documento PDF' : 'Fotografía'} •{' '}
                          {formatFileSize(attachment.size)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setAttachment(null)}
                        disabled={submitting}
                        style={styles.removeBtn}
                        accessibilityLabel="Quitar archivo adjunto"
                      >
                        <Ionicons name="trash-outline" size={18} color={COLORS.dangerText} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={styles.divider} />

              {/* Cantidad de avance */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>
                  Cantidad de avance logrado ({selectedCommitment?.unitLabel || 'unidades'}) *
                </Text>
                <View
                  style={[
                    styles.inputRow,
                    errors.progressAmount ? styles.inputRowError : null,
                  ]}
                >
                  <Ionicons name="trending-up" size={18} color={COLORS.burgundy} />
                  <TextInput
                    value={progressAmountText}
                    onChangeText={(text) => {
                      setProgressAmountText(text.replace(/[^0-9.,]/g, ''));
                      if (errors.progressAmount) {
                        setErrors((prev) => ({ ...prev, progressAmount: undefined }));
                      }
                    }}
                    placeholder={`Ej: 5 ${selectedCommitment?.unitLabel || 'unidades'}`}
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="decimal-pad"
                    style={styles.input}
                    editable={!submitting}
                  />
                </View>
                {errors.progressAmount ? (
                  <Text style={styles.fieldError}>{errors.progressAmount}</Text>
                ) : null}
              </View>

              {/* Descripción / comentario */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Descripción / comentario de la actividad *</Text>
                <View
                  style={[
                    styles.textareaWrap,
                    errors.description ? styles.inputRowError : null,
                  ]}
                >
                  <TextInput
                    value={description}
                    onChangeText={(text) => {
                      setDescription(text);
                      if (errors.description) {
                        setErrors((prev) => ({ ...prev, description: undefined }));
                      }
                    }}
                    placeholder="Detalla el trabajo ejecutado en terreno, sector intervenido y observaciones relevantes..."
                    placeholderTextColor={COLORS.textMuted}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    style={styles.textarea}
                    editable={!submitting}
                  />
                </View>
                {errors.description ? (
                  <Text style={styles.fieldError}>{errors.description}</Text>
                ) : null}
              </View>
            </View>

            <PrimaryGradientButton
              title={submitting ? 'Subiendo evidencia...' : 'Enviar Evidencia a Revisión'}
              onPress={handleSubmit}
              loading={submitting}
              iconName="send-outline"
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Modal selector de compromiso (modo pestaña directa) */}
      <Modal
        visible={pickerModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Compromiso</Text>
              <TouchableOpacity
                onPress={() => setPickerModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={availableCommitments}
              keyExtractor={(item) => item.id}
              ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
              renderItem={({ item }) => {
                const isSelected = selectedCommitment?.id === item.id;
                return (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedCommitment(item);
                      setErrors((prev) => ({ ...prev, commitment: undefined }));
                      setPickerModalVisible(false);
                    }}
                    activeOpacity={0.8}
                    style={[
                      styles.modalOption,
                      isSelected && styles.modalOptionSelected,
                    ]}
                  >
                    <View style={styles.modalOptionTop}>
                      <Text style={styles.modalOptionCode}>{item.code}</Text>
                      <StatusBadge status={item.status} compact />
                    </View>
                    <Text style={styles.modalOptionTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.modalOptionMeta}>
                      Avance actual: {item.currentProgress} / {item.targetGoal}{' '}
                      {item.unitLabel}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: 14,
    paddingBottom: 40,
  },
  contextCard: {
    backgroundColor: '#FDF2F5',
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F4CFD9',
    gap: 6,
  },
  contextTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  contextLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.burgundy,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: '#F4CFD9',
  },
  changePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.burgundy,
  },
  contextTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  contextMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  contextMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  contextPlaceholder: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.dangerText,
    fontSize: 12.5,
    fontWeight: '600',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 16,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  cameraPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FDF2F5',
    borderWidth: 1.5,
    borderColor: '#E8B4C3',
    borderRadius: RADII.md,
    padding: 14,
    marginTop: 4,
  },
  cameraPrimaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraPrimaryTextWrap: {
    flex: 1,
    gap: 2,
  },
  cameraPrimaryTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cameraPrimarySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  pickerGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  pickerOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 8,
    gap: 4,
  },
  pickerIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FDF2F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  pickerOptionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  pickerOptionSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputRowError: {
    borderColor: COLORS.dangerSolid,
    backgroundColor: '#FFF5F5',
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    fontWeight: '600',
    paddingVertical: 10,
  },
  textareaWrap: {
    backgroundColor: COLORS.background,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 110,
  },
  textarea: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
    minHeight: 90,
  },
  fieldError: {
    fontSize: 12,
    color: COLORS.dangerText,
    fontWeight: '600',
  },
  previewCard: {
    marginTop: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  previewImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#E5E7EB',
  },
  pdfPreviewBanner: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    gap: 8,
  },
  pdfPreviewBadge: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.dangerText,
    letterSpacing: 0.6,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 10,
    backgroundColor: COLORS.surface,
  },
  previewMetaText: {
    flex: 1,
    gap: 2,
  },
  previewFileName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  previewFileSize: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '75%',
    padding: SPACING.lg,
    paddingBottom: 28,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSeparator: {
    height: 10,
  },
  modalOption: {
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    backgroundColor: COLORS.background,
    gap: 5,
  },
  modalOptionSelected: {
    borderColor: COLORS.burgundy,
    backgroundColor: '#FDF2F5',
  },
  modalOptionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalOptionCode: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.burgundy,
  },
  modalOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalOptionMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
