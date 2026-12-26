import { usePathname, useRouter, type Href } from 'expo-router';
import { ChartColumn, LayoutDashboard, Plus, ReceiptText, Settings, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';


import { TAB_BAR_HEIGHT, TAB_BAR_LIFT } from './screen';
import { Text } from './ui/text';
import { useColors } from '@/providers/theme-provider';

type Tab = { href: Href; label: string; icon: LucideIcon; matches: (path: string) => boolean; primary?: boolean };

const tabs: Tab[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    matches: (p) => ['/dashboard', '/wallets', '/transfers'].some((prefix) => p.startsWith(prefix)),
  },
  {
    href: '/history',
    label: 'History',
    icon: ReceiptText,
    // Transaction details live under History in the design.
    matches: (p) => p.startsWith('/history') || (p.startsWith('/transactions/') && p !== '/transactions/new'),
  },
  // The app's main action, so it stays green even when it isn't the active tab.
  { href: '/transactions/new', label: 'Add', icon: Plus, matches: (p) => p === '/transactions/new', primary: true },
  { href: '/reports', label: 'Reports', icon: ChartColumn, matches: (p) => p.startsWith('/reports') },
  { href: '/settings', label: 'Settings', icon: Settings, matches: (p) => p.startsWith('/settings') },
];

const CIRCLE = 52;
/** Half the width of the dip in the bar's top edge, and how far down it goes. */
const DIP_HALF = 50;
const DIP_DEPTH = 36;
/** Where the dip and circle rest on screens that belong to no tab: just off the left edge. */
const OFF_SCREEN = -1.5;
const spring = { useNativeDriver: true, speed: 12, bounciness: 6 } as const;

/** The bar's outline: a flat top edge with a smooth dip centred on `centre`. */
function barPath(width: number, height: number, centre: number) {
  const d = DIP_DEPTH;
  return [
    `M0 1 H${centre - DIP_HALF}`,
    `C${centre - 30} 1 ${centre - 34} ${d} ${centre} ${d}`,
    `C${centre + 34} ${d} ${centre + 30} 1 ${centre + DIP_HALF} 1`,
    `H${width} V${height} H0 Z`,
  ].join(' ');
}

function TabItem({ tab, active, onPress }: { tab: Tab; active: boolean; onPress: () => void }) {
  const colors = useColors();
  const [focus] = useState(() => new Animated.Value(active ? 1 : 0));
  const TabIcon = tab.icon;

  useEffect(() => {
    Animated.spring(focus, { ...spring, toValue: active ? 1 : 0 }).start();
  }, [active, focus]);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={tab.label}
      onPress={onPress}
      hitSlop={{ top: TAB_BAR_LIFT }}
      className="flex-1 items-center justify-end pb-2"
    >
      {/* The active icon rises out of the bar as the circle arrives to take its place. */}
      <Animated.View
        style={{
          marginBottom: tab.primary ? 2 : 6,
          opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' }),
          transform: [{ translateY: focus.interpolate({ inputRange: [0, 1], outputRange: [0, -20] }) }],
        }}
      >
        {tab.primary ? (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary">
            <TabIcon size={22} color={colors['on-primary']} strokeWidth={2.4} />
          </View>
        ) : (
          <TabIcon size={22} color={colors['ink-2']} strokeWidth={2} />
        )}
      </Animated.View>
      <Text variant={active ? 'label-md' : 'label-sm'} numberOfLines={1} className={active ? 'text-on-primary-soft' : 'text-ink-2'}>
        {tab.label}
      </Text>
    </Pressable>
  );
}

/** The raised circle's icon; remounted per tab so each arrival pops in. */
function CircleIcon({ icon: CircledIcon }: { icon: LucideIcon }) {
  const colors = useColors();
  const [pop] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    Animated.spring(pop, { ...spring, toValue: 1 }).start();
  }, [pop]);

  return (
    <Animated.View style={{ opacity: pop, transform: [{ scale: pop }] }}>
      <CircledIcon size={24} color={colors['on-primary']} strokeWidth={2.4} />
    </Animated.View>
  );
}

/** Docked tab bar: a dip in its top edge and a raised circle slide together to the active tab. */
export function TabBar() {
  const colors = useColors();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const activeIndex = tabs.findIndex((tab) => tab.matches(pathname));
  const target = activeIndex < 0 ? OFF_SCREEN : activeIndex;
  const [position] = useState(() => new Animated.Value(target));

  useEffect(() => {
    Animated.spring(position, { ...spring, toValue: target }).start();
  }, [target, position]);

  const slot = width / tabs.length;
  const barHeight = TAB_BAR_HEIGHT + insets.bottom;
  const translateX = Animated.multiply(position, slot);
  const activeTab = tabs[activeIndex];

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 z-30 overflow-hidden"
      style={{ height: barHeight + TAB_BAR_LIFT }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        // Three bars wide, so the edges stay covered wherever the dip slides.
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', bottom: 0, left: -width, transform: [{ translateX }] }}
        >
          <Svg width={width * 3} height={barHeight}>
            <Path
              d={barPath(width * 3, barHeight + 2, width + slot / 2)}
              fill={colors.surface}
              stroke={colors.line}
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>
      )}

      <View
        accessibilityRole="tablist"
        className="absolute inset-x-0 bottom-0 flex-row"
        style={{ height: barHeight, paddingBottom: insets.bottom }}
      >
        {tabs.map((tab, index) => (
          <TabItem key={tab.label} tab={tab} active={index === activeIndex} onPress={() => router.navigate(tab.href)} />
        ))}
      </View>

      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          className="absolute"
          style={{ top: 0, left: (slot - CIRCLE) / 2, transform: [{ translateX }] }}
        >
          <View
            className="items-center justify-center bg-primary"
            style={{ width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2 }}
          >
            {activeTab && <CircleIcon key={activeTab.label} icon={activeTab.icon} />}
          </View>
        </Animated.View>
      )}
    </View>
  );
}
