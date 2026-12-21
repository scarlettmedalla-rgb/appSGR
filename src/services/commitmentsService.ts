import { apiClient, parseApiError, resolveMediaUrl } from './api';
import { API_ENDPOINTS, IS_DEMO_MODE } from './endpoints';
import { demoBackend } from './demoData';
import {
  Commitment,
  CommitmentHistoryItem,
  CommitmentStatus,
  DelegationSummary,
  EvidenceSubmissionPayload,
  PendingEvidence,
  UserProfile,
} from '../types/sgr';

type RawRecord = Record<string, unknown>;

function unwrapList(data: unknown): RawRecord[] {
  if (Array.isArray(data)) return data as RawRecord[];
  if (data && typeof data === 'object') {
    const obj = data as RawRecord;
    const candidate = obj.results ?? obj.items ?? obj.data ?? obj.compromisos ?? obj.evidencias;
    if (Array.isArray(candidate)) return candidate as RawRecord[];
  }
  return [];
}

function normalizeStatus(raw: unknown): CommitmentStatus {
  const value = String(raw ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');

  if (value.includes('CUMPLID') || value.includes('COMPLETAD')) return 'CUMPLIDO';
  if (value.includes('APROBAD')) return 'APROBADO';
  if (value.includes('REVISION') || value.includes('PENDIENTE')) return 'EN_REVISION';
  if (value.includes('OBSERVAD')) return 'OBSERVADO';
  if (value.includes('RECHAZAD')) return 'RECHAZADO';
  if (value.includes('ATRASAD') || value.includes('VENCID')) return 'ATRASADO';
  return 'EN_PROGRESO';
}

function inferAttachmentType(name?: string, mimeType?: string): 'image' | 'pdf' {
  if (mimeType?.toLowerCase().includes('pdf') || name?.toLowerCase().endsWith('.pdf')) {
    return 'pdf';
  }
  return 'image';
}

function normalizeHistoryItem(raw: RawRecord, idx: number): CommitmentHistoryItem {
  const attachmentUrl = resolveMediaUrl(
    String(raw.attachment_url ?? raw.archivo_url ?? raw.archivo ?? raw.evidencia_url ?? ''),
  );
  const attachmentName = String(
    raw.attachment_name ?? raw.archivo_nombre ?? (attachmentUrl ? attachmentUrl.split('/').pop() : ''),
  );
  return {
    id: String(raw.id ?? raw.pk ?? `hist-${idx}`),
    date: String(raw.date ?? raw.fecha ?? raw.created_at ?? new Date().toISOString()),
    action: String(raw.action ?? raw.accion ?? raw.tipo ?? 'Actualización registrada'),
    actorName: String(
      raw.actor_name ?? raw.usuario_nombre ?? raw.autor ?? raw.responsable ?? 'Sistema SGR',
    ),
    actorRole: raw.actor_role ? String(raw.actor_role) : raw.rol ? String(raw.rol) : undefined,
    comment: raw.comment
      ? String(raw.comment)
      : raw.observacion
        ? String(raw.observacion)
        : raw.descripcion
          ? String(raw.descripcion)
          : undefined,
    progressAdded:
      raw.progress_added !== undefined
        ? Number(raw.progress_added)
        : raw.avance !== undefined
          ? Number(raw.avance)
          : undefined,
    statusResult:
      raw.status_result || raw.estado
        ? normalizeStatus(raw.status_result ?? raw.estado)
        : undefined,
    attachmentUrl: attachmentUrl || undefined,
    attachmentName: attachmentName || undefined,
    attachmentType: attachmentUrl
      ? inferAttachmentType(attachmentName, String(raw.mime_type ?? ''))
      : undefined,
  };
}

function normalizeCommitment(raw: RawRecord): Commitment {
  const draft = raw.demo_draft as RawRecord | undefined;
  const rawHistory = (raw.history ?? raw.historial ?? raw.evidencias ?? []) as RawRecord[];
  const delegationObj = (raw.delegation ?? raw.delegacion) as RawRecord | string | undefined;
  const responsibleObj = (raw.responsible ?? raw.responsable) as RawRecord | string | undefined;

  const delegationName =
    typeof delegationObj === 'string'
      ? delegationObj
      : typeof delegationObj === 'object' && delegationObj !== null
        ? String(delegationObj.nombre ?? delegationObj.name ?? 'Delegación Municipal')
        : String(raw.delegation_name ?? raw.delegacion_nombre ?? 'Delegación Municipal');

  const responsibleName =
    typeof responsibleObj === 'string'
      ? responsibleObj
      : typeof responsibleObj === 'object' && responsibleObj !== null
        ? String(
            responsibleObj.nombre_completo ??
              responsibleObj.full_name ??
              responsibleObj.username ??
              'Funcionario asignado',
          )
        : String(raw.responsible_name ?? raw.responsable_nombre ?? 'Funcionario asignado');

  return {
    id: String(raw.id ?? raw.pk ?? ''),
    code: String(raw.code ?? raw.codigo ?? `SGR-${raw.id ?? '000'}`),
    title: String(raw.title ?? raw.titulo ?? raw.nombre ?? 'Compromiso Municipal'),
    description: String(raw.description ?? raw.descripcion ?? 'Sin descripción detallada.'),
    delegationId: String(
      raw.delegation_id ??
        raw.delegacion_id ??
        (typeof delegationObj === 'object' && delegationObj !== null ? delegationObj.id : '0'),
    ),
    delegationName,
    responsibleId: String(
      raw.responsible_id ??
        raw.responsable_id ??
        (typeof responsibleObj === 'object' && responsibleObj !== null ? responsibleObj.id : '0'),
    ),
    responsibleName,
    dueDate: String(raw.due_date ?? raw.fecha_limite ?? raw.plazo ?? ''),
    currentProgress: Number(raw.current_progress ?? raw.avance_actual ?? raw.progreso ?? 0),
    targetGoal: Math.max(1, Number(raw.target_goal ?? raw.meta ?? raw.objetivo ?? 100)),
    unitLabel: String(raw.unit_label ?? raw.unidad ?? 'unidades'),
    status: normalizeStatus(raw.status ?? raw.estado),
    tubeStatus: String(raw.tube_status ?? ''),
    demoDraft: typeof draft?.avance === 'string' && typeof draft.cierre === 'string'
      ? { avance: draft.avance, cierre: draft.cierre } : undefined,
    validationStatus: String(raw.validation_status ?? ''),
    intakeBlockReason: String(raw.intake_block_reason ?? ''),
    awaitingReview: raw.awaiting_review === true,
    updatedAt: String(raw.updated_at ?? raw.fecha_actualizacion ?? new Date().toISOString()),
    history: Array.isArray(rawHistory)
      ? rawHistory.map((item, index) => normalizeHistoryItem(item, index))
      : [],
  };
}

function normalizePendingEvidence(raw: RawRecord): PendingEvidence {
  const commitmentObj = (raw.commitment ?? raw.compromiso) as RawRecord | undefined;
  const userObj = (raw.submitted_by ?? raw.funcionario ?? raw.usuario) as RawRecord | string | undefined;

  const attachmentUrl = resolveMediaUrl(
    String(raw.attachment_url ?? raw.archivo_url ?? raw.archivo ?? raw.file ?? ''),
  );
  const attachmentName = String(
    raw.attachment_name ??
      raw.archivo_nombre ??
      (attachmentUrl ? attachmentUrl.split('/').pop() : 'evidencia'),
  );
  const mimeType = String(raw.attachment_mime_type ?? raw.mime_type ?? '');

  const submittedByName =
    typeof userObj === 'string'
      ? userObj
      : typeof userObj === 'object' && userObj !== null
        ? String(
            userObj.nombre_completo ??
              userObj.full_name ??
              userObj.username ??
              'Funcionario Municipal',
          )
        : String(raw.submitted_by_name ?? raw.funcionario_nombre ?? 'Funcionario Municipal');

  return {
    id: String(raw.id ?? raw.pk ?? ''),
    commitmentId: String(raw.commitment_id ?? raw.compromiso_id ?? commitmentObj?.id ?? ''),
    commitmentCode: String(
      raw.commitment_code ?? raw.compromiso_codigo ?? commitmentObj?.codigo ?? 'SGR',
    ),
    commitmentTitle: String(
      raw.commitment_title ??
        raw.compromiso_titulo ??
        commitmentObj?.titulo ??
        commitmentObj?.title ??
        'Compromiso Municipal',
    ),
    delegationId: String(raw.delegation_id ?? raw.delegacion_id ?? ''),
    delegationName: String(
      raw.delegation_name ?? raw.delegacion_nombre ?? 'Delegación Municipal',
    ),
    submittedById: String(raw.submitted_by_id ?? raw.funcionario_id ?? ''),
    submittedByName,
    submittedAt: String(raw.submitted_at ?? raw.fecha_envio ?? raw.created_at ?? new Date().toISOString()),
    reportedProgress: Number(raw.reported_progress ?? raw.avance_reportado ?? raw.cantidad ?? 0),
    currentCommitmentProgress: Number(
      raw.current_commitment_progress ??
        commitmentObj?.avance_actual ??
        commitmentObj?.current_progress ??
        0,
    ),
    commitmentTargetGoal: Math.max(
      1,
      Number(raw.commitment_target_goal ?? commitmentObj?.meta ?? commitmentObj?.target_goal ?? 100),
    ),
    unitLabel: String(raw.unit_label ?? commitmentObj?.unidad ?? 'unidades'),
    description: String(raw.description ?? raw.descripcion ?? raw.comentario ?? ''),
    attachmentUrl,
    attachmentName,
    attachmentMimeType: mimeType || (inferAttachmentType(attachmentName, mimeType) === 'pdf' ? 'application/pdf' : 'image/jpeg'),
    attachmentType: inferAttachmentType(attachmentName, mimeType),
    status: String(raw.status ?? raw.estado ?? 'PENDIENTE').toUpperCase().includes('APROB')
      ? 'APROBADO'
      : String(raw.status ?? raw.estado ?? 'PENDIENTE').toUpperCase().includes('RECH')
        ? 'RECHAZADO'
        : 'PENDIENTE',
    observation: raw.observation
      ? String(raw.observation)
      : raw.observacion
        ? String(raw.observacion)
        : undefined,
  };
}

export const commitmentsService = {
  async listCommitments(params?: {
    status?: string;
    search?: string;
  }): Promise<Commitment[]> {
    if (IS_DEMO_MODE) {
      return demoBackend.listCommitments();
    }

    try {
      const response = await apiClient.get(API_ENDPOINTS.commitments.list, {
        params: {
          estado: params?.status || undefined,
          search: params?.search || undefined,
        },
      });
      return unwrapList(response.data).map(normalizeCommitment);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async getCommitmentDetail(commitmentId: string): Promise<Commitment> {
    if (IS_DEMO_MODE) {
      return demoBackend.getCommitmentDetail(commitmentId);
    }

    try {
      const response = await apiClient.get(API_ENDPOINTS.commitments.detail(commitmentId));
      return normalizeCommitment(response.data as RawRecord);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async submitEvidence(
    payload: EvidenceSubmissionPayload,
    currentUser: UserProfile,
  ): Promise<Commitment> {
    if (IS_DEMO_MODE) {
      return demoBackend.submitEvidence(payload, currentUser);
    }

    try {
      const formData = new FormData();
      formData.append('accion', payload.action);
      formData.append('descripcion', payload.description.trim());
      formData.append('archivo', {
        uri: payload.attachment.uri,
        name: payload.attachment.name,
        type: payload.attachment.mimeType,
      } as unknown as Blob);

      const response = await apiClient.post(
        API_ENDPOINTS.commitments.submitEvidence(payload.commitmentId),
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: 45000,
        },
      );

      const data = response.data as RawRecord;
      if (data && (data.compromiso || data.commitment)) {
        return normalizeCommitment((data.compromiso ?? data.commitment) as RawRecord);
      }
      if (data && (data.title || data.titulo)) {
        return normalizeCommitment(data);
      }

      // Si el servidor omitió el folio, comprueba el estado antes de confirmar.
      return await this.getCommitmentDetail(payload.commitmentId);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async listPendingEvidences(): Promise<PendingEvidence[]> {
    if (IS_DEMO_MODE) {
      return demoBackend.listPendingEvidences();
    }

    try {
      const response = await apiClient.get(API_ENDPOINTS.coordinator.pendingEvidences);
      return unwrapList(response.data).map(normalizePendingEvidence);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async getEvidenceDetail(evidenceId: string): Promise<PendingEvidence> {
    if (IS_DEMO_MODE) {
      return demoBackend.getEvidenceDetail(evidenceId);
    }

    try {
      const response = await apiClient.get(API_ENDPOINTS.coordinator.evidenceDetail(evidenceId));
      return normalizePendingEvidence(response.data as RawRecord);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async approveEvidence(
    evidenceId: string,
    coordinator: UserProfile,
  ): Promise<PendingEvidence> {
    if (IS_DEMO_MODE) {
      return demoBackend.approveEvidence(evidenceId, coordinator);
    }

    try {
      const response = await apiClient.post(
        API_ENDPOINTS.coordinator.approveEvidence(evidenceId),
        {},
      );
      return normalizePendingEvidence(response.data as RawRecord);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async rejectEvidence(
    evidenceId: string,
    observation: string,
    coordinator: UserProfile,
  ): Promise<PendingEvidence> {
    if (IS_DEMO_MODE) {
      return demoBackend.rejectEvidence(evidenceId, observation, coordinator);
    }

    try {
      const response = await apiClient.post(
        API_ENDPOINTS.coordinator.rejectEvidence(evidenceId),
        {
          motivo: observation.trim(),
          observacion: observation.trim(),
        },
      );
      return normalizePendingEvidence(response.data as RawRecord);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async getDelegationSummary(user: UserProfile): Promise<DelegationSummary> {
    if (IS_DEMO_MODE) {
      return demoBackend.getDelegationSummary(user);
    }

    try {
      const response = await apiClient.get(API_ENDPOINTS.coordinator.delegationSummary);
      const data = response.data as RawRecord;
      const commitments = unwrapList(data.commitments ?? data.compromisos).map(
        normalizeCommitment,
      );

      return {
        delegationId: String(data.delegation_id ?? data.delegacion_id ?? user.delegationId),
        delegationName: String(
          data.delegation_name ?? data.delegacion_nombre ?? user.delegationName,
        ),
        compliancePercentage: Math.round(
          Number(data.compliance_percentage ?? data.porcentaje_cumplimiento ?? 0),
        ),
        totalCommitments: Number(data.total_commitments ?? data.total ?? commitments.length),
        completedCount: Number(data.completed_count ?? data.cumplidos ?? 0),
        inProgressCount: Number(data.in_progress_count ?? data.en_progreso ?? 0),
        inReviewCount: Number(data.in_review_count ?? data.en_revision ?? 0),
        observedOrDelayedCount: Number(
          data.observed_or_delayed_count ?? data.observados_atrasados ?? 0,
        ),
        pendingEvidencesCount: Number(
          data.pending_evidences_count ?? data.evidencias_pendientes ?? 0,
        ),
        commitments,
      };
    } catch (error) {
      throw parseApiError(error);
    }
  },
};
