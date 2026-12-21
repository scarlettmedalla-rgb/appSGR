import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import * as FileSystem from 'expo-file-system/legacy';
import { useAuth } from '../context/AuthContext';
import { commitmentsService } from '../services/commitmentsService';
import { apiClient, parseApiError } from '../services/api';
import { API_ENDPOINTS, UPLOAD_LIMITS } from '../services/endpoints';
import { evidenceAction, evidenceReceipt, evidenceStage } from '../utils/evidenceFlow';
import { Commitment, LocalAttachment, UserProfile } from '../types/sgr';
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

export const SubmitEvidenceScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const routeCommitment = (route.params as SubmitEvidenceRouteParams | undefined)?.commitment;
  const isStandaloneTab = !routeCommitment;

  const { user } = useAuth();
  const [availableCommitments, setAvailableCommitments] = useState<Commitment[]>([]);
  const [selectedId, setSelectedId] = useState(routeCommitment?.id);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pickerModalVisible, setPickerModalVisible] = useState(false);
  const [revision, setRevision] = useState(0);
  const routeId = routeCommitment?.id;
  const refresh = () => setRevision(value => value + 1);

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    const request = routeId
      ? commitmentsService.getCommitmentDetail(routeId).then(item => [item])
      : commitmentsService.listCommitments();
    request.then(list => {
      if (!active) return;
      const editable = list.filter(item => evidenceStage(item).mode !== 'locked');
      setAvailableCommitments(editable);
      setSelectedId(current => editable.find(item => item.id === current)?.id ?? editable[0]?.id);
      if (routeId && !editable.length && list[0]) setLoadError(evidenceStage(list[0]).hint);
    }).catch(error => {
      if (active) setLoadError(parseApiError(error).message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [routeId, revision]));

  const selectedCommitment = availableCommitments.find(item => item.id === selectedId);
  return (
    <View style={styles.container}>
      <InstitutionalHeader
        title="Evidencia del compromiso"
        subtitle={selectedCommitment?.code ?? 'Trabajo en terreno'}
        showBack={!isStandaloneTab}
        onBackPress={() => navigation.goBack()}
      />
      {loading ? <LoadingState message="Consultando el folio…" /> : loadError || !selectedCommitment || !user ? (
        <View style={styles.emptyWrap}>
          <EmptyState iconName="folder-open-outline" title="Sin folios disponibles"
            description={loadError || 'Revisa tus compromisos. Solo puedes adjuntar archivos después de aprobar el ingreso y antes de enviar el cierre a revisión.'}
            actionLabel="Actualizar" onActionPress={refresh} />
        </View>
      ) : (
        <EvidenceForm key={selectedCommitment.id} commitment={selectedCommitment} user={user}
          change={isStandaloneTab && availableCommitments.length > 1 ? () => setPickerModalVisible(true) : undefined}
          onDone={() => {
            if (!navigation.isFocused()) return;
            if (isStandaloneTab) refresh();
            else navigation.goBack();
          }}
        />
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
                      setSelectedId(item.id);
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

interface FormProps {
  commitment: Commitment;
  user: UserProfile;
  change?: () => void;
  onDone: () => void;
}

function EvidenceForm({ commitment, user, change, onDone }: FormProps) {
  const stage = evidenceStage(commitment);
  const [closing, setClosing] = useState(false);
  const demo = stage.mode === 'work' ? commitment.demoDraft : undefined;
  const [description, setDescription] = useState(demo?.avance ?? '');
  const drafts = useRef(new Map<boolean, { text: string; file: LocalAttachment | null }>());
  const [loadingExample, setLoadingExample] = useState(Boolean(demo));
  const [attachment, setAttachment] = useState<LocalAttachment | null>(null);
  const [errors, setErrors] = useState<{ attachment?: string }>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);
  const action = evidenceAction(commitment, closing, attachment?.kind);
  const backup = stage.mode === 'backup' || attachment?.kind === 'pdf';
  const title = closing ? 'Solicitar cierre' : backup ? 'Guardar respaldo' : 'Guardar avance';
  const ready = Boolean(action && attachment && !errors.attachment && description.trim().length >= 4);

  useEffect(() => {
    if (!demo || drafts.current.has(closing)) return;
    const controller = new AbortController();
    const mode = closing ? 'cierre' : 'avance';
    const load = async () => {
      try {
        const path = API_ENDPOINTS.commitments.detail(commitment.id) + 'borrador/' + mode + '/';
        const { data } = await apiClient.get<{ jpeg: string }>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!FileSystem.cacheDirectory || !data.jpeg?.startsWith('/9j/')) throw new Error();
        const name = closing ? 'Orientación.jpg' : 'Filtración.jpg';
        const uri = FileSystem.cacheDirectory + 'sgr-ejemplo-' + mode + '.jpg';
        await FileSystem.writeAsStringAsync(uri, data.jpeg, { encoding: FileSystem.EncodingType.Base64 });
        const info = await FileSystem.getInfoAsync(uri);
        if (!info.exists || !info.size || info.size > UPLOAD_LIMITS.maxFileSizeBytes) throw new Error();
        if (!controller.signal.aborted) setAttachment({ uri, name, mimeType: 'image/jpeg', kind: 'image', size: info.size });
      } catch {
        if (!controller.signal.aborted) setErrors({ attachment: 'Elige una foto. No se pudo cargar el ejemplo.' });
      } finally {
        if (!controller.signal.aborted) setLoadingExample(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [demo, commitment.id, closing]);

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

  const submit = async () => {
    if (!action || !ready || !attachment || sending.current) return;
    sending.current = true;
    setSubmitting(true);
    setServerError('');
    try {
      const result = await commitmentsService.submitEvidence({
        commitmentId: commitment.id, action, description, attachment,
      }, user);
      const receipt = evidenceReceipt(action, result);
      Alert.alert(receipt.title, result.code + ' · ' + result.currentProgress + ' ' + result.unitLabel +
        '\n\n' + receipt.detail, [{ text: 'Entendido', onPress: onDone }], { cancelable: false });
    } catch (error) {
      const parsed = parseApiError(error);
      setServerError(parsed.code === 'NETWORK'
        ? 'No se pudo confirmar el envío. Consulta el historial antes de reintentar.'
        : parsed.message);
      sending.current = false;
      setSubmitting(false);
    }
  };

  const send = () => {
    if (!closing) return void submit();
    Alert.alert('¿Solicitar cierre?', commitment.code + '\nEl verificador recibirá la foto y tu descripción. Mientras revisa el cierre no podrás agregar más evidencias.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Solicitar cierre', onPress: submit },
    ]);
  };

  const sources = [
    { title: 'Cámara', icon: 'camera-outline', pick: handleTakePhoto },
    { title: 'Galería', icon: 'images-outline', pick: handlePickFromGallery },
    { title: 'PDF', icon: 'document-text-outline', pick: handlePickPdf },
  ] as const;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, SHADOWS.subtle]}>
          <View style={styles.row}>
            <Text style={styles.stage}>{commitment.tubeStatus} · {commitment.currentProgress} {commitment.unitLabel}</Text>
            {change && <TouchableOpacity disabled={submitting} onPress={change}>
              <Text style={styles.link}>Cambiar folio</Text>
            </TouchableOpacity>}
          </View>
          <Text style={styles.title}>{commitment.title}</Text>
          <Text style={styles.hint}>{commitment.delegationName}</Text>
        </View>
        <View style={[styles.card, SHADOWS.subtle]}>
          {stage.mode === 'work' && (
            <View style={styles.tabs}>
              {[false, true].map(close => (
                <TouchableOpacity key={String(close)} accessibilityRole="tab"
                  accessibilityState={{ selected: closing === close }}
                  disabled={submitting || loadingExample} style={[styles.tab, closing === close && styles.active]}
                  onPress={() => {
                    if (close && attachment?.kind === 'pdf') {
                      Alert.alert('Se necesita una fotografía', 'Quita el PDF o guárdalo como respaldo antes de solicitar el cierre.');
                      return;
                    }
                    if (demo && close !== closing) {
                      drafts.current.set(closing, { text: description, file: attachment });
                      const saved = drafts.current.get(close);
                      setDescription(saved?.text ?? (close ? demo.cierre : demo.avance));
                      setAttachment(saved?.file ?? null);
                      setErrors({});
                      setLoadingExample(!saved);
                    }
                    setClosing(close);
                    setServerError('');
                  }}>
                  <Text style={closing === close ? styles.link : styles.label}>
                    {close ? 'Solicitar cierre' : 'Registrar avance'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Text style={styles.hint}>{demo && 'Demostración · '}{closing
            ? 'Se enviará a revisión. El compromiso se completa cuando el verificador aprueba el cierre.'
            : backup ? 'El respaldo quedará en el historial sin cambiar la etapa.'
            : 'La foto quedará en el historial y el folio seguirá en proceso.'}</Text>
          <View style={styles.row}>
            <Text style={[styles.label, styles.flex]}>{closing ? '¿Cómo se resolvió el compromiso?' :
              backup ? '¿Qué documento o foto adjuntas?' : '¿Qué gestión realizaste?'}</Text>
            <Text style={styles.hint}>{description.length} / 300</Text>
          </View>
          <TextInput style={styles.input} editable={!submitting} multiline maxLength={300} value={description}
            placeholder={closing ? 'Describe el resultado final.' : 'Describe lo realizado en terreno.'}
            placeholderTextColor={COLORS.textMuted} onChangeText={setDescription} />
          <Text style={styles.label}>{backup ? 'Respaldo' : 'Fotografía obligatoria'}</Text>
          {loadingExample ? <Text style={styles.hint}>Cargando foto de ejemplo…</Text> : attachment ? (
            <View style={styles.row}>
              {attachment.kind === 'image' ?
                <Image source={{uri: attachment.uri}} style={styles.preview} resizeMode="cover" /> :
                <Ionicons name="document-text-outline" size={32} color={COLORS.burgundy} />}
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.label}>{attachment.name}</Text>
                <Text style={styles.hint}>{formatFileSize(attachment.size)}</Text>
              </View>
              <TouchableOpacity disabled={submitting} onPress={() => {
                setAttachment(null);
                setServerError('');
              }}><Text style={styles.link}>Quitar</Text></TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.row}>
                {sources.filter(source => !closing || source.title !== 'PDF').map(source => (
                  <TouchableOpacity disabled={submitting} style={styles.source} key={source.title} onPress={source.pick}>
                    <Ionicons name={source.icon} size={22} color={COLORS.burgundy} />
                    <Text style={styles.link}>{source.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.hint}>JPG o PNG · Máx. 10 MB{!closing && ' · PDF solo como respaldo'}</Text>
            </>
          )}
          {description.length > 0 && description.trim().length < 4 && (
            <Text style={styles.error}>Escribe al menos 4 caracteres.</Text>
          )}
          {errors.attachment && <Text style={styles.error}>{errors.attachment}</Text>}
          {serverError ? <Text accessibilityRole="alert" style={styles.error}>{serverError}</Text> : null}
          <PrimaryGradientButton title={title} disabled={!ready} onPress={send} loading={submitting}
            iconName={closing ? 'send-outline' : 'checkmark-circle-outline'} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  emptyWrap: { flex: 1, padding: SPACING.xl, justifyContent: 'center' },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: 48 },
  card: { padding: SPACING.lg, gap: 10, backgroundColor: COLORS.surface, borderRadius: RADII.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  stage: { fontSize: 14, color: COLORS.progressText, fontWeight: '700', flexShrink: 1 },
  hint: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  link: { fontSize: 14, fontWeight: '700', color: COLORS.burgundy },
  tabs: { flexDirection: 'row', borderRadius: RADII.md, backgroundColor: COLORS.surfaceMuted, padding: 4 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', borderRadius: RADII.sm },
  active: { backgroundColor: COLORS.surface, ...SHADOWS.subtle },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADII.sm, padding: 12,
    minHeight: 80, fontSize: 15, color: COLORS.textPrimary, textAlignVertical: 'top' },
  source: { flex: 1, gap: 4, alignItems: 'center', borderRadius: RADII.sm, borderWidth: 1,
    borderColor: COLORS.border, paddingVertical: 10 },
  preview: { width: 88, height: 74, borderRadius: RADII.sm },
  error: { color: COLORS.dangerText, fontSize: 14 },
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
