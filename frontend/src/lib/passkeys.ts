import { NativeModules } from 'react-native';
import type { Passkey as PasskeyApi, PasskeyCreateRequest, PasskeyGetRequest } from 'react-native-passkey';

import { supabase } from './supabase';

type VerifyRegistration = Parameters<typeof supabase.auth.passkey.verifyRegistration>[0]['credential'];
type VerifyAuthentication = Parameters<typeof supabase.auth.passkey.verifyAuthentication>[0]['credential'];

/**
 * Native passkeys run the WebAuthn ceremony through the OS credential manager. They need a
 * development build (not Expo Go) and the Supabase WebAuthn rp_id domain associated with the
 * app (iOS webcredentials Associated Domains, Android Digital Asset Links).
 *
 * `react-native-passkey` is not in Expo Go. Load it only when the native module is linked so
 * the JS bundle can still open there, with passkeys reported as unavailable.
 */
function loadPasskey(): typeof PasskeyApi | null {
  if (!NativeModules.Passkey) return null;
  try {
    // Metro needs a static require string; a top-level import would still evaluate the
    // package, and calling into an unlinked native module throws.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('react-native-passkey') as typeof import('react-native-passkey')).Passkey;
  } catch {
    return null;
  }
}

export function passkeysSupported() {
  const Passkey = loadPasskey();
  if (!Passkey) return false;
  try {
    return Passkey.isSupported();
  } catch {
    return false;
  }
}

export const passkeyUnsupportedReason =
  'Passkeys need a development build of SpendWise with your Supabase domain linked to the app.';

function requirePasskey() {
  const Passkey = loadPasskey();
  if (!Passkey) throw new Error(passkeyUnsupportedReason);
  return Passkey;
}

export async function signInWithPasskey() {
  const Passkey = requirePasskey();
  const start = await supabase.auth.passkey.startAuthentication();
  if (start.error) throw new Error(start.error.message);
  const credential = await Passkey.get(start.data.options as unknown as PasskeyGetRequest);
  const verify = await supabase.auth.passkey.verifyAuthentication({
    challengeId: start.data.challenge_id,
    credential: credential as unknown as VerifyAuthentication,
  });
  if (verify.error) throw new Error(verify.error.message);
}

export async function registerPasskey() {
  const Passkey = requirePasskey();
  const start = await supabase.auth.passkey.startRegistration();
  if (start.error) throw new Error(start.error.message);
  const credential = await Passkey.create(start.data.options as unknown as PasskeyCreateRequest);
  const verify = await supabase.auth.passkey.verifyRegistration({
    challengeId: start.data.challenge_id,
    credential: credential as unknown as VerifyRegistration,
  });
  if (verify.error) throw new Error(verify.error.message);
}
