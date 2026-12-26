/** Breeze design tokens from the SpendWise Stitch export. */
const { colors } = require('./src/theme/colors');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // The design is light-only; 'class' stops NativeWind on web from following the OS scheme.
  darkMode: 'class',
  theme: {
    extend: {
      // Each name reads a variable set by ThemeProvider, so the same classes work in both modes.
      colors: Object.fromEntries(Object.keys(colors).map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`])),
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        full: '9999px',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '20px',
        '2xl': '24px',
        '3xl': '32px',
        'page-margin': '16px',
      },
      // Native can't synthesize weights for custom fonts, so each weight is its own family.
      fontFamily: {
        regular: ['Figtree_400Regular'],
        medium: ['Figtree_500Medium'],
        semibold: ['Figtree_600SemiBold'],
        bold: ['Figtree_700Bold'],
      },
      fontSize: {
        'display-lg': ['36px', { lineHeight: '42px', letterSpacing: '-0.75px' }],
        'display-lg-mobile': ['30px', { lineHeight: '36px', letterSpacing: '-0.5px' }],
        'headline-lg': ['28px', { lineHeight: '34px', letterSpacing: '-0.4px' }],
        'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '-0.25px' }],
        'title-lg': ['18px', { lineHeight: '24px', letterSpacing: '-0.1px' }],
        'title-md': ['16px', { lineHeight: '22px', letterSpacing: '0px' }],
        'body-md': ['15px', { lineHeight: '22px', letterSpacing: '0px' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0px' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0px' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.1px' }],
        'label-sm': ['12px', { lineHeight: '14px', letterSpacing: '0.2px' }],
      },
    },
  },
  plugins: [],
};
