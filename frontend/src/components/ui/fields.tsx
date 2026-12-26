import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { cn } from '@/lib/cn';

import { Icon, type IconName } from './icon';
import { Sheet, SheetOption } from './sheet';
import { Text } from './text';
import { useColors } from '@/providers/theme-provider';

const inputBase = 'w-full rounded-md border bg-surface-2 py-md text-body-md font-regular text-ink';

type FieldShellProps = {
  label: string;
  helper?: string;
  error?: string;
  labelAccessory?: React.ReactNode;
  children: React.ReactNode;
};

function FieldShell({ label, helper, error, labelAccessory, children }: FieldShellProps) {
  return (
    <View className="gap-xs">
      <View className="flex-row items-center justify-between">
        <Text variant="label-md">{label}</Text>
        {labelAccessory}
      </View>
      {children}
      {error ? (
        <Text variant="body-sm" className="text-danger">
          {error}
        </Text>
      ) : helper ? (
        <Text variant="body-sm" className="text-ink-2">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

type TextFieldProps = TextInputProps & {
  label: string;
  helper?: string;
  error?: string;
  icon?: IconName;
  /** Static text drawn inside the input, e.g. "$" prefix and "USD" suffix. */
  prefix?: string;
  suffix?: string;
  secureToggle?: boolean;
  labelAccessory?: React.ReactNode;
  large?: boolean;
};

export function TextField({
  label,
  helper,
  error,
  icon,
  prefix,
  suffix,
  secureToggle,
  labelAccessory,
  large,
  secureTextEntry,
  ...props
}: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const hasLeading = Boolean(icon || prefix);
  const hasTrailing = Boolean(suffix || secureToggle);
  return (
    <FieldShell label={label} helper={helper} error={error} labelAccessory={labelAccessory}>
      <View className="relative justify-center">
        {icon && (
          <View className="absolute left-lg z-10" pointerEvents="none">
            <Icon name={icon} size={20} color="ink-2" />
          </View>
        )}
        {prefix && (
          <Text variant="title-md" className="absolute left-lg z-10 text-ink-2" pointerEvents="none">
            {prefix}
          </Text>
        )}
        <TextInput
          placeholderTextColor={colors['ink-2']}
          secureTextEntry={secureToggle ? hidden : secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          className={cn(
            inputBase,
            large && 'text-title-lg font-semibold',
            hasLeading ? 'pl-11' : 'pl-lg',
            hasTrailing ? 'pr-14' : 'pr-lg',
            error ? 'border-danger' : focused ? 'border-primary bg-surface' : 'border-line',
          )}
          style={[large ? { fontVariant: ['tabular-nums'] } : null, { outlineStyle: 'none' } as object]}
          {...props}
        />
        {suffix && (
          <Text variant="label-sm" className="absolute right-lg text-ink-2" pointerEvents="none">
            {suffix}
          </Text>
        )}
        {secureToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle password visibility"
            onPress={() => setHidden((h) => !h)}
            className="absolute right-md p-xs"
            hitSlop={6}
          >
            <Icon name={hidden ? 'visibility' : 'visibility_off'} size={20} color="ink-2" />
          </Pressable>
        )}
      </View>
    </FieldShell>
  );
}

export type SelectOption = { value: string; label: string; description?: string; leading?: React.ReactNode };

type SelectFieldProps = {
  label: string;
  value: string | undefined;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  helper?: string;
  error?: string;
  /** Text shown in the closed field; defaults to the option label. */
  renderValue?: (option: SelectOption) => string;
};

/** Native-feeling replacement for the design's <select>: a field that opens a bottom sheet. */
export function SelectField({ label, value, options, onChange, placeholder, helper, error, renderValue }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <FieldShell label={label} helper={helper} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        className={cn(inputBase, 'flex-row items-center justify-between px-lg', error ? 'border-danger' : 'border-line')}
      >
        <Text variant="body-md" numeric className={selected ? 'text-ink' : 'text-ink-2'}>
          {selected ? (renderValue ? renderValue(selected) : selected.label) : (placeholder ?? 'Select')}
        </Text>
        <Icon name="expand_more" size={20} color="ink-2" />
      </Pressable>
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        {options.map((option) => (
          <SheetOption
            key={option.value}
            label={option.label}
            description={option.description}
            leading={option.leading}
            selected={option.value === value}
            onPress={() => {
              onChange(option.value);
              setOpen(false);
            }}
          />
        ))}
      </Sheet>
    </FieldShell>
  );
}
