import { Image } from 'react-native';

/** The SpendWise logo, the same drawing as the app icon and the Welcome Guide. */
export function BrandLogo({ size }: { size: number }) {
  return (
    <Image
      source={require('../../assets/logo.png')}
      accessibilityLabel="SpendWise logo"
      style={{ width: size, height: size }}
    />
  );
}
