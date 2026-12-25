import type * as Native from './passkeys';
import { supabase } from './supabase';

export const passkeysSupported: typeof Native.passkeysSupported = () =>
  typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';

export const passkeyUnsupportedReason = 'This browser does not support passkeys.';

export const signInWithPasskey: typeof Native.signInWithPasskey = async () => {
  const { error } = await supabase.auth.signInWithPasskey();
  if (error) throw new Error(error.message);
};

export const registerPasskey: typeof Native.registerPasskey = async () => {
  const { error } = await supabase.auth.registerPasskey();
  if (error) throw new Error(error.message);
};
