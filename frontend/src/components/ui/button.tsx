import { ActivityIndicator, Pressable, View, type PressableProps } from 'react-native';

import { cn } from '@/lib/cn';
import { colors } from '@/theme/colors';

import { Icon, type ColorToken, type IconName } from './icon';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'danger' | 'soft';

const containerByVariant: Record<Variant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface-2 border border-line',
  danger: 'bg-danger',
  soft: 'bg-primary-soft',
};

const textByVariant: Record<Variant, string> = {
  primary: 'text-on-primary',
  secondary: 'text-ink',
  danger: 'text-on-danger',
  soft: 'text-on-primary-soft',
};

const iconByVariant: Record<Variant, ColorToken> = {
  primary: 'on-primary',
  secondary: 'ink',
  danger: 'on-danger',
  soft: 'on-primary-soft',
};

type ButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: Variant;
  icon?: IconName;
  trailingIcon?: IconName;
  loading?: boolean;
  size?: 'md' | 'sm';
  className?: string;
};

export function Button({
  label,
  variant = 'primary',
  icon,
  trailingIcon,
  loading,
  disabled,
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      className={cn(
        'flex-row items-center justify-center gap-sm rounded-full active:opacity-80',
        size === 'md' ? 'px-xl py-md' : 'px-md py-sm',
        containerByVariant[variant],
        isDisabled && 'opacity-50',
        className,
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[iconByVariant[variant]]} />
      ) : (
        icon && <Icon name={icon} size={size === 'md' ? 20 : 18} color={iconByVariant[variant]} />
      )}
      <Text variant={size === 'md' ? 'label-lg' : 'label-md'} className={textByVariant[variant]}>
        {label}
      </Text>
      {trailingIcon && <Icon name={trailingIcon} size={20} color={iconByVariant[variant]} />}
    </Pressable>
  );
}

type IconButtonProps = Omit<PressableProps, 'children'> & {
  icon: IconName;
  accessibilityLabel: string;
  active?: boolean;
  size?: 40 | 44;
  /** Unread count shown as a small badge; hidden when 0. */
  badge?: number;
};

export function IconButton({ icon, active, size = 40, badge = 0, className, ...props }: IconButtonProps & { className?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        'items-center justify-center rounded-full border active:bg-primary-soft',
        active ? 'bg-primary-soft border-primary/30' : 'bg-surface-2 border-line',
        className,
      )}
      style={{ width: size, height: size }}
      {...props}
    >
      <Icon name={icon} size={20} color={active ? 'on-primary-soft' : 'ink'} filled={active} />
      {badge > 0 && (
        <View
          pointerEvents="none"
          className="absolute -right-1 -top-1 min-w-[18px] items-center rounded-full border-2 border-background bg-danger px-[4px]"
        >
          <Text variant="label-sm" numeric className="text-on-danger" style={{ fontSize: 10, lineHeight: 14 }}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Text-style link such as "See all ›" or "Details". */
export function LinkButton({
  label,
  onPress,
  trailingIcon,
  className,
}: {
  label: string;
  onPress: () => void;
  trailingIcon?: IconName;
  className?: string;
}) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} className={cn('flex-row items-center gap-xs', className)}>
      <Text variant="label-md" className="text-on-primary-soft">
        {label}
      </Text>
      {trailingIcon && <Icon name={trailingIcon} size={18} color="on-primary-soft" />}
    </Pressable>
  );
}

export function Fab({ label, icon, onPress, bottom }: { label: string; icon: IconName; onPress: () => void; bottom: number }) {
  return (
    <View pointerEvents="box-none" className="absolute right-4" style={{ bottom }}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className="flex-row items-center gap-sm rounded-full bg-primary px-xl py-md active:opacity-90"
        style={{ shadowColor: '#181A1C', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
      >
        <Icon name={icon} size={20} color="on-primary" />
        <Text variant="label-lg" className="text-on-primary">
          {label}
        </Text>
      </Pressable>
    </View>
  );
}
