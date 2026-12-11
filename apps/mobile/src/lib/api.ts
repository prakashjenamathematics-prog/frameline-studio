import { FrameLineApiClient } from '@frameline/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const TOKEN_KEY = 'frameline_mobile_auth_token';

function resolveDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) return envUrl;
  // Android emulator maps host localhost to 10.0.2.2; iOS simulator & web use localhost
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api';
  }
  return 'http://localhost:4000/api';
}

export const MOBILE_API_BASE_URL = resolveDefaultApiUrl();

let cachedToken: string | null = null;

export async function getMobileToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
    return cachedToken;
  } catch {
    return null;
  }
}

export async function setMobileToken(token: string | null): Promise<void> {
  cachedToken = token;
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const mobileApiClient = new FrameLineApiClient({
  baseUrl: MOBILE_API_BASE_URL,
  getToken: () => getMobileToken(),
});

export function resolveMobileMediaUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const origin = MOBILE_API_BASE_URL.replace(/\/api\/?$/, '');
  return `${origin}${url}`;
}
