import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthTokens, UserProfile } from '../types/sgr';

const KEYS = {
  ACCESS_TOKEN: 'sgr_access_token',
  REFRESH_TOKEN: 'sgr_refresh_token',
  USER_PROFILE: 'sgr_user_profile',
  REMEMBERED_IDENTIFIER: 'sgr_remembered_identifier',
} as const;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignorar si storage web no está disponible
    }
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignorar
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const sessionStorage = {
  async saveTokens(tokens: AuthTokens): Promise<void> {
    await setItem(KEYS.ACCESS_TOKEN, tokens.access);
    if (tokens.refresh) {
      await setItem(KEYS.REFRESH_TOKEN, tokens.refresh);
    }
  },

  async getAccessToken(): Promise<string | null> {
    return getItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return getItem(KEYS.REFRESH_TOKEN);
  },

  async saveUser(user: UserProfile): Promise<void> {
    await setItem(KEYS.USER_PROFILE, JSON.stringify(user));
  },

  async getUser(): Promise<UserProfile | null> {
    const raw = await getItem(KEYS.USER_PROFILE);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteItem(KEYS.ACCESS_TOKEN),
      deleteItem(KEYS.REFRESH_TOKEN),
      deleteItem(KEYS.USER_PROFILE),
    ]);
  },

  async saveRememberedIdentifier(identifier: string | null): Promise<void> {
    if (identifier && identifier.trim().length > 0) {
      await setItem(KEYS.REMEMBERED_IDENTIFIER, identifier.trim());
    } else {
      await deleteItem(KEYS.REMEMBERED_IDENTIFIER);
    }
  },

  async getRememberedIdentifier(): Promise<string | null> {
    return getItem(KEYS.REMEMBERED_IDENTIFIER);
  },
};
