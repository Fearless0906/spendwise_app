import { useEffect, useState } from 'react';
import { Animated, View, type DimensionValue } from 'react-native';

/** A pulsing placeholder block shown where content is still loading. */
export function Skeleton({ width = '100%', height = 14, round }: { width?: DimensionValue; height?: number; round?: boolean }) {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.4, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View style={{ width, height, opacity }}>
      <View className="flex-1 bg-line" style={{ borderRadius: round ? 9999 : 8 }} />
    </Animated.View>
  );
}

const Box = ({ children }: { children: React.ReactNode }) => (
  <View className="gap-md rounded-lg border border-line bg-surface p-lg">{children}</View>
);

/** A card with a label, a big figure and a bar. */
const FigureCard = () => (
  <View className="flex-1">
    <Box>
      <Skeleton width="45%" height={12} />
      <Skeleton width="70%" height={28} />
      <Skeleton height={8} round />
    </Box>
  </View>
);

const Rows = ({ count }: { count: number }) => (
  <Box>
    {Array.from({ length: count }, (_, i) => (
      <View key={i} className="flex-row items-center gap-md py-xs">
        <Skeleton width={40} height={40} round />
        <View className="flex-1 gap-sm">
          <Skeleton width="60%" />
          <Skeleton width="40%" height={10} />
        </View>
        <Skeleton width={64} />
      </View>
    ))}
  </Box>
);

const Chips = () => (
  <View className="flex-row gap-sm">
    {[110, 96, 80].map((width) => (
      <Skeleton key={width} width={width} height={32} round />
    ))}
  </View>
);

const Pair = () => (
  <View className="flex-row gap-md">
    <FigureCard />
    <FigureCard />
  </View>
);

const Chart = () => (
  <Box>
    <Skeleton width="55%" height={18} />
    <Skeleton height={140} />
  </Box>
);

export type SkeletonLayout = 'dashboard' | 'history' | 'reports' | 'settings' | 'list';

/** Placeholders shaped like the screen they stand in for. */
export function ScreenSkeleton({ layout }: { layout: SkeletonLayout }) {
  return (
    <View accessibilityLabel="Loading" className="gap-2xl">
      {layout === 'dashboard' && (
        <>
          <Chips />
          <View className="flex-row">
            <FigureCard />
          </View>
          <Pair />
          <Chart />
          <Rows count={3} />
        </>
      )}
      {layout === 'history' && (
        <>
          <Skeleton height={44} round />
          <Chips />
          <Pair />
          <Rows count={5} />
        </>
      )}
      {layout === 'reports' && (
        <>
          <Chips />
          <Pair />
          <Pair />
          <Chart />
        </>
      )}
      {layout === 'settings' && (
        <>
          <Rows count={1} />
          <Rows count={3} />
          <Rows count={4} />
        </>
      )}
      {layout === 'list' && <Rows count={4} />}
    </View>
  );
}
