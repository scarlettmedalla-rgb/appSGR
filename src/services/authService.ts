import { apiClient, parseApiError } from './api';
import { API_ENDPOINTS, IS_DEMO_MODE } from './endpoints';
import { demoBackend } from './demoData';
import { AuthSession, UserProfile, UserRole } from '../types/sgr';

type RawRecord = Record<string, unknown>;

function normalizeRole(rawRole: unknown): UserRole {
  const value = String(rawRole ?? '')
    .trim()
    .toUpperCase();
  if (
    value.includes('COORDINADOR') ||
    value.includes('COORDINATOR') ||
    value.includes('SUPERVISOR') ||
    value.includes('JEFE')
  ) {
    return 'COORDINADOR';
  }
  return 'FUNCIONARIO';
}

export function normalizeUserProfile(raw: RawRecord, fallbackUsername = ''): UserProfile {
  const role = normalizeRole(raw.role ?? raw.rol ?? raw.perfil ?? raw.tipo_usuario);
  const delegationObj = (raw.delegation ?? raw.delegacion) as RawRecord | string | undefined;

  const delegationId =
    typeof delegationObj === 'object' && delegationObj !== null
      ? String(delegationObj.id ?? delegationObj.codigo ?? 'del-0')
      : String(raw.delegation_id ?? raw.delegacion_id ?? 'del-0');

  const delegationName =
    typeof delegationObj === 'string'
      ? delegationObj
      : typeof delegationObj === 'object' && delegationObj !== null
        ? String(delegationObj.nombre ?? delegationObj.name ?? 'Delegación Municipal')
        : String(
            raw.delegation_name ??
              raw.delegacion_nombre ??
              'Ilustre Municipalidad de La Serena',
          );

  const firstName = String(raw.first_name ?? raw.nombres ?? '').trim();
  const lastName = String(raw.last_name ?? raw.apellidos ?? '').trim();
  const combinedName = `${firstName} ${lastName}`.trim();

  const fullName = String(
    raw.full_name ??
      raw.fullName ??
      raw.nombre_completo ??
      raw.nombre ??
      (combinedName || raw.username || fallbackUsername || 'Usuario Municipal'),
  );

  return {
    id: String(raw.id ?? raw.pk ?? '0'),
    username: String(raw.username ?? raw.usuario ?? fallbackUsername),
    fullName,
    email: String(raw.email ?? raw.correo ?? ''),
    rut: String(raw.rut ?? raw.run ?? 'No registrado'),
    role,
    roleLabel: String(
      raw.role_label ??
        raw.rol_nombre ??
        (role === 'COORDINADOR'
          ? 'Coordinador de Delegación'
          : 'Funcionario / Gestor'),
    ),
    delegationId,
    delegationName,
  };
}

export const authService = {
  async login(identifier: string, password: string): Promise<AuthSession> {
    if (IS_DEMO_MODE) {
      return demoBackend.login(identifier, password);
    }

    try {
      const response = await apiClient.post(API_ENDPOINTS.auth.login, {
        username: identifier.trim(),
        identifier: identifier.trim(),
        password,
      });

      const data = response.data as RawRecord;
      const access = String(
        data.access ??
          data.access_token ??
          data.token ??
          (data.tokens as RawRecord | undefined)?.access ??
          '',
      );
      const refresh =
        (data.refresh ??
          data.refresh_token ??
          (data.tokens as RawRecord | undefined)?.refresh) as string | undefined;

      if (!access) {
        throw {
          code: 'SERVER',
          message: 'La respuesta del servidor no incluyó un token JWT válido.',
        };
      }

      const rawUser = (data.user ?? data.usuario ?? data.profile) as RawRecord | undefined;
      let user: UserProfile;

      if (rawUser && typeof rawUser === 'object') {
        user = normalizeUserProfile(rawUser, identifier);
      } else {
        // Si el endpoint JWT (ej. SimpleJWT) solo devuelve tokens, consultar /me/
        const meResponse = await apiClient.get(API_ENDPOINTS.auth.me, {
          headers: { Authorization: `Bearer ${access}` },
        });
        user = normalizeUserProfile(meResponse.data as RawRecord, identifier);
      }

      return {
        user,
        tokens: { access, refresh },
      };
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async fetchProfile(): Promise<UserProfile> {
    if (IS_DEMO_MODE) {
      throw { code: 'UNKNOWN', message: 'Perfil cargado desde sesión demo local.' };
    }
    try {
      const response = await apiClient.get(API_ENDPOINTS.auth.me);
      return normalizeUserProfile(response.data as RawRecord);
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async requestPasswordReset(identifier: string): Promise<{ message: string }> {
    if (IS_DEMO_MODE) {
      return demoBackend.requestPasswordReset(identifier);
    }
    try {
      const response = await apiClient.post(API_ENDPOINTS.auth.passwordReset, {
        email: identifier.trim(),
        username: identifier.trim(),
        identifier: identifier.trim(),
      });
      const data = response.data as RawRecord;
      return {
        message: String(
          data.detail ??
            data.message ??
            'Si la cuenta existe en el sistema, recibirás un correo con los pasos para restablecer tu contraseña.',
        ),
      };
    } catch (error) {
      throw parseApiError(error);
    }
  },

  async logout(refreshToken?: string | null): Promise<void> {
    if (IS_DEMO_MODE) return;
    try {
      await apiClient.post(API_ENDPOINTS.auth.logout, {
        refresh: refreshToken ?? undefined,
      });
    } catch {
      // El cierre de sesión local siempre debe completarse aunque el backend no responda
    }
  },
};
