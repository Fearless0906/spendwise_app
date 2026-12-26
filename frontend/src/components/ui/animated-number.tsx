import { useEntrance } from '@/hooks/use-entrance';

import { Text } from './text';

type Props = Omit<React.ComponentProps<typeof Text>, 'children'> & {
  value: number;
  format: (value: number) => string;
};

/** A figure that counts up to its value. Screen readers get the final figure only. */
export function AnimatedNumber({ value, format, ...props }: Props) {
  const progress = useEntrance(value);
  return (
    <Text numeric accessibilityLabel={format(value)} {...props}>
      {format(value * progress)}
    </Text>
  );
}
