import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme/colors';

import { Text } from './text';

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
      />
    </Svg>
  );
}

export function ProgressRing({ value, size = 112, label }: { value: number; size?: number; label: string }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value));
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
          {Math.round(value * 100)}%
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
  const width = 320;
  const chartHeight = height - 30;
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all);
  const points = Math.max(1, ...series.map((s) => s.values.length));
  const step = points > 1 ? (width - 24) / (points - 1) : 0;
  const toY = (value: number) => chartHeight - 10 - (value / max) * (chartHeight - 30);
  return (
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
      {series.map((s) => (
        <Path
          key={s.label}
          d={s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${(12 + i * step).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ')}
          stroke={s.color}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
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
  );
}
