import { RefreshControl, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { Button } from './ui/button';
import { ScreenSkeleton, type SkeletonLayout } from './ui/skeleton';
import { Icon } from './ui/icon';
import { Text } from './ui/text';
import { useColors } from '@/providers/theme-provider';

/** Height of the docked tab bar above the safe area. */
export const TAB_BAR_HEIGHT = 64;
/** How far the active tab's circle rises above the bar. */
export const TAB_BAR_LIFT = 24;

type ScreenProps = {
  header: React.ReactNode;
  children: React.ReactNode;
  /** Extra room at the bottom for the tab bar. */
  bottomSpace?: 'tabs' | 'none';
  refreshing?: boolean;
  onRefresh?: () => void;
  contentClassName?: string;
  footer?: React.ReactNode;
  /** Increment to scroll the page to the latest content, e.g. a new chat reply. */
  scrollToEndKey?: number;
};

export function Screen({
  header,
  children,
  bottomSpace = 'tabs',
  refreshing,
  onRefresh,
  contentClassName,
  footer,
  scrollToEndKey,
}: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const tabClearance = bottomSpace === 'none' ? 24 : TAB_BAR_HEIGHT + TAB_BAR_LIFT + insets.bottom + 16;
  const bottom = footer ? 16 : tabClearance;
  return (
    <View className="flex-1 bg-background">
      {header}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerClassName={cn('px-page-margin py-lg gap-2xl', contentClassName)}
        contentContainerStyle={{ paddingBottom: bottom }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (scrollToEndKey) scrollRef.current?.scrollToEnd({ animated: true });
        }}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
        }
      >
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingBottom: tabClearance }}>{footer}</View> : null}
    </View>
  );
}

export function LoadingState({ layout = 'list' }: { layout?: SkeletonLayout }) {
  return <ScreenSkeleton layout={layout} />;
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
