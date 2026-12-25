import { usePathname, useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_HEIGHT } from './screen';
import { Icon, type IconName } from './ui/icon';
import { Text } from './ui/text';

type Tab = { href: Href; label: string; icon: IconName; matches: (path: string) => boolean };

const tabs: Tab[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard', matches: (p) => ['/dashboard', '/wallets', '/transfers'].some((prefix) => p.startsWith(prefix)) },
  {
    href: '/history',
    label: 'History',
    icon: 'receipt_long',
    // Transaction details live under History in the design.
    matches: (p) => p.startsWith('/history') || (p.startsWith('/transactions/') && p !== '/transactions/new'),
  },
  { href: '/reports', label: 'Reports', icon: 'bar_chart', matches: (p) => p.startsWith('/reports') },
  { href: '/settings', label: 'Settings', icon: 'settings', matches: (p) => p.startsWith('/settings') },
];

export function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      className="absolute inset-x-0 bottom-0 z-30 flex-row border-t border-line bg-surface"
      style={{ height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }}
    >
      {tabs.map((tab) => {
        const active = tab.matches(pathname);
        return (
          <Pressable
            key={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => router.navigate(tab.href)}
            className="flex-1 items-center justify-center gap-xs"
          >
            <View className={`items-center justify-center rounded-full px-md py-0.5 ${active ? 'bg-primary-soft' : ''}`}>
              <Icon name={tab.icon} size={20} color={active ? 'on-primary-soft' : 'ink-2'} filled={active} />
            </View>
            <Text variant="label-sm" className={active ? 'text-on-primary-soft' : 'text-ink-2'}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
