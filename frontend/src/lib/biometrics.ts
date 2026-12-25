import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

import type { IconName } from '@/components/ui/icon';

export type BiometricSupport = {
  available: boolean;
  /** "Face ID", "Touch ID", "Fingerprint"… for button and setting labels. */
  label: string;
  icon: IconName;
  /** Why biometrics can't be used, when unavailable. */
  reason?: string;
};

const CREDENTIALS_KEY = 'spendwise.biometric-credentials';
const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
export type BiometricCredentials = z.infer<typeof credentialsSchema>;

const storeOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export async function getBiometricSupport(): Promise<BiometricSupport> {
  const [hasHardware, isEnrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  const ios = Platform.OS === 'ios';
  const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  const finger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
  const label = face ? (ios ? 'Face ID' : 'Face Unlock') : finger ? (ios ? 'Touch ID' : 'Fingerprint') : 'Biometrics';
  const icon: IconName = face ? 'face' : 'fingerprint';
  if (!hasHardware) return { available: false, label, icon, reason: 'This device has no biometric hardware.' };
  if (!isEnrolled) return { available: false, label, icon, reason: `Set up ${label} in your device settings first.` };
  return { available: true, label, icon };
}

export async function authenticate(promptMessage: string) {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });
  return result.success;
}

/** Email of the account saved for biometric sign-in, without prompting. */
export async function biometricSignInEmail() {
  const raw = await SecureStore.getItemAsync(CREDENTIALS_KEY, storeOptions);
  const parsed = credentialsSchema.safeParse(raw ? JSON.parse(raw) : null);
  return parsed.success ? parsed.data.email : null;
}

export async function saveBiometricCredentials(credentials: BiometricCredentials) {
  await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(credentialsSchema.parse(credentials)), storeOptions);
}

/** Prompts for biometrics, then returns the saved credentials (null if cancelled or none saved). */
export async function unlockBiometricCredentials(promptMessage: string) {
  const raw = await SecureStore.getItemAsync(CREDENTIALS_KEY, storeOptions);
  if (!raw) return null;
  if (!(await authenticate(promptMessage))) return null;
  const parsed = credentialsSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : null;
}

export async function clearBiometricCredentials() {
  await SecureStore.deleteItemAsync(CREDENTIALS_KEY, storeOptions);
}
