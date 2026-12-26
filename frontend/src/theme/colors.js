/**
 * Light and dark palettes. tailwind.config.js turns the names into classes backed by CSS
 * variables; components that need raw values (SVG, icons) read them with `useColors()`.
 */
const colors = {
  primary: '#00A24E',
  'on-primary': '#262626',
  'primary-soft': '#DBFCE1',
  'on-primary-soft': '#0A4D28',
  secondary: '#7A72D1',
  'on-secondary': '#141414',
  tertiary: '#EBA650',
  'on-tertiary': '#181A1C',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  'surface-2': '#F3F5F7',
  'on-surface': '#181A1C',
  ink: '#181A1C',
  'ink-2': '#66686D',
  line: '#E2E4E7',
  inverse: '#1C1E20',
  'on-inverse': '#FFFFFF',
  success: '#159A49',
  'on-success': '#1F1F1F',
  warning: '#C97D00',
  'on-warning': '#282828',
  danger: '#D32F34',
  'on-danger': '#FFFFFF',
};

/** Same brand green; surfaces go dark and text light. */
const darkColors = {
  ...colors,
  'on-primary': '#0B1F14',
  'primary-soft': '#123D27',
  'on-primary-soft': '#7EE2A0',
  secondary: '#9C94EA',
  background: '#0F1113',
  surface: '#171A1D',
  'surface-2': '#22262A',
  'on-surface': '#ECEEF0',
  ink: '#ECEEF0',
  'ink-2': '#A0A5AB',
  line: '#2E3338',
  inverse: '#ECEEF0',
  'on-inverse': '#181A1C',
  success: '#3CC170',
  warning: '#E8A33A',
  danger: '#F0666B',
  'on-danger': '#1A0B0C',
};

module.exports = { colors, darkColors };
