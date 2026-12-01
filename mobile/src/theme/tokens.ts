import { Platform } from 'react-native';

export interface SeeForMePalette {
  backgroundPrimary: string;
  backgroundSecondary: string;
  backgroundElevated: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  success: string;
  warning: string;
  error: string;
  border: string;
  focusRing: string;
}

export const DarkPalette: SeeForMePalette = {
  backgroundPrimary: '#0D0F12',
  backgroundSecondary: '#171A20',
  backgroundElevated: '#20242C',
  textPrimary: '#FFFFFF',
  textSecondary: '#A6ABB4',
  accent: '#B7A17A',
  accentText: '#0D0F12',
  success: '#42B883',
  warning: '#E8A44B',
  error: '#E45D5D',
  border: '#2B303B',
  focusRing: '#E6D5B8',
};

export const LightPalette: SeeForMePalette = {
  backgroundPrimary: '#F7F7F5',
  backgroundSecondary: '#FFFFFF',
  backgroundElevated: '#ECECE8',
  textPrimary: '#0D0F12',
  textSecondary: '#4E5460',
  accent: '#8A7148',
  accentText: '#FFFFFF',
  success: '#208A5A',
  warning: '#B56E14',
  error: '#C53636',
  border: '#D4D6DC',
  focusRing: '#5C4828',
};

export const HighContrastDarkPalette: SeeForMePalette = {
  ...DarkPalette,
  backgroundPrimary: '#000000',
  backgroundSecondary: '#0E0E0E',
  backgroundElevated: '#1A1A1A',
  textPrimary: '#FFFFFF',
  textSecondary: '#E5E7EB',
  accent: '#F5D08A',
  accentText: '#000000',
  border: '#FFFFFF',
  focusRing: '#FFD84D',
};

export const HighContrastLightPalette: SeeForMePalette = {
  ...LightPalette,
  backgroundPrimary: '#FFFFFF',
  backgroundSecondary: '#F3F4F6',
  backgroundElevated: '#E5E7EB',
  textPrimary: '#000000',
  textSecondary: '#1F2937',
  accent: '#5C4218',
  accentText: '#FFFFFF',
  border: '#000000',
  focusRing: '#000000',
};

export function resolvePalette(
  mode: 'dark' | 'light',
  highContrast: boolean
): SeeForMePalette {
  if (mode === 'dark') {
    return highContrast ? HighContrastDarkPalette : DarkPalette;
  }
  return highContrast ? HighContrastLightPalette : LightPalette;
}

export const TOUCH_TARGET_MIN = 48;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

export const FontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export function scaleFont(baseSize: number, textScale: number): number {
  const clamped = Math.min(1.6, Math.max(0.85, textScale));
  return Math.round(baseSize * clamped);
}
