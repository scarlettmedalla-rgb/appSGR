import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from './endpoints';
import { sessionStorage } from './storage';
import { ApiErrorInfo } from '../types/sgr';

type UnauthorizedListener = (reason?: string) => void;

let unauthorizedListener: UnauthorizedListener | null = null;
let isRefreshing = false;
let refreshSubscribers: Array<(newToken: string | null) => void> = [];

export function registerUnauthorizedListener(listener: UnauthorizedListener | null): void {
  unauthorizedListener = listener;
}

function notifyRefreshSubscribers(newToken: string | null): void {
  refreshSubscribers.forEach((callback) => callback(newToken));
  refreshSubscribers = [];
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
  },
});

// Adjunta automáticamente Authorization: Bearer <token> en cada petición
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await sessionStorage.getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// Maneja refresco de JWT, expiración de sesión (HTTP 401) y errores HTTP 403
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    const isAuthEndpoint =
      originalRequest?.url?.includes(API_ENDPOINTS.auth.login) ||
      originalRequest?.url?.includes(API_ENDPOINTS.auth.refresh) ||
      originalRequest?.url?.includes(API_ENDPOINTS.auth.passwordReset);

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = await sessionStorage.getRefreshToken();

      if (refreshToken) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            refreshSubscribers.push((newToken) => {
              if (!newToken) {
                reject(error);
                return;
              }
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              resolve(apiClient(originalRequest));
            });
          });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const refreshResponse = await axios.post(
            `${API_BASE_URL}${API_ENDPOINTS.auth.refresh}`,
            { refresh: refreshToken },
            { timeout: 15000 },
          );
          const newAccessToken: string | undefined =
            refreshResponse.data?.access ?? refreshResponse.data?.token;
          const newRefreshToken: string | undefined =
            refreshResponse.data?.refresh ?? refreshToken;

          if (newAccessToken) {
            await sessionStorage.saveTokens({
              access: newAccessToken,
              refresh: newRefreshToken,
            });
            notifyRefreshSubscribers(newAccessToken);
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            }
            return apiClient(originalRequest);
          }
        } catch {
          notifyRefreshSubscribers(null);
        } finally {
          isRefreshing = false;
        }
      }

      // Si no se pudo refrescar el token, limpiar sesión y redirigir al login
      await sessionStorage.clearSession();
      unauthorizedListener?.(
        'Tu sesión ha expirado por seguridad. Vuelve a iniciar sesión para continuar.',
      );
    }

    return Promise.reject(error);
  },
);

/**
 * Resuelve URLs relativas de archivos entregados por Django (ej. /media/evidencias/foto.jpg)
 * a una URL absoluta usando API_BASE_URL.
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('file://') || url.startsWith('content://')) {
    return url;
  }
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${normalized}`;
}

/**
 * Traduce errores de Axios/Django REST a mensajes claros en español,
 * incluyendo trato especial para permisos denegados por delegación (HTTP 403).
 */
export function parseApiError(error: unknown): ApiErrorInfo {
  if (isApiErrorInfo(error)) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as Record<string, unknown> | undefined;

    if (!error.response) {
      return {
        code: 'NETWORK',
        message:
          'No se pudo conectar con el servidor SGR. Verifica tu conexión a internet o el estado del servidor en AWS.',
      };
    }

    const detailMessage = extractServerDetail(data);

    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        message:
          detailMessage ||
          'Credenciales incorrectas o sesión expirada. Verifica tu usuario y contraseña.',
      };
    }

    if (status === 403) {
      return {
        status,
        code: 'FORBIDDEN',
        message:
          detailMessage ||
          'Permiso denegado por delegación: no cuentas con autorización para consultar o modificar registros fuera de tu delegación municipal asignada.',
      };
    }

    if (status === 400 || status === 422) {
      const fieldErrors = extractFieldErrors(data);
      return {
        status,
        code: 'VALIDATION',
        message:
          detailMessage ||
          fieldErrors?.archivo || fieldErrors?.accion || fieldErrors?.descripcion ||
          'Algunos datos ingresados no son válidos. Revisa los campos marcados.',
        fieldErrors,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'SERVER',
        message:
          detailMessage ||
          'Ruta de API no encontrada (HTTP 404). Verifica que el módulo REST/JWT esté desplegado en el servidor Django o activa EXPO_PUBLIC_DEMO_MODE=true.',
      };
    }

    if (status && status >= 500) {
      return {
        status,
        code: 'SERVER',
        message:
          'El servidor municipal presentó un inconveniente temporal. Intenta nuevamente en unos momentos.',
      };
    }

    return {
      status,
      code: 'UNKNOWN',
      message: detailMessage || `Error inesperado del servidor (HTTP ${status}).`,
    };
  }

  if (error instanceof Error) {
    return {
      code: 'UNKNOWN',
      message: error.message,
    };
  }

  return {
    code: 'UNKNOWN',
    message: 'Ocurrió un error inesperado. Intenta nuevamente.',
  };
}

function isApiErrorInfo(value: unknown): value is ApiErrorInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof (value as ApiErrorInfo).message === 'string' &&
    !axios.isAxiosError(value) &&
    !(value instanceof Error)
  );
}

function extractServerDetail(data?: Record<string, unknown>): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const candidateKeys = ['detail', 'message', 'error', 'non_field_errors'];
  for (const key of candidateKeys) {
    const val = data[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
    if (Array.isArray(val) && typeof val[0] === 'string') {
      return val[0];
    }
  }
  return undefined;
}

function extractFieldErrors(
  data?: Record<string, unknown>,
): Record<string, string> | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const errors: Record<string, string> = {};
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'detail' || key === 'message' || key === 'error') return;
    if (typeof value === 'string') {
      errors[key] = value;
    } else if (Array.isArray(value) && typeof value[0] === 'string') {
      errors[key] = value[0];
    }
  });
  return Object.keys(errors).length > 0 ? errors : undefined;
}
