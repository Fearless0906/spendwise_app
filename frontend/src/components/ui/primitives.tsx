import { Pressable, ScrollView, View, type ViewProps } from 'react-native';

import { useEntrance } from '@/hooks/use-entrance';
import { cn } from '@/lib/cn';

import { Icon } from './icon';
import { Text } from './text';

export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return <View className={cn('rounded-lg border border-line bg-surface', className)} {...props} />;
}

/** Bordered list container with hairline dividers between children. */
export function ListCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <Card className={className}>
      {items.map((child, index) => (
        <View key={index} className={cn(index > 0 && 'border-t border-line')}>
          {child}
        </View>
      ))}
    </Card>
  );
}

type BadgeTone = 'soft' | 'neutral' | 'warning' | 'danger';

const badgeTone: Record<BadgeTone, { container: string; text: string }> = {
  soft: { container: 'bg-primary-soft', text: 'text-on-primary-soft' },
  neutral: { container: 'bg-surface-2', text: 'text-ink-2' },
  warning: { container: 'bg-warning', text: 'text-on-warning' },
  danger: { container: 'bg-danger', text: 'text-on-danger' },
};

export function Badge({ label, tone = 'neutral', className }: { label: string; tone?: BadgeTone; className?: string }) {
  return (
    <View className={cn('self-start rounded-full px-sm py-0.5', badgeTone[tone].container, className)}>
      <Text variant="label-sm" numeric className={badgeTone[tone].text}>
        {label}
      </Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  size = 'lg',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  size?: 'lg' | 'md';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        'rounded-full border py-sm',
        size === 'lg' ? 'px-lg' : 'px-md',
        selected ? 'border-primary/30 bg-primary-soft' : 'border-line bg-surface-2',
      )}
    >
      <Text variant="label-md" className={selected ? 'text-on-primary-soft' : 'text-ink-2'}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-sm pb-xs">
      {children}
    </ScrollView>
  );
}

export function ProgressBar({
  value,
  tone = 'primary',
  height = 8,
}: {
  value: number;
  tone?: 'primary' | 'secondary' | 'tertiary' | 'danger';
  height?: number;
}) {
  const progress = useEntrance(value);
  const pct = Math.max(0, Math.min(1, value)) * progress * 100;
  const fill = { primary: 'bg-primary', secondary: 'bg-secondary', tertiary: 'bg-tertiary', danger: 'bg-danger' }[tone];
  return (
    <View className="w-full overflow-hidden rounded-full bg-surface-2" style={{ height }}>
      <View className={cn('h-full rounded-full', fill)} style={{ width: `${pct}%` }} />
    </View>
  );
}

export function Checkbox({
  checked,
  onChange,
  accessibilityLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={10}
      onPress={() => onChange(!checked)}
      className={cn(
        'h-5 w-5 items-center justify-center rounded-[4px] border',
        checked ? 'border-primary bg-primary' : 'border-line bg-surface',
      )}
    >
      {checked && <Icon name="check" size={14} color="surface" />}
    </Pressable>
  );
}

export function SectionHeader({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-sm">
        <Text variant="title-lg">{title}</Text>
        {count !== undefined && <Badge label={String(count)} />}
      </View>
      {action}
    </View>
  );
}

export function Dot({ tone }: { tone: 'primary' | 'secondary' | 'tertiary' | 'neutral' }) {
  const bg = { primary: 'bg-primary', secondary: 'bg-secondary', tertiary: 'bg-tertiary', neutral: 'bg-ink-2' }[tone];
  return <View className={cn('h-2.5 w-2.5 rounded-full', bg)} />;
}

export function EmojiAvatar({ emoji, soft }: { emoji: string; soft?: boolean }) {
  return (
    <View className={cn('h-10 w-10 items-center justify-center rounded-full', soft ? 'bg-primary-soft' : 'bg-surface-2')}>
      <Text style={{ fontSize: 18, lineHeight: 22 }}>{emoji}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, body }: { icon: React.ComponentProps<typeof Icon>['name']; title: string; body: string }) {
  return (
    <View className="items-center gap-sm px-lg py-2xl">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-2">
        <Icon name={icon} size={24} color="ink-2" />
      </View>
      <Text variant="title-md">{title}</Text>
      <Text variant="body-sm" className="text-center text-ink-2">
        {body}
      </Text>
    </View>
  );
}
