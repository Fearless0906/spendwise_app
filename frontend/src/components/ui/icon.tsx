import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';

import { colors } from '@/theme/colors';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];
export type ColorToken = keyof typeof colors;

type Props = {
  name: IconName;
  size?: number;
  color?: ColorToken;
};

/** Material icons stand in for the design's Material Symbols Outlined font. */
export function Icon({ name, size = 20, color = 'ink' }: Props) {
  return <MaterialIcons name={name} size={size} color={colors[color]} />;
}
