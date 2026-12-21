export type UserRole = 'FUNCIONARIO' | 'COORDINADOR';

export type CommitmentStatus =
  | 'EN_PROGRESO'
  | 'EN_REVISION'
  | 'CUMPLIDO'
  | 'APROBADO'
  | 'OBSERVADO'
  | 'RECHAZADO'
  | 'ATRASADO';

export type EvidenceReviewStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email: string;
  rut: string;
  role: UserRole;
  roleLabel: string;
  delegationId: string;
  delegationName: string;
}

export interface AuthTokens {
  access: string;
  refresh?: string;
}

export interface AuthSession {
  user: UserProfile;
  tokens: AuthTokens;
}

export interface CommitmentHistoryItem {
  id: string;
  date: string;
  action: string;
  actorName: string;
  actorRole?: string;
  comment?: string;
  progressAdded?: number;
  statusResult?: CommitmentStatus;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: 'image' | 'pdf';
}

export interface Commitment {
  demoDraft?: { avance: string; cierre: string };
  id: string;
  code: string;
  title: string;
  description: string;
  delegationId: string;
  delegationName: string;
  responsibleId: string;
  responsibleName: string;
  dueDate: string;
  tubeStatus?: string;
  validationStatus?: string;
  intakeBlockReason?: string;
  awaitingReview?: boolean;
  currentProgress: number;
  targetGoal: number;
  unitLabel: string;
  status: CommitmentStatus;
  updatedAt: string;
  history: CommitmentHistoryItem[];
}

export interface LocalAttachment {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf';
}

export interface EvidenceSubmissionPayload {
  commitmentId: string;
  action: 'adjuntar' | 'avance' | 'solicitar_cierre';
  description: string;
  attachment: LocalAttachment;
}

export interface PendingEvidence {
  id: string;
  commitmentId: string;
  commitmentCode: string;
  commitmentTitle: string;
  delegationId: string;
  delegationName: string;
  submittedById: string;
  submittedByName: string;
  submittedAt: string;
  reportedProgress: number;
  currentCommitmentProgress: number;
  commitmentTargetGoal: number;
  unitLabel: string;
  description: string;
  attachmentUrl: string;
  attachmentName: string;
  attachmentMimeType: string;
  attachmentType: 'image' | 'pdf';
  status: EvidenceReviewStatus;
  observation?: string;
}

export interface DelegationSummary {
  delegationId: string;
  delegationName: string;
  compliancePercentage: number;
  totalCommitments: number;
  completedCount: number;
  inProgressCount: number;
  inReviewCount: number;
  observedOrDelayedCount: number;
  pendingEvidencesCount: number;
  commitments: Commitment[];
}

export interface ApiErrorInfo {
  status?: number;
  message: string;
  code?: 'UNAUTHORIZED' | 'FORBIDDEN' | 'NETWORK' | 'VALIDATION' | 'SERVER' | 'UNKNOWN';
  fieldErrors?: Record<string, string>;
}
