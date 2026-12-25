import { Redirect } from 'expo-router';

import { useProfile } from '@/lib/queries';

import { LoadingState } from './screen';

/** After sign-in/up: new accounts go through the Welcome Guide, returning ones to the dashboard. */
export function PostAuthRedirect() {
  const profile = useProfile();
  if (profile.isPending) return <LoadingState />;
  return <Redirect href={profile.data && !profile.data.onboarded ? '/welcome' : '/dashboard'} />;
}
