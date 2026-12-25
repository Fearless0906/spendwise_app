import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNotifications } from '@/lib/queries';

import { Avatar } from './avatar';
import { IconButton } from './ui/button';
import { Text } from './ui/text';

function HeaderShell({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="z-20 flex-row items-center justify-between gap-md border-b border-line bg-surface px-page-margin py-md"
      style={{ paddingTop: insets.top + 12 }}
    >
      {children}
    </View>
  );
}

/** Notifications + Add actions shared by every main screen's app bar. */
export function HeaderActions({ addActive, notificationsActive }: { addActive?: boolean; notificationsActive?: boolean }) {
  const router = useRouter();
  const notifications = useNotifications();
  const unread = notifications.data?.filter((item) => !item.read_at).length ?? 0;
  return (
    <View className="flex-row items-center gap-sm">
      <IconButton
        icon="notifications"
        accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        active={notificationsActive}
        badge={unread}
        onPress={() => router.navigate('/notifications')}
      />
      <IconButton
        icon="add"
        accessibilityLabel="Add Transaction"
        active={addActive}
        onPress={() => router.navigate('/transactions/new')}
      />
    </View>
  );
}

export function TitleAppBar({ title }: { title: string }) {
  return (
    <HeaderShell>
      <Text variant="headline-lg" accessibilityRole="header">
        {title}
      </Text>
      <HeaderActions />
    </HeaderShell>
  );
}

export function BackAppBar({
  title,
  onBack,
  addActive,
  notificationsActive,
}: {
  title: string;
  onBack: () => void;
  addActive?: boolean;
  notificationsActive?: boolean;
}) {
  return (
    <HeaderShell>
      <View className="min-w-0 flex-1 flex-row items-center gap-sm">
        <IconButton icon="arrow_back" accessibilityLabel="Back" onPress={onBack} />
        <Text variant="title-lg" accessibilityRole="header" numberOfLines={1} className="flex-1">
          {title}
        </Text>
      </View>
      <HeaderActions addActive={addActive} notificationsActive={notificationsActive} />
    </HeaderShell>
  );
}

export function ModalAppBar({ title, step, onClose, stepTone = 'neutral' }: {
  title: string;
  step: string;
  onClose: () => void;
  stepTone?: 'neutral' | 'soft';
}) {
  return (
    <HeaderShell>
      <View className="flex-row items-center gap-md">
        <IconButton icon="close" accessibilityLabel={`Close ${title}`} onPress={onClose} />
        <Text variant="title-lg" accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View className={`rounded-full px-md py-xs ${stepTone === 'soft' ? 'bg-primary-soft' : 'bg-surface-2'}`}>
        <Text variant="label-md" className={stepTone === 'soft' ? 'text-on-primary-soft' : 'text-ink-2'}>
          {step}
        </Text>
      </View>
    </HeaderShell>
  );
}

export function GreetingAppBar({ name, greeting, onAvatarPress }: { name: string; greeting: string; onAvatarPress: () => void }) {
  return (
    <HeaderShell>
      <View className="min-w-0 flex-1 flex-row items-center gap-md">
        <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={onAvatarPress}>
          <Avatar name={name} size={40} />
        </Pressable>
        <View className="min-w-0 flex-1">
          <Text variant="label-sm" className="text-ink-2">
            SpendWise · {greeting}
          </Text>
          <Text variant="title-lg" numberOfLines={1}>
            {name}
          </Text>
        </View>
      </View>
      <HeaderActions />
    </HeaderShell>
  );
}
