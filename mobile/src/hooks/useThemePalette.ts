import { useEffect, useState } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';

import { usePreferencesStore } from '@/store/usePreferencesStore';
import { resolvePalette, SeeForMePalette } from '@/theme/tokens';

export function useThemePalette(): {
  palette: SeeForMePalette;
  mode: 'dark' | 'light';
  textScale: number;
  reducedMotion: boolean;
  highContrast: boolean;
} {
  const systemScheme = useColorScheme();
  const theme = usePreferencesStore((s) => s.theme);
  const highContrast = usePreferencesStore((s) => s.high_contrast);
  const textScale = usePreferencesStore((s) => s.text_scale);
  const prefReducedMotion = usePreferencesStore((s) => s.reduced_motion);
  const [osReduceMotion, setOsReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setOsReduceMotion(enabled);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      setOsReduceMotion(enabled);
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const mode: 'dark' | 'light' =
    theme === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : theme;

  return {
    palette: resolvePalette(mode, highContrast),
    mode,
    textScale,
    reducedMotion: prefReducedMotion || osReduceMotion,
    highContrast,
  };
}
