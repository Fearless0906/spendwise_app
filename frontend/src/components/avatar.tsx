import { Image, View } from 'react-native';

import { initials } from '@/lib/format';

import { Text } from './ui/text';

/** Profile photo when set; otherwise initials on the soft brand tint. */
export function Avatar({ name, uri, size = 40 }: { name: string; uri?: string | null; size?: number }) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name}
        className="rounded-full border border-line"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <View
      accessibilityLabel={name}
      className="items-center justify-center rounded-full border border-line bg-primary-soft"
      style={{ width: size, height: size }}
    >
      <Text variant={size >= 44 ? 'title-md' : 'label-lg'} className="text-on-primary-soft">
        {initials(name)}
      </Text>
    </View>
  );
}
