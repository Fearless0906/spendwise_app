import { Passkey, type PasskeyCreateRequest, type PasskeyGetRequest } from 'react-native-passkey';

import { supabase } from './supabase';

type VerifyRegistration = Parameters<typeof supabase.auth.passkey.verifyRegistration>[0]['credential'];
type VerifyAuthentication = Parameters<typeof supabase.auth.passkey.verifyAuthentication>[0]['credential'];

/**
 * Native passkeys run the WebAuthn ceremony through the OS credential manager. They need a
 * development build (not Expo Go) and the Supabase WebAuthn rp_id domain associated with the
 * app (iOS webcredentials Associated Domains, Android Digital Asset Links).
 */
export function passkeysSupported() {
  try {
    return Passkey.isSupported();
  } catch {
    return false;
  }
}

export const passkeyUnsupportedReason =
  'Passkeys need a development build of SpendWise with your Supabase domain linked to the app.';

export async function signInWithPasskey() {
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
  const start = await supabase.auth.passkey.startRegistration();
  if (start.error) throw new Error(start.error.message);
  const credential = await Passkey.create(start.data.options as unknown as PasskeyCreateRequest);
  const verify = await supabase.auth.passkey.verifyRegistration({
    challengeId: start.data.challenge_id,
    credential: credential as unknown as VerifyRegistration,
  });
  if (verify.error) throw new Error(verify.error.message);
}
