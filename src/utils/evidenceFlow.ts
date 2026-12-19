import type { Commitment, EvidenceSubmissionPayload, LocalAttachment } from '../types/sgr';

type EvidenceAction = EvidenceSubmissionPayload['action'];
type Stage = Pick<Commitment, 'status' | 'tubeStatus' | 'validationStatus' | 'intakeBlockReason' | 'awaitingReview'>;

export function evidenceStage(c: Stage) {
  if (c.status === 'CUMPLIDO' || c.status === 'APROBADO') {
    return { mode: 'locked', hint: 'Cierre aprobado. El folio ya está realizado.' } as const;
  }
  if (c.intakeBlockReason || c.status === 'RECHAZADO' ||
      (c.validationStatus && c.validationStatus !== 'Approved')) {
    return { mode: 'locked', hint: c.intakeBlockReason || 'Se necesita la aprobación del ingreso en la web.' } as const;
  }
  if (c.awaitingReview || c.status === 'EN_REVISION') {
    return { mode: 'locked', hint: 'Cierre enviado a revisión. Espera la respuesta del verificador.' } as const;
  }
  if (c.tubeStatus === 'Ingresado' || c.tubeStatus === 'Pendiente') {
    return { mode: 'backup', hint: c.tubeStatus === 'Ingresado'
      ? 'Registra el seguimiento en la web. Aquí puedes adjuntar respaldos.'
      : 'Inicia la gestión en la web. Aquí puedes adjuntar respaldos.' } as const;
  }
  if (c.tubeStatus !== 'En proceso') {
    return { mode: 'locked', hint: 'Actualiza el folio para comprobar su etapa en el tubo de trabajo.' } as const;
  }
  return { mode: 'work', hint: c.status === 'OBSERVADO'
    ? 'Revisa la observación y envía una nueva foto para solicitar el cierre.'
    : 'Guarda un avance o solicita el cierre con una fotografía.' } as const;
}

export function evidenceAction(
  c: Stage,
  requestClosure: boolean,
  kind?: LocalAttachment['kind'],
): EvidenceAction | null {
  const { mode } = evidenceStage(c);
  if (!kind || mode === 'locked') return null;
  if (requestClosure) return mode === 'work' && kind === 'image' ? 'solicitar_cierre' : null;
  return mode === 'backup' || kind === 'pdf' ? 'adjuntar' : 'avance';
}

export function evidenceReceipt(action: EvidenceAction, result: Commitment) {
  if (result.awaitingReview || result.status === 'EN_REVISION') {
    return { title: 'Cierre enviado a revisión', detail: 'El verificador debe aprobar el cierre para completar el compromiso.' };
  }
  if (action === 'solicitar_cierre') {
    return { title: 'Comprueba el folio', detail: 'El servidor recibió el archivo, pero no confirmó la revisión. Consulta el historial antes de volver a enviarlo.' };
  }
  return { title: action === 'avance' ? 'Avance guardado' : 'Respaldo guardado',
    detail: 'La evidencia quedó en el historial. No se solicitó el cierre.' };
}
