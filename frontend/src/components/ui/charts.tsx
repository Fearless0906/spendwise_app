import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';


import { useEntrance } from '@/hooks/use-entrance';

import { Text } from './text';
import { useColors } from '@/providers/theme-provider';

/** Dash pattern that shows the first `progress` share of a line, so it appears to be drawn. */
function reveal(progress: number, length: number) {
  return progress < 1 ? [length * progress, length] : undefined;
}

/** Upper bound on a line's length: every step measured along both axes. */
function lineLength(d: string) {
  const points = [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  return points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i]![0], y - points[i]![1]), 0);
}

function linePath(values: number[], width: number, height: number, pad = 2) {
  if (values.length === 0) return '';
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  return values
    .map((value, index) => {
      const x = pad + index * step;
      const y = height - pad - ((value - min) / span) * (height - pad * 2);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function Sparkline({
  values,
  color,
  width = 100,
  height = 24,
  strokeWidth = 2,
  fill,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  strokeWidth?: number;
  /** Stretch to the container width (the viewBox scales). */
  fill?: boolean;
}) {
  const progress = useEntrance(values.join(), 1000);
  const pad = strokeWidth + 1;
  const flat = values.every((v) => v === values[0]);
  const d = flat ? `M${pad} ${height / 2} L${width - pad} ${height / 2}` : linePath(values, width, height, pad);
  return (
    <Svg
      width={fill ? '100%' : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <Path
        d={d}
        stroke={color}
        strokeWidth={strokeWidth}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={reveal(progress, lineLength(d))}
        opacity={progress === 0 ? 0 : 1}
      />
    </Svg>
  );
}

export function ProgressRing({ value, size = 112, label }: { value: number; size?: number; label: string }) {
  const colors = useColors();
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const progress = useEntrance(value, 1000);
  const clamped = Math.max(0, Math.min(1, value)) * progress;
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={50} cy={50} r={radius} fill="none" stroke={colors['surface-2']} strokeWidth={10} />
        <Circle
          cx={50}
          cy={50}
          r={radius}
          fill="none"
          stroke={value > 1 ? colors.danger : colors.primary}
          strokeWidth={10}
          strokeDasharray={`${(clamped * circumference).toFixed(1)} ${circumference.toFixed(1)}`}
          strokeLinecap="round"
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center">
        <Text variant="title-md" numeric>
          {Math.round(value * progress * 100)}%
        </Text>
        <Text variant="label-sm" className="text-ink-2">
          {label}
        </Text>
      </View>
    </View>
  );
}

export type Series = { label: string; color: string; values: number[] };

/** Multi-series line chart with dashed gridlines, matching the Reports trend card. */
export function LineChart({ series, xLabels, height = 160 }: { series: Series[]; xLabels: string[]; height?: number }) {
  const colors = useColors();
  const [width, setWidth] = useState(320);
  const progress = useEntrance(series.flatMap((s) => s.values).join(), 1200);
  const chartHeight = height - 30;
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all);
  const points = Math.max(1, ...series.map((s) => s.values.length));
  const step = points > 1 ? (width - 24) / (points - 1) : 0;
  const toY = (value: number) => chartHeight - 10 - (value / max) * (chartHeight - 30);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} accessibilityLabel="Spending trend chart">
      {[0.2, 0.5, 0.8].map((ratio) => (
        <Line
          key={ratio}
          x1={0}
          x2={width}
          y1={chartHeight * ratio}
          y2={chartHeight * ratio}
          stroke={colors.line}
          strokeDasharray="4 4"
        />
      ))}
      {series.map((s) => {
        const d = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${(12 + i * step).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');
        return (
          <Path
            key={s.label}
            d={d}
            stroke={s.color}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={reveal(progress, lineLength(d))}
            opacity={progress === 0 ? 0 : 1}
          />
        );
      })}
      {xLabels.map((label, i) => (
        <SvgText
          key={label}
          x={Math.min(width - 22, 8 + i * step)}
          y={height - 8}
          fill={colors['ink-2']}
          fontSize={11}
          fontFamily="Figtree_500Medium"
        >
          {label}
        </SvgText>
      ))}
    </Svg>
    </View>
  );
}
