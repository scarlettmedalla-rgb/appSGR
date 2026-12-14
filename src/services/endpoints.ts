/**
 * Configuración centralizada de conexión al backend Django REST desplegado en AWS.
 *
 * Para ajustar rápidamente los nombres exactos de rutas del backend Django:
 * 1. Cambia `EXPO_PUBLIC_API_URL` en `.env` si cambia la IP/dominio o se agrega HTTPS.
 * 2. Ajusta las rutas relativas en `API_ENDPOINTS` según `urls.py` de Django.
 */

const rawBaseUrl =
  process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://98.95.123.158';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export const IS_DEMO_MODE =
  (process.env.EXPO_PUBLIC_DEMO_MODE ?? 'false').toLowerCase() === 'true';

export const API_ENDPOINTS = {
  // Autenticación JWT y sesión
  auth: {
    login: '/api/auth/login/',
    refresh: '/api/auth/token/refresh/',
    logout: '/api/auth/logout/',
    me: '/api/auth/me/',
    passwordReset: '/api/auth/password-reset/',
  },

  // Compromisos (Perfil Funcionario / Gestor y consultas generales)
  commitments: {
    list: '/api/compromisos/',
    detail: (commitmentId: string) => `/api/compromisos/${commitmentId}/`,
    submitEvidence: (commitmentId: string) =>
      `/api/compromisos/${commitmentId}/evidencias/`,
  },

  // Revisión y supervisión (Perfil Coordinador de Delegación)
  coordinator: {
    pendingEvidences: '/api/evidencias/pendientes/',
    evidenceDetail: (evidenceId: string) => `/api/evidencias/${evidenceId}/`,
    approveEvidence: (evidenceId: string) =>
      `/api/evidencias/${evidenceId}/aprobar/`,
    rejectEvidence: (evidenceId: string) =>
      `/api/evidencias/${evidenceId}/rechazar/`,
    delegationSummary: '/api/delegacion/resumen/',
  },
} as const;

export const UPLOAD_LIMITS = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
  maxFileSizeLabel: '10 MB',
  allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'],
  allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf'],
} as const;
