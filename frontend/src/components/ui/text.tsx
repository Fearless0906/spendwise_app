import { Text as RNText, type TextProps } from 'react-native';

import { cn } from '@/lib/cn';

export const textVariants = {
  'display-lg': 'font-bold text-display-lg',
  'display-lg-mobile': 'font-bold text-display-lg-mobile',
  'headline-lg': 'font-bold text-headline-lg',
  'headline-md': 'font-bold text-headline-md',
  'title-lg': 'font-semibold text-title-lg',
  'title-md': 'font-semibold text-title-md',
  'body-md': 'font-regular text-body-md',
  'body-md-strong': 'font-semibold text-body-md',
  'body-sm': 'font-regular text-body-sm',
  'label-lg': 'font-semibold text-label-lg',
  'label-md': 'font-semibold text-label-md',
  'label-sm': 'font-medium text-label-sm',
} as const;

export type TextVariant = keyof typeof textVariants;

type Props = TextProps & {
  variant?: TextVariant;
  /** Tabular figures for currency, percentages and dates. */
  numeric?: boolean;
  className?: string;
};

// NativeWind doesn't resolve conflicting utilities by class order, so the default
// color is only applied when the caller didn't pass one.
const COLOR_CLASS =
  /(^|\s)text-(primary|on-|secondary|tertiary|ink|danger|warning|success|surface|background|line|inverse|white)/;

export function Text({ variant = 'body-md', numeric, className, style, ...props }: Props) {
  return (
    <RNText
      className={cn(!COLOR_CLASS.test(className ?? '') && 'text-ink', textVariants[variant], className)}
      style={[numeric ? { fontVariant: ['tabular-nums'] } : null, style]}
      {...props}
    />
  );
}
