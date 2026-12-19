import { evidenceAction } from '../utils/evidenceFlow';
import {
  AuthSession,
  Commitment,
  DelegationSummary,
  EvidenceSubmissionPayload,
  PendingEvidence,
  UserProfile,
} from '../types/sgr';

/**
 * Datos de demostración local (solo activos cuando EXPO_PUBLIC_DEMO_MODE=true).
 * Permite ensayar el flujo completo Funcionario + Coordinador sin depender de conectividad
 * o mientras se montan las rutas REST exactas en Django.
 */

const DEMO_USERS: Record<string, UserProfile> = {
  funcionario: {
    id: 'usr-func-01',
    username: 'funcionario',
    fullName: 'Camila Rojas Contreras',
    email: 'camila.rojas@laserena.cl',
    rut: '18.452.910-4',
    role: 'FUNCIONARIO',
    roleLabel: 'Funcionario / Gestor Territorial',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
  },
  coordinador: {
    id: 'usr-coord-01',
    username: 'coordinador',
    fullName: 'Rodrigo Araya Villalobos',
    email: 'rodrigo.araya@laserena.cl',
    rut: '15.908.334-K',
    role: 'COORDINADOR',
    roleLabel: 'Coordinador de Delegación',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
  },
};

let demoCommitments: Commitment[] = [
  {
    id: 'comp-101',
    code: 'SGR-2026-014',
    title: 'Reposición de luminarias LED en ejes vecinales',
    description:
      'Recambio y verificación técnica de luminarias peatonales LED en pasajes priorizados del sector Las Compañías Alta, incluyendo registro fotográfico georreferenciado y acta de conformidad vecinal.',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    responsibleId: 'usr-func-01',
    responsibleName: 'Camila Rojas Contreras',
    dueDate: '2026-12-20',
    currentProgress: 45,
    targetGoal: 80,
    tubeStatus: 'En proceso',
    unitLabel: 'luminarias',
    status: 'EN_PROGRESO',
    updatedAt: '2026-12-04T16:30:00Z',
    history: [
      {
        id: 'hist-1',
        date: '2026-12-02T11:15:00Z',
        action: 'Evidencia aprobada',
        actorName: 'Rodrigo Araya Villalobos',
        actorRole: 'Coordinador',
        progressAdded: 25,
        statusResult: 'EN_PROGRESO',
        comment: 'Respaldo fotográfico claro y planilla firmada por Junta de Vecinos N°12.',
      },
      {
        id: 'hist-2',
        date: '2026-11-22T09:40:00Z',
        action: 'Evidencia aprobada',
        actorName: 'Rodrigo Araya Villalobos',
        actorRole: 'Coordinador',
        progressAdded: 20,
        statusResult: 'EN_PROGRESO',
        comment: 'Primera etapa completada según cronograma territorial.',
      },
    ],
  },
  {
    id: 'comp-102',
    code: 'SGR-2026-019',
    title: 'Operativos de limpieza y retiro de microbasurales',
    description:
      'Coordinación en terreno con cuadrillas municipales para erradicación de puntos críticos de acopio irregular, retiro de voluminosos e instalación de señalética preventiva.',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    responsibleId: 'usr-func-01',
    responsibleName: 'Camila Rojas Contreras',
    dueDate: '2026-12-15',
    currentProgress: 12,
    targetGoal: 15,
    tubeStatus: 'En proceso',
    unitLabel: 'operativos',
    status: 'EN_REVISION',
    updatedAt: '2026-12-05T14:20:00Z',
    history: [
      {
        id: 'hist-3',
        date: '2026-12-05T14:20:00Z',
        action: 'Avance enviado a revisión',
        actorName: 'Camila Rojas Contreras',
        actorRole: 'Funcionario',
        progressAdded: 3,
        statusResult: 'EN_REVISION',
        comment: 'Se completaron operativos en sectores Esmeralda, Monjitas Poniente y Parque Coll.',
        attachmentUrl: 'https://98.95.123.158/static/img/faro_laserena_bg.jpg',
        attachmentName: 'operativo_terreno_05dic.jpg',
        attachmentType: 'image',
      },
    ],
  },
  {
    id: 'comp-103',
    code: 'SGR-2026-008',
    title: 'Atenciones sociales presenciales en sede delegacional',
    description:
      'Registro mensual de atenciones ciudadanas resueltas para subsidios habitacionales, Registro Social de Hogares y orientación de beneficios municipales.',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    responsibleId: 'usr-func-01',
    responsibleName: 'Camila Rojas Contreras',
    dueDate: '2026-11-30',
    currentProgress: 120,
    targetGoal: 120,
    tubeStatus: 'Realizado',
    unitLabel: 'atenciones',
    status: 'CUMPLIDO',
    updatedAt: '2026-11-29T18:00:00Z',
    history: [
      {
        id: 'hist-4',
        date: '2026-11-29T18:00:00Z',
        action: 'Compromiso cumplido y aprobado',
        actorName: 'Rodrigo Araya Villalobos',
        actorRole: 'Coordinador',
        progressAdded: 30,
        statusResult: 'CUMPLIDO',
        comment: 'Meta anual alcanzada al 100% con respaldo de actas consolidadas.',
      },
    ],
  },
  {
    id: 'comp-104',
    code: 'SGR-2026-027',
    title: 'Catastro de bacheo y mantención de veredas',
    description:
      'Levantamiento técnico de tramos críticos de veredas y calzadas junto a dirigentes vecinales para priorización con SECPLAN y Dirección de Obras.',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    responsibleId: 'usr-func-01',
    responsibleName: 'Camila Rojas Contreras',
    dueDate: '2026-12-10',
    currentProgress: 8,
    targetGoal: 20,
    tubeStatus: 'En proceso',
    unitLabel: 'tramos',
    status: 'OBSERVADO',
    updatedAt: '2026-12-03T12:10:00Z',
    history: [
      {
        id: 'hist-5',
        date: '2026-12-03T12:10:00Z',
        action: 'Evidencia observada',
        actorName: 'Rodrigo Araya Villalobos',
        actorRole: 'Coordinador',
        statusResult: 'OBSERVADO',
        comment:
          'Favor adjuntar fotografía panorámica de la intersección con referencia de calle y número municipal.',
      },
    ],
  },
];

let demoPendingEvidences: PendingEvidence[] = [
  {
    id: 'ev-501',
    commitmentId: 'comp-102',
    commitmentCode: 'SGR-2026-019',
    commitmentTitle: 'Operativos de limpieza y retiro de microbasurales',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    submittedById: 'usr-func-01',
    submittedByName: 'Camila Rojas Contreras',
    submittedAt: '2026-12-05T14:20:00Z',
    reportedProgress: 3,
    currentCommitmentProgress: 12,
    commitmentTargetGoal: 15,
    unitLabel: 'operativos',
    description:
      'Se ejecutaron 3 operativos completos con camión tolva y cuadrilla municipal en sectores Esmeralda, Monjitas Poniente y entorno Parque Coll. Se adjunta registro fotográfico de cierre.',
    attachmentUrl: 'https://98.95.123.158/static/img/faro_laserena_bg.jpg',
    attachmentName: 'operativo_terreno_05dic.jpg',
    attachmentMimeType: 'image/jpeg',
    attachmentType: 'image',
    status: 'PENDIENTE',
  },
  {
    id: 'ev-502',
    commitmentId: 'comp-101',
    commitmentCode: 'SGR-2026-014',
    commitmentTitle: 'Reposición de luminarias LED en ejes vecinales',
    delegationId: 'del-las-companias',
    delegationName: 'Delegación Municipal Las Compañías',
    submittedById: 'usr-func-02',
    submittedByName: 'Matías Pizarro Tapia',
    submittedAt: '2026-12-05T10:05:00Z',
    reportedProgress: 10,
    currentCommitmentProgress: 45,
    commitmentTargetGoal: 80,
    unitLabel: 'luminarias',
    description:
      'Instalación y prueba nocturna de 10 luminarias LED en Pasaje Los Aromos. Se adjunta informe técnico consolidado en PDF.',
    attachmentUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    attachmentName: 'acta_recepcion_luminarias_dic2026.pdf',
    attachmentMimeType: 'application/pdf',
    attachmentType: 'pdf',
    status: 'PENDIENTE',
  },
];

function wait(ms = 420): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const demoBackend = {
  async login(identifier: string, password: string): Promise<AuthSession> {
    await wait(500);
    const normalized = identifier.trim().toLowerCase();
    if (!password || password.trim().length < 3) {
      throw {
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Contraseña inválida. Verifica tus credenciales.',
      };
    }

    const isCoordinator =
      normalized.includes('coord') ||
      normalized.includes('rodrigo') ||
      normalized.includes('15.908');

    const user = isCoordinator ? DEMO_USERS.coordinador : DEMO_USERS.funcionario;
    return {
      user,
      tokens: {
        access: `demo-jwt-${user.role.toLowerCase()}-${Date.now()}`,
        refresh: `demo-refresh-${user.role.toLowerCase()}`,
      },
    };
  },

  async requestPasswordReset(identifier: string): Promise<{ message: string }> {
    await wait(500);
    return {
      message: `Si "${identifier}" está registrado en el portal SGR, enviaremos instrucciones de recuperación a su correo institucional.`,
    };
  },

  async listCommitments(): Promise<Commitment[]> {
    await wait(300);
    return demoCommitments.map((item) => ({ ...item, history: [...item.history] }));
  },

  async getCommitmentDetail(commitmentId: string): Promise<Commitment> {
    await wait(250);
    const found = demoCommitments.find((item) => item.id === commitmentId);
    if (!found) {
      throw {
        status: 403,
        code: 'FORBIDDEN',
        message:
          'Permiso denegado por delegación: este compromiso no pertenece a tu delegación municipal.',
      };
    }
    return { ...found, history: [...found.history] };
  },

  async submitEvidence(
    payload: EvidenceSubmissionPayload,
    user: UserProfile,
  ): Promise<Commitment> {
    await wait(650);
    const index = demoCommitments.findIndex((item) => item.id === payload.commitmentId);
    if (index === -1) {
      throw { status: 404, code: 'UNKNOWN', message: 'Compromiso no encontrado.' };
    }

    const target = demoCommitments[index];
    const nowIso = new Date().toISOString();

    const closing = payload.action === 'solicitar_cierre';
    if (payload.action !== evidenceAction(target, closing, payload.attachment.kind)) {
      throw { status: 409, message: 'Actualiza el folio para comprobar la etapa.' };
    }
    const status = closing ? 'EN_REVISION' : target.status;
    const updated: Commitment = {
      ...target,
      status,
      updatedAt: nowIso,
      history: [
        {
          id: `hist-${Date.now()}`,
          date: nowIso,
          action: closing ? 'Cierre enviado a revisión' :
            payload.action === 'avance' ? 'Avance guardado' : 'Respaldo adjunto',
          actorName: user.fullName,
          actorRole: 'Funcionario',
          statusResult: status,
          comment: payload.description,
          attachmentUrl: payload.attachment.uri,
          attachmentName: payload.attachment.name,
          attachmentType: payload.attachment.kind,
        },
        ...target.history,
      ],
    };
    demoCommitments[index] = updated;

    if (!closing) return updated;

    const newEvidence: PendingEvidence = {
      id: `ev-${Date.now()}`,
      commitmentId: target.id,
      commitmentCode: target.code,
      commitmentTitle: target.title,
      delegationId: target.delegationId,
      delegationName: target.delegationName,
      submittedById: user.id,
      submittedByName: user.fullName,
      submittedAt: nowIso,
      reportedProgress: Math.max(0, target.targetGoal - target.currentProgress),
      currentCommitmentProgress: target.currentProgress,
      commitmentTargetGoal: target.targetGoal,
      unitLabel: target.unitLabel,
      description: payload.description,
      attachmentUrl: payload.attachment.uri,
      attachmentName: payload.attachment.name,
      attachmentMimeType: payload.attachment.mimeType,
      attachmentType: payload.attachment.kind,
      status: 'PENDIENTE',
    };
    demoPendingEvidences = [newEvidence, ...demoPendingEvidences];

    return { ...updated, history: [...updated.history] };
  },

  async listPendingEvidences(): Promise<PendingEvidence[]> {
    await wait(300);
    return demoPendingEvidences.filter((ev) => ev.status === 'PENDIENTE');
  },

  async getEvidenceDetail(evidenceId: string): Promise<PendingEvidence> {
    await wait(200);
    const found = demoPendingEvidences.find((ev) => ev.id === evidenceId);
    if (!found) {
      throw { status: 404, code: 'UNKNOWN', message: 'Evidencia no encontrada.' };
    }
    return { ...found };
  },

  async approveEvidence(
    evidenceId: string,
    coordinator: UserProfile,
  ): Promise<PendingEvidence> {
    await wait(500);
    const evIndex = demoPendingEvidences.findIndex((ev) => ev.id === evidenceId);
    if (evIndex === -1) {
      throw { status: 404, code: 'UNKNOWN', message: 'Evidencia no encontrada.' };
    }

    const evidence = demoPendingEvidences[evIndex];
    const nowIso = new Date().toISOString();

    const updatedEvidence: PendingEvidence = {
      ...evidence,
      status: 'APROBADO',
    };
    demoPendingEvidences[evIndex] = updatedEvidence;

    const compIndex = demoCommitments.findIndex((c) => c.id === evidence.commitmentId);
    if (compIndex !== -1) {
      const comp = demoCommitments[compIndex];
      const nextProgress = Math.min(
        comp.targetGoal,
        comp.currentProgress + evidence.reportedProgress,
      );
      const nextStatus = nextProgress >= comp.targetGoal ? 'CUMPLIDO' : 'EN_PROGRESO';
      demoCommitments[compIndex] = {
        ...comp,
        currentProgress: nextProgress,
        status: nextStatus,
        tubeStatus: nextStatus === 'CUMPLIDO' ? 'Realizado' : 'En proceso',
        updatedAt: nowIso,
        history: [
          {
            id: `hist-${Date.now()}`,
            date: nowIso,
            action: 'Evidencia aprobada',
            actorName: coordinator.fullName,
            actorRole: 'Coordinador',
            progressAdded: evidence.reportedProgress,
            statusResult: nextStatus === 'CUMPLIDO' ? 'CUMPLIDO' : 'APROBADO',
            comment: `Avance validado (+${evidence.reportedProgress} ${comp.unitLabel}).`,
          },
          ...comp.history,
        ],
      };
    }

    return updatedEvidence;
  },

  async rejectEvidence(
    evidenceId: string,
    observation: string,
    coordinator: UserProfile,
  ): Promise<PendingEvidence> {
    await wait(500);
    const evIndex = demoPendingEvidences.findIndex((ev) => ev.id === evidenceId);
    if (evIndex === -1) {
      throw { status: 404, code: 'UNKNOWN', message: 'Evidencia no encontrada.' };
    }

    const evidence = demoPendingEvidences[evIndex];
    const nowIso = new Date().toISOString();

    const updatedEvidence: PendingEvidence = {
      ...evidence,
      status: 'RECHAZADO',
      observation,
    };
    demoPendingEvidences[evIndex] = updatedEvidence;

    const compIndex = demoCommitments.findIndex((c) => c.id === evidence.commitmentId);
    if (compIndex !== -1) {
      const comp = demoCommitments[compIndex];
      demoCommitments[compIndex] = {
        ...comp,
        status: 'OBSERVADO',
        updatedAt: nowIso,
        history: [
          {
            id: `hist-${Date.now()}`,
            date: nowIso,
            action: 'Evidencia observada / rechazada',
            actorName: coordinator.fullName,
            actorRole: 'Coordinador',
            statusResult: 'OBSERVADO',
            comment: observation,
          },
          ...comp.history,
        ],
      };
    }

    return updatedEvidence;
  },

  async getDelegationSummary(user: UserProfile): Promise<DelegationSummary> {
    await wait(300);
    const total = demoCommitments.length;
    const completedCount = demoCommitments.filter(
      (c) => c.status === 'CUMPLIDO' || c.status === 'APROBADO',
    ).length;
    const inProgressCount = demoCommitments.filter(
      (c) => c.status === 'EN_PROGRESO',
    ).length;
    const inReviewCount = demoCommitments.filter(
      (c) => c.status === 'EN_REVISION',
    ).length;
    const observedOrDelayedCount = demoCommitments.filter(
      (c) =>
        c.status === 'OBSERVADO' ||
        c.status === 'RECHAZADO' ||
        c.status === 'ATRASADO',
    ).length;

    const avgRatio =
      total > 0
        ? demoCommitments.reduce(
            (acc, item) => acc + Math.min(1, item.currentProgress / Math.max(1, item.targetGoal)),
            0,
          ) / total
        : 0;

    return {
      delegationId: user.delegationId,
      delegationName: user.delegationName,
      compliancePercentage: Math.round(avgRatio * 100),
      totalCommitments: total,
      completedCount,
      inProgressCount,
      inReviewCount,
      observedOrDelayedCount,
      pendingEvidencesCount: demoPendingEvidences.filter((e) => e.status === 'PENDIENTE').length,
      commitments: demoCommitments.map((c) => ({ ...c })),
    };
  },
};
