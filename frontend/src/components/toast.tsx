import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


import { Text } from './ui/text';
import { useColors } from '@/providers/theme-provider';

type ToastContextValue = { show: (message: string) => void };

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export const useToast = () => useContext(ToastContext);

/** Inverse pill toast shown above the tab bar (Reports "CSV report ready…" pattern). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const [message, setMessage] = useState<string | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setMessage(null));
      }, 2600);
    },
    [opacity],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {message && (
        <View pointerEvents="none" className="absolute inset-x-0 items-center px-page-margin" style={{ bottom: insets.bottom + 104 }}>
          <Animated.View
            style={{ opacity, backgroundColor: colors.inverse, borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 8 }}
          >
            <Text variant="label-md" className="text-center text-on-inverse">
              {message}
            </Text>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}
