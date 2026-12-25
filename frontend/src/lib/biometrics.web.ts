import type * as Native from './biometrics';

export type { BiometricCredentials, BiometricSupport } from './biometrics';

// Browsers have no Face ID / fingerprint API that can guard stored credentials, so on web
// biometric sign-in and the app lock are reported as unavailable and never enforced.
const unavailable: Native.BiometricSupport = {
  available: false,
  label: 'Face ID',
  icon: 'face',
  reason: 'Available in the SpendWise iOS and Android apps.',
};

export const getBiometricSupport: typeof Native.getBiometricSupport = async () => unavailable;
export const authenticate: typeof Native.authenticate = async () => false;
export const biometricSignInEmail: typeof Native.biometricSignInEmail = async () => null;
export const saveBiometricCredentials: typeof Native.saveBiometricCredentials = async () => {};
export const unlockBiometricCredentials: typeof Native.unlockBiometricCredentials = async () => null;
export const clearBiometricCredentials: typeof Native.clearBiometricCredentials = async () => {};
