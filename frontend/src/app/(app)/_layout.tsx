import { Redirect, Tabs } from 'expo-router';

import { TabBar } from '@/components/tab-bar';
import { useAuth } from '@/providers/auth-provider';
import { useColors } from '@/providers/theme-provider';

export default function AppLayout() {
  const { session } = useAuth();
  const colors = useColors();
  if (!session) return <Redirect href="/sign-in" />;

  return (
    <Tabs tabBar={() => <TabBar />} backBehavior="history" screenOptions={{ headerShown: false, animation: 'shift', sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="dashboard" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="settings" />
      {/* Pushed screens keep the bottom tab bar visible, as in the design. */}
      <Tabs.Screen name="transactions/new" options={{ href: null }} />
      <Tabs.Screen name="transactions/[id]" options={{ href: null }} />
      <Tabs.Screen name="wallets" options={{ href: null }} />
      <Tabs.Screen name="transfers/new" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="ai" options={{ href: null }} />
    </Tabs>
  );
}
