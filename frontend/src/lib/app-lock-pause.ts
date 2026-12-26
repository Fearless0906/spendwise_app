/**
 * The gallery, camera and share sheet put the app in the background, which would normally
 * trigger Biometric Lock. Wrap those calls so a trip the app started itself doesn't lock it.
 */

/** Someone who stays away longer than this has to unlock again. */
const MAX_AWAY_MS = 2 * 60_000;
/** The "app is active again" events can arrive just after the picker returns. */
const SETTLE_MS = 1000;

let paused = 0;
let lockNow: (() => void) | null = null;

export const isAppLockPaused = () => paused > 0;

export function onAppLockOverdue(lock: () => void) {
  lockNow = lock;
  return () => {
    lockNow = null;
  };
}

export async function withoutAppLock<T>(task: () => Promise<T>) {
  const startedAt = Date.now();
  paused += 1;
  try {
    return await task();
  } finally {
    if (Date.now() - startedAt > MAX_AWAY_MS) lockNow?.();
    setTimeout(() => {
      paused -= 1;
    }, SETTLE_MS);
  }
}
