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
      className="z-20 flex-row items-center justify-between gap-md bg-background px-page-margin py-md"
      style={{ paddingTop: insets.top + 12 }}
    >
      {children}
    </View>
  );
}

/** Notifications, shared by every main screen's app bar, after any action of the screen's own. */
export function HeaderActions({ notificationsActive, action }: { notificationsActive?: boolean; action?: React.ReactNode }) {
  const router = useRouter();
  const notifications = useNotifications();
  const unread = notifications.data?.filter((item) => !item.read_at).length ?? 0;
  return (
    <View className="flex-row items-center gap-sm">
      {action}
      <IconButton
        icon="info"
        accessibilityLabel="SpendWise AI"
        onPress={() => router.navigate('/ai')}
      />
      <IconButton
        icon="notifications"
        accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        active={notificationsActive}
        badge={unread}
        onPress={() => router.navigate('/notifications')}
      />
    </View>
  );
}

export function TitleAppBar({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <HeaderShell>
      <Text variant="headline-lg" accessibilityRole="header">
        {title}
      </Text>
      <HeaderActions action={action} />
    </HeaderShell>
  );
}

export function BackAppBar({
  title,
  onBack,
  notificationsActive,
}: {
  title: string;
  onBack: () => void;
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
      <HeaderActions notificationsActive={notificationsActive} />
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

export function GreetingAppBar({
  name,
  avatarPath,
  greeting,
  onAvatarPress,
}: {
  name: string;
  avatarPath?: string | null;
  greeting: string;
  onAvatarPress: () => void;
}) {
  return (
    <HeaderShell>
      <View className="min-w-0 flex-1 flex-row items-center gap-md">
        <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={onAvatarPress}>
          <Avatar name={name} path={avatarPath} size={40} />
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
