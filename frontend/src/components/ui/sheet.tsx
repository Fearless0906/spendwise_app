import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/providers/theme-provider';

import { Icon } from './icon';
import { Text } from './text';

type SheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
};

/** Bottom modal sheet (24px top radius per the Breeze spec). */
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  // Modals render outside the app's root view on web, so they set the theme variables again.
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} className="flex-1 justify-end" style={theme.vars}>
        <Pressable accessibilityLabel="Close" className="absolute inset-0 bg-black/50" onPress={onClose} />
        <View
          className="w-full rounded-t-xl bg-surface"
          style={{ paddingBottom: Math.max(insets.bottom, 16), maxHeight: '80%' }}
        >
          <View className="flex-row items-center justify-between border-b border-line px-page-margin py-md">
            <Text variant="title-lg">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
              <Icon name="close" size={22} color="ink-2" />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="px-page-margin py-md gap-sm" keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetOption({
  label,
  description,
  selected,
  onPress,
  leading,
}: {
  label: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  leading?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      className={`flex-row items-center justify-between gap-md rounded-md border px-lg py-md ${
        selected ? 'border-primary/30 bg-primary-soft' : 'border-line bg-surface'
      }`}
    >
      <View className="flex-1 flex-row items-center gap-md">
        {leading}
        <View className="flex-1">
          <Text variant="title-md">{label}</Text>
          {description ? (
            <Text variant="body-sm" numeric className="text-ink-2">
              {description}
            </Text>
          ) : null}
        </View>
      </View>
      {selected && <Icon name="check_circle" size={20} color="on-primary-soft" />}
    </Pressable>
  );
}

type ConfirmProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Cross-platform confirm dialog (react-native-web's Alert can't show buttons). */
export function ConfirmDialog({ visible, title, message, confirmLabel, destructive, loading, onConfirm, onCancel }: ConfirmProps) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center px-page-margin" style={theme.vars}>
        <Pressable accessibilityLabel="Dismiss" className="absolute inset-0 bg-black/50" onPress={onCancel} />
        <View className="w-full max-w-sm gap-lg rounded-xl bg-surface p-xl">
          <View className="gap-xs">
            <Text variant="title-lg">{title}</Text>
            <Text variant="body-md" className="text-ink-2">
              {message}
            </Text>
          </View>
          <View className="flex-row gap-sm">
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              className="flex-1 items-center rounded-full border border-line bg-surface-2 px-lg py-md"
            >
              <Text variant="label-lg">Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={onConfirm}
              className={`flex-1 items-center rounded-full px-lg py-md ${destructive ? 'bg-danger' : 'bg-primary'} ${
                loading ? 'opacity-60' : ''
              }`}
            >
              <Text variant="label-lg" className={destructive ? 'text-on-danger' : 'text-on-primary'}>
                {loading ? 'Working…' : confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
