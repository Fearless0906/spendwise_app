import * as Linking from 'expo-linking';

/**
 * Where the link in a confirmation email returns to: the app itself (`spendwise://` in a build,
 * `exp://` in Expo Go) or the current site on web. Supabase must list it under Redirect URLs.
 */
export const emailRedirectTo = () => Linking.createURL('/sign-in');
