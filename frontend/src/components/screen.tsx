import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';
import { colors } from '@/theme/colors';

import { Button } from './ui/button';
import { Icon } from './ui/icon';
import { Text } from './ui/text';

export const TAB_BAR_HEIGHT = 64;

type ScreenProps = {
  header: React.ReactNode;
  children: React.ReactNode;
  /** Extra room at the bottom for the tab bar (and a floating button). */
  bottomSpace?: 'tabs' | 'tabs-fab' | 'none';
  refreshing?: boolean;
  onRefresh?: () => void;
  contentClassName?: string;
  footer?: React.ReactNode;
};

export function Screen({ header, children, bottomSpace = 'tabs', refreshing, onRefresh, contentClassName, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottom = bottomSpace === 'none' ? 24 : TAB_BAR_HEIGHT + insets.bottom + (bottomSpace === 'tabs-fab' ? 88 : 24);
  return (
    <View className="flex-1 bg-background">
      {header}
      <ScrollView
        className="flex-1"
        contentContainerClassName={cn('px-page-margin py-lg gap-2xl', contentClassName)}
        contentContainerStyle={{ paddingBottom: bottom }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
        }
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

export function LoadingState() {
  return (
    <View className="items-center justify-center py-3xl">
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong';
  return (
    <View className="items-center gap-md rounded-lg border border-line bg-surface p-xl">
      <Icon name="cloud_off" size={28} color="danger" />
      <Text variant="title-md">Couldn’t load your data</Text>
      <Text variant="body-sm" className="text-center text-ink-2">
        {message}
      </Text>
      <Button label="Try Again" variant="secondary" icon="refresh" onPress={onRetry} />
    </View>
  );
}
