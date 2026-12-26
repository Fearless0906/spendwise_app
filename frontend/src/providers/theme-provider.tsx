import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { createContext, useContext, useEffect, useState } from 'react';

import { colors, darkColors } from '@/theme/colors';

const STORAGE_KEY = 'spendwise:theme';

/** `#00A24E` → `0 162 78`, the form Tailwind needs to apply opacity to a variable. */
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
const toVars = (palette: typeof colors) =>
  vars(Object.fromEntries(Object.entries(palette).map(([name, hex]) => [`--color-${name}`, channels(hex)])));

const themes = {
  light: { dark: false, colors, vars: toVars(colors) },
  dark: { dark: true, colors: darkColors, vars: toVars(darkColors) },
};

type ThemeValue = (typeof themes)['light'] & { setDark: (dark: boolean) => void };

const ThemeContext = createContext<ThemeValue>({ ...themes.light, setDark: () => {} });

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;

/** Light unless the user turns Dark Mode on in Settings; the choice stays on this device. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDarkState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((value) => setDarkState(value === 'dark'));
  }, []);

  const setDark = (next: boolean) => {
    setDarkState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light');
  };

  return (
    <ThemeContext.Provider value={{ ...themes[dark ? 'dark' : 'light'], setDark }}>{children}</ThemeContext.Provider>
  );
}
