const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// NativeWind treats 1rem as 14px on native by default; the design (and web) use 16px.
module.exports = withNativeWind(config, { input: './src/global.css', inlineRem: 16 });
