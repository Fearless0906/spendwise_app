import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BackAppBar } from '@/components/app-bar';
import { ErrorState, LoadingState, Screen } from '@/components/screen';
import { LinkButton } from '@/components/ui/button';
import { Icon, type ColorToken, type IconName } from '@/components/ui/icon';
import { Card, EmptyState, ListCard, SectionHeader } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import { formatRelative } from '@/lib/format';
import { useDeleteNotification, useMarkNotificationsRead, useNotifications, useProfile } from '@/lib/queries';
import type { AppNotification } from '@/lib/schemas';

const kindStyle: Record<AppNotification['kind'], { icon: IconName; color: ColorToken; bg: string; href?: Href }> = {
  budget_warning: { icon: 'warning', color: 'warning', bg: 'bg-warning/10', href: '/reports' },
  budget_exceeded: { icon: 'error', color: 'danger', bg: 'bg-danger/10', href: '/reports' },
  transfer: { icon: 'swap_horiz', color: 'secondary', bg: 'bg-secondary/10', href: '/wallets' },
  welcome: { icon: 'celebration', color: 'on-primary-soft', bg: 'bg-primary-soft' },
};

/** Opened from the bell. Rows are written by database triggers (see the notifications migration). */
export default function NotificationsScreen() {
  const router = useRouter();
  const notifications = useNotifications();
  const profile = useProfile();
  const markRead = useMarkNotificationsRead();
  const dismiss = useDeleteNotification();

  const back = () => (router.canGoBack() ? router.back() : router.navigate('/dashboard'));
  const header = <BackAppBar title="Notifications" onBack={back} notificationsActive />;

  if (notifications.isLoading || notifications.error) {
    return (
      <Screen header={header}>
        {notifications.error ? (
          <ErrorState error={notifications.error} onRetry={notifications.refetch} />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const items = notifications.data ?? [];
  const unread = items.filter((item) => !item.read_at);
  const earlier = items.filter((item) => item.read_at);

  const open = (item: AppNotification) => {
    if (!item.read_at) markRead.mutate([item.id]);
    const href = kindStyle[item.kind].href;
    if (href) router.navigate(href);
  };

  const renderList = (list: AppNotification[]) => (
    <ListCard>
      {list.map((item) => {
        const style = kindStyle[item.kind];
        return (
          <View key={item.id} className={`px-lg py-md ${item.read_at ? '' : 'bg-primary-soft/30'}`}>
            <View className="flex-row items-start gap-md">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.read_at ? '' : 'Unread. '}${item.title}. ${item.body}`}
                onPress={() => open(item)}
                className="min-w-0 flex-1 flex-row items-start gap-md"
              >
                <View className={`h-10 w-10 items-center justify-center rounded-full ${style.bg}`}>
                  <Icon name={style.icon} size={20} color={style.color} />
                </View>
                <View className="min-w-0 flex-1 gap-xs">
                  <View className="flex-row items-center gap-sm">
                    <Text variant="title-md" className="flex-1">
                      {item.title}
                    </Text>
                    {!item.read_at && <View className="h-2 w-2 rounded-full bg-primary" />}
                  </View>
                  <Text variant="body-sm" numeric className="text-ink-2">
                    {item.body}
                  </Text>
                  <Text variant="label-sm" className="text-ink-2">
                    {formatRelative(item.created_at)}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Dismiss ${item.title}`}
                onPress={() => dismiss.mutate(item.id)}
                hitSlop={8}
                className="pt-xs"
              >
                <Icon name="close" size={18} color="ink-2" />
              </Pressable>
            </View>
            {!item.read_at && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark ${item.title} as read`}
                onPress={() => markRead.mutate([item.id])}
                hitSlop={8}
                className="ml-[52px] mt-sm flex-row items-center gap-xs self-start rounded-full border border-line bg-surface px-md py-xs active:bg-primary-soft"
              >
                <Icon name="done_all" size={16} color="on-primary-soft" />
                <Text variant="label-sm" className="text-on-primary-soft">
                  Mark as read
                </Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </ListCard>
  );

  return (
    <Screen header={header} refreshing={notifications.isRefetching} onRefresh={notifications.refetch}>
      {profile.data && !profile.data.budget_alert && (
        <Card className="flex-row items-center gap-md p-md">
          <Icon name="notifications_off" size={20} color="ink-2" />
          <Text variant="body-sm" className="flex-1 text-ink-2">
            Budget alerts are off. Turn on Monthly Budget Alert in Settings to get warned at 80% and 100%.
          </Text>
          <LinkButton label="Settings" onPress={() => router.navigate('/settings')} />
        </Card>
      )}

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon="notifications"
            title="You’re all caught up"
            body="Budget alerts and transfer receipts will show up here."
          />
        </Card>
      ) : (
        <>
          {unread.length > 0 && (
            <View className="gap-md">
              <SectionHeader
                title="New"
                count={unread.length}
                action={
                  <LinkButton
                    label="Mark all read"
                    trailingIcon="done_all"
                    onPress={() => markRead.mutate(unread.map((item) => item.id))}
                  />
                }
              />
              {renderList(unread)}
            </View>
          )}
          {earlier.length > 0 && (
            <View className="gap-md">
              <SectionHeader title="Earlier" count={earlier.length} />
              {renderList(earlier)}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
